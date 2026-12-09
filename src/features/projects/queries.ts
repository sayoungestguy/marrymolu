import "server-only";
import { getCurrentUser } from "./context";
import { toInviteDTO, toMemberDTO, toProjectDTO, type ProjectDTO, type Role } from "./types";
import { createClient } from "@/lib/supabase/server";

export async function listMyProjects(): Promise<(ProjectDTO & { role: Role })[]> {
  const { supabase, profile } = await getCurrentUser();
  const { data } = await supabase
    .from("core_project_members")
    .select("role, core_projects!inner(external_id, name, couple_names, wedding_date, venue, time_zone, has_church, church_name, church_address, church_time, kid_rule_enabled, kid_age_limit, kid_seat_weight, budget_total, currency)")
    .eq("user_id", profile.id)
    .order("created_at", { ascending: false });
  return (data ?? []).map((r) => ({ ...toProjectDTO(r.core_projects as never), role: r.role as Role }));
}

export async function listMembers(projectId: number) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("core_project_members")
    .select("external_id, role, core_profiles(external_id, username, display_name, email)")
    .eq("project_id", projectId)
    .order("created_at");
  return (data ?? []).map(toMemberDTO);
}

export async function listInvites(projectId: number) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("core_project_invites")
    .select("external_id, email, role, token, expires_at, accepted_at")
    .eq("project_id", projectId)
    .is("accepted_at", null)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false });
  return (data ?? []).map(toInviteDTO);
}
