"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { FLOORPLAN_BUCKET, isValidFloorplanPath, missingNumberedTables } from "./floorplan";
import { bulkChildSchema, bulkDeleteSchema, bulkEventsSchema, bulkPrioritySchema, floorplanSchema, guestSchema, importGuestSchema, numberedTablesSchema, pairsSchema, positionsSchema, tableSchema, type ImportGuestInput } from "./schema";
import { seatWeight } from "./headcount";
import { guestKey, nameKey } from "./import";
import { eventFlags, type ConstraintType, type GuestEvents } from "./types";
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
    events: form.get("events") || undefined,
    plusOneOf: form.get("plusOneOf") ?? "",
    churchPriority: form.get("churchPriority") ?? "",
    banquetPriority: form.get("banquetPriority") ?? "",
    isYoungChild: form.get("isYoungChild"),
  });
}

/** Priority only applies to events the guest is invited to. */
const extraCols = (g: { events: GuestEvents; churchPriority: string | null; banquetPriority: string | null; isYoungChild: boolean }) => ({
  church_priority: g.events === "banquet" ? null : g.churchPriority,
  banquet_priority: g.events === "church" ? null : g.banquetPriority,
  is_young_child: g.isYoungChild,
});

export async function createGuest(pid: string, _: ActionState, form: FormData): Promise<ActionState> {
  const { ctx, supabase } = await editable(pid);
  const parsed = parseGuest(form);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const g = parsed.data;
  const plus = g.plusOneOf ? (await resolveIds(supabase, "seating_guests", ctx.id, [g.plusOneOf])).get(g.plusOneOf) : null;
  const { error } = await supabase.from("seating_guests").insert({
    project_id: ctx.id, name: g.name, side: g.side, relationship: g.relationship, group_label: g.groupLabel,
    dietary: g.dietary, rsvp_status: g.rsvp, plus_one_of: plus ?? null, ...eventFlags(g.events), ...extraCols(g),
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
      rsvp_status: g.rsvp, plus_one_of: g.plusOneOf ? (ids.get(g.plusOneOf) ?? null) : null, ...eventFlags(g.events), ...extraCols(g),
    })
    .eq("id", ids.get(guestId)!);
  if (error) return { error: "Could not save the guest." };
  // Declined and church-only guests give up their seat.
  if (g.rsvp === "declined" || g.events === "church") await supabase.from("seating_assignments").delete().eq("guest_id", ids.get(guestId)!);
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

export type GuestImportResult = { error?: string; imported?: number; skipped?: number; seated?: number; tablesCreated?: number; warnings?: string[] };

/** Bulk-import guests from a parsed spreadsheet: creates missing tables, seats guests, links plus-ones by name. */
export async function importGuests(pid: string, input: ImportGuestInput[], skipDuplicates: boolean): Promise<GuestImportResult> {
  const { ctx, supabase } = await editable(pid);
  const parsed = importGuestSchema.safeParse(input);
  if (!parsed.success) return { error: "Some rows are invalid. Re-check the file and try again." };
  const warnings: string[] = [];

  const [{ data: existingGuests }, { data: existingTables }, { data: seatedRows }] = await Promise.all([
    supabase.from("seating_guests").select("id, name, side, relationship").eq("project_id", ctx.id),
    supabase.from("seating_tables").select("id, name, capacity").eq("project_id", ctx.id),
    supabase.from("seating_assignments").select("table_id").eq("project_id", ctx.id),
  ]);
  const guestIdByName = new Map((existingGuests ?? []).map((g) => [nameKey(g.name), g.id as number]));
  const existingKeys = new Set((existingGuests ?? []).map((g) => guestKey(g)));
  const fresh = parsed.data.filter((r) => !(skipDuplicates && existingKeys.has(guestKey(r))));
  const skipped = parsed.data.length - fresh.length;
  if (!fresh.length) return { imported: 0, skipped, seated: 0, tablesCreated: 0, warnings };

  // Tables: reuse by name, create the rest (capacity 10).
  const tableByName = new Map((existingTables ?? []).map((t) => [nameKey(t.name), { id: t.id as number, capacity: t.capacity as number }]));
  const used = new Map<number, number>();
  (seatedRows ?? []).forEach((a) => used.set(a.table_id, (used.get(a.table_id) ?? 0) + 1));
  const missingTables = [...new Map(fresh.filter((r) => r.table && !tableByName.has(nameKey(r.table))).map((r) => [nameKey(r.table!), r.table!])).values()];
  let createdTableIds: number[] = [];
  if (missingTables.length) {
    const { data, error } = await supabase
      .from("seating_tables")
      .insert(missingTables.map((name) => ({ project_id: ctx.id, name, capacity: 10 })))
      .select("id, name, capacity");
    if (error || !data) return { error: "Could not create the tables from the file." };
    createdTableIds = data.map((t) => t.id);
    data.forEach((t) => tableByName.set(nameKey(t.name), { id: t.id, capacity: t.capacity }));
  }

  const rollback = async (guestIds: number[]) => {
    if (guestIds.length) await supabase.from("seating_guests").delete().in("id", guestIds);
    if (createdTableIds.length) await supabase.from("seating_tables").delete().in("id", createdTableIds);
  };

  const { data: inserted, error } = await supabase
    .from("seating_guests")
    .insert(fresh.map((r) => ({
      project_id: ctx.id, name: r.name, side: r.side, relationship: r.relationship, group_label: r.groupLabel,
      dietary: r.dietary, rsvp_status: r.rsvp, ...eventFlags(r.events), ...extraCols(r),
    })))
    .select("id, name");
  if (error || !inserted || inserted.length !== fresh.length) {
    await rollback((inserted ?? []).map((g) => g.id));
    return { error: "Could not import the guests." };
  }
  const newIds = inserted.map((g) => g.id as number);
  // Rows come back in insert order; map by position so duplicate names (when not skipping) stay distinct.
  fresh.forEach((r, i) => guestIdByName.set(nameKey(r.name), newIds[i]));

  // Seat guests where their table has room.
  const full = new Set<string>();
  const assignments: { project_id: number; guest_id: number; table_id: number }[] = [];
  fresh.forEach((r, i) => {
    if (!r.table || r.rsvp === "declined" || r.events === "church") return;
    const t = tableByName.get(nameKey(r.table))!;
    const n = used.get(t.id) ?? 0;
    const w = seatWeight(r, ctx.project.kidRule);
    if (n + w > t.capacity) { full.add(r.table); return; }
    used.set(t.id, n + w);
    assignments.push({ project_id: ctx.id, guest_id: newIds[i], table_id: t.id });
  });
  if (assignments.length) {
    const { error: seatError } = await supabase.from("seating_assignments").insert(assignments);
    if (seatError) { await rollback(newIds); return { error: "Could not seat the imported guests, so nothing was imported." }; }
  }
  if (full.size) warnings.push(`Full, so some guests were left unseated: ${[...full].join(", ")}.`);

  // Plus-ones by name (in the file or already in the list).
  const unmatched = new Set<string>();
  const links = fresh.flatMap((r, i) => {
    if (!r.plusOneOf) return [];
    const partner = guestIdByName.get(nameKey(r.plusOneOf));
    if (!partner || partner === newIds[i]) { unmatched.add(r.plusOneOf); return []; }
    return [{ id: newIds[i], partner }];
  });
  for (let i = 0; i < links.length; i += 20) {
    await Promise.all(links.slice(i, i + 20).map((l) => supabase.from("seating_guests").update({ plus_one_of: l.partner }).eq("id", l.id)));
  }
  if (unmatched.size) warnings.push(`No guest named ${[...unmatched].map((n) => `"${n}"`).join(", ")}, so those plus-ones weren't linked.`);

  refresh(pid);
  return { imported: newIds.length, skipped, seated: assignments.length, tablesCreated: createdTableIds.length, warnings };
}

/** Save an uploaded floor plan (file already in storage); replaces and deletes any previous plan. */
export async function recordFloorplan(pid: string, input: { path: string; width: number; height: number }): Promise<{ error?: string }> {
  const { ctx, supabase } = await editable(pid);
  const parsed = floorplanSchema.safeParse(input);
  if (!parsed.success || !isValidFloorplanPath(parsed.data.path, pid)) return { error: "Invalid floor plan." };
  const { path, width, height } = parsed.data;
  const { data: old } = await supabase.from("seating_floorplans").select("storage_path").eq("project_id", ctx.id).maybeSingle();
  const { error } = await supabase
    .from("seating_floorplans")
    .upsert({ project_id: ctx.id, storage_path: path, width, height }, { onConflict: "project_id" });
  if (error) {
    await supabase.storage.from(FLOORPLAN_BUCKET).remove([path]);
    return { error: "Could not save the floor plan." };
  }
  if (old?.storage_path && old.storage_path !== path) await supabase.storage.from(FLOORPLAN_BUCKET).remove([old.storage_path]);
  refresh(pid);
  return {};
}

/** Remove the plan and clear every table pin. */
export async function deleteFloorplan(pid: string): Promise<{ error?: string }> {
  const { ctx, supabase } = await editable(pid);
  const { data: old } = await supabase.from("seating_floorplans").select("storage_path").eq("project_id", ctx.id).maybeSingle();
  if (!old) return {};
  const { error } = await supabase.from("seating_floorplans").delete().eq("project_id", ctx.id);
  if (error) return { error: "Could not remove the floor plan." };
  await supabase.storage.from(FLOORPLAN_BUCKET).remove([old.storage_path]);
  await supabase.from("seating_tables").update({ is_placed: false, pos_x: 0, pos_y: 0 }).eq("project_id", ctx.id);
  refresh(pid);
  return {};
}

/** Place (or clear) table pins on the plan. */
export async function setTablePositions(
  pid: string,
  input: ({ tableId: string; x: number; y: number } | { tableId: string; clear: true })[],
): Promise<{ error?: string }> {
  const { ctx, supabase } = await editable(pid);
  const parsed = positionsSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid table position." };
  const results = await Promise.all(
    parsed.data.map((p) =>
      supabase
        .from("seating_tables")
        .update("clear" in p ? { is_placed: false, pos_x: 0, pos_y: 0 } : { is_placed: true, pos_x: p.x, pos_y: p.y })
        .eq("project_id", ctx.id)
        .eq("external_id", p.tableId),
    ),
  );
  if (results.some((r) => r.error)) return { error: "Could not save the table position." };
  refresh(pid);
  return {};
}

/** Create "Table 1".."Table n" that don't exist yet. */
export async function createNumberedTables(pid: string, _: ActionState, form: FormData): Promise<ActionState> {
  const { ctx, supabase } = await editable(pid);
  const parsed = numberedTablesSchema.safeParse({
    count: form.get("count"), capacity: form.get("capacity"), start: form.get("start") || undefined, shape: form.get("shape") || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { data: existing } = await supabase.from("seating_tables").select("name").eq("project_id", ctx.id);
  const names = missingNumberedTables((existing ?? []).map((t) => t.name), parsed.data.count, parsed.data.start);
  if (!names.length) return { message: "Those tables already exist." };
  const { error } = await supabase
    .from("seating_tables")
    .insert(names.map((name) => ({ project_id: ctx.id, name, capacity: parsed.data.capacity, shape: parsed.data.shape })));
  if (error) return { error: "Could not create the tables." };
  refresh(pid);
  return { message: `Added ${names.length} table${names.length === 1 ? "" : "s"}.` };
}

/** Set church/banquet for many guests at once. Guests no longer at the banquet lose their seat. */
export async function setGuestEvents(pid: string, guestIds: string[], events: GuestEvents): Promise<{ error?: string }> {
  const { ctx, supabase } = await editable(pid);
  const parsed = bulkEventsSchema.safeParse({ guestIds, events });
  if (!parsed.success) return { error: "Invalid selection." };
  const ids = [...(await resolveIds(supabase, "seating_guests", ctx.id, parsed.data.guestIds)).values()];
  if (!ids.length) return { error: "Guests not found." };
  for (let i = 0; i < ids.length; i += 200) {
    const { error } = await supabase.from("seating_guests").update(eventFlags(parsed.data.events)).in("id", ids.slice(i, i + 200));
    if (error) return { error: "Could not update the guests." };
    if (parsed.data.events === "church") await supabase.from("seating_assignments").delete().in("guest_id", ids.slice(i, i + 200));
  }
  refresh(pid);
  return {};
}

/** Delete many guests at once. Their seats and keep-together/apart rules go with them (on delete cascade). */
export async function deleteGuests(pid: string, guestIds: string[]): Promise<{ error?: string; deleted?: number }> {
  const { ctx, supabase } = await editable(pid);
  const parsed = bulkDeleteSchema.safeParse(guestIds);
  if (!parsed.success) return { error: "Invalid selection." };
  const ids = [...(await resolveIds(supabase, "seating_guests", ctx.id, parsed.data)).values()];
  let deleted = 0;
  for (let i = 0; i < ids.length; i += 200) {
    const chunk = ids.slice(i, i + 200);
    const { error } = await supabase.from("seating_guests").delete().eq("project_id", ctx.id).in("id", chunk);
    if (error) {
      if (deleted) refresh(pid);
      return { error: deleted ? `Deleted ${deleted}, but the rest couldn't be removed. Try again.` : "Could not delete the guests." };
    }
    deleted += chunk.length;
  }
  refresh(pid);
  return { deleted };
}

/** Set church or banquet priority for many guests. */
export async function setGuestPriority(pid: string, guestIds: string[], event: "church" | "banquet", priority: string | null): Promise<{ error?: string }> {
  const { ctx, supabase } = await editable(pid);
  const parsed = bulkPrioritySchema.safeParse({ guestIds, event, priority });
  if (!parsed.success) return { error: "Invalid selection." };
  const ids = [...(await resolveIds(supabase, "seating_guests", ctx.id, parsed.data.guestIds)).values()];
  if (!ids.length) return { error: "Guests not found." };
  const col = parsed.data.event === "church" ? "church_priority" : "banquet_priority";
  const invited = parsed.data.event === "church" ? "attends_church" : "attends_banquet";
  for (let i = 0; i < ids.length; i += 200) {
    // Only guests invited to that event get a priority for it.
    const { error } = await supabase.from("seating_guests").update({ [col]: parsed.data.priority }).in("id", ids.slice(i, i + 200)).eq(invited, true);
    if (error) return { error: "Could not update the guests." };
  }
  refresh(pid);
  return {};
}

/** Mark or unmark many guests as young children (kid rule). */
export async function setYoungChild(pid: string, guestIds: string[], isYoungChild: boolean): Promise<{ error?: string }> {
  const { ctx, supabase } = await editable(pid);
  const parsed = bulkChildSchema.safeParse({ guestIds, isYoungChild });
  if (!parsed.success) return { error: "Invalid selection." };
  const ids = [...(await resolveIds(supabase, "seating_guests", ctx.id, parsed.data.guestIds)).values()];
  if (!ids.length) return { error: "Guests not found." };
  for (let i = 0; i < ids.length; i += 200) {
    const { error } = await supabase.from("seating_guests").update({ is_young_child: parsed.data.isYoungChild }).in("id", ids.slice(i, i + 200));
    if (error) return { error: "Could not update the guests." };
  }
  refresh(pid);
  return {};
}
