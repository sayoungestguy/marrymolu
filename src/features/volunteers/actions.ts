"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { importMembersSchema, memberSchema, shiftSchema, type MemberInput } from "./schema";
import { memberKey } from "./import";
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
  return memberSchema.safeParse({
    name: form.get("name") ?? "", phone: form.get("phone") ?? "", role: form.get("role") ?? "", notes: form.get("notes") ?? "",
  });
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
    duty: form.get("duty") ?? "", members: form.getAll("members").map(String).filter(Boolean), date: form.get("date") ?? "",
    start: form.get("start") ?? "", end: form.get("end") ?? "", location: form.get("location") ?? "",
  });
  if (!parsed.success) return { ctx, supabase, error: parsed.error.issues[0].message } as const;
  const s = parsed.data;
  const memberIds: number[] = [];
  if (s.members.length) {
    const { data } = await supabase.from("volunteer_members").select("id").eq("project_id", ctx.id).in("external_id", s.members);
    if (!data || data.length !== s.members.length) return { ctx, supabase, error: "Volunteer not found." } as const;
    memberIds.push(...data.map((m) => m.id as number));
  }
  const tz = ctx.project.timeZone;
  return {
    ctx, supabase, memberIds,
    row: {
      duty: s.duty,
      location: s.location,
      start_at: s.date && s.start ? zonedToUtc(s.date, s.start, tz).toISOString() : null,
      end_at: s.date && s.end ? zonedToUtc(s.date, s.end, tz).toISOString() : null,
    },
  } as const;
}

type Supabase = Awaited<ReturnType<typeof editable>>["supabase"];

/** Make the duty's people exactly `memberIds`, keeping check-ins of people who stay on. */
async function setAssignees(supabase: Supabase, projectId: number, shiftId: number, memberIds: number[]) {
  const { data: current } = await supabase.from("volunteer_shift_members").select("id, member_id").eq("shift_id", shiftId);
  const keep = new Set(memberIds);
  const drop = (current ?? []).filter((a) => !keep.has(a.member_id)).map((a) => a.id);
  const have = new Set((current ?? []).map((a) => a.member_id));
  const add = memberIds.filter((m) => !have.has(m));
  if (drop.length) {
    const { error } = await supabase.from("volunteer_shift_members").delete().in("id", drop);
    if (error) return false;
  }
  if (add.length) {
    const { error } = await supabase.from("volunteer_shift_members").insert(add.map((member_id) => ({ project_id: projectId, shift_id: shiftId, member_id })));
    if (error) return false;
  }
  return true;
}

export async function createShift(pid: string, _: ActionState, form: FormData): Promise<ActionState> {
  const r = await shiftRow(pid, form);
  if ("error" in r) return { error: r.error };
  const { data, error } = await r.supabase.from("volunteer_shifts").insert({ project_id: r.ctx.id, ...r.row }).select("id").single();
  if (error || !data) return { error: "Could not add the duty." };
  if (!(await setAssignees(r.supabase, r.ctx.id, data.id, r.memberIds))) {
    await r.supabase.from("volunteer_shifts").delete().eq("id", data.id);
    return { error: "Could not assign the volunteers." };
  }
  refresh(pid);
  return { message: "Duty added." };
}

export async function updateShift(pid: string, shiftId: string, _: ActionState, form: FormData): Promise<ActionState> {
  if (!isUuid(shiftId)) return { error: "Duty not found." };
  const r = await shiftRow(pid, form);
  if ("error" in r) return { error: r.error };
  const { data, error } = await r.supabase
    .from("volunteer_shifts").update(r.row).eq("project_id", r.ctx.id).eq("external_id", shiftId).select("id").maybeSingle();
  if (error) return { error: "Could not save the duty." };
  if (!data) return { error: "Duty not found." };
  if (!(await setAssignees(r.supabase, r.ctx.id, data.id, r.memberIds))) return { error: "Saved the duty, but couldn't update who's on it." };
  refresh(pid);
  return { message: "Saved." };
}

export async function deleteShift(pid: string, shiftId: string) {
  const { ctx, supabase } = await editable(pid);
  if (!isUuid(shiftId)) return;
  await supabase.from("volunteer_shifts").delete().eq("project_id", ctx.id).eq("external_id", shiftId);
  refresh(pid);
}

/** Check one person in (or out) of one duty. */
export async function setCheckIn(pid: string, assigneeId: string, checkedIn: boolean): Promise<{ error?: string }> {
  const { ctx, supabase } = await editable(pid);
  if (!isUuid(assigneeId)) return { error: "Not found." };
  const { error } = await supabase
    .from("volunteer_shift_members")
    .update({ is_checked_in: checkedIn, checked_in_at: checkedIn ? new Date().toISOString() : null })
    .eq("project_id", ctx.id)
    .eq("external_id", assigneeId);
  if (error) return { error: "Could not update check-in." };
  refresh(pid);
  return {};
}

export type MemberImportResult = { error?: string; imported?: number; skipped?: number };

/** Add many volunteers at once (from the in-app grid or a spreadsheet). Re-validated here; duplicates skipped. */
export async function importMembers(pid: string, input: MemberInput[]): Promise<MemberImportResult> {
  const { ctx, supabase } = await editable(pid);
  const parsed = importMembersSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Some rows are invalid." };
  const { data: existing } = await supabase.from("volunteer_members").select("name, phone").eq("project_id", ctx.id);
  const seen = new Set((existing ?? []).map((m) => memberKey(m)));
  const fresh = parsed.data.filter((m) => {
    const k = memberKey(m);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const skipped = parsed.data.length - fresh.length;
  for (let i = 0; i < fresh.length; i += 100) {
    const { error } = await supabase.from("volunteer_members").insert(fresh.slice(i, i + 100).map((m) => ({ project_id: ctx.id, ...m })));
    if (error) return { error: i ? `Added ${i}, then something went wrong. Try the rest again.` : "Could not add the volunteers.", imported: i, skipped };
  }
  refresh(pid);
  return { imported: fresh.length, skipped };
}
