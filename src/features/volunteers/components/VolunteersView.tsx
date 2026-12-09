"use client";

import { HelpTip } from "@/components/shared/HelpTip";
import { AlertTriangle, Check, MapPin, Pencil, Phone, Plus, UserPlus } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { setCheckIn } from "../actions";
import { findClashes, groupByDay, initials, telHref } from "../runsheet";
import type { AssigneeDTO, MemberDTO, ShiftDTO } from "../types";
import { MemberDialog, ShiftDialog } from "./Dialogs";
import { formatDayLong, formatTime } from "@/lib/timezone";
import { ui } from "@/lib/ui";

type Dialog = { kind: "shift"; shift?: ShiftDTO } | { kind: "member"; member?: MemberDTO } | null;
const AVATAR = ["bg-primary text-primary-foreground", "bg-accent text-accent-foreground", "bg-gold text-white"];
const avatarClass = (id: string) => AVATAR[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR.length];

export function VolunteersView({
  pid, canEdit, tz, weddingDate, members, shifts, view,
}: {
  pid: string; canEdit: boolean; tz: string; weddingDate: string | null; members: MemberDTO[]; shifts: ShiftDTO[]; view: "runsheet" | "roster";
}) {
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  useEffect(() => setChecked({}), [shifts]); // server data wins once it arrives
  const [dialog, setDialog] = useState<Dialog>(null);
  const [error, setError] = useState<string>();
  const [, start] = useTransition();
  const close = useCallback(() => setDialog(null), []);

  const isChecked = (a: AssigneeDTO) => checked[a.externalId] ?? a.isCheckedIn;
  const clashes = useMemo(() => findClashes(shifts), [shifts]);
  const days = useMemo(() => groupByDay(shifts, tz), [shifts, tz]);
  const unassigned = shifts.filter((s) => !s.assignees.length);
  const filled = shifts.length - unassigned.length;
  const people = shifts.flatMap((s) => s.assignees);
  const checkedIn = people.filter(isChecked).length;
  const dutiesOf = (memberId: string) => shifts.filter((s) => s.assignees.some((a) => a.member.externalId === memberId));

  const toggle = (a: AssigneeDTO) => {
    const next = !isChecked(a);
    setChecked((c) => ({ ...c, [a.externalId]: next }));
    setError(undefined);
    start(async () => {
      const r = await setCheckIn(pid, a.externalId, next).catch(() => ({ error: "Couldn't save. Check your connection." }));
      if (r.error) { setChecked((c) => ({ ...c, [a.externalId]: !next })); setError(r.error); }
    });
  };

  const tab = (v: "runsheet" | "roster", label: string) => (
    <Link href={`?view=${v}`} aria-current={view === v} className={`rounded-lg px-4 py-2 text-sm ${view === v ? "bg-surface shadow-sm" : "text-muted"}`}>{label}</Link>
  );

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className={`${ui.h1} flex items-center gap-1`}>Volunteers<HelpTip topic="volunteers" /></h1>
          <p className={ui.muted}>
            {shifts.length} {shifts.length === 1 ? "duty" : "duties"} · {filled} filled · {checkedIn}/{people.length} checked in · {members.length} {members.length === 1 ? "volunteer" : "volunteers"}
          </p>
        </div>
        <div className="flex rounded-xl bg-foreground/5 p-1" role="group" aria-label="View">
          {tab("runsheet", "Day-of run sheet")}
          {tab("roster", "Roster")}
        </div>
      </header>

      {error && <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}

      {view === "runsheet" ? (
        <>
          {unassigned.length > 0 && (
            <div className="rounded-lg bg-accent/10 px-3 py-2.5 text-sm text-accent">
              {unassigned.length === 1 ? "1 duty has" : `${unassigned.length} duties have`} nobody assigned:{" "}
              <b>{unassigned.slice(0, 3).map((s) => s.duty + (s.startAt ? ` (${formatTime(s.startAt, tz)})` : "")).join(", ")}{unassigned.length > 3 ? "…" : ""}</b>
            </div>
          )}
          {canEdit && (
            <div className="flex flex-wrap gap-2">
              <button onClick={() => setDialog({ kind: "shift" })} className={ui.btn}><Plus className="h-4 w-4" /> Add duty</button>
              <button onClick={() => setDialog({ kind: "member" })} className={ui.btnGhost}><UserPlus className="h-4 w-4" /> Add volunteers</button>
            </div>
          )}
          {shifts.length === 0 && (
            <div className={`${ui.card} py-10 text-center text-muted`}>
              No duties yet. Add your volunteers in the Roster, then add duties such as Reception desk, Ushers or Car park.
            </div>
          )}
          {days.map((day) => (
            <section key={day.date ?? "none"}>
              <h2 className="font-display text-2xl font-semibold">{day.date ? formatDayLong(day.date) : "No time set"}</h2>
              <p className="mb-2 text-sm text-muted">{canEdit ? "Tap a number to call · Tap the button to check in" : "Tap a number to call"}</p>
              <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
                {day.shifts.map((s) => (
                  <li key={s.externalId} className="grid grid-cols-[4rem_minmax(0,1fr)_auto] gap-x-3 gap-y-2 p-3">
                    <span className="font-display text-lg font-semibold leading-tight text-primary dark:text-foreground">
                      {s.startAt ? formatTime(s.startAt, tz) : "–"}
                      {s.endAt && <span className="block font-sans text-xs font-normal text-muted">to {formatTime(s.endAt, tz)}</span>}
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold">{s.duty}{s.assignees.length > 1 && <span className="ml-1 text-sm font-normal text-muted">· {s.assignees.length} people</span>}</p>
                      {s.location && <p className="inline-flex items-center gap-1 text-sm text-muted"><MapPin className="h-3.5 w-3.5" />{s.location}</p>}
                    </div>
                    <div className="flex items-start gap-1">
                      {!s.assignees.length && canEdit && <button onClick={() => setDialog({ kind: "shift", shift: s })} className={`${ui.btnGhost} min-h-10 px-3 py-1.5 text-sm`}>Assign</button>}
                      {canEdit && (
                        <button onClick={() => setDialog({ kind: "shift", shift: s })} aria-label={`Edit ${s.duty}`} className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-foreground/5">
                          <Pencil className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                    <ul className="col-span-3 space-y-1.5 sm:col-span-2 sm:col-start-2">
                      {s.assignees.length === 0 && <li className="text-sm font-bold text-accent">Unassigned</li>}
                      {s.assignees.map((a) => {
                        const on = isChecked(a);
                        return (
                          <li key={a.externalId} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-xs font-bold ${avatarClass(a.member.externalId)}`}>{initials(a.member.name)}</span>
                            <span className="min-w-0 flex-1">
                              <b className="font-medium">{a.member.name}</b>
                              {clashes.has(`${s.externalId}|${a.member.externalId}`) && (
                                <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-gold/20 px-2 text-xs"><AlertTriangle className="h-3 w-3" /> Double-booked</span>
                              )}
                              {a.member.phone && (
                                <a href={telHref(a.member.phone)} className="ml-2 inline-flex min-h-8 items-center gap-1 text-sm text-accent"><Phone className="h-3.5 w-3.5" />{a.member.phone}</a>
                              )}
                            </span>
                            {canEdit ? (
                              <button onClick={() => toggle(a)} aria-pressed={on} aria-label={`${on ? "Checked in" : "Check in"}: ${a.member.name}`}
                                className={`inline-flex min-h-10 items-center gap-1 rounded-full border px-3 text-sm ${on ? "border-primary bg-primary text-primary-foreground" : "border-line"}`}>
                                {on ? <><Check className="h-4 w-4" /> Checked in</> : "Check in"}
                              </button>
                            ) : on && <span className="rounded-full bg-primary/10 px-3 py-1 text-sm">✓ Checked in</span>}
                          </li>
                        );
                      })}
                    </ul>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      ) : (
        <>
          {canEdit && (
            <button onClick={() => setDialog({ kind: "member" })} className={ui.btn}><UserPlus className="h-4 w-4" /> Add volunteers</button>
          )}
          {members.length === 0 ? (
            <div className={`${ui.card} py-10 text-center text-muted`}>No volunteers yet. Add the friends and family helping on the day.</div>
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
              {members.map((m) => {
                const mine = dutiesOf(m.externalId);
                return (
                  <li key={m.externalId} className="grid grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2 p-3 sm:grid-cols-[2.5rem_minmax(0,1fr)_auto]">
                    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-bold ${avatarClass(m.externalId)}`}>{initials(m.name)}</span>
                    <div className="min-w-0">
                      <p><b>{m.name}</b>{m.role && <span className="text-muted"> · {m.role}</span>}</p>
                      {m.notes && <p className="text-xs text-muted">{m.notes}</p>}
                      <p className="text-sm text-muted">
                        {mine.length ? mine.map((s) => s.duty + (s.startAt ? ` ${formatTime(s.startAt, tz)}` : "")).join(", ") : "No duties yet"}
                        {mine.some((s) => clashes.has(`${s.externalId}|${m.externalId}`)) && <span className="ml-1 text-accent">· double-booked</span>}
                      </p>
                    </div>
                    <div className="col-start-2 flex flex-wrap items-center gap-1 sm:col-start-3">
                    {m.phone && (
                      <a href={telHref(m.phone)} className={`${ui.btnGhost} min-h-10 px-3 py-1.5 text-sm`}><Phone className="h-4 w-4" /> {m.phone}</a>
                    )}
                    {canEdit && (
                      <button onClick={() => setDialog({ kind: "member", member: m })} aria-label={`Edit ${m.name}`} className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-foreground/5">
                        <Pencil className="h-4 w-4" />
                      </button>
                    )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {dialog?.kind === "shift" && <ShiftDialog pid={pid} shift={dialog.shift} members={members} tz={tz} defaultDate={weddingDate} onClose={close} />}
      {dialog?.kind === "member" && (
        <MemberDialog pid={pid} member={dialog.member} members={members} dutyCount={dialog.member ? dutiesOf(dialog.member.externalId).length : 0} onClose={close} />
      )}
    </div>
  );
}
