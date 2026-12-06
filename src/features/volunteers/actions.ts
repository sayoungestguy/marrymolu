"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { memberSchema, shiftSchema } from "./schema";
import type { ActionState } from "@/lib/action-state";
import { zonedToUtc } from "@/lib/timezone";
import { getCurrentUser, getProjectContext } from "@/features/projects/context";

const isUuid = (v: unknown): v is string => z.uuid().safeParse(v).success;

async function editable(pid: string) {
  const ctx = await getProjectContext(pid);
  if (!ctx.canEdit) throw new Error("View-only access");
  const { supabase } = await getCurrentUser();
  return { ctx, supabase };
}

const refresh = (pid: string) => revalidatePath(`/p/${pid}`, "layout");

function parseMember(form: FormData) {
  return memberSchema.safeParse({ name: form.get("name") ?? "", phone: form.get("phone") ?? "", role: form.get("role") ?? "" });
}

export async function createMember(pid: string, _: ActionState, form: FormData): Promise<ActionState> {
  const { ctx, supabase } = await editable(pid);
  const parsed = parseMember(form);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { error } = await supabase.from("volunteer_members").insert({ project_id: ctx.id, ...parsed.data });
  if (error) return { error: "Could not add the volunteer." };
  refresh(pid);
  return { message: `${parsed.data.name} added.` };
}

export async function updateMember(pid: string, memberId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const { ctx, supabase } = await editable(pid);
  const parsed = parseMember(form);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (!isUuid(memberId)) return { error: "Volunteer not found." };
  const { error } = await supabase.from("volunteer_members").update(parsed.data).eq("project_id", ctx.id).eq("external_id", memberId);
  if (error) return { error: "Could not save the volunteer." };
  refresh(pid);
  return { message: "Saved." };
}

export async function deleteMember(pid: string, memberId: string) {
  const { ctx, supabase } = await editable(pid);
  if (!isUuid(memberId)) return;
  await supabase.from("volunteer_members").delete().eq("project_id", ctx.id).eq("external_id", memberId);
  refresh(pid);
}

async function shiftRow(pid: string, form: FormData) {
  const { ctx, supabase } = await editable(pid);
  const parsed = shiftSchema.safeParse({
    duty: form.get("duty") ?? "", member: form.get("member") ?? "", date: form.get("date") ?? "",
    start: form.get("start") ?? "", end: form.get("end") ?? "", location: form.get("location") ?? "",
  });
  if (!parsed.success) return { ctx, supabase, error: parsed.error.issues[0].message } as const;
  const s = parsed.data;
  let memberId: number | null = null;
  if (s.member) {
    const { data } = await supabase.from("volunteer_members").select("id").eq("project_id", ctx.id).eq("external_id", s.member).maybeSingle();
    if (!data) return { ctx, supabase, error: "Volunteer not found." } as const;
    memberId = data.id;
  }
  const tz = ctx.project.timeZone;
  return {
    ctx, supabase,
    row: {
      duty: s.duty,
      member_id: memberId,
      location: s.location,
      start_at: s.date && s.start ? zonedToUtc(s.date, s.start, tz).toISOString() : null,
      end_at: s.date && s.end ? zonedToUtc(s.date, s.end, tz).toISOString() : null,
    },
  } as const;
}

export async function createShift(pid: string, _: ActionState, form: FormData): Promise<ActionState> {
  const r = await shiftRow(pid, form);
  if ("error" in r) return { error: r.error };
  const { error } = await r.supabase.from("volunteer_shifts").insert({ project_id: r.ctx.id, ...r.row });
  if (error) return { error: "Could not add the duty." };
  refresh(pid);
  return { message: "Duty added." };
}

export async function updateShift(pid: string, shiftId: string, _: ActionState, form: FormData): Promise<ActionState> {
  if (!isUuid(shiftId)) return { error: "Duty not found." };
  const r = await shiftRow(pid, form);
  if ("error" in r) return { error: r.error };
  const { error } = await r.supabase.from("volunteer_shifts").update(r.row).eq("project_id", r.ctx.id).eq("external_id", shiftId);
  if (error) return { error: "Could not save the duty." };
  refresh(pid);
  return { message: "Saved." };
}

export async function deleteShift(pid: string, shiftId: string) {
  const { ctx, supabase } = await editable(pid);
  if (!isUuid(shiftId)) return;
  await supabase.from("volunteer_shifts").delete().eq("project_id", ctx.id).eq("external_id", shiftId);
  refresh(pid);
}

export async function setCheckIn(pid: string, shiftId: string, checkedIn: boolean): Promise<{ error?: string }> {
  const { ctx, supabase } = await editable(pid);
  if (!isUuid(shiftId)) return { error: "Duty not found." };
  const { error } = await supabase
    .from("volunteer_shifts")
    .update({ is_checked_in: checkedIn })
    .eq("project_id", ctx.id)
    .eq("external_id", shiftId);
  if (error) return { error: "Could not update check-in." };
  refresh(pid);
  return {};
}
