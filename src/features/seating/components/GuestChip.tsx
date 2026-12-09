"use client";

import { useDraggable } from "@dnd-kit/core";
import { Pencil, X } from "lucide-react";
import type { GuestDTO } from "../types";

const SIDE_BORDER = { bride: "border-l-accent", groom: "border-l-primary", both: "border-l-gold" } as const;

export function GuestChip({
  guest, canEdit, selected, compact, onSelect, onEdit, onUnseat,
}: {
  guest: GuestDTO; canEdit: boolean; selected?: boolean; compact?: boolean;
  onSelect?: () => void; onEdit?: () => void; onUnseat?: () => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: guest.externalId, disabled: !canEdit });
  const label = guest.groupLabel || guest.relationship;
  return (
    <div
      ref={setNodeRef}
      className={`flex items-center gap-1 rounded-lg border border-line border-l-4 bg-surface ${SIDE_BORDER[guest.side]} ${
        selected ? "outline-2 outline-accent" : ""
      } ${isDragging ? "opacity-40" : ""} ${guest.rsvp === "declined" ? "opacity-60" : ""}`}
    >
      <button
        type="button"
        {...listeners}
        {...attributes}
        onClick={onSelect}
        aria-pressed={selected}
        aria-label={`${guest.name}${canEdit ? (selected ? ", selected. Tap a table to seat" : ". Tap to select, or drag to a table") : ""}`}
        className={`flex min-w-0 flex-1 items-center gap-2 text-left ${compact ? "min-h-9 px-2 text-sm" : "min-h-11 px-2.5"} ${
          canEdit ? "cursor-grab touch-none active:cursor-grabbing" : "cursor-default"
        }`}
      >
        <span className="truncate">{guest.name}</span>
        {guest.dietary && <span title={guest.dietary} className="shrink-0 text-xs text-muted">🍽</span>}
        {guest.isYoungChild && <span title="Young child" className="shrink-0 text-xs">👶</span>}
        {guest.banquetPriority && (
          <span title={`Banquet priority ${guest.banquetPriority}`} className={`shrink-0 rounded px-1 text-[10px] font-bold leading-4 ${guest.banquetPriority === "A" ? "bg-primary text-primary-foreground" : guest.banquetPriority === "B" ? "bg-blush text-accent" : "bg-foreground/10 text-muted"}`}>
            {guest.banquetPriority}
          </span>
        )}
        {!compact && label && <span className="ml-auto shrink-0 truncate text-xs text-muted">{label}</span>}
        {!compact && guest.rsvp !== "attending" && (
          <span className={`shrink-0 rounded-full px-1.5 text-[11px] ${guest.rsvp === "declined" ? "bg-danger/10 text-danger" : "bg-gold/20"}`}>
            {guest.rsvp}
          </span>
        )}
      </button>
      {canEdit && onEdit && (
        <button type="button" onClick={onEdit} aria-label={`Edit ${guest.name}`} className={`flex shrink-0 items-center justify-center rounded-md text-muted hover:bg-foreground/5 ${compact ? "h-9 w-8" : "h-11 w-10"}`}>
          <Pencil className="h-3.5 w-3.5" />
        </button>
      )}
      {canEdit && onUnseat && (
        <button type="button" onClick={onUnseat} aria-label={`Unseat ${guest.name}`} className="flex h-9 w-8 shrink-0 items-center justify-center rounded-md text-muted hover:bg-foreground/5">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
