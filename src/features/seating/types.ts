export const SIDES = ["bride", "groom", "both"] as const;
export const RSVPS = ["attending", "pending", "declined"] as const;
export type Side = (typeof SIDES)[number];
export type Rsvp = (typeof RSVPS)[number];
export type ConstraintType = "together" | "apart";

export type GuestDTO = {
  externalId: string;
  name: string;
  side: Side;
  relationship: string | null;
  groupLabel: string | null;
  dietary: string | null;
  rsvp: Rsvp;
  plusOneOf: string | null; // external id of the guest they accompany
  tableExternalId: string | null;
};

export type TableDTO = { externalId: string; name: string; capacity: number; shape: "round" | "rect" };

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
    dietary: r.dietary ?? null,
    rsvp: r.rsvp_status,
    plusOneOf: one(r.plus_one)?.external_id ?? null,
    tableExternalId: one(one(r.seating_assignments)?.seating_tables)?.external_id ?? null,
  };
}

export function toTableDTO(r: Row): TableDTO {
  return { externalId: r.external_id, name: r.name, capacity: r.capacity, shape: r.shape === "rect" ? "rect" : "round" };
}

export function toConstraintDTO(r: Row): ConstraintDTO {
  return { externalId: r.external_id, guestA: one(r.a)?.external_id, guestB: one(r.b)?.external_id, type: r.type };
}
