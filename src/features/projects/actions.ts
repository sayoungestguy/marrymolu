"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentUser, getProjectContext } from "./context";
import { inviteSchema, projectSchema, roleSchema } from "./schema";
import type { ActionState } from "@/lib/action-state";

const kidColumns = (p: { kidRuleEnabled: boolean; kidAgeLimit: number | null; kidSeatWeight: number }) => ({
  kid_rule_enabled: p.kidRuleEnabled,
  kid_age_limit: p.kidRuleEnabled ? p.kidAgeLimit : null,
  kid_seat_weight: p.kidSeatWeight,
});

export async function createProject(_: ActionState, form: FormData): Promise<ActionState> {
  const parsed = projectSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { supabase } = await getCurrentUser();
  // external_id generated here so we don't need RETURNING (RLS select runs before the owner trigger).
  const externalId = crypto.randomUUID();
  const { error } = await supabase.from("core_projects").insert({
    external_id: externalId,
    name: parsed.data.name,
    couple_names: parsed.data.coupleNames,
    wedding_date: parsed.data.weddingDate,
    venue: parsed.data.venue,
    time_zone: parsed.data.timeZone,
    has_church: parsed.data.hasChurch,
    church_name: parsed.data.hasChurch ? parsed.data.churchName : null,
    church_address: parsed.data.hasChurch ? parsed.data.churchAddress : null,
    church_time: parsed.data.hasChurch ? parsed.data.churchTime : null,
    ...kidColumns(parsed.data),
  });
  if (error) return { error: "Could not create the project." };
  redirect(`/p/${externalId}/dashboard`);
}

export async function updateProject(projectExternalId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const ctx = await getProjectContext(projectExternalId);
  if (!ctx.canEdit) return { error: "You have view-only access." };
  const parsed = projectSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { supabase } = await getCurrentUser();
  const { error } = await supabase
    .from("core_projects")
    .update({
      name: parsed.data.name,
      couple_names: parsed.data.coupleNames,
      wedding_date: parsed.data.weddingDate,
      venue: parsed.data.venue,
      time_zone: parsed.data.timeZone,
      has_church: parsed.data.hasChurch,
      church_name: parsed.data.hasChurch ? parsed.data.churchName : null,
      church_address: parsed.data.hasChurch ? parsed.data.churchAddress : null,
      church_time: parsed.data.hasChurch ? parsed.data.churchTime : null,
      ...kidColumns(parsed.data),
    })
    .eq("id", ctx.id);
  if (error) return { error: "Could not save changes." };
  revalidatePath(`/p/${projectExternalId}`, "layout");
  return { message: "Saved." };
}

export async function deleteProject(projectExternalId: string) {
  const ctx = await getProjectContext(projectExternalId);
  if (!ctx.isOwner) return;
  const { supabase } = await getCurrentUser();
  await supabase.from("core_projects").delete().eq("id", ctx.id);
  redirect("/projects");
}

export async function createInvite(projectExternalId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const ctx = await getProjectContext(projectExternalId);
  if (!ctx.isOwner) return { error: "Only owners can invite people." };
  const parsed = inviteSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { supabase } = await getCurrentUser();
  const { error } = await supabase
    .from("core_project_invites")
    .insert({ project_id: ctx.id, email: parsed.data.email.toLowerCase(), role: parsed.data.role });
  if (error) return { error: "Could not create the invite." };
  revalidatePath(`/p/${projectExternalId}/settings`);
  return { message: "Invite created. Copy the link below and send it." };
}

export async function revokeInvite(projectExternalId: string, inviteExternalId: string) {
  const ctx = await getProjectContext(projectExternalId);
  if (!ctx.isOwner || !z.uuid().safeParse(inviteExternalId).success) return;
  const { supabase } = await getCurrentUser();
  await supabase.from("core_project_invites").delete().eq("project_id", ctx.id).eq("external_id", inviteExternalId);
  revalidatePath(`/p/${projectExternalId}/settings`);
}

export async function changeMemberRole(projectExternalId: string, memberExternalId: string, form: FormData) {
  const ctx = await getProjectContext(projectExternalId);
  const role = roleSchema.safeParse(form.get("role"));
  if (!ctx.isOwner || !role.success || !z.uuid().safeParse(memberExternalId).success) return;
  const { supabase } = await getCurrentUser();
  await supabase
    .from("core_project_members")
    .update({ role: role.data })
    .eq("project_id", ctx.id)
    .eq("external_id", memberExternalId)
    .neq("user_id", ctx.profileId); // owners can't change their own role
  revalidatePath(`/p/${projectExternalId}/settings`);
}

export async function removeMember(projectExternalId: string, memberExternalId: string) {
  const ctx = await getProjectContext(projectExternalId);
  if (!ctx.isOwner || !z.uuid().safeParse(memberExternalId).success) return;
  const { supabase } = await getCurrentUser();
  await supabase
    .from("core_project_members")
    .delete()
    .eq("project_id", ctx.id)
    .eq("external_id", memberExternalId)
    .neq("user_id", ctx.profileId);
  revalidatePath(`/p/${projectExternalId}/settings`);
}

export async function acceptInvite(token: string) {
  if (!z.uuid().safeParse(token).success) redirect("/projects?error=invite");
  const { supabase } = await getCurrentUser();
  const { data, error } = await supabase.rpc("core_accept_invite", { p_token: token });
  if (error || !data) redirect("/projects?error=invite");
  redirect(`/p/${data}/dashboard`);
}
