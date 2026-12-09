"use client";

import { useDroppable } from "@dnd-kit/core";
import { Pencil } from "lucide-react";
import { fmtSeats, seatLoad } from "../headcount";
import type { GuestDTO, TableDTO } from "../types";
import type { KidRule } from "@/features/projects/types";
import { GuestChip } from "./GuestChip";

export function TableCard({
  table, seated, suggested, canEdit, selecting, onSeatSelected, onEditTable, onEditGuest, onUnseat, kidRule = null,
}: {
  table: TableDTO; seated: GuestDTO[]; suggested: GuestDTO[]; canEdit: boolean; selecting: boolean;
  onSeatSelected: () => void; onEditTable: () => void; onEditGuest: (g: GuestDTO) => void; onUnseat: (g: GuestDTO) => void; kidRule?: KidRule | null;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `table:${table.externalId}`, disabled: !canEdit });
  const people = seated.length + suggested.length;
  const count = seatLoad([...seated, ...suggested], kidRule);
  const kids = kidRule ? [...seated, ...suggested].filter((g) => g.isYoungChild).length : 0;
  const over = count > table.capacity;
  return (
    <section
      ref={setNodeRef}
      aria-label={`${table.name}, ${fmtSeats(count)} of ${table.capacity} seats${kids ? `, ${kids} young children` : ""}`}
      className={`rounded-xl border bg-surface p-3.5 text-center transition ${
        isOver || selecting ? "border-2 border-dashed border-accent" : "border-line"
      }`}
    >
      <div className="flex items-start justify-between">
        <span className="w-9" />
        <button
          type="button"
          disabled={!selecting}
          onClick={onSeatSelected}
          className={`my-1 grid h-24 w-24 place-items-center border-2 font-display text-xl font-semibold ${
            table.shape === "rect" ? "rounded-xl" : "rounded-full"
          } ${over ? "border-accent text-accent" : "border-primary text-primary dark:text-foreground"} ${selecting ? "cursor-pointer hover:bg-accent/10" : "cursor-default"}`}
          aria-label={selecting ? `Seat selected guest at ${table.name}` : table.name}
        >
          <span className="line-clamp-2 px-2">{table.name}</span>
        </button>
        {canEdit ? (
          <button type="button" onClick={onEditTable} aria-label={`Edit ${table.name}`} className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-foreground/5">
            <Pencil className="h-4 w-4" />
          </button>
        ) : <span className="w-9" />}
      </div>
      <p className={`mb-2 text-sm ${over ? "font-bold text-accent" : "text-muted"}`}>
        {fmtSeats(count)} / {table.capacity}{kids > 0 && ` · ${kids}👶`}{over ? " · over capacity" : ""}
      </p>
      <div className="space-y-1.5 text-left">
        {seated.map((g) => (
          <GuestChip key={g.externalId} guest={g} canEdit={canEdit} compact onEdit={() => onEditGuest(g)} onUnseat={() => onUnseat(g)} />
        ))}
        {suggested.map((g) => (
          <div key={g.externalId} className="flex min-h-9 items-center rounded-lg border border-dashed border-accent/60 bg-accent/5 px-2 text-sm italic">
            {g.name}<span className="ml-auto text-xs not-italic text-accent">suggested</span>
          </div>
        ))}
        {people === 0 && <p className="py-2 text-center text-sm text-muted">{canEdit ? "Drop guests here" : "Empty"}</p>}
      </div>
    </section>
  );
}
