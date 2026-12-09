"use client";

import { Trash2, X } from "lucide-react";
import { useActionState, useEffect, useState, useTransition } from "react";
import { addConstraint, createGuest, deleteConstraint, deleteGuest, updateGuest } from "../actions";
import { PRIORITY_LABEL } from "../headcount";
import { EVENT_LABEL, EVENTS, PRIORITIES, RSVPS, SIDES, type ConstraintDTO, type ConstraintType, type GuestDTO } from "../types";
import { Modal } from "@/components/shared/Modal";
import { FormMessage } from "@/features/auth/components/FormMessage";
import { ui } from "@/lib/ui";
import type { KidRule } from "@/features/projects/types";
import { SubmitButton } from "@/components/shared/SubmitButton";

export function GuestDialog({
  projectExternalId, guest, guests, constraints, relationships, onClose, hasChurch = false, defaultEvents = "banquet", kidRule = null,
}: {
  projectExternalId: string; guest?: GuestDTO; guests: GuestDTO[]; constraints: ConstraintDTO[];
  relationships: string[]; onClose: () => void; hasChurch?: boolean; defaultEvents?: GuestDTO["events"]; kidRule?: KidRule | null;
}) {
  const [events, setEvents] = useState<GuestDTO["events"]>(guest?.events ?? (hasChurch ? defaultEvents : "banquet"));
  const action = guest ? updateGuest.bind(null, projectExternalId, guest.externalId) : createGuest.bind(null, projectExternalId);
  const [state, formAction] = useActionState(action, undefined);
  const [busy, start] = useTransition();
  const [ruleGuest, setRuleGuest] = useState("");
  const [ruleType, setRuleType] = useState<ConstraintType>("together");
  const [ruleError, setRuleError] = useState<string>();

  useEffect(() => {
    if (state?.message) onClose();
  }, [state, onClose]);

  const others = guests.filter((g) => g.externalId !== guest?.externalId);
  const nameOf = (id: string) => guests.find((g) => g.externalId === id)?.name ?? "Unknown guest";
  const myRules = guest ? constraints.filter((c) => c.guestA === guest.externalId || c.guestB === guest.externalId) : [];

  return (
    <Modal title={guest ? "Edit guest" : "Add guest"} onClose={onClose}>
      <form action={formAction} className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2"><FormMessage state={state} /></div>
        <label className="sm:col-span-2"><span className={ui.label}>Name</span>
          <input name="name" required autoFocus defaultValue={guest?.name} className={ui.input} /></label>
        <label><span className={ui.label}>Side</span>
          <select name="side" defaultValue={guest?.side ?? "bride"} className={ui.input}>
            {SIDES.map((s) => <option key={s} value={s}>{s === "both" ? "Both" : s === "bride" ? "Bride" : "Groom"}</option>)}
          </select></label>
        <label><span className={ui.label}>RSVP</span>
          <select name="rsvp" defaultValue={guest?.rsvp ?? "pending"} className={ui.input}>
            {RSVPS.map((r) => <option key={r} value={r}>{r[0].toUpperCase() + r.slice(1)}</option>)}
          </select></label>
        {hasChurch ? (
          <label><span className={ui.label}>Invited to</span>
            <select name="events" value={events} onChange={(e) => setEvents(e.target.value as GuestDTO["events"])} className={ui.input}>
              {EVENTS.map((e) => <option key={e} value={e}>{e === "both" ? "Church + banquet" : EVENT_LABEL[e]}</option>)}
            </select></label>
        ) : (
          <input type="hidden" name="events" value={guest?.events ?? "banquet"} />
        )}
        {hasChurch && events !== "banquet" && <PriorityPicker name="churchPriority" label="Church priority" value={guest?.churchPriority} />}
        {events !== "church" && <PriorityPicker name="banquetPriority" label="Banquet priority" value={guest?.banquetPriority} />}
        {kidRule ? (
          <label className="flex min-h-11 items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" name="isYoungChild" defaultChecked={guest?.isYoungChild} className="h-5 w-5 accent-primary" />
            Child under {kidRule.ageLimit} <span className="text-muted">({kidRule.seatWeight === 0 ? "no seat" : kidRule.seatWeight === 0.5 ? "half a seat" : "full seat"} at the table)</span>
          </label>
        ) : guest?.isYoungChild ? <input type="hidden" name="isYoungChild" value="on" /> : null}
        <label><span className={ui.label}>Relationship</span>
          <input name="relationship" list="relationships" defaultValue={guest?.relationship ?? ""} placeholder="Family, Friends, Colleagues…" className={ui.input} />
          <datalist id="relationships">{relationships.map((r) => <option key={r} value={r} />)}</datalist></label>
        <label><span className={ui.label}>Group</span>
          <input name="groupLabel" defaultValue={guest?.groupLabel ?? ""} placeholder="e.g. Tan family, Uni friends" className={ui.input} /></label>
        <label><span className={ui.label}>Dietary needs</span>
          <input name="dietary" defaultValue={guest?.dietary ?? ""} placeholder="e.g. Vegetarian, no seafood" className={ui.input} /></label>
        <label><span className={ui.label}>Plus-one of</span>
          <select name="plusOneOf" defaultValue={guest?.plusOneOf ?? ""} className={ui.input}>
            <option value="">Not a plus-one</option>
            {others.map((g) => <option key={g.externalId} value={g.externalId}>{g.name}</option>)}
          </select></label>
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <SubmitButton className={ui.btn} pendingLabel="Saving…">{guest ? "Save guest" : "Add guest"}</SubmitButton>
          {guest && (
            <button
              type="button"
              disabled={busy}
              onClick={() => confirm(`Remove ${guest.name} from the guest list?`) && start(async () => { await deleteGuest(projectExternalId, guest.externalId); onClose(); })}
              className={`${ui.btnDanger} ml-auto`}
            >
              <Trash2 className="h-4 w-4" /> Delete
            </button>
          )}
        </div>
      </form>

      {guest && (
        <section className="mt-6 border-t border-line pt-5">
          <h3 className="font-display text-xl font-semibold">Seating rules</h3>
          <p className="mb-3 text-sm text-muted">Used by “Suggest seating”.</p>
          {myRules.length > 0 && (
            <ul className="mb-3 space-y-1.5">
              {myRules.map((c) => (
                <li key={c.externalId} className="flex items-center gap-2 rounded-lg border border-line px-3 py-1.5 text-sm">
                  <span className={c.type === "apart" ? "font-bold text-accent" : "font-bold text-primary dark:text-foreground"}>
                    {c.type === "apart" ? "Keep apart from" : "Sit with"}
                  </span>
                  {nameOf(c.guestA === guest.externalId ? c.guestB : c.guestA)}
                  <button
                    onClick={() => start(() => deleteConstraint(projectExternalId, c.externalId))}
                    aria-label="Remove rule"
                    className="ml-auto flex h-9 w-9 items-center justify-center rounded-md text-muted hover:bg-foreground/5"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-2">
            <select value={ruleType} onChange={(e) => setRuleType(e.target.value as ConstraintType)} aria-label="Rule" className={`${ui.input} w-auto`}>
              <option value="together">Sit with</option>
              <option value="apart">Keep apart from</option>
            </select>
            <select value={ruleGuest} onChange={(e) => setRuleGuest(e.target.value)} aria-label="Guest" className={`${ui.input} min-w-40 flex-1`}>
              <option value="">Choose a guest…</option>
              {others.map((g) => <option key={g.externalId} value={g.externalId}>{g.name}</option>)}
            </select>
            <button
              type="button"
              disabled={!ruleGuest || busy}
              onClick={() => start(async () => {
                const r = await addConstraint(projectExternalId, guest.externalId, ruleGuest, ruleType);
                setRuleError(r.error);
                if (!r.error) setRuleGuest("");
              })}
              className={ui.btnGhost}
            >
              Add rule
            </button>
          </div>
          {ruleError && <p className="mt-2 text-sm text-danger">{ruleError}</p>}
        </section>
      )}
    </Modal>
  );
}

function PriorityPicker({ name, label, value }: { name: string; label: string; value?: string | null }) {
  return (
    <label><span className={ui.label}>{label}</span>
      <select name={name} defaultValue={value ?? ""} className={ui.input}>
        <option value="">Not rated</option>
        {PRIORITIES.map((p) => <option key={p} value={p}>{p} · {PRIORITY_LABEL[p]}</option>)}
      </select></label>
  );
}
