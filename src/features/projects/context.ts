import "server-only";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { toProjectDTO, type ProjectDTO, type Role } from "./types";

/**
 * Server-only project context. `id` and `profileId` are internal and must
 * never be passed to client components; use `project` (a DTO) for rendering.
 */
export type ProjectContext = {
  id: number;
  profileId: number;
  role: Role;
  canEdit: boolean;
  isOwner: boolean;
  project: ProjectDTO;
};

/** Verified auth user id (JWT `sub`), checked locally via getClaims. */
const getAuthUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) redirect("/login");
  return { supabase, user: { id: claims.sub as string, email: (claims.email as string | undefined) ?? null } };
});

export const getCurrentUser = cache(async () => {
  const { supabase, user } = await getAuthUser();
  const { data: profile } = await supabase
    .from("core_profiles")
    .select("id, external_id, username, display_name, email")
    .eq("auth_user_id", user.id)
    .single();
  if (!profile) redirect("/login?error=profile");
  return { supabase, user, profile };
});

export const getProjectContext = cache(async (projectExternalId: string): Promise<ProjectContext> => {
  if (!z.uuid().safeParse(projectExternalId).success) notFound();
  const { supabase, user } = await getAuthUser();

  // One round trip: the project plus the caller's own membership, run in parallel with the profile lookup.
  const [{ profile }, { data: project }] = await Promise.all([
    getCurrentUser(),
    supabase
      .from("core_projects")
      .select(
        "id, external_id, name, couple_names, wedding_date, venue, time_zone, has_church, church_name, church_address, church_time, kid_rule_enabled, kid_age_limit, kid_seat_weight, budget_total, currency, core_project_members!inner(role, core_profiles!inner(auth_user_id))",
      )
      .eq("external_id", projectExternalId)
      .eq("core_project_members.core_profiles.auth_user_id", user.id)
      .maybeSingle(),
  ]);
  const member = project?.core_project_members?.[0];
  if (!project || !member) notFound();

  const role = member.role as Role;
  return {
    id: project.id,
    profileId: profile.id,
    role,
    canEdit: role !== "viewer",
    isOwner: role === "owner",
    project: toProjectDTO(project),
  };
});
