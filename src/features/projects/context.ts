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

export const getCurrentUser = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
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
  const { supabase, profile } = await getCurrentUser();

  const { data: project } = await supabase
    .from("core_projects")
    .select("id, external_id, name, couple_names, wedding_date, venue, time_zone")
    .eq("external_id", projectExternalId)
    .maybeSingle();
  if (!project) notFound();

  const { data: member } = await supabase
    .from("core_project_members")
    .select("role")
    .eq("project_id", project.id)
    .eq("user_id", profile.id)
    .maybeSingle();
  if (!member) notFound();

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
