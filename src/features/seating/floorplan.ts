/** Pure helpers for the floor-plan view (shared by client, server and tests). */
import type { TableDTO, TablePosition } from "./types";

export const FLOORPLAN_BUCKET = "seating";
export const MAX_FLOORPLAN_BYTES = 8 * 1024 * 1024;
export const FLOORPLAN_MAX_SIDE = 2400; // keep table numbers legible after compression
export const MAX_NUMBERED_TABLES = 100;

export function isValidFloorplanPath(path: string, projectExternalId: string): boolean {
  const prefix = `${projectExternalId}/floorplan/`;
  return path.startsWith(prefix) && /^[0-9a-f-]{36}\.(jpe?g|png|webp)$/i.test(path.slice(prefix.length));
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * Convert a pointer position to a fraction of the plan image.
 * `rect` is the image's on-screen bounding box (already reflects zoom and scroll).
 */
export function pointToFraction(clientX: number, clientY: number, rect: { left: number; top: number; width: number; height: number }): TablePosition {
  if (rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 };
  const round = (v: number) => Math.round(v * 10000) / 10000;
  return { x: round(clamp01((clientX - rect.left) / rect.width)), y: round(clamp01((clientY - rect.top) / rect.height)) };
}

/** "Table {start}".."Table {start+count-1}", in order. */
export const numberedTableNames = (count: number, start = 1) =>
  Array.from({ length: Math.max(0, Math.min(count, MAX_NUMBERED_TABLES)) }, (_, i) => `Table ${start + i}`);

/** The numbered table names in that range that don't exist yet (case-insensitive). */
export function missingNumberedTables(existing: string[], count: number, start = 1): string[] {
  const have = new Set(existing.map((n) => n.trim().toLowerCase()));
  return numberedTableNames(count, start).filter((n) => !have.has(n.toLowerCase()));
}

/** One past the highest "Table N" in use (1 if none). */
export function nextTableNumber(existing: string[]): number {
  const nums = existing.map((n) => n.trim().match(/^table\s*(\d+)$/i)).filter(Boolean).map((m) => Number(m![1]));
  return nums.length ? Math.max(...nums) + 1 : 1;
}

/** Natural order so "Table 2" comes before "Table 10". */
export const naturalCompare = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });

/** Next table to place: first unplaced table in natural name order. */
export function nextUnplaced(tables: TableDTO[], skipped: Set<string> = new Set()): TableDTO | undefined {
  return [...tables].sort((a, b) => naturalCompare(a.name, b.name)).find((t) => !t.position && !skipped.has(t.externalId));
}

export type Occupancy = "empty" | "partial" | "full" | "over";
export function occupancy(seated: number, capacity: number): Occupancy {
  if (seated === 0) return "empty";
  if (seated > capacity) return "over";
  return seated === capacity ? "full" : "partial";
}

/** Short label for a pin: "Table 12" -> "12"; other names are kept (trimmed). */
export const pinLabel = (name: string) => {
  const m = name.match(/^table\s*(\d+)$/i);
  return m ? m[1] : name.length > 8 ? `${name.slice(0, 7)}…` : name;
};
