"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { guestSchema, pairsSchema, tableSchema } from "./schema";
import type { ConstraintType } from "./types";
import type { ActionState } from "@/lib/action-state";
import { getCurrentUser, getProjectContext } from "@/features/projects/context";

type Supabase = Awaited<ReturnType<typeof getCurrentUser>>["supabase"];
const isUuid = (v: unknown): v is string => z.uuid().safeParse(v).success;

async function editable(projectExternalId: string) {
  const ctx = await getProjectContext(projectExternalId);
  if (!ctx.canEdit) throw new Error("View-only access");
  const { supabase } = await getCurrentUser();
  return { ctx, supabase };
}

function refresh(pid: string) {
  revalidatePath(`/p/${pid}`, "layout");
}

/** external id -> internal id, restricted to this project. */
async function resolveIds(supabase: Supabase, table: "seating_guests" | "seating_tables", projectId: number, externalIds: string[]) {
  const map = new Map<string, number>();
  const ids = [...new Set(externalIds.filter(isUuid))];
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await supabase.from(table).select("id, external_id").eq("project_id", projectId).in("external_id", ids.slice(i, i + 200));
    (data ?? []).forEach((r) => map.set(r.external_id, r.id));
  }
  return map;
}

function parseGuest(form: FormData) {
  return guestSchema.safeParse({
    name: form.get("name") ?? "",
    side: form.get("side") ?? "both",
    relationship: form.get("relationship") ?? "",
    groupLabel: form.get("groupLabel") ?? "",
    dietary: form.get("dietary") ?? "",
    rsvp: form.get("rsvp") ?? "pending",
    plusOneOf: form.get("plusOneOf") ?? "",
  });
}

export async function createGuest(pid: string, _: ActionState, form: FormData): Promise<ActionState> {
  const { ctx, supabase } = await editable(pid);
  const parsed = parseGuest(form);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const g = parsed.data;
  const plus = g.plusOneOf ? (await resolveIds(supabase, "seating_guests", ctx.id, [g.plusOneOf])).get(g.plusOneOf) : null;
  const { error } = await supabase.from("seating_guests").insert({
    project_id: ctx.id, name: g.name, side: g.side, relationship: g.relationship, group_label: g.groupLabel,
    dietary: g.dietary, rsvp_status: g.rsvp, plus_one_of: plus ?? null,
  });
  if (error) return { error: "Could not add the guest." };
  refresh(pid);
  return { message: `${g.name} added.` };
}

export async function updateGuest(pid: string, guestId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const { ctx, supabase } = await editable(pid);
  const parsed = parseGuest(form);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const g = parsed.data;
  if (g.plusOneOf === guestId) return { error: "A guest can't be their own plus-one." };
  const ids = await resolveIds(supabase, "seating_guests", ctx.id, [guestId, ...(g.plusOneOf ? [g.plusOneOf] : [])]);
  if (!ids.has(guestId)) return { error: "Guest not found." };
  const { error } = await supabase
    .from("seating_guests")
    .update({
      name: g.name, side: g.side, relationship: g.relationship, group_label: g.groupLabel, dietary: g.dietary,
      rsvp_status: g.rsvp, plus_one_of: g.plusOneOf ? (ids.get(g.plusOneOf) ?? null) : null,
    })
    .eq("id", ids.get(guestId)!);
  if (error) return { error: "Could not save the guest." };
  // Declined guests give up their seat.
  if (g.rsvp === "declined") await supabase.from("seating_assignments").delete().eq("guest_id", ids.get(guestId)!);
  refresh(pid);
  return { message: "Saved." };
}

export async function deleteGuest(pid: string, guestId: string) {
  const { ctx, supabase } = await editable(pid);
  if (!isUuid(guestId)) return;
  await supabase.from("seating_guests").delete().eq("project_id", ctx.id).eq("external_id", guestId);
  refresh(pid);
}

function parseTable(form: FormData) {
  return tableSchema.safeParse({ name: form.get("name") ?? "", capacity: form.get("capacity") ?? "", shape: form.get("shape") || undefined });
}

export async function createTable(pid: string, _: ActionState, form: FormData): Promise<ActionState> {
  const { ctx, supabase } = await editable(pid);
  const parsed = parseTable(form);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { error } = await supabase.from("seating_tables").insert({ project_id: ctx.id, ...parsed.data });
  if (error) return { error: "Could not add the table." };
  refresh(pid);
  return { message: `${parsed.data.name} added.` };
}

