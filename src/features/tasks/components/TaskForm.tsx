"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { DateField } from "@/components/shared/DateField";
import type { TagDTO, TaskDTO } from "../types";
import type { ActionState } from "@/lib/action-state";
import { TAG_CLASSES } from "@/components/shared/TagChip";
import { FormMessage } from "@/features/auth/components/FormMessage";
import { ui } from "@/lib/ui";
import { SubmitButton } from "@/components/shared/SubmitButton";

export type AssigneeOption = { externalId: string; name: string };
type Action = (state: ActionState, form: FormData) => Promise<ActionState>;

export function TaskForm({
  action, tags, assignees, task, submitLabel, resetOnSuccess, sheetLinked,
}: {
  action: Action; tags: TagDTO[]; assignees: AssigneeOption[]; task?: TaskDTO;
  submitLabel: string; resetOnSuccess?: boolean; sheetLinked: boolean;
}) {
  const [state, formAction] = useActionState(action, undefined);
  const ref = useRef<HTMLFormElement>(null);
  const [resets, setResets] = useState(0); // remounts the date field after a reset
  useEffect(() => {
    if (resetOnSuccess && state?.message) { ref.current?.reset(); setResets((n) => n + 1); }
  }, [state, resetOnSuccess]);
  const selected = new Set(task?.tags.map((t) => t.externalId));
  const id = task?.externalId ?? "new";

  return (
    <form ref={ref} action={formAction} className="grid gap-3 sm:grid-cols-2">
      <div className="sm:col-span-2"><FormMessage state={state} /></div>
      <div className="sm:col-span-2">
        <label className={ui.label} htmlFor={`title-${id}`}>Task</label>
        <input id={`title-${id}`} name="title" required defaultValue={task?.title} placeholder="e.g. Book the photographer" className={ui.input} />
      </div>
      <div>
        <label className={ui.label} htmlFor={`due-${id}`}>Due date</label>
        <DateField key={resets} id={`due-${id}`} name="dueDate" defaultValue={task?.dueDate ?? ""} label="Due date" />
      </div>
      <div>
        <label className={ui.label} htmlFor={`assignee-${id}`}>Assigned to</label>
        <select id={`assignee-${id}`} name="assignee" defaultValue={task?.assignee?.externalId ?? ""} className={ui.input}>
          <option value="">Unassigned</option>
          {assignees.map((a) => <option key={a.externalId} value={a.externalId}>{a.name}</option>)}
        </select>
      </div>
      {task && (
        <div>
          <label className={ui.label} htmlFor={`status-${id}`}>Status</label>
          <select id={`status-${id}`} name="status" defaultValue={task.status} className={ui.input}>
            <option value="todo">To do</option>
            <option value="in_progress">In progress</option>
            <option value="done">Done</option>
          </select>
        </div>
      )}
      <div>
        <label className={ui.label} htmlFor={`row-${id}`}>Sheet row {sheetLinked ? "" : "(link a sheet in Settings)"}</label>
        <input id={`row-${id}`} name="sheetRowRef" defaultValue={task?.sheetRowRef ?? ""} placeholder="e.g. 12 or A12" className={ui.input} />
      </div>
      {tags.length > 0 && (
        <fieldset className="sm:col-span-2">
          <legend className={ui.label}>Tags</legend>
          <div className="flex flex-wrap gap-2">
            {tags.map((t) => (
              <label key={t.externalId} className={`flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-sm has-[:checked]:ring-2 has-[:checked]:ring-accent ${TAG_CLASSES[t.color]}`}>
                <input type="checkbox" name="tags" value={t.externalId} defaultChecked={selected.has(t.externalId)} className="accent-accent" />
                {t.name}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className="sm:col-span-2">
        <label className={ui.label} htmlFor={`notes-${id}`}>Notes</label>
        <textarea id={`notes-${id}`} name="notes" rows={2} defaultValue={task?.notes ?? ""} className={ui.input} />
      </div>
      <div className="sm:col-span-2">
        <SubmitButton className={ui.btn} pendingLabel="Saving…">{submitLabel}</SubmitButton>
      </div>
    </form>
  );
}
