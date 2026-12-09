import type { KidRule } from "@/features/projects/types";
import type { GuestDTO, Priority } from "./types";

/** Seats one guest takes at the banquet: young children follow the project's kid rule, everyone else is 1. */
export const seatWeight = (g: Pick<GuestDTO, "isYoungChild">, rule: KidRule | null) => (rule && g.isYoungChild ? rule.seatWeight : 1);

/** Total seats a set of guests takes. */
export const seatLoad = (guests: Pick<GuestDTO, "isYoungChild">[], rule: KidRule | null) =>
  guests.reduce((n, g) => n + seatWeight(g, rule), 0);

/** 9.5 -> "9.5", 10 -> "10". */
export const fmtSeats = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

export const PRIORITY_LEVELS = ["A", "B", "C"] as const;
export const PRIORITY_LABEL: Record<Priority, string> = { A: "Must invite", B: "Nice to have", C: "If there's room" };

/** "A", " b ", "A (Baby Seat)" -> "A"/"B"; blank -> null; anything else -> undefined (invalid). */
export function parsePriority(v: string): Priority | null | undefined {
  const t = v.trim().toUpperCase();
  if (!t) return null;
  const m = t.match(/^([ABC])\b/);
  return m ? (m[1] as Priority) : undefined;
}

export type PriorityKey = Priority | "none";
export type EventCounts = Record<PriorityKey, { guests: number; kids: number; seats: number }>;

const emptyCounts = (): EventCounts => ({
  A: { guests: 0, kids: 0, seats: 0 }, B: { guests: 0, kids: 0, seats: 0 },
  C: { guests: 0, kids: 0, seats: 0 }, none: { guests: 0, kids: 0, seats: 0 },
});

/** Headcount per priority for church and banquet (declined guests excluded). */
export function priorityBreakdown(guests: GuestDTO[], rule: KidRule | null) {
  const church = emptyCounts(), banquet = emptyCounts();
  for (const g of guests) {
    if (g.rsvp === "declined") continue;
    const kid = Boolean(rule && g.isYoungChild);
    const add = (c: EventCounts, p: Priority | null, seats: number) => {
      const row = c[p ?? "none"];
      row.guests += 1; row.kids += kid ? 1 : 0; row.seats += seats;
    };
    if (g.events !== "banquet") add(church, g.churchPriority, 1);
    if (g.events !== "church") add(banquet, g.banquetPriority, seatWeight(g, rule));
  }
  return { church, banquet };
}

/** Totals for the priorities that are kept. */
export function keptTotals(c: EventCounts, keep: Set<PriorityKey>) {
  let guests = 0, kids = 0, seats = 0;
  for (const k of keep) { guests += c[k].guests; kids += c[k].kids; seats += c[k].seats; }
  return { guests, kids, seats };
}

export const tablesNeeded = (seats: number, perTable: number) => (perTable > 0 ? Math.ceil(seats / perTable) : 0);