export async function updateTable(pid: string, tableId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const { ctx, supabase } = await editable(pid);
  const parsed = parseTable(form);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (!isUuid(tableId)) return { error: "Table not found." };
  const { error } = await supabase.from("seating_tables").update(parsed.data).eq("project_id", ctx.id).eq("external_id", tableId);
  if (error) return { error: "Could not save the table." };
  refresh(pid);
  return { message: "Saved." };
}

export async function deleteTable(pid: string, tableId: string) {
  const { ctx, supabase } = await editable(pid);
  if (!isUuid(tableId)) return;
  await supabase.from("seating_tables").delete().eq("project_id", ctx.id).eq("external_id", tableId);
  refresh(pid);
}

/** Seat a guest at a table, or unseat them when tableId is null. */
export async function assignGuest(pid: string, guestId: string, tableId: string | null): Promise<{ error?: string }> {
  const { ctx, supabase } = await editable(pid);
  const guests = await resolveIds(supabase, "seating_guests", ctx.id, [guestId]);
  const gid = guests.get(guestId);
  if (!gid) return { error: "Guest not found." };
  if (!tableId) {
    const { error } = await supabase.from("seating_assignments").delete().eq("guest_id", gid);
    if (error) return { error: "Could not unseat the guest." };
  } else {
    const tid = (await resolveIds(supabase, "seating_tables", ctx.id, [tableId])).get(tableId);
    if (!tid) return { error: "Table not found." };
    const { error } = await supabase
      .from("seating_assignments")
      .upsert({ project_id: ctx.id, guest_id: gid, table_id: tid }, { onConflict: "guest_id" });
    if (error) return { error: "Could not seat the guest." };
  }
  refresh(pid);
  return {};
}

/** Apply many seats at once (used by "Suggest seating"). */
export async function applySeating(pid: string, pairs: [string, string][]): Promise<{ error?: string }> {
  const { ctx, supabase } = await editable(pid);
  const parsed = pairsSchema.safeParse(pairs);
  if (!parsed.success) return { error: "Invalid seating plan." };
  const guests = await resolveIds(supabase, "seating_guests", ctx.id, parsed.data.map(([g]) => g));
  const tables = await resolveIds(supabase, "seating_tables", ctx.id, parsed.data.map(([, t]) => t));
  const rows = parsed.data
    .filter(([g, t]) => guests.has(g) && tables.has(t))
    .map(([g, t]) => ({ project_id: ctx.id, guest_id: guests.get(g)!, table_id: tables.get(t)! }));
  if (rows.length) {
    const { error } = await supabase.from("seating_assignments").upsert(rows, { onConflict: "guest_id" });
    if (error) return { error: "Could not apply the seating plan." };
  }
  refresh(pid);
  return {};
}

export async function addConstraint(pid: string, guestA: string, guestB: string, type: ConstraintType): Promise<{ error?: string }> {
  const { ctx, supabase } = await editable(pid);
  if (guestA === guestB) return { error: "Pick a different guest." };
  if (type !== "together" && type !== "apart") return { error: "Invalid rule." };
  const ids = await resolveIds(supabase, "seating_guests", ctx.id, [guestA, guestB]);
  const a = ids.get(guestA), b = ids.get(guestB);
  if (!a || !b) return { error: "Guest not found." };
  const { data: existing } = await supabase
    .from("seating_guest_constraints")
    .select("id")
    .eq("project_id", ctx.id)
    .or(`and(guest_a_id.eq.${a},guest_b_id.eq.${b}),and(guest_a_id.eq.${b},guest_b_id.eq.${a})`);
  if (existing?.length) await supabase.from("seating_guest_constraints").delete().in("id", existing.map((r) => r.id));
  const { error } = await supabase.from("seating_guest_constraints").insert({ project_id: ctx.id, guest_a_id: a, guest_b_id: b, type });
  if (error) return { error: "Could not save the rule." };
  refresh(pid);
  return {};
}

export async function deleteConstraint(pid: string, constraintId: string) {
  const { ctx, supabase } = await editable(pid);
  if (!isUuid(constraintId)) return;
  await supabase.from("seating_guest_constraints").delete().eq("project_id", ctx.id).eq("external_id", constraintId);
  refresh(pid);
}
