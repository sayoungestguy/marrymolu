import type { ShiftDTO } from "./types";
import { utcToZoned } from "@/lib/timezone";

const HOUR = 3_600_000;

/** Shift ids where someone is double-booked (overlapping times). A duty without an end counts as 1 hour. */
export function findOverlaps(shifts: ShiftDTO[]): Set<string> {
  return new Set([...findClashes(shifts)].map((k) => k.split("|")[0]));
}

/** "shiftId|memberId" for every volunteer who is on two overlapping duties. */
export function findClashes(shifts: ShiftDTO[]): Set<string> {
  const clashes = new Set<string>();
  const timed = shifts
    .filter((s) => s.assignees.length && s.startAt)
    .map((s) => {
      const start = Date.parse(s.startAt!);
      return { s, start, end: s.endAt ? Date.parse(s.endAt) : start + HOUR, ids: new Set(s.assignees.map((a) => a.member.externalId)) };
    });
  for (let i = 0; i < timed.length; i++) {
    for (let j = i + 1; j < timed.length; j++) {
      const a = timed[i], b = timed[j];
      if (!(a.start < b.end && b.start < a.end)) continue;
      for (const m of a.ids) if (b.ids.has(m)) { clashes.add(`${a.s.externalId}|${m}`); clashes.add(`${b.s.externalId}|${m}`); }
    }
  }
  return clashes;
}

export type DayGroup = { date: string | null; shifts: ShiftDTO[] };

/** Group duties by local day (in the wedding's time zone), chronologically; undated last. */
export function groupByDay(shifts: ShiftDTO[], tz: string): DayGroup[] {
  const map = new Map<string | null, ShiftDTO[]>();
  for (const s of shifts) {
    const key = s.startAt ? utcToZoned(s.startAt, tz).date : null;
    map.set(key, [...(map.get(key) ?? []), s]);
  }
  return [...map.entries()]
    .sort(([a], [b]) => (a === null ? 1 : b === null ? -1 : a.localeCompare(b)))
    .map(([date, list]) => ({
      date,
      shifts: [...list].sort((x, y) => (x.startAt ?? "").localeCompare(y.startAt ?? "") || x.duty.localeCompare(y.duty)),
    }));
}

/** Digits and a leading + only, for tel: links. */
export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
