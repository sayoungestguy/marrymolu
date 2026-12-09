"use client";

import { HelpTip } from "@/components/shared/HelpTip";
import { Church, Download, Pencil, Search, Trash2, UserPlus, UtensilsCrossed } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { downloadCsv, downloadXlsx } from "@/lib/spreadsheet";
import { Modal } from "@/components/shared/Modal";
import { ui } from "@/lib/ui";
import { deleteGuests, setGuestEvents, setGuestPriority, setYoungChild } from "../actions";
import { PriorityPanel } from "./PriorityPanel";
import type { KidRule } from "@/features/projects/types";
import { guestListRows } from "../export";
import { GUEST_WIDTHS } from "../template";
import { EVENT_LABEL, EVENTS, PRIORITIES, type ConstraintDTO, type GuestDTO, type GuestEvents, type Rsvp, type Side, type TableDTO } from "../types";
import { GuestDialog } from "./GuestDialog";
import { ImportGuestsButton } from "./ImportGuestsDialog";

type Church = { name: string; address: string | null; time: string | null } | null;
type EventFilter = "all" | "church" | "banquet";
const OFFLINE = "Couldn't save that change. Check your connection and try again.";
const SIDE_TAG: Record<Side, string> = { bride: "border-l-accent", groom: "border-l-primary", both: "border-l-gold" };
const RSVP_TONE: Record<Rsvp, string> = { attending: "text-primary dark:text-foreground", pending: "text-muted", declined: "text-danger line-through" };
const eventsOf = (guests: GuestDTO[]) => Object.fromEntries(guests.map((g) => [g.externalId, g.events]));
const atChurch = (e: GuestEvents) => e !== "banquet";
const atBanquet = (e: GuestEvents) => e !== "church";

function DownloadMenu({ guests, tables }: { guests: GuestDTO[]; tables: TableDTO[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [open]);
  const file = `marrymolu-guests-${new Date().toISOString().slice(0, 10)}`;
  const item = "flex min-h-11 w-full items-center gap-2 px-4 text-left text-sm hover:bg-foreground/5";
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="menu" className={ui.btnGhost}>
        <Download className="h-4 w-4" /> Download
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-30 mt-2 w-52 overflow-hidden rounded-xl border border-line bg-surface py-1 shadow-lg">
          <button role="menuitem" className={item} onClick={() => { setOpen(false); void downloadXlsx(guestListRows(guests, tables), `${file}.xlsx`, GUEST_WIDTHS); }}>Excel (.xlsx)</button>
          <button role="menuitem" className={item} onClick={() => { setOpen(false); downloadCsv(guestListRows(guests, tables), `${file}.csv`); }}>CSV</button>
        </div>
      )}
    </div>
  );
}

/** Church / Banquet / Both picker. */
function EventPicker({ value, onChange, label, disabled }: { value: GuestEvents; onChange: (e: GuestEvents) => void; label: string; disabled?: boolean }) {
  return (
    <div className="flex shrink-0 rounded-lg bg-foreground/5 p-0.5 text-xs" role="radiogroup" aria-label={label}>
      {(["church", "banquet", "both"] as const).map((e) => (
        <button
          key={e}
          type="button"
          role="radio"
          aria-checked={value === e}
          disabled={disabled}
          onClick={() => onChange(e)}
          className={`min-h-9 rounded-md px-2.5 ${value === e ? "bg-primary text-primary-foreground shadow-sm" : "text-muted hover:text-foreground"}`}
        >
          {EVENT_LABEL[e]}
        </button>
      ))}
    </div>
  );
}

const PRIO_TONE = { A: "bg-primary text-primary-foreground", B: "bg-blush text-accent", C: "bg-foreground/10 text-muted" } as const;
function PrioBadge({ label, p }: { label: string; p: "A" | "B" | "C" }) {
  return <span className={`rounded px-1.5 text-[11px] font-bold leading-5 ${PRIO_TONE[p]}`} title={`${label} priority ${p}`}>{label} {p}</span>;
}

