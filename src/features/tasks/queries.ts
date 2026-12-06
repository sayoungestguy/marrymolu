import "server-only";
import { toTagDTO, toTaskDTO } from "./types";
import { createClient } from "@/lib/supabase/server";

const TASK_SELECT =
  "external_id, title, notes, due_date, status, sheet_row_ref, sort_order, assignee:core_profiles(external_id, username, display_name), todo_task_tags(todo_tags(external_id, name, color))";

export async function listTasks(projectId: number) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("todo_tasks")
    .select(TASK_SELECT)
    .eq("project_id", projectId)
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("sort_order")
    .order("created_at");
  return (data ?? []).map(toTaskDTO);
}

export async function listTags(projectId: number) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("todo_tags")
    .select("external_id, name, color")
    .eq("project_id", projectId)
    .order("name");
  return (data ?? []).map(toTagDTO);
}
