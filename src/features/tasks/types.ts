export type TaskStatus = "todo" | "in_progress" | "done";

export const TAG_COLORS = ["rose", "sage", "gold", "lavender", "sky", "peach", "mint", "stone"] as const;
export type TagColor = (typeof TAG_COLORS)[number];

export type TagDTO = { externalId: string; name: string; color: TagColor };

export type TaskDTO = {
  externalId: string;
  title: string;
  notes: string | null;
  dueDate: string | null;
  status: TaskStatus;
  sheetRowRef: string | null;
  assignee: { externalId: string; name: string } | null;
  tags: TagDTO[];
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

export function toTagDTO(r: Row): TagDTO {
  return {
    externalId: r.external_id,
    name: r.name,
    color: (TAG_COLORS as readonly string[]).includes(r.color) ? r.color : "rose",
  };
}

export function toTaskDTO(r: Row): TaskDTO {
  const a = r.assignee;
  return {
    externalId: r.external_id,
    title: r.title,
    notes: r.notes ?? null,
    dueDate: r.due_date ?? null,
    status: r.status,
    sheetRowRef: r.sheet_row_ref ?? null,
    assignee: a ? { externalId: a.external_id, name: a.display_name || a.username } : null,
    tags: ((r.todo_task_tags ?? []) as Row[])
      .map((tt) => tt.todo_tags)
      .filter(Boolean)
      .map(toTagDTO)
      .sort((x, y) => x.name.localeCompare(y.name)),
  };
}
