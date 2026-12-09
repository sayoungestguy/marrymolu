export type Role = "owner" | "editor" | "viewer";

export type ProjectDTO = {
  externalId: string;
  name: string;
  coupleNames: string | null;
  weddingDate: string | null;
  venue: string | null;
  timeZone: string;
  church: { name: string; address: string | null; time: string | null } | null; // null = no church ceremony
  kidRule: KidRule | null; // null = every guest counts as one seat
  budgetTotal: number | null; // cents
  currency: string;
};

/** Children under `ageLimit` count as `seatWeight` seats (0, 0.5 or 1) at the banquet. */
export type KidRule = { ageLimit: number; seatWeight: number };

export type MemberDTO = {
  externalId: string;
  role: Role;
  profileExternalId: string;
  username: string;
  displayName: string | null;
  email: string;
};

export type InviteDTO = {
  externalId: string;
  email: string;
  role: Role;
  token: string;
  expiresAt: string;
  acceptedAt: string | null;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

export function toProjectDTO(r: Row): ProjectDTO {
  return {
    externalId: r.external_id,
    name: r.name,
    coupleNames: r.couple_names ?? null,
    weddingDate: r.wedding_date ?? null,
    venue: r.venue ?? null,
    timeZone: r.time_zone ?? "Asia/Singapore",
    church: r.has_church
      ? { name: r.church_name ?? "Church", address: r.church_address ?? null, time: r.church_time ? String(r.church_time).slice(0, 5) : null }
      : null,
    kidRule: r.kid_rule_enabled && r.kid_age_limit ? { ageLimit: Number(r.kid_age_limit), seatWeight: Number(r.kid_seat_weight ?? 0) } : null,
    budgetTotal: r.budget_total == null ? null : Number(r.budget_total),
    currency: r.currency ?? "SGD",
  };
}

export function toMemberDTO(r: Row): MemberDTO {
  const p = r.core_profiles ?? {};
  return {
    externalId: r.external_id,
    role: r.role,
    profileExternalId: p.external_id,
    username: p.username,
    displayName: p.display_name ?? null,
    email: p.email,
  };
}

export function toInviteDTO(r: Row): InviteDTO {
  return {
    externalId: r.external_id,
    email: r.email,
    role: r.role,
    token: r.token,
    expiresAt: r.expires_at,
    acceptedAt: r.accepted_at ?? null,
  };
}
