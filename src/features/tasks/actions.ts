"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { importSchema, tagSchema, taskSchema, type ImportInput } from "./schema";
import { TAG_COLORS } from "./types";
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

export type ImportResult = { error?: string; imported?: number; skipped?: number; warnings?: string[] };

export async function importTasks(projectExternalId: string, input: ImportInput[], skipDuplicates: boolean): Promise<ImportResult> {
  const { ctx, supabase } = await editable(projectExternalId);
  const parsed = importSchema.safeParse(input);
  if (!parsed.success) return { error: "Some rows are invalid. Re-check the file and try again." };
  const rows = parsed.data.map((r) => ({ ...r, sheetRowRef: r.sheetRowRef ? normaliseRowRef(r.sheetRowRef) : null }));
  const warnings: string[] = [];

  // Skip duplicates (same title + due date, case-insensitive) against existing tasks and within the file.
  const key = (t: string, d: string | null) => `${t.trim().toLowerCase()}|${d ?? ""}`;
  const seen = new Set<string>();
  if (skipDuplicates) {
    const { data } = await supabase.from("todo_tasks").select("title, due_date").eq("project_id", ctx.id);
    (data ?? []).forEach((t) => seen.add(key(t.title, t.due_date)));
  }
  const fresh = skipDuplicates
    ? rows.filter((r) => { const k = key(r.title, r.dueDate); if (seen.has(k)) return false; seen.add(k); return true; })
    : rows;
  const skipped = rows.length - fresh.length;
  if (!fresh.length) return { imported: 0, skipped, warnings };

  // Assignees: match by username or display name (case-insensitive).
  const { data: members } = await supabase
    .from("core_project_members")
    .select("user_id, core_profiles!inner(username, display_name)")
    .eq("project_id", ctx.id);
  const byName = new Map<string, number>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (members ?? []).forEach((m: any) => {
    const p = Array.isArray(m.core_profiles) ? m.core_profiles[0] : m.core_profiles;
    [p?.username, p?.display_name].filter(Boolean).forEach((n: string) => byName.set(n.trim().toLowerCase(), m.user_id));
  });
  const unknown = new Set<string>();

  // Tags: create any that are missing, cycling colours.
  const wanted = [...new Set(fresh.flatMap((r) => r.tags))];
  const tagIds = new Map<string, number>();
  if (wanted.length) {
    const { data: existing } = await supabase.from("todo_tags").select("id, name").eq("project_id", ctx.id);
    (existing ?? []).forEach((t) => tagIds.set(t.name.toLowerCase(), t.id));
    const missing = wanted.filter((n) => !tagIds.has(n.toLowerCase()));
    const uniqueMissing = [...new Map(missing.map((n) => [n.toLowerCase(), n])).values()];
    if (uniqueMissing.length) {
      const offset = existing?.length ?? 0;
      const { data: created, error } = await supabase
        .from("todo_tags")
        .insert(uniqueMissing.map((name, i) => ({ project_id: ctx.id, name, color: TAG_COLORS[(offset + i) % TAG_COLORS.length] })))
        .select("id, name");
      if (error) return { error: "Could not create the tags from the file." };
      (created ?? []).forEach((t) => tagIds.set(t.name.toLowerCase(), t.id));
    }
  }

  const records = fresh.map((r) => {
    let assigneeId: number | null = null;
    if (r.assignee) {
      assigneeId = byName.get(r.assignee.toLowerCase()) ?? null;
      if (assigneeId === null) unknown.add(r.assignee);
    }
    return {
      external_id: crypto.randomUUID(),
      project_id: ctx.id,
      title: r.title,
      notes: r.notes,
      due_date: r.dueDate,
      status: r.status,
      assignee_id: assigneeId,
      sheet_row_ref: r.sheetRowRef,
    };
  });
  const { data: inserted, error } = await supabase.from("todo_tasks").insert(records).select("id, external_id");
  if (error || !inserted) return { error: "Could not import the tasks." };

  const idByExt = new Map(inserted.map((t) => [t.external_id, t.id]));
  const links = records.flatMap((rec, i) =>
    [...new Set(fresh[i].tags.map((n) => tagIds.get(n.toLowerCase())).filter((v): v is number => v !== undefined))].map((tag_id) => ({
      project_id: ctx.id, task_id: idByExt.get(rec.external_id)!, tag_id,
    })),
  );
  if (links.length) {
    const { error: linkError } = await supabase.from("todo_task_tags").insert(links);
    if (linkError) {
      await supabase.from("todo_tasks").delete().in("id", inserted.map((t) => t.id));
      return { error: "Could not tag the imported tasks, so nothing was imported." };
    }
  }
  if (unknown.size) warnings.push(`No member matched: ${[...unknown].join(", ")}. Those tasks were left unassigned.`);
  refresh(projectExternalId);
  return { imported: inserted.length, skipped, warnings };
}
