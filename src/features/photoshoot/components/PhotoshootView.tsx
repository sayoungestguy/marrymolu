"use client";

import { HelpTip } from "@/components/shared/HelpTip";
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, TouchSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowDown, ArrowUp, Clock, ExternalLink, GripVertical, MapPin, Pencil, Plus, Route } from "lucide-react";
import { useCallback, useEffect, useId, useState, useTransition } from "react";
import { reorderLocations } from "../actions";
import { mapsLinkFor, moveItem, routeLink } from "../route";
import type { LocationDTO, Permit } from "../types";
import { LocationDialog } from "./LocationDialog";
import { PhotoStrip } from "./PhotoStrip";
import { ui } from "@/lib/ui";

const PERMIT: Record<Permit, { label: string; cls: string }> = {
  approved: { label: "Permit ✓", cls: "bg-[#dbe8e1] text-[#234a3e]" },
  pending: { label: "Permit pending", cls: "bg-[#f1e6cf] text-[#634a1c]" },
  not_needed: { label: "No permit needed", cls: "bg-[#e5e8e6] text-[#3d4744]" },
};

function Stop({
  pid, loc, index, total, canEdit, onMove, onEdit,
}: { pid: string; loc: LocationDTO; index: number; total: number; canEdit: boolean; onMove: (to: number) => void; onEdit: () => void }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: loc.externalId, disabled: !canEdit });
  const permit = PERMIT[loc.permit];
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`grid grid-cols-[2.75rem_minmax(0,1fr)] gap-3 ${isDragging ? "relative z-10 opacity-80" : ""}`}>
      <div className="flex flex-col items-center gap-1">
        <span className="grid h-11 w-11 place-items-center rounded-full bg-accent font-display text-xl font-semibold text-accent-foreground">{index + 1}</span>
        {index < total - 1 && <span className="w-px flex-1 bg-line" aria-hidden />}
      </div>
      <article className={`${ui.card} mb-3 ${isDragging ? "shadow-lg" : ""}`}>
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-xl font-semibold leading-tight">{loc.name}</h2>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${permit.cls}`}>{permit.label}</span>
            </div>
            <p className="mt-1 flex flex-wrap gap-x-3 text-sm text-muted">
              {loc.timeSlot && <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{loc.timeSlot}</span>}
              {loc.address && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{loc.address}</span>}
            </p>
            {loc.notes && <p className="mt-1.5 whitespace-pre-line text-sm">{loc.notes}</p>}
            <a href={mapsLinkFor(loc)} target="_blank" rel="noreferrer" className="mt-1.5 inline-flex min-h-9 items-center gap-1 text-sm text-accent">
              <ExternalLink className="h-3.5 w-3.5" /> Open in Maps
            </a>
          </div>
          {canEdit && (
            <div className="flex shrink-0 items-center">
              <button ref={setActivatorNodeRef} {...listeners} {...attributes} aria-label={`Reorder ${loc.name}`}
                className="hidden h-10 w-8 cursor-grab touch-none items-center justify-center rounded-lg text-muted hover:bg-foreground/5 active:cursor-grabbing sm:flex">
                <GripVertical className="h-4 w-4" />
              </button>
              <button onClick={onEdit} aria-label={`Edit ${loc.name}`} className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-foreground/5">
                <Pencil className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
        <PhotoStrip pid={pid} location={loc} canEdit={canEdit} />
        {canEdit && total > 1 && (
          <div className="mt-3 flex gap-1 border-t border-line pt-2 sm:hidden">
            <button disabled={index === 0} onClick={() => onMove(index - 1)} className="inline-flex min-h-10 items-center gap-1 rounded-lg px-3 text-sm disabled:opacity-30">
              <ArrowUp className="h-4 w-4" /> Move up
            </button>
            <button disabled={index === total - 1} onClick={() => onMove(index + 1)} className="inline-flex min-h-10 items-center gap-1 rounded-lg px-3 text-sm disabled:opacity-30">
              <ArrowDown className="h-4 w-4" /> Move down
            </button>
          </div>
        )}
      </article>
    </li>
  );
}

export function PhotoshootView({ pid, canEdit, locations }: { pid: string; canEdit: boolean; locations: LocationDTO[] }) {
  const [order, setOrder] = useState(locations);
  useEffect(() => setOrder(locations), [locations]);
  const [dialog, setDialog] = useState<{ location?: LocationDTO } | null>(null);
  const [error, setError] = useState<string>();
  const [, start] = useTransition();
  const dndId = useId();
  const close = useCallback(() => setDialog(null), []);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const save = (next: LocationDTO[]) => {
    const before = order;
    setOrder(next);
    setError(undefined);
    start(async () => {
      const r = await reorderLocations(pid, next.map((l) => l.externalId)).catch(() => ({ error: "Couldn't save. Check your connection." }));
      if (r.error) { setOrder(before); setError(r.error); }
    });
  };
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const ids = order.map((l) => l.externalId);
    save(moveItem(order, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))));
  };
  const route = routeLink(order);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className={`${ui.h1} flex items-center gap-1`}>Photoshoot route<HelpTip topic="photoshoot" /></h1>
          <p className={ui.muted}>{order.length} {order.length === 1 ? "stop" : "stops"}{order.length > 1 && canEdit ? " · drag or use Move up/down to reorder" : ""}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {route && (
            <a href={route} target="_blank" rel="noreferrer" className={ui.btnForest}><Route className="h-4 w-4" /> Open full route</a>
          )}
          {canEdit && <button onClick={() => setDialog({})} className={ui.btn}><Plus className="h-4 w-4" /> Add location</button>}
        </div>
      </header>

      {error && <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}

      {order.length === 0 ? (
        <div className={`${ui.card} py-10 text-center text-muted`}>
          No locations yet. Add each photo spot in the order you&rsquo;ll visit, with its time slot and permit status.
        </div>
      ) : (
        <DndContext id={dndId} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={order.map((l) => l.externalId)} strategy={verticalListSortingStrategy}>
            <ol aria-label="Photoshoot stops in order">
              {order.map((loc, i) => (
                <Stop key={loc.externalId} pid={pid} loc={loc} index={i} total={order.length} canEdit={canEdit}
                  onMove={(to) => save(moveItem(order, i, to))} onEdit={() => setDialog({ location: loc })} />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      )}

      {dialog && <LocationDialog pid={pid} location={dialog.location} onClose={close} />}
    </div>
  );
}
