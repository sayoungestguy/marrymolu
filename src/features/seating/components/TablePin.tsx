"use client";

import { useDroppable } from "@dnd-kit/core";
import { occupancy, pinLabel } from "../floorplan";
import { fmtSeats } from "../headcount";
import type { TableDTO, TablePosition } from "../types";

const TONE = {
  empty: "border-primary/60 bg-surface text-primary dark:text-foreground",
  partial: "border-primary bg-blush text-foreground",
  full: "border-primary bg-primary text-primary-foreground",
  over: "border-accent bg-accent text-accent-foreground",
} as const;

/** A table pinned on the floor plan. Seat mode: drop/tap target. Place mode: draggable handle. */
export function TablePin({
  table, position, seated, kids = 0, canEdit, selecting, placing, active, onTap, onPointerDown,
}: {
  table: TableDTO; position: TablePosition; seated: number; kids?: number; canEdit: boolean; selecting: boolean; placing: boolean; active?: boolean;
  onTap: () => void; onPointerDown?: (e: React.PointerEvent) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `table:${table.externalId}`, disabled: !canEdit || placing });
  const tone = TONE[occupancy(seated, table.capacity)];
  return (
    <button
      ref={setNodeRef}
      type="button"
      data-pin={table.externalId}
      onClick={(e) => { e.stopPropagation(); onTap(); }}
      onPointerDown={onPointerDown}
      style={{ left: `${position.x * 100}%`, top: `${position.y * 100}%` }}
      aria-label={`${table.name}, ${fmtSeats(seated)} of ${table.capacity} seats${kids ? `, ${kids} young children` : ""}${selecting ? ". Tap to seat the selected guest here" : ""}`}
      className={`absolute z-10 flex min-h-11 min-w-11 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-2 px-1.5 leading-none shadow-md transition ${tone} ${
        isOver || active ? "scale-125 ring-4 ring-accent/50" : selecting ? "ring-2 ring-accent/60" : ""
      } ${placing ? "cursor-grab touch-none active:cursor-grabbing" : ""}`}
    >
      <span className="font-display text-base font-semibold">{pinLabel(table.name)}</span>
      <span className="text-[10px] opacity-80">{fmtSeats(seated)}/{table.capacity}{kids > 0 && ` ·${kids}👶`}</span>
    </button>
  );
}
