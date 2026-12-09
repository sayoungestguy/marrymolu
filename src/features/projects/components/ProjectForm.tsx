"use client";

import { DateField } from "@/components/shared/DateField";
import { HelpTip } from "@/components/shared/HelpTip";
import { Baby, Church } from "lucide-react";
import { useActionState, useState } from "react";
import type { ProjectDTO } from "../types";
import type { ActionState } from "@/lib/action-state";
import { FormMessage } from "@/features/auth/components/FormMessage";
import { COMMON_TIME_ZONES } from "@/lib/timezone";
import { ui } from "@/lib/ui";
import { SubmitButton } from "@/components/shared/SubmitButton";

type Action = (state: ActionState, form: FormData) => Promise<ActionState>;

export function ProjectForm({ action, project, submitLabel }: { action: Action; project?: ProjectDTO; submitLabel: string }) {
  const [state, formAction] = useActionState(action, undefined);
  const [hasChurch, setHasChurch] = useState(Boolean(project?.church));
  const [kidRule, setKidRule] = useState(Boolean(project?.kidRule));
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
        <DateField id="weddingDate" name="weddingDate" defaultValue={project?.weddingDate ?? ""} label="Wedding date" />
      </div>
      <div>
        <label className={ui.label} htmlFor="venue">Banquet venue</label>
        <input id="venue" name="venue" defaultValue={project?.venue ?? ""} placeholder="e.g. Sky Ballroom, Marina Hotel" className={ui.input} />
      </div>
      <div>
        <label className={ui.label} htmlFor="timeZone">Time zone</label>
        <select id="timeZone" name="timeZone" defaultValue={project?.timeZone ?? "Asia/Singapore"} className={ui.input}>
          {[...new Set([project?.timeZone ?? "Asia/Singapore", ...COMMON_TIME_ZONES])].map((tz) => (
            <option key={tz} value={tz}>{tz.replace(/_/g, " ")}</option>
          ))}
        </select>
      </div>
      <fieldset className="rounded-xl border border-line p-4 sm:col-span-2">
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input type="checkbox" name="hasChurch" checked={hasChurch} onChange={(e) => setHasChurch(e.target.checked)} className="h-5 w-5 shrink-0 accent-primary" />
          <Church className="h-5 w-5 shrink-0 text-primary dark:text-foreground" />
          <span>
            <span className="font-bold">Church ceremony</span>
            <span className="block text-sm text-muted">Add a church service before the banquet. Guests can then be invited to the church, the banquet or both.</span>
          </span>
          <HelpTip topic="church" className="ml-auto self-start" />
        </label>
        {hasChurch && (
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={ui.label} htmlFor="churchName">Church</label>
              <input id="churchName" name="churchName" required defaultValue={project?.church?.name ?? ""} placeholder="e.g. St Andrew's Cathedral" className={ui.input} />
            </div>
            <div>
              <label className={ui.label} htmlFor="churchAddress">Address</label>
              <input id="churchAddress" name="churchAddress" defaultValue={project?.church?.address ?? ""} className={ui.input} />
            </div>
            <div>
              <label className={ui.label} htmlFor="churchTime">Service starts</label>
              <input id="churchTime" name="churchTime" type="time" defaultValue={project?.church?.time ?? ""} className={ui.input} />
            </div>
          </div>
        )}
      </fieldset>
      <fieldset className="rounded-xl border border-line p-4 sm:col-span-2">
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input type="checkbox" name="kidRuleEnabled" checked={kidRule} onChange={(e) => setKidRule(e.target.checked)} className="h-5 w-5 shrink-0 accent-primary" />
          <Baby className="h-5 w-5 shrink-0 text-primary dark:text-foreground" />
          <span>
            <span className="font-bold">Kid rule</span>
            <span className="block text-sm text-muted">Use your hotel&rsquo;s rule for young children. Many don&rsquo;t count them as a full seat at the table.</span>
          </span>
          <HelpTip topic="kidRule" className="ml-auto self-start" />
        </label>
        {kidRule && (
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div>
              <label className={ui.label} htmlFor="kidAgeLimit">Children under (years)</label>
              <input id="kidAgeLimit" name="kidAgeLimit" type="number" inputMode="numeric" min={1} max={17} required defaultValue={project?.kidRule?.ageLimit ?? 6} className={ui.input} />
            </div>
            <div>
              <label className={ui.label} htmlFor="kidSeatWeight">At the table they count as</label>
              <select id="kidSeatWeight" name="kidSeatWeight" defaultValue={String(project?.kidRule?.seatWeight ?? 0)} className={ui.input}>
                <option value="0">No seat (lap or baby chair)</option>
                <option value="0.5">Half a seat</option>
                <option value="1">A full seat</option>
              </select>
            </div>
          </div>
        )}
      </fieldset>
      <div className="sm:col-span-2">
        <SubmitButton className={ui.btn} pendingLabel="Saving…">{submitLabel}</SubmitButton>
      </div>
    </form>
  );
}
