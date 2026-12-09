"use client";

import { HelpTip } from "@/components/shared/HelpTip";
import { Check, Hash, ImageOff, MapPin, Minus, Pencil, Plus, SkipForward, Undo2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Modal } from "@/components/shared/Modal";
import { ui } from "@/lib/ui";
import { deleteFloorplan, setTablePositions } from "../actions";
import { naturalCompare, nextUnplaced, pointToFraction } from "../floorplan";
import type { FloorplanDTO, GuestDTO, TableDTO, TablePosition } from "../types";
import { FloorplanUpload } from "./FloorplanUpload";
import { GuestChip } from "./GuestChip";
import { TablePin } from "./TablePin";
import { fmtSeats, seatLoad } from "../headcount";
import type { KidRule } from "@/features/projects/types";

type Positions = Record<string, TablePosition | null>;
const OFFLINE = "Couldn't save that change. Check your connection and try again.";
const posFrom = (tables: TableDTO[]): Positions => Object.fromEntries(tables.map((t) => [t.externalId, t.position ?? null]));

export function FloorplanView({
  projectExternalId, canEdit, floorplan, tables, guests, selected, onSeat, onEditGuest, onUnseat, onEditTable, onSetUpTables, kidRule = null,
}: {
  projectExternalId: string; canEdit: boolean; floorplan: FloorplanDTO; tables: TableDTO[]; guests: GuestDTO[]; selected: string | null;
  onSeat: (tableId: string) => void; onEditGuest: (g: GuestDTO) => void; onUnseat: (g: GuestDTO) => void;
  onEditTable: (t: TableDTO) => void; onSetUpTables: () => void; kidRule?: KidRule | null;
}) {
  // Optimistic pin positions, re-synced when the server sends fresh tables.
  const [pos, setPos] = useState<Positions>(() => posFrom(tables));
  useEffect(() => setPos(posFrom(tables)), [tables]);

  const nonePlacedYet = tables.length > 0 && tables.every((t) => !t.position);
  const [mode, setMode] = useState<"seat" | "place">(canEdit && nonePlacedYet ? "place" : "seat");
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [history, setHistory] = useState<{ tableId: string; before: TablePosition | null }[]>([]);
  const [zoom, setZoom] = useState(1);
  const [openTable, setOpenTable] = useState<string | null>(null);
  const [dragPin, setDragPin] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  const [, start] = useTransition();
  const img = useRef<HTMLDivElement>(null);
  const pinch = useRef<{ dist: number; zoom: number } | null>(null);

  const withPos = useMemo(() => tables.map((t) => ({ ...t, position: pos[t.externalId] ?? null })), [tables, pos]);
  const placed = withPos.filter((t) => t.position);
  const unplaced = withPos.filter((t) => !t.position).sort((a, b) => naturalCompare(a.name, b.name));
  const next = nextUnplaced(withPos, skipped);
  const seatedAt = useCallback((id: string) => guests.filter((g) => g.tableExternalId === id), [guests]);
  const placing = mode === "place";

  const save = useCallback(
    (tableId: string, p: TablePosition | null, before: TablePosition | null) => {
      setPos((s) => ({ ...s, [tableId]: p }));
      setError(undefined);
      start(async () => {
        const r = await setTablePositions(projectExternalId, [p ? { tableId, ...p } : { tableId, clear: true }]).catch(() => ({ error: OFFLINE }));
        if (r.error) { setPos((s) => ({ ...s, [tableId]: before })); setError(r.error); }
      });
    },
    [projectExternalId],
  );

  // Place mode: tap the plan to drop the next table's pin.
  const onPlanClick = (e: React.MouseEvent) => {
    if (!placing || !next || !img.current || dragPin) return;
    const p = pointToFraction(e.clientX, e.clientY, img.current.getBoundingClientRect());
    setHistory((h) => [...h, { tableId: next.externalId, before: null }]);
    save(next.externalId, p, null);
  };

  // Place mode: drag an existing pin to fine-tune it.
  const startPinDrag = (t: TableDTO) => (e: React.PointerEvent) => {
    if (!placing || !img.current) return;
    e.preventDefault();
    const before = pos[t.externalId] ?? null;
    let last = before;
    let moved = false;
    const rect = img.current.getBoundingClientRect();
    const onMove = (ev: PointerEvent) => {
      moved = true;
      setDragPin(t.externalId);
      last = pointToFraction(ev.clientX, ev.clientY, rect);
      setPos((s) => ({ ...s, [t.externalId]: last }));
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      setTimeout(() => setDragPin(null), 0); // swallow the click that follows a drag
      if (moved && last) {
        setHistory((h) => [...h, { tableId: t.externalId, before }]);
        save(t.externalId, last, before);
      }
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const undo = () => {
    const last = history.at(-1);
    if (!last) return;
    setHistory((h) => h.slice(0, -1));
    save(last.tableId, last.before, pos[last.tableId] ?? null);
  };

  const onPinTap = (t: TableDTO) => {
    if (placing || dragPin) return;
    if (selected) onSeat(t.externalId);
    else setOpenTable(t.externalId);
  };

  // Two-finger pinch zoom (the plan area opts out of browser pinch via touch-action).
  const dist = (e: React.TouchEvent) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
  const onTouchStart = (e: React.TouchEvent) => { if (e.touches.length === 2) pinch.current = { dist: dist(e), zoom }; };
  const onTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinch.current) setZoom(Math.min(4, Math.max(1, (pinch.current.zoom * dist(e)) / pinch.current.dist)));
  };
  const zoomBy = (d: number) => setZoom((z) => Math.min(4, Math.max(1, Math.round((z + d) * 4) / 4)));

  const sheetTable = openTable ? withPos.find((t) => t.externalId === openTable) : undefined;

  return (
    <div className="space-y-3">
      {canEdit && (
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl bg-foreground/5 p-1 text-sm" role="group" aria-label="Floor plan mode">
            {(["seat", "place"] as const).map((m) => (
              <button key={m} onClick={() => setMode(m)} aria-pressed={mode === m}
                className={`min-h-9 rounded-lg px-3 ${mode === m ? "bg-surface shadow-sm" : "text-muted"}`}>
                {m === "seat" ? "Seat guests" : "Place tables"}
              </button>
            ))}
          </div>
          {placing && (
            <>
              <button onClick={onSetUpTables} className={`${ui.btnGhost} min-h-9 px-3 py-1.5 text-sm`}><Hash className="h-4 w-4" /> Set up tables</button>
              <FloorplanUpload projectExternalId={projectExternalId} label="Replace plan" className={`${ui.btnGhost} min-h-9 px-3 py-1.5 text-sm`} />
              <button
                onClick={() => confirm("Remove the floor plan? Table pins are cleared; guests stay seated.") && start(async () => { const r = await deleteFloorplan(projectExternalId); if (r.error) setError(r.error); })}
                className={`${ui.btnGhost} min-h-9 border-transparent px-3 py-1.5 text-sm text-danger`}
              >
                <ImageOff className="h-4 w-4" /> Remove plan
              </button>
            </>
          )}
        </div>
      )}

      {placing && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-primary/35 bg-primary/10 p-3 text-sm" role="status">
          {tables.length === 0 ? (
            <span>No tables yet. Use <b>Set up tables</b> to create them from the plan.</span>
          ) : next ? (
            <span className="flex items-center gap-1.5"><MapPin className="h-4 w-4 text-accent" /> Tap the plan where <b>{next.name}</b> is.<HelpTip topic="floorplanPlace" className="-my-2" /></span>
          ) : unplaced.length > 0 ? (
            <span className="flex items-center gap-1.5">
              Skipped: {unplaced.map((t) => t.name).join(", ")}.
              <button onClick={() => setSkipped(new Set())} className="font-bold text-accent underline">Place them now</button>
            </span>
          ) : (
            <span className="flex items-center gap-1.5"><Check className="h-4 w-4 text-primary" /> All tables placed. Drag a pin to adjust it.</span>
          )}
          <span className="ml-auto flex gap-1.5">
            {next && <button onClick={() => setSkipped((s) => new Set(s).add(next.externalId))} className={`${ui.btnGhost} min-h-9 px-3 py-1 text-sm`}><SkipForward className="h-4 w-4" /> Skip</button>}
            <button onClick={undo} disabled={!history.length} className={`${ui.btnGhost} min-h-9 px-3 py-1 text-sm`}><Undo2 className="h-4 w-4" /> Undo</button>
            {!next && <button onClick={() => setMode("seat")} className={`${ui.btn} min-h-9 px-3 py-1 text-sm`}>Done</button>}
          </span>
        </div>
      )}

      {!placing && selected && (
        <p className="rounded-lg bg-blush px-3 py-2 text-sm" role="status">Tap a table on the plan to seat the selected guest.</p>
      )}
      {error && <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}

      <div className="relative overflow-hidden rounded-xl border border-line bg-white">
        <div
          className="max-h-[75dvh] overflow-auto [touch-action:pan-x_pan-y]"
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={() => (pinch.current = null)}
        >
          <div
            ref={img}
            onClick={onPlanClick}
            className={`relative ${placing && next ? "cursor-crosshair" : ""}`}
            style={{ width: `${zoom * 100}%`, aspectRatio: `${floorplan.width} / ${floorplan.height}` }}
          >
            {/* Signed Supabase URL, so next/image optimisation isn't used. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={floorplan.url} alt="Venue floor plan" draggable={false} className="pointer-events-none h-full w-full select-none object-contain" />
            {placed.map((t) => (
              <TablePin
                key={t.externalId}
                table={t}
                position={t.position!}
                seated={seatLoad(seatedAt(t.externalId), kidRule)}
                kids={kidRule ? seatedAt(t.externalId).filter((g) => g.isYoungChild).length : 0}
                canEdit={canEdit}
                selecting={!placing && selected !== null}
                placing={placing}
                active={dragPin === t.externalId}
                onTap={() => onPinTap(t)}
                onPointerDown={placing ? startPinDrag(t) : undefined}
              />
            ))}
          </div>
        </div>
        <div className="absolute bottom-2 right-2 flex overflow-hidden rounded-lg border border-line bg-surface shadow">
          <button onClick={() => zoomBy(-0.5)} disabled={zoom <= 1} aria-label="Zoom out" className="grid h-11 w-11 place-items-center disabled:opacity-40"><Minus className="h-4 w-4" /></button>
          <button onClick={() => zoomBy(0.5)} disabled={zoom >= 4} aria-label="Zoom in" className="grid h-11 w-11 place-items-center border-l border-line disabled:opacity-40"><Plus className="h-4 w-4" /></button>
        </div>
      </div>

      <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
        <span><span className="mr-1 inline-block h-3 w-3 rounded-full border-2 border-primary/60 bg-surface align-middle" />Empty</span>
        <span><span className="mr-1 inline-block h-3 w-3 rounded-full border-2 border-primary bg-blush align-middle" />Some seats taken</span>
        <span><span className="mr-1 inline-block h-3 w-3 rounded-full bg-primary align-middle" />Full</span>
        <span><span className="mr-1 inline-block h-3 w-3 rounded-full bg-accent align-middle" />Over capacity</span>
      </p>

      {!placing && unplaced.length > 0 && (
        <div className={`${ui.card} space-y-2`}>
          <p className="text-sm text-muted">Not on the plan yet{canEdit ? " (use Place tables to pin them)" : ""}:</p>
          <div className="flex flex-wrap gap-2">
            {unplaced.map((t) => (
              <button key={t.externalId} onClick={() => onPinTap(t)} className="min-h-11 rounded-full border border-line px-3 text-sm hover:border-accent">
                {t.name} · {fmtSeats(seatLoad(seatedAt(t.externalId), kidRule))}/{t.capacity}
              </button>
            ))}
          </div>
        </div>
      )}

      {sheetTable && (
        <Modal title={sheetTable.name} confirmDiscard={false} onClose={() => setOpenTable(null)}>
          <p className={`${ui.muted} mb-3 text-sm`}>{fmtSeats(seatLoad(seatedAt(sheetTable.externalId), kidRule))} of {sheetTable.capacity} seats taken</p>
          <div className="space-y-1.5">
            {seatedAt(sheetTable.externalId).map((g) => (
              <GuestChip key={g.externalId} guest={g} canEdit={canEdit} compact
                onEdit={canEdit ? () => { setOpenTable(null); onEditGuest(g); } : undefined}
                onUnseat={canEdit ? () => onUnseat(g) : undefined} />
            ))}
            {seatedAt(sheetTable.externalId).length === 0 && <p className="py-4 text-center text-sm text-muted">Nobody here yet. Tap a guest in the list, then this table.</p>}
          </div>
          {canEdit && (
            <button onClick={() => { setOpenTable(null); onEditTable(sheetTable); }} className={`${ui.btnGhost} mt-4`}>
              <Pencil className="h-4 w-4" /> Edit table
            </button>
          )}
        </Modal>
      )}
    </div>
  );
}
