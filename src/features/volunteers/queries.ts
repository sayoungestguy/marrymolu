import "server-only";
import { toMemberDTO, toShiftDTO } from "./types";
import { createClient } from "@/lib/supabase/server";

export async function listMembers(projectId: number) {
  const supabase = await createClient();
  const { data } = await supabase.from("volunteer_members").select("external_id, name, phone, role, notes").eq("project_id", projectId).order("name");
  return (data ?? []).map(toMemberDTO);
}

export async function listShifts(projectId: number) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("volunteer_shifts")
    .select(
      "external_id, duty, start_at, end_at, location, assignees:volunteer_shift_members(external_id, is_checked_in, member:volunteer_members(external_id, name, phone, role, notes))",
    )
    .eq("project_id", projectId)
    .order("start_at", { ascending: true, nullsFirst: false });
  return (data ?? []).map(toShiftDTO);
}
