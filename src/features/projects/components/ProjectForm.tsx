"use client";

import { useActionState } from "react";
import type { ProjectDTO } from "../types";
import type { ActionState } from "@/lib/action-state";
import { FormMessage } from "@/features/auth/components/FormMessage";
import { COMMON_TIME_ZONES } from "@/lib/timezone";
import { ui } from "@/lib/ui";

type Action = (state: ActionState, form: FormData) => Promise<ActionState>;

export function ProjectForm({ action, project, submitLabel }: { action: Action; project?: ProjectDTO; submitLabel: string }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2"><FormMessage state={state} /></div>
      <div className="sm:col-span-2">
        <label className={ui.label} htmlFor="name">Project name</label>
        <input id="name" name="name" required defaultValue={project?.name} placeholder="Our wedding" className={ui.input} />
      </div>
      <div>
        <label className={ui.label} htmlFor="coupleNames">Couple</label>
        <input id="coupleNames" name="coupleNames" defaultValue={project?.coupleNames ?? ""} placeholder="Alex & Sam" className={ui.input} />
      </div>
      <div>
        <label className={ui.label} htmlFor="weddingDate">Wedding date</label>
        <input id="weddingDate" name="weddingDate" type="date" defaultValue={project?.weddingDate ?? ""} className={ui.input} />
      </div>
      <div>
        <label className={ui.label} htmlFor="venue">Venue</label>
        <input id="venue" name="venue" defaultValue={project?.venue ?? ""} className={ui.input} />
      </div>
      <div>
        <label className={ui.label} htmlFor="timeZone">Time zone</label>
        <select id="timeZone" name="timeZone" defaultValue={project?.timeZone ?? "Asia/Singapore"} className={ui.input}>
          {[...new Set([project?.timeZone ?? "Asia/Singapore", ...COMMON_TIME_ZONES])].map((tz) => (
            <option key={tz} value={tz}>{tz.replace(/_/g, " ")}</option>
          ))}
        </select>
      </div>
      <div className="sm:col-span-2">
        <button disabled={pending} className={ui.btn}>{pending ? "Saving…" : submitLabel}</button>
      </div>
    </form>
  );
}
