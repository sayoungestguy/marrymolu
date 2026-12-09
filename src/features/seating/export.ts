import type { Cell } from "@/lib/spreadsheet";
import { GUEST_COLUMNS } from "./template";
import { EVENT_LABEL, type GuestDTO, type TableDTO } from "./types";

const SIDE = { bride: "Bride", groom: "Groom", both: "Both" } as const;
const RSVP = { attending: "Attending", pending: "Pending", declined: "Declined" } as const;

/** Guests sorted by table (in table order), unseated last; same columns as the import template. */
export function seatingExportRows(guests: GuestDTO[], tables: TableDTO[]): Cell[][] {
  const order = new Map(tables.map((t, i) => [t.externalId, i]));
  const tableName = new Map(tables.map((t) => [t.externalId, t.name]));
  const nameOf = new Map(guests.map((g) => [g.externalId, g.name]));
  const rank = (g: GuestDTO) => (g.tableExternalId && order.has(g.tableExternalId) ? order.get(g.tableExternalId)! : Infinity);
  const sorted = [...guests].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  return [
    [...GUEST_COLUMNS],
    ...sorted.map((g) => [
      g.name, SIDE[g.side], g.relationship ?? "", g.groupLabel ?? "", g.dietary ?? "", RSVP[g.rsvp], EVENT_LABEL[g.events],
      g.plusOneOf ? (nameOf.get(g.plusOneOf) ?? "") : "", g.tableExternalId ? (tableName.get(g.tableExternalId) ?? "") : "",
      g.churchPriority ?? "", g.banquetPriority ?? "", g.isYoungChild ? "Yes" : "",
    ]),
  ];
}

/** The full guest list (church and banquet), sorted by name; same columns as the template. */
export function guestListRows(guests: GuestDTO[], tables: TableDTO[]): Cell[][] {
  const [header, ...rows] = seatingExportRows(guests, tables);
  return [header, ...rows.sort((a, b) => String(a[0]).localeCompare(String(b[0])))];
}
