"use client";

import { Trash2 } from "lucide-react";
import { useActionState, useEffect, useTransition } from "react";
import { createMember, createShift, deleteMember, deleteShift, updateMember, updateShift } from "../actions";
import type { MemberDTO, ShiftDTO } from "../types";
import { Modal } from "@/components/shared/Modal";
import { FormMessage } from "@/features/auth/components/FormMessage";
import { utcToZoned } from "@/lib/timezone";
import { ui } from "@/lib/ui";
import { SubmitButton } from "@/components/shared/SubmitButton";

function useCloseOnSuccess(state: { message?: string } | undefined, onClose: () => void) {
  useEffect(() => {
    if (state?.message) onClose();
  }, [state, onClose]);
}

export function ShiftDialog({
  pid, shift, members, tz, defaultDate, onClose,
}: { pid: string; shift?: ShiftDTO; members: MemberDTO[]; tz: string; defaultDate: string | null; onClose: () => void }) {
  const action = shift ? updateShift.bind(null, pid, shift.externalId) : createShift.bind(null, pid);
  const [state, formAction] = useActionState(action, undefined);
  const [busy, start] = useTransition();
  useCloseOnSuccess(state, onClose);
  const s = shift?.startAt ? utcToZoned(shift.startAt, tz) : null;
  const e = shift?.endAt ? utcToZoned(shift.endAt, tz) : null;

  return (
    <Modal title={shift ? "Edit duty" : "Add duty"} onClose={onClose}>
      <form action={formAction} className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2"><FormMessage state={state} /></div>
        <label className="sm:col-span-2"><span className={ui.label}>Duty</span>
          <input name="duty" required autoFocus defaultValue={shift?.duty} placeholder="e.g. Reception desk, Usher, Car park marshal" className={ui.input} /></label>
        <label className="sm:col-span-2"><span className={ui.label}>Volunteer</span>
          <select name="member" defaultValue={shift?.member?.externalId ?? ""} className={ui.input}>
            <option value="">Unassigned</option>
            {members.map((m) => <option key={m.externalId} value={m.externalId}>{m.name}{m.role ? ` · ${m.role}` : ""}</option>)}
          </select></label>
        <label className="sm:col-span-2"><span className={ui.label}>Date</span>
          <input name="date" type="date" defaultValue={s?.date ?? defaultDate ?? ""} className={ui.input} /></label>
        <label><span className={ui.label}>Start</span><input name="start" type="time" defaultValue={s?.time ?? ""} className={ui.input} /></label>
        <label><span className={ui.label}>End (optional)</span><input name="end" type="time" defaultValue={e?.time ?? ""} className={ui.input} /></label>
        <label className="sm:col-span-2"><span className={ui.label}>Location</span>
          <input name="location" defaultValue={shift?.location ?? ""} placeholder="e.g. Ballroom foyer" className={ui.input} /></label>
        <p className="text-xs text-muted sm:col-span-2">Times are in {tz.replace(/_/g, " ")} (change in Settings).</p>
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <SubmitButton className={ui.btn} pendingLabel="Saving…">{shift ? "Save duty" : "Add duty"}</SubmitButton>
          {shift && (
            <button type="button" disabled={busy} className={`${ui.btnDanger} ml-auto`}
              onClick={() => confirm(`Delete the duty "${shift.duty}"?`) && start(async () => { await deleteShift(pid, shift.externalId); onClose(); })}>
              <Trash2 className="h-4 w-4" /> Delete
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
}

export function MemberDialog({ pid, member, dutyCount, onClose }: { pid: string; member?: MemberDTO; dutyCount: number; onClose: () => void }) {
  const action = member ? updateMember.bind(null, pid, member.externalId) : createMember.bind(null, pid);
  const [state, formAction] = useActionState(action, undefined);
  const [busy, start] = useTransition();
  useCloseOnSuccess(state, onClose);

  return (
    <Modal title={member ? "Edit volunteer" : "Add volunteer"} onClose={onClose}>
      <form action={formAction} className="grid gap-3">
        <FormMessage state={state} />
        <label><span className={ui.label}>Name</span><input name="name" required autoFocus defaultValue={member?.name} className={ui.input} /></label>
        <label><span className={ui.label}>Phone</span>
          <input name="phone" type="tel" inputMode="tel" defaultValue={member?.phone ?? ""} placeholder="+65 9123 4567" className={ui.input} /></label>
        <label><span className={ui.label}>Role</span>
          <input name="role" defaultValue={member?.role ?? ""} placeholder="e.g. Best man, Usher lead, Cousin" className={ui.input} /></label>
        <div className="flex flex-wrap gap-2">
          <SubmitButton className={ui.btn} pendingLabel="Saving…">{member ? "Save volunteer" : "Add volunteer"}</SubmitButton>
          {member && (
            <button type="button" disabled={busy} className={`${ui.btnDanger} ml-auto`}
              onClick={() =>
                confirm(`Remove ${member.name}?${dutyCount ? ` Their ${dutyCount} ${dutyCount === 1 ? "duty becomes" : "duties become"} unassigned.` : ""}`) &&
                start(async () => { await deleteMember(pid, member.externalId); onClose(); })}>
              <Trash2 className="h-4 w-4" /> Remove
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
}
