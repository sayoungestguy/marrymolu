export type MemberDTO = { externalId: string; name: string; phone: string | null; role: string | null };

export type ShiftDTO = {
  externalId: string;
  duty: string;
  startAt: string | null; // UTC ISO
  endAt: string | null;
  location: string | null;
  isCheckedIn: boolean;
  member: MemberDTO | null;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

export function toMemberDTO(r: Row): MemberDTO {
  return { externalId: r.external_id, name: r.name, phone: r.phone ?? null, role: r.role ?? null };
}

export function toShiftDTO(r: Row): ShiftDTO {
  const m = Array.isArray(r.member) ? r.member[0] : r.member;
  return {
    externalId: r.external_id,
    duty: r.duty,
    startAt: r.start_at ?? null,
    endAt: r.end_at ?? null,
    location: r.location ?? null,
    isCheckedIn: !!r.is_checked_in,
    member: m ? toMemberDTO(m) : null,
  };
}