export function GuestsView({
  projectExternalId, canEdit, church, guests, tables, constraints, kidRule = null,
}: {
  projectExternalId: string; canEdit: boolean; church: Church; guests: GuestDTO[]; tables: TableDTO[]; constraints: ConstraintDTO[]; kidRule?: KidRule | null;
}) {
  const hasChurch = Boolean(church);
  // Optimistic events map, re-synced when the server sends fresh data.
  const [events, setEvents] = useState<Record<string, GuestEvents>>(() => eventsOf(guests));
  useEffect(() => setEvents(eventsOf(guests)), [guests]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [removed, setRemoved] = useState<Set<string>>(new Set()); // optimistic deletes
  useEffect(() => setRemoved(new Set()), [guests]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [typed, setTyped] = useState("");
  const [dialog, setDialog] = useState<{ guest?: GuestDTO } | null>(null);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  const [q, setQ] = useState("");
  const [eventFilter, setEventFilter] = useState<EventFilter>("all");
  const [side, setSide] = useState<Side | "all">("all");
  const [rsvp, setRsvp] = useState<Rsvp | "">("");
  const [prio, setPrio] = useState<"" | "A" | "B" | "C" | "none">("");

  const live = useMemo(
    () => guests.filter((g) => !removed.has(g.externalId)).map((g) => ({ ...g, events: events[g.externalId] ?? g.events })),
    [guests, events, removed],
  );
  const tableName = useMemo(() => new Map(tables.map((t) => [t.externalId, t.name])), [tables]);
  const relationships = useMemo(() => [...new Set(guests.map((g) => g.relationship).filter((r): r is string => !!r))].sort(), [guests]);

  const filtered = live.filter((g) => {
    if (eventFilter === "church" && !atChurch(g.events)) return false;
    if (eventFilter === "banquet" && !atBanquet(g.events)) return false;
    if (side !== "all" && g.side !== side) return false;
    if (rsvp && g.rsvp !== rsvp) return false;
    if (prio) {
      // Match the priority of the event being looked at (either event when showing all).
      const ps = [
        eventFilter !== "banquet" && atChurch(g.events) ? g.churchPriority : undefined,
        eventFilter !== "church" && atBanquet(g.events) ? g.banquetPriority : undefined,
      ].filter((p) => p !== undefined);
      if (!ps.some((p) => (prio === "none" ? p === null : p === prio))) return false;
    }
    const needle = q.trim().toLowerCase();
    return !needle || [g.name, g.groupLabel, g.relationship, g.dietary].some((v) => v?.toLowerCase().includes(needle));
  });

  const notDeclined = live.filter((g) => g.rsvp !== "declined");
  const counts = {
    total: live.length,
    attending: live.filter((g) => g.rsvp === "attending").length,
    pending: live.filter((g) => g.rsvp === "pending").length,
    church: notDeclined.filter((g) => atChurch(g.events)).length,
    banquet: notDeclined.filter((g) => atBanquet(g.events)).length,
  };

  const apply = useCallback(
    (ids: string[], next: GuestEvents) => {
      const before = Object.fromEntries(ids.map((id) => [id, events[id]]));
      setEvents((s) => ({ ...s, ...Object.fromEntries(ids.map((id) => [id, next])) }));
      setError(undefined);
      start(async () => {
        const r = await setGuestEvents(projectExternalId, ids, next).catch(() => ({ error: OFFLINE }));
        if (r.error) { setEvents((s) => ({ ...s, ...before })); setError(r.error); }
        else setSelected(new Set());
      });
    },
    [events, projectExternalId],
  );

  const runBulk = (fn: () => Promise<{ error?: string }>) => {
    setError(undefined);
    start(async () => {
      const r = await fn().catch(() => ({ error: OFFLINE }));
      if (r.error) setError(r.error); else setSelected(new Set());
    });
  };

  const removeSelected = () => {
    const ids = [...selected];
    setConfirmDelete(false);
    setTyped("");
    setRemoved((s) => new Set([...s, ...ids]));
    setSelected(new Set());
    setError(undefined);
    start(async () => {
      const r = await deleteGuests(projectExternalId, ids).catch(() => ({ error: OFFLINE, deleted: 0 }));
      if (r.error) {
        setRemoved((s) => { const n = new Set(s); ids.forEach((id) => n.delete(id)); return n; });
        setError(r.error);
      }
    });
  };
  const deletingAll = selected.size > 0 && selected.size === live.length;

  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const allShownSelected = filtered.length > 0 && filtered.every((g) => selected.has(g.externalId));
  const bulk = canEdit;
  const closeDialog = useCallback(() => setDialog(null), []);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className={`${ui.h1} flex items-center gap-1`}>Guests<HelpTip topic="guests" /></h1>
          <p className={ui.muted}>
            {counts.total} guests · {counts.attending} attending · {counts.pending} pending{pending && " · saving…"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canEdit && <ImportGuestsButton projectExternalId={projectExternalId} />}
          <DownloadMenu guests={live} tables={tables} />
          {canEdit && <button onClick={() => setDialog({})} className={ui.btn}><UserPlus className="h-4 w-4" /> Add guest</button>}
        </div>
      </header>

      {hasChurch ? (
        <section className="grid grid-cols-2 gap-3">
          <button onClick={() => setEventFilter(eventFilter === "church" ? "all" : "church")} aria-pressed={eventFilter === "church"}
            className={`${ui.card} text-left transition ${eventFilter === "church" ? "border-primary ring-2 ring-primary/30" : "hover:border-primary/40"}`}>
            <Church className="mb-1 h-5 w-5 text-primary dark:text-foreground" />
            <div className="font-display text-4xl font-semibold tabular-nums">{counts.church}</div>
            <div className="text-sm text-muted">at church{church?.name ? ` · ${church.name}` : ""}{church?.time ? `, ${church.time}` : ""}</div>
          </button>
          <button onClick={() => setEventFilter(eventFilter === "banquet" ? "all" : "banquet")} aria-pressed={eventFilter === "banquet"}
            className={`${ui.card} text-left transition ${eventFilter === "banquet" ? "border-accent ring-2 ring-accent/30" : "hover:border-accent/40"}`}>
            <UtensilsCrossed className="mb-1 h-5 w-5 text-accent" />
            <div className="font-display text-4xl font-semibold tabular-nums">{counts.banquet}</div>
            <div className="text-sm text-muted">at the banquet · <Link href={`/p/${projectExternalId}/seating`} className="text-accent underline" onClick={(e) => e.stopPropagation()}>seat them</Link></div>
          </button>
        </section>
      ) : (
        canEdit && (
          <p className="rounded-lg bg-blush px-3 py-2 text-sm">
            Having a church ceremony too? Turn it on in <Link href={`/p/${projectExternalId}/settings`} className="font-bold text-accent underline">Settings</Link> to
            mark who comes to the church, the banquet or both.
          </p>
        )
      )}

      {live.length > 0 && <PriorityPanel guests={live} kidRule={kidRule} hasChurch={hasChurch} seatsPerTable={tables[0]?.capacity ?? 10} />}

      <div className="flex flex-wrap gap-2">
        <label className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, group, dietary" aria-label="Search guests" className={`${ui.input} pl-9`} />
        </label>
        {hasChurch && (
          <select value={eventFilter} onChange={(e) => setEventFilter(e.target.value as EventFilter)} aria-label="Event" className={`${ui.input} w-auto`}>
            <option value="all">All events</option>
            <option value="church">Church</option>
            <option value="banquet">Banquet</option>
          </select>
        )}
        <select value={side} onChange={(e) => setSide(e.target.value as Side | "all")} aria-label="Side" className={`${ui.input} w-auto`}>
          <option value="all">Both sides</option>
          <option value="bride">Bride</option>
          <option value="groom">Groom</option>
          <option value="both">Mutual</option>
        </select>
        <select value={rsvp} onChange={(e) => setRsvp(e.target.value as Rsvp | "")} aria-label="RSVP" className={`${ui.input} w-auto`}>
          <option value="">All RSVPs</option>
          <option value="attending">Attending</option>
          <option value="pending">Pending</option>
          <option value="declined">Declined</option>
        </select>
        <select value={prio} onChange={(e) => setPrio(e.target.value as typeof prio)} aria-label="Priority" className={`${ui.input} w-auto`}>
          <option value="">Any priority</option>
          {PRIORITIES.map((p) => <option key={p} value={p}>Priority {p}</option>)}
          <option value="none">Not rated</option>
        </select>
      </div>

      {error && <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}

      {bulk && selected.size > 0 && (
        <div className="sticky top-2 z-20 flex flex-wrap items-center gap-2 rounded-xl border border-primary/40 bg-surface p-3 shadow-lg" role="region" aria-label="Bulk actions">
          <b className="text-sm">{selected.size} selected</b>
          <HelpTip topic="guestBulk" className="-my-2" />
          {hasChurch && (
            <>
              <span className="text-sm text-muted">Invite to:</span>
              {EVENTS.map((e) => (
                <button key={e} onClick={() => apply([...selected], e)} className={`${ui.btnGhost} min-h-9 px-3 py-1 text-sm`}>
                  {e === "both" ? "Church + banquet" : EVENT_LABEL[e]}
                </button>
              ))}
            </>
          )}
          <select
            value=""
            aria-label="Set priority"
            onChange={(e) => {
              const [ev, p] = e.target.value.split(":");
              if (ev) runBulk(() => setGuestPriority(projectExternalId, [...selected], ev as "church" | "banquet", p || null));
            }}
            className={`${ui.input} min-h-9 w-auto py-1 text-sm`}
          >
            <option value="">Set priority…</option>
            {(hasChurch ? (["church", "banquet"] as const) : (["banquet"] as const)).map((ev) => (
              <optgroup key={ev} label={ev === "church" ? "Church" : "Banquet"}>
                {PRIORITIES.map((p) => <option key={p} value={`${ev}:${p}`}>{ev === "church" ? "Church" : "Banquet"} {p}</option>)}
                <option value={`${ev}:`}>Clear {ev} priority</option>
              </optgroup>
            ))}
          </select>
          {kidRule && (
            <>
              <button onClick={() => runBulk(() => setYoungChild(projectExternalId, [...selected], true))} className={`${ui.btnGhost} min-h-9 px-3 py-1 text-sm`}>👶 Under {kidRule.ageLimit}</button>
              <button onClick={() => runBulk(() => setYoungChild(projectExternalId, [...selected], false))} className={`${ui.btnGhost} min-h-9 px-3 py-1 text-sm`}>Not a child</button>
            </>
          )}
          <button onClick={() => setConfirmDelete(true)} className={`${ui.btnDanger} min-h-9 px-3 py-1 text-sm`}>
            <Trash2 className="h-4 w-4" /> Delete {selected.size}
          </button>
          <button onClick={() => setSelected(new Set())} className="ml-auto text-sm text-muted underline">Clear</button>
        </div>
      )}

      <section className={`${ui.card} p-0`}>
        <div className="flex items-center gap-3 border-b border-line px-4 py-2 text-xs text-muted">
          {bulk && (
            <input type="checkbox" aria-label="Select all shown" checked={allShownSelected}
              onChange={() => setSelected(allShownSelected ? new Set() : new Set(filtered.map((g) => g.externalId)))} className="h-5 w-5 accent-primary" />
          )}
          <span>{filtered.length} shown</span>
          <span className="ml-auto hidden sm:inline">{hasChurch ? "Invited to" : "Table"}</span>
        </div>
        <ul className="divide-y divide-line">
          {filtered.map((g) => {
            const table = atBanquet(g.events) && g.tableExternalId ? tableName.get(g.tableExternalId) : undefined;
            return (
              <li key={g.externalId} className={`flex flex-wrap items-center gap-x-3 gap-y-2 border-l-4 px-4 py-3 ${SIDE_TAG[g.side]}`}>
                {bulk && (
                  <input type="checkbox" aria-label={`Select ${g.name}`} checked={selected.has(g.externalId)} onChange={() => toggle(g.externalId)} className="h-5 w-5 accent-primary" />
                )}
                <div className="min-w-0 flex-1 basis-40">
                  <div className="font-medium">{g.name}</div>
                  <div className="flex flex-wrap gap-x-2 text-xs text-muted">
                    {[g.groupLabel || g.relationship, g.dietary].filter(Boolean).map((v) => <span key={v}>{v}</span>)}
                    <span className={RSVP_TONE[g.rsvp]}>{g.rsvp[0].toUpperCase() + g.rsvp.slice(1)}</span>
                    {table && <span>· {table}</span>}
                    {hasChurch && atChurch(g.events) && g.churchPriority && <PrioBadge label="Church" p={g.churchPriority} />}
                    {atBanquet(g.events) && g.banquetPriority && <PrioBadge label={hasChurch ? "Banquet" : "Priority"} p={g.banquetPriority} />}
                    {kidRule && g.isYoungChild && <span title={`Child under ${kidRule.ageLimit}`}>👶 under {kidRule.ageLimit}</span>}
                  </div>
                </div>
                {hasChurch && (canEdit ? (
                  <EventPicker value={g.events} onChange={(e) => e !== g.events && apply([g.externalId], e)} label={`${g.name} invited to`} />
                ) : (
                  <span className="rounded-full bg-foreground/5 px-2.5 py-1 text-xs">{EVENT_LABEL[g.events]}</span>
                ))}
                {canEdit && (
                  <button onClick={() => setDialog({ guest: g })} aria-label={`Edit ${g.name}`} className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-foreground/5">
                    <Pencil className="h-4 w-4" />
                  </button>
                )}
              </li>
            );
          })}
          {filtered.length === 0 && (
            <li className="px-4 py-10 text-center text-muted">
              {guests.length === 0 ? "No guests yet. Import your list from Excel, or add guests one by one." : "No guests match these filters."}
            </li>
          )}
        </ul>
      </section>

      {confirmDelete && (
        <Modal title="Delete guests" confirmDiscard={false} onClose={() => { setConfirmDelete(false); setTyped(""); }}>
          <p className="mb-1 font-display text-2xl">Delete {deletingAll ? `all ${selected.size}` : selected.size} guest{selected.size === 1 ? "" : "s"}?</p>
          <p className="mb-4 text-sm text-muted">
            Their seats and any keep-together / keep-apart rules are removed too. Tables stay. This can’t be undone, so download the list first if you might need it.
          </p>
          {deletingAll && (
            <label className="mb-4 block">
              <span className={ui.label}>Type DELETE to confirm</span>
              <input value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus autoCapitalize="characters" autoComplete="off" className={ui.input} />
            </label>
          )}
          <div className="flex flex-wrap gap-2">
            <button onClick={removeSelected} disabled={deletingAll && typed.trim().toUpperCase() !== "DELETE"} className={ui.btnDanger}>
              <Trash2 className="h-4 w-4" /> Delete {selected.size}
            </button>
            <button onClick={() => { setConfirmDelete(false); setTyped(""); }} className={ui.btnGhost}>Cancel</button>
          </div>
        </Modal>
      )}

      {dialog && (
        <GuestDialog
          projectExternalId={projectExternalId}
          guest={dialog.guest}
          guests={guests}
          constraints={constraints}
          relationships={relationships}
          hasChurch={hasChurch}
          defaultEvents={eventFilter === "church" ? "church" : "banquet"}
          kidRule={kidRule}
          onClose={closeDialog}
        />
      )}
    </div>
  );
}
