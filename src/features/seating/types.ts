export const SIDES = ["bride", "groom", "both"] as const;
export const RSVPS = ["attending", "pending", "declined"] as const;
export type Side = (typeof SIDES)[number];
export type Rsvp = (typeof RSVPS)[number];
export type ConstraintType = "together" | "apart";
export const EVENTS = ["banquet", "church", "both"] as const;
export type GuestEvents = (typeof EVENTS)[number];
export const EVENT_LABEL: Record<GuestEvents, string> = { banquet: "Banquet", church: "Church", both: "Both" };
export const eventsFrom = (church: boolean, banquet: boolean): GuestEvents => (church && banquet ? "both" : church ? "church" : "banquet");
export const eventFlags = (e: GuestEvents) => ({ attends_church: e !== "banquet", attends_banquet: e !== "church" });

export type Priority = "A" | "B" | "C";
export const PRIORITIES = ["A", "B", "C"] as const;

export type GuestDTO = {
  externalId: string;
  name: string;
  side: Side;
  relationship: string | null;
  groupLabel: string | null;
  events: GuestEvents; // which events the guest is invited to; only banquet guests are seated
  dietary: string | null;
  rsvp: Rsvp;
  plusOneOf: string | null; // external id of the guest they accompany
  tableExternalId: string | null;
  churchPriority: Priority | null;
  banquetPriority: Priority | null;
  isYoungChild: boolean;
};

export type TablePosition = { x: number; y: number }; // fractions (0..1) of the floor-plan image
export type TableDTO = { externalId: string; name: string; capacity: number; shape: "round" | "rect"; position?: TablePosition | null };

export type FloorplanDTO = { externalId: string; url: string; width: number; height: number };

export type ConstraintDTO = { externalId: string; guestA: string; guestB: string; type: ConstraintType };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;
const one = (v: unknown): Row | null => (Array.isArray(v) ? (v[0] ?? null) : ((v as Row) ?? null));

export function toGuestDTO(r: Row): GuestDTO {
  return {
    externalId: r.external_id,
    name: r.name,
    side: r.side,
    relationship: r.relationship ?? null,
    groupLabel: r.group_label ?? null,
    events: eventsFrom(Boolean(r.attends_church), r.attends_banquet !== false),
    dietary: r.dietary ?? null,
    rsvp: r.rsvp_status,
    plusOneOf: one(r.plus_one)?.external_id ?? null,
    tableExternalId: one(one(r.seating_assignments)?.seating_tables)?.external_id ?? null,
    churchPriority: r.church_priority ?? null,
    banquetPriority: r.banquet_priority ?? null,
    isYoungChild: Boolean(r.is_young_child),
  };
}

export function toTableDTO(r: Row): TableDTO {
  return {
    externalId: r.external_id,
    name: r.name,
    capacity: r.capacity,
    shape: r.shape === "rect" ? "rect" : "round",
    position: r.is_placed ? { x: Number(r.pos_x), y: Number(r.pos_y) } : null,
  };
}

export function toFloorplanDTO(r: Row, url: string): FloorplanDTO {
  return { externalId: r.external_id, url, width: r.width, height: r.height };
}

export function toConstraintDTO(r: Row): ConstraintDTO {
  return { externalId: r.external_id, guestA: one(r.a)?.external_id, guestB: one(r.b)?.external_id, type: r.type };
}
