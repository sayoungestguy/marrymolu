export type MemberDTO = { externalId: string; name: string; phone: string | null; role: string | null; notes: string | null };

/** One volunteer on a duty, checked in separately. */
export type AssigneeDTO = { externalId: string; isCheckedIn: boolean; member: MemberDTO };

export type ShiftDTO = {
  externalId: string;
  duty: string;
  startAt: string | null; // UTC ISO
  endAt: string | null;
  location: string | null;
  assignees: AssigneeDTO[];
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;
const one = (v: unknown): Row | null => (Array.isArray(v) ? (v[0] ?? null) : ((v as Row) ?? null));

export function toMemberDTO(r: Row): MemberDTO {
  return { externalId: r.external_id, name: r.name, phone: r.phone ?? null, role: r.role ?? null, notes: r.notes ?? null };
}

export function toShiftDTO(r: Row): ShiftDTO {
  const assignees = ((r.assignees ?? []) as Row[])
    .map((a) => ({ a, m: one(a.member) }))
    .filter(({ m }) => m)
    .map(({ a, m }) => ({ externalId: a.external_id, isCheckedIn: Boolean(a.is_checked_in), member: toMemberDTO(m!) }))
    .sort((x, y) => x.member.name.localeCompare(y.member.name));
  return {
    externalId: r.external_id,
    duty: r.duty,
    startAt: r.start_at ?? null,
    endAt: r.end_at ?? null,
    location: r.location ?? null,
    assignees,
  };
}
