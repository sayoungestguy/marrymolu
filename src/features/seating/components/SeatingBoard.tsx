"use client";

import { HelpTip } from "@/components/shared/HelpTip";
import {
  DndContext, DragOverlay, KeyboardSensor, PointerSensor, TouchSensor, useDroppable, useSensor, useSensors,
  type DragEndEvent, type DragStartEvent,
} from "@dnd-kit/core";
import { LayoutGrid, Map as MapIcon, Plus, Search, Sparkles, UserPlus } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useId, useMemo, useState, useTransition } from "react";
import { applySeating, assignGuest } from "../actions";
import { suggestSeating, type Suggestion } from "../recommend";
import type { ConstraintDTO, FloorplanDTO, GuestDTO, Side, TableDTO } from "../types";
import { ExportMenu } from "./ExportMenu";
import { FloorplanUpload } from "./FloorplanUpload";
import { FloorplanView } from "./FloorplanView";
import { NumberedTablesDialog } from "./NumberedTablesDialog";
import { GuestChip } from "./GuestChip";
import { GuestDialog } from "./GuestDialog";
import { TableCard } from "./TableCard";
import { TableDialog } from "./TableDialog";
import { ui } from "@/lib/ui";
import { fmtSeats, seatLoad, seatWeight } from "../headcount";
import { PRIORITIES } from "../types";
import type { KidRule } from "@/features/projects/types";

type Dialog = { kind: "guest"; guest?: GuestDTO } | { kind: "table"; table?: TableDTO } | { kind: "numbered" } | null;
type Seats = Record<string, string | null>;
const OFFLINE = "Couldn't save that change. Check your connection and try again.";

const seatsFrom = (guests: GuestDTO[]): Seats => Object.fromEntries(guests.map((g) => [g.externalId, g.tableExternalId]));

function UnseatedZone({ canEdit, children }: { canEdit: boolean; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: "unseated", disabled: !canEdit });
  return (
    <div ref={setNodeRef} className={`space-y-1.5 rounded-lg p-1 transition ${isOver ? "bg-accent/10 outline-2 outline-dashed outline-accent" : ""}`}>
      {children}
    </div>
  );
}

