"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { tagSchema, taskSchema } from "./schema";
import type { ActionState } from "@/lib/action-state";
import { getCurrentUser, getProjectContext } from "@/features/projects/context";
import { normaliseRowRef } from "@/features/sheets/link";

const uuidList = (form: FormData, key: string) =>
  form.getAll(key).map(String).filter((v) => z.uuid().safeParse(v).success);

function refresh(pid: string) {
  revalidatePath(`/p/${pid}`, "layout");
}

async function editable(projectExternalId: string) {
  const ctx = await getProjectContext(projectExternalId);
  if (!ctx.canEdit) throw new Error("View-only access");
  const { supabase } = await getCurrentUser();
  return { ctx, supabase };
}

/** Resolve the task/assignee/tag external ids to internal ids within this project. */
async function resolveRefs(
  supabase: Awaited<ReturnType<typeof getCurrentUser>>["supabase"],
  projectId: number,
  assigneeExternalId: string | null,
  tagExternalIds: string[],
) {
  let assigneeId: number | null = null;
  if (assigneeExternalId) {
    const { data } = await supabase
      .from("core_project_members")
      .select("user_id, core_profiles!inner(external_id)")
      .eq("project_id", projectId)
      .eq("core_profiles.external_id", assigneeExternalId)
      .maybeSingle();
    assigneeId = data?.user_id ?? null;
  }
  let tagIds: number[] = [];
  if (tagExternalIds.length) {
    const { data } = await supabase
      .from("todo_tags")
      .select("id")
      .eq("project_id", projectId)
      .in("external_id", tagExternalIds);
    tagIds = (data ?? []).map((t) => t.id);
  }
  return { assigneeId, tagIds };
}

function parseTask(form: FormData) {
  const parsed = taskSchema.safeParse({
    title: form.get("title") ?? "",
    notes: form.get("notes") ?? "",
    dueDate: form.get("dueDate") ?? "",
    status: form.get("status") || undefined,
    assignee: form.get("assignee") ?? "",
    sheetRowRef: form.get("sheetRowRef") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message } as const;
  const ref = parsed.data.sheetRowRef ? normaliseRowRef(parsed.data.sheetRowRef) : null;
  if (parsed.data.sheetRowRef && !ref) return { error: "Sheet row should look like 12 or A12." } as const;
  return { data: { ...parsed.data, sheetRowRef: ref } } as const;
}

export async function createTask(projectExternalId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const { ctx, supabase } = await editable(projectExternalId);
  const parsed = parseTask(form);
  if ("error" in parsed) return { error: parsed.error };
  const t = parsed.data;
  const { assigneeId, tagIds } = await resolveRefs(supabase, ctx.id, t.assignee, uuidList(form, "tags"));

  const externalId = crypto.randomUUID();
  const { error } = await supabase.from("todo_tasks").insert({
    external_id: externalId,
    project_id: ctx.id,
    title: t.title,
    notes: t.notes,
    due_date: t.dueDate,
    status: t.status,
    assignee_id: assigneeId,
    sheet_row_ref: t.sheetRowRef,
  });
  if (error) return { error: "Could not add the task." };

  if (tagIds.length) {
    const { data: task } = await supabase.from("todo_tasks").select("id").eq("external_id", externalId).single();
    if (task) {
      await supabase
        .from("todo_task_tags")
        .insert(tagIds.map((tag_id) => ({ project_id: ctx.id, task_id: task.id, tag_id })));
    }
  }
  refresh(projectExternalId);
  return { message: "Task added." };
}

export async function updateTask(
  projectExternalId: string,
  taskExternalId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { ctx, supabase } = await editable(projectExternalId);
  if (!z.uuid().safeParse(taskExternalId).success) return { error: "Task not found." };
  const parsed = parseTask(form);
  if ("error" in parsed) return { error: parsed.error };
  const t = parsed.data;

  const { data: task } = await supabase
    .from("todo_tasks")
    .select("id")
    .eq("project_id", ctx.id)
    .eq("external_id", taskExternalId)
    .maybeSingle();
  if (!task) return { error: "Task not found." };

  const { assigneeId, tagIds } = await resolveRefs(supabase, ctx.id, t.assignee, uuidList(form, "tags"));
  const { error } = await supabase
    .from("todo_tasks")
    .update({
      title: t.title,
      notes: t.notes,
      due_date: t.dueDate,
      status: t.status,
      assignee_id: assigneeId,
      sheet_row_ref: t.sheetRowRef,
    })
    .eq("id", task.id);
  if (error) return { error: "Could not save the task." };

  await supabase.from("todo_task_tags").delete().eq("task_id", task.id);
  if (tagIds.length) {
    await supabase
      .from("todo_task_tags")
      .insert(tagIds.map((tag_id) => ({ project_id: ctx.id, task_id: task.id, tag_id })));
  }
  refresh(projectExternalId);
  return { message: "Saved." };
}

export async function toggleTaskDone(projectExternalId: string, taskExternalId: string, done: boolean) {
  const { ctx, supabase } = await editable(projectExternalId);
  if (!z.uuid().safeParse(taskExternalId).success) return;
  await supabase
    .from("todo_tasks")
    .update({ status: done ? "done" : "todo" })
    .eq("project_id", ctx.id)
    .eq("external_id", taskExternalId);
  refresh(projectExternalId);
}

export async function deleteTask(projectExternalId: string, taskExternalId: string) {
  const { ctx, supabase } = await editable(projectExternalId);
  if (!z.uuid().safeParse(taskExternalId).success) return;
  await supabase.from("todo_tasks").delete().eq("project_id", ctx.id).eq("external_id", taskExternalId);
  refresh(projectExternalId);
}

export async function createTag(projectExternalId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const { ctx, supabase } = await editable(projectExternalId);
  const parsed = tagSchema.safeParse({ name: form.get("name") ?? "", color: form.get("color") ?? "rose" });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { error } = await supabase
    .from("todo_tags")
    .insert({ project_id: ctx.id, name: parsed.data.name, color: parsed.data.color });
  if (error) return { error: error.code === "23505" ? "That tag already exists." : "Could not add the tag." };
  refresh(projectExternalId);
  return { message: "Tag added." };
}

export async function deleteTag(projectExternalId: string, tagExternalId: string) {
  const { ctx, supabase } = await editable(projectExternalId);
  if (!z.uuid().safeParse(tagExternalId).success) return;
  await supabase.from("todo_tags").delete().eq("project_id", ctx.id).eq("external_id", tagExternalId);
  refresh(projectExternalId);
}
