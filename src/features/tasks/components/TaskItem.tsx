"use client";

import { ExternalLink, Pencil, Trash2, UserRound } from "lucide-react";
import { useState, useTransition } from "react";
import { deleteTask, toggleTaskDone, updateTask } from "../actions";
import type { TagDTO, TaskDTO } from "../types";
import { TaskForm, type AssigneeOption } from "./TaskForm";
import { TagChip } from "@/components/shared/TagChip";
import { formatDate } from "@/lib/dates";
import { ui } from "@/lib/ui";

export function TaskItem({
  projectExternalId, task, tags, assignees, canEdit, sheetUrl, today,
}: {
  projectExternalId: string; task: TaskDTO; tags: TagDTO[]; assignees: AssigneeOption[];
  canEdit: boolean; sheetUrl: string | null; today: string;
}) {
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();
  const done = task.status === "done";
  const overdue = !done && task.dueDate !== null && task.dueDate < today;

  return (
    <li className={`py-3 ${pending ? "opacity-60" : ""}`}>
      <div className="flex items-start gap-3">
        <input
          type="checkbox"
          aria-label={`Mark "${task.title}" ${done ? "not done" : "done"}`}
          checked={done}
          disabled={!canEdit || pending}
          onChange={(e) => start(() => toggleTaskDone(projectExternalId, task.externalId, e.target.checked))}
          className="mt-1 h-5 w-5 shrink-0 accent-secondary"
        />
        <div className="min-w-0 flex-1">
          <p className={done ? "text-muted line-through" : ""}>
            {task.title}
            {task.status === "in_progress" && <span className="ml-2 rounded-full bg-accent/25 px-2 py-0.5 text-xs">In progress</span>}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
            {task.dueDate && <span className={overdue ? "font-medium text-danger" : ""}>{formatDate(task.dueDate)}</span>}
            {task.assignee && <span className="inline-flex items-center gap-1"><UserRound className="h-3.5 w-3.5" />{task.assignee.name}</span>}
            {task.tags.map((g) => <TagChip key={g.externalId} name={g.name} color={g.color} />)}
            {sheetUrl && (
              <a href={sheetUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary">
                <ExternalLink className="h-3.5 w-3.5" />Sheet {task.sheetRowRef}
              </a>
            )}
          </div>
          {task.notes && !editing && <p className="mt-1 whitespace-pre-line text-sm">{task.notes}</p>}
        </div>
        {canEdit && (
          <div className="flex shrink-0">
            <button onClick={() => setEditing((v) => !v)} aria-label="Edit task" className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-black/5">
              <Pencil className="h-4 w-4" />
            </button>
            <button
              aria-label="Delete task"
              onClick={() => confirm(`Delete "${task.title}"?`) && start(() => deleteTask(projectExternalId, task.externalId))}
              className="flex h-11 w-11 items-center justify-center rounded-xl text-danger hover:bg-danger/10"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
      {editing && (
        <div className={`${ui.card} mt-3 bg-background`}>
          <TaskForm
            action={updateTask.bind(null, projectExternalId, task.externalId)}
            tags={tags}
            assignees={assignees}
            task={task}
            submitLabel="Save task"
            sheetLinked={sheetUrl !== null || !!task.sheetRowRef}
          />
        </div>
      )}
    </li>
  );
}