export function SeatingBoard({
  projectExternalId, canEdit, guests, tables, constraints, floorplan = null, kidRule = null,
}: {
  projectExternalId: string; canEdit: boolean; guests: GuestDTO[]; tables: TableDTO[]; constraints: ConstraintDTO[]; floorplan?: FloorplanDTO | null; kidRule?: KidRule | null;
}) {
  const [view, setView] = useState<"plan" | "cards">(floorplan ? "plan" : "cards");
  const hadPlan = Boolean(floorplan);
  useEffect(() => setView(hadPlan ? "plan" : "cards"), [hadPlan]);
  const showPlan = view === "plan" && floorplan;
  // Optimistic seat map; re-synced whenever the server sends fresh data.
  const [seats, setSeats] = useState<Seats>(() => seatsFrom(guests));
  useEffect(() => setSeats(seatsFrom(guests)), [guests]);

  const [selected, setSelected] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [preview, setPreview] = useState<Suggestion | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const dndId = useId(); // stable ids so dnd-kit attributes hydrate cleanly

  const [q, setQ] = useState("");
  const [side, setSide] = useState<Side | "all">("all");
  const [rel, setRel] = useState("");
  const [rsvp, setRsvp] = useState("active");
  const [showSeated, setShowSeated] = useState(false);
  const [prio, setPrio] = useState<"" | "A" | "AB" | "B" | "C" | "none">("");

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor),
  );

  const byId = useMemo(() => new Map(guests.map((g) => [g.externalId, g])), [guests]);
  const live = useMemo(() => guests.map((g) => ({ ...g, tableExternalId: seats[g.externalId] ?? null })), [guests, seats]);
  const relationships = useMemo(
    () => [...new Set(guests.map((g) => g.relationship).filter((r): r is string => !!r))].sort(),
    [guests],
  );

  const active = live.filter((g) => g.rsvp !== "declined");
  const seatedCount = active.filter((g) => g.tableExternalId).length;
  const tableIds = new Set(tables.map((t) => t.externalId));

  const filtered = live.filter((g) => {
    if (!showSeated && g.tableExternalId && tableIds.has(g.tableExternalId)) return false;
    if (side !== "all" && g.side !== side) return false;
    if (rel && g.relationship !== rel) return false;
    if (prio === "AB" ? !(g.banquetPriority === "A" || g.banquetPriority === "B") : prio === "none" ? g.banquetPriority !== null : prio && g.banquetPriority !== prio) return false;
    if (rsvp === "active" ? g.rsvp === "declined" : rsvp && g.rsvp !== rsvp) return false;
    const needle = q.trim().toLowerCase();
    return !needle || [g.name, g.groupLabel, g.relationship].some((v) => v?.toLowerCase().includes(needle));
  });

  const move = useCallback(
    (guestId: string, tableId: string | null) => {
      const before = seats[guestId] ?? null;
      if (before === tableId) return;
      setSeats((s) => ({ ...s, [guestId]: tableId }));
      setSelected(null);
      setPreview(null);
      setError(undefined);
      start(async () => {
        const r = await assignGuest(projectExternalId, guestId, tableId).catch(() => ({ error: OFFLINE }));
        if (r.error) {
          setSeats((s) => ({ ...s, [guestId]: before }));
          setError(r.error);
        }
      });
    },
    [seats, projectExternalId],
  );

  const onDragStart = (e: DragStartEvent) => setDragging(String(e.active.id));
  const onDragEnd = (e: DragEndEvent) => {
    setDragging(null);
    const over = e.over?.id ? String(e.over.id) : null;
    if (!over) return;
    move(String(e.active.id), over === "unseated" ? null : over.replace(/^table:/, ""));
  };

  const runSuggest = () => {
    setSelected(null);
    setPreview(suggestSeating(live, tables, constraints, (g) => seatWeight(g, kidRule)));
  };
  const applyPreview = () => {
    if (!preview) return;
    const pairs = Object.entries(preview.assignments) as [string, string][];
    setSeats((s) => ({ ...s, ...preview.assignments }));
    setPreview(null);
    start(async () => {
      const r = await applySeating(projectExternalId, pairs).catch(() => ({ error: OFFLINE }));
      if (r.error) { setSeats(seatsFrom(guests)); setError(r.error); }
    });
  };

  const closeDialog = useCallback(() => setDialog(null), []);
  const suggestedFor = (tableId: string) =>
    preview ? Object.entries(preview.assignments).filter(([, t]) => t === tableId).map(([g]) => byId.get(g)!).filter(Boolean) : [];
  const previewCount = preview ? Object.keys(preview.assignments).length : 0;
  const draggingGuest = dragging ? byId.get(dragging) : undefined;

  return (
    <DndContext id={dndId} sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setDragging(null)}>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className={`${ui.h1} flex items-center gap-1`}>Seating<HelpTip topic="seating" /></h1>
          <p className={ui.muted}>
            {seatedCount} of {active.length} guests seated · {tables.length} {tables.length === 1 ? "table" : "tables"}
            {kidRule && ` · ${fmtSeats(seatLoad(active, kidRule))} seats needed`}
            {pending && " · saving…"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {floorplan && (
            <div className="flex rounded-xl bg-foreground/5 p-1 text-sm" role="group" aria-label="Seating view">
              <button onClick={() => setView("plan")} aria-pressed={view === "plan"} className={`flex min-h-9 items-center gap-1.5 rounded-lg px-3 ${view === "plan" ? "bg-surface shadow-sm" : "text-muted"}`}>
                <MapIcon className="h-4 w-4" /> Plan
              </button>
              <button onClick={() => setView("cards")} aria-pressed={view === "cards"} className={`flex min-h-9 items-center gap-1.5 rounded-lg px-3 ${view === "cards" ? "bg-surface shadow-sm" : "text-muted"}`}>
                <LayoutGrid className="h-4 w-4" /> Cards
              </button>
            </div>
          )}
          {canEdit && !floorplan && <FloorplanUpload projectExternalId={projectExternalId} />}
          <ExportMenu projectExternalId={projectExternalId} guests={guests} tables={tables} />
        {canEdit && (
          <>
            <button onClick={() => setDialog({ kind: "table" })} className={ui.btnGhost}><Plus className="h-4 w-4" /> Table</button>
            <button
              onClick={runSuggest}
              disabled={!tables.length || seatedCount === active.length}
              className={ui.btnForest}
            >
              <Sparkles className="h-4 w-4" /> Suggest seating
            </button>
          </>
        )}
        </div>
      </header>

      {error && <p role="alert" className="mb-4 rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}

      {preview && (
        <div className="mb-4 rounded-xl border border-primary/35 bg-primary/10 p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <b>Suggested seating (preview)</b>
            <span className={ui.muted}>
              Seats {previewCount} {previewCount === 1 ? "guest" : "guests"}
              {preview.unplaced.length > 0 && ` · ${preview.unplaced.length} still need a seat. Add tables or seats`}
            </span>
          </div>
          <p className="mt-1 text-sm text-muted">
            Families and groups stay together, plus-ones sit with their partner, and “keep apart” rules are respected. Nobody already seated is moved.
          </p>
          <div className="mt-3 flex gap-2">
            <button onClick={applyPreview} disabled={!previewCount} className={ui.btn}>Apply</button>
            <button onClick={() => setPreview(null)} className={ui.btnGhost}>Discard</button>
          </div>
        </div>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        <aside className={`${ui.card} space-y-3 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto`}>
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold">Guests</h2>
            {canEdit && (
              <button onClick={() => setDialog({ kind: "guest" })} className={`${ui.btnGhost} min-h-9 px-3 py-1.5 text-sm`}>
                <UserPlus className="h-4 w-4" /> Add
              </button>
            )}
          </div>
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search guests" aria-label="Search guests" className={`${ui.input} pl-9`} />
          </label>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Side">
            {(["all", "bride", "groom", "both"] as const).map((s) => (
              <button
                key={s}
                onClick={() => setSide(s)}
                aria-pressed={side === s}
                className={`min-h-9 rounded-full border px-3.5 text-sm capitalize ${side === s ? "border-foreground bg-foreground text-background" : "border-line"}`}
              >
                {s}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select value={rel} onChange={(e) => setRel(e.target.value)} aria-label="Relationship" className={ui.input}>
              <option value="">All relationships</option>
              {relationships.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
            <select value={rsvp} onChange={(e) => setRsvp(e.target.value)} aria-label="RSVP" className={ui.input}>
              <option value="active">Not declined</option>
              <option value="attending">Attending</option>
              <option value="pending">Pending</option>
              <option value="declined">Declined</option>
              <option value="">All RSVPs</option>
            </select>
            <select value={prio} onChange={(e) => setPrio(e.target.value as typeof prio)} aria-label="Banquet priority" className={`${ui.input} col-span-2`}>
              <option value="">Any priority</option>
              {PRIORITIES.map((p) => <option key={p} value={p}>Priority {p} only</option>)}
              <option value="AB">Priority A + B</option>
              <option value="none">Not rated</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={showSeated} onChange={(e) => setShowSeated(e.target.checked)} className="h-5 w-5 accent-accent" />
            Show seated guests too
          </label>
          <p className="text-xs text-muted">
            {filtered.length} shown · <span className="text-accent">▍</span>Bride <span className="text-primary dark:text-foreground">▍</span>Groom{" "}
            <span className="text-gold">▍</span>Both
          </p>
          <UnseatedZone canEdit={canEdit}>
            {filtered.map((g) => (
              <GuestChip
                key={g.externalId}
                guest={g}
                canEdit={canEdit && g.rsvp !== "declined"}
                selected={selected === g.externalId}
                onSelect={() => canEdit && g.rsvp !== "declined" && setSelected((s) => (s === g.externalId ? null : g.externalId))}
                onEdit={canEdit ? () => setDialog({ kind: "guest", guest: g }) : undefined}
              />
            ))}
            {filtered.length === 0 && (
              <p className="py-6 text-center text-sm text-muted">
                {guests.length === 0 ? <>No banquet guests yet. Import or add them on the <Link href={`/p/${projectExternalId}/guests`} className="font-bold text-accent underline">Guests page</Link>.</> : seatedCount === active.length && !showSeated ? "Everyone is seated 🎉" : "No guests match these filters."}
              </p>
            )}
          </UnseatedZone>
          {canEdit && guests.length > 0 && (
            <p className="text-xs text-muted">On a phone: tap a guest, then tap a table. Drag a seated guest back here to unseat them.</p>
          )}
        </aside>

        {showPlan ? (
          <FloorplanView
            projectExternalId={projectExternalId}
            canEdit={canEdit}
            floorplan={floorplan}
            tables={tables}
            guests={live}
            selected={selected}
            onSeat={(tableId) => selected && move(selected, tableId)}
            onEditGuest={(g) => setDialog({ kind: "guest", guest: g })}
            onUnseat={(g) => move(g.externalId, null)}
            onEditTable={(t) => setDialog({ kind: "table", table: t })}
            onSetUpTables={() => setDialog({ kind: "numbered" })}
            kidRule={kidRule}
          />
        ) : (
        <section className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(200px,1fr))]">
          {tables.map((t) => (
            <TableCard
              key={t.externalId}
              table={t}
              seated={live.filter((g) => g.tableExternalId === t.externalId)}
              suggested={suggestedFor(t.externalId)}
              canEdit={canEdit}
              selecting={selected !== null}
              onSeatSelected={() => selected && move(selected, t.externalId)}
              onEditTable={() => setDialog({ kind: "table", table: t })}
              onEditGuest={(g) => setDialog({ kind: "guest", guest: g })}
              onUnseat={(g) => move(g.externalId, null)}
              kidRule={kidRule}
            />
          ))}
          {canEdit && (
            <button
              onClick={() => setDialog({ kind: "table" })}
              className="grid min-h-48 place-items-center rounded-xl border border-dashed border-line text-muted hover:border-accent hover:text-accent"
            >
              + Add table
            </button>
          )}
          {!canEdit && tables.length === 0 && <p className={ui.muted}>No tables yet.</p>}
        </section>
        )}
      </div>

      <DragOverlay>
        {draggingGuest && (
          <div className="rounded-lg border border-line border-l-4 border-l-accent bg-surface px-3 py-2 shadow-lg">{draggingGuest.name}</div>
        )}
      </DragOverlay>

      {dialog?.kind === "guest" && (
        <GuestDialog
          projectExternalId={projectExternalId}
          guest={dialog.guest}
          guests={guests}
          constraints={constraints}
          relationships={relationships}
          kidRule={kidRule}
          onClose={closeDialog}
        />
      )}
      {dialog?.kind === "numbered" && (
        <NumberedTablesDialog projectExternalId={projectExternalId} existing={tables.length} onClose={closeDialog} />
      )}
      {dialog?.kind === "table" && (
        <TableDialog projectExternalId={projectExternalId} table={dialog.table} existingNames={tables.map((t) => t.name)} onClose={closeDialog} />
      )}
    </DndContext>
  );
}
