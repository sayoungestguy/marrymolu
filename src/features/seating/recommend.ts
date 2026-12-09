import type { ConstraintDTO, GuestDTO, TableDTO } from "./types";

export type Suggestion = {
  /** guest external id -> table external id, for guests that are currently unseated */
  assignments: Record<string, string>;
  /** unseated, non-declined guests that could not be placed */
  unplaced: string[];
};

const groupKeyOf = (g: GuestDTO) => `${g.side}|${(g.groupLabel || g.relationship || "").trim().toLowerCase()}`;

/**
 * Greedy seating suggestion. Already-seated guests stay where they are.
 * 1. Plus-ones and "together" pairs form units that are seated at the same table.
 * 2. Units are grouped by side + group label (or relationship); a whole group goes to the
 *    tightest table that fits it, otherwise it spills to tables already holding that group,
 *    then to tables with the same side, then to the emptiest table.
 * 3. "Apart" pairs never share a table; capacity is never exceeded.
 */
export function suggestSeating(
  guests: GuestDTO[], tables: TableDTO[], constraints: ConstraintDTO[], weight: (g: GuestDTO) => number = () => 1,
): Suggestion {
  const byId = new Map(guests.map((g) => [g.externalId, g]));
  const tableOf = new Map<string, string>(); // guest -> table (existing + suggested)
  const members = new Map(tables.map((t) => [t.externalId, new Set<string>()]));
  for (const g of guests) {
    if (g.tableExternalId && members.has(g.tableExternalId)) {
      tableOf.set(g.externalId, g.tableExternalId);
      members.get(g.tableExternalId)!.add(g.externalId);
    }
  }
  const load = (ids: Iterable<string>) => { let n = 0; for (const id of ids) n += weight(byId.get(id)!); return n; };
  const remaining = (t: TableDTO) => t.capacity - load(members.get(t.externalId)!);

  const apart = new Map<string, Set<string>>();
  const addApart = (a: string, b: string) => apart.set(a, (apart.get(a) ?? new Set()).add(b));
  for (const c of constraints) if (c.type === "apart") { addApart(c.guestA, c.guestB); addApart(c.guestB, c.guestA); }

  const candidates = guests.filter((g) => !tableOf.has(g.externalId) && g.rsvp !== "declined");
  const isCandidate = new Set(candidates.map((g) => g.externalId));

  // Union-find over candidates; links to already-seated guests become "anchors".
  const parent = new Map(candidates.map((g) => [g.externalId, g.externalId]));
  const find = (x: string): string => (parent.get(x) === x ? x : (parent.set(x, find(parent.get(x)!)), parent.get(x)!));
  const anchor = new Map<string, string>(); // guest -> table they should join
  const link = (a: string, b: string) => {
    if (isCandidate.has(a) && isCandidate.has(b)) parent.set(find(a), find(b));
    else if (isCandidate.has(a) && tableOf.has(b)) anchor.set(a, tableOf.get(b)!);
    else if (isCandidate.has(b) && tableOf.has(a)) anchor.set(b, tableOf.get(a)!);
  };
  for (const g of guests) if (g.plusOneOf && byId.has(g.plusOneOf)) link(g.externalId, g.plusOneOf);
  for (const c of constraints) if (c.type === "together") link(c.guestA, c.guestB);

  const unitMap = new Map<string, string[]>();
  for (const g of candidates) {
    const root = find(g.externalId);
    unitMap.set(root, [...(unitMap.get(root) ?? []), g.externalId]);
  }
  const units = [...unitMap.values()];

  const conflicts = (unit: string[], t: TableDTO) =>
    unit.some((id) => [...members.get(t.externalId)!].some((m) => apart.get(id)?.has(m)));
  const internalConflict = (unit: string[]) => unit.some((id) => unit.some((o) => apart.get(id)?.has(o)));
  const canPlace = (unit: string[], t: TableDTO) =>
    remaining(t) >= load(unit) && !conflicts(unit, t) && (unit.length === 1 || !internalConflict(unit));
  const place = (unit: string[], t: TableDTO) => {
    for (const id of unit) { tableOf.set(id, t.externalId); members.get(t.externalId)!.add(id); }
  };
  const countAt = (t: TableDTO, pred: (g: GuestDTO) => boolean) =>
    [...members.get(t.externalId)!].filter((id) => pred(byId.get(id)!)).length;

  const assignments: Record<string, string> = {};
  const unplaced: string[] = [];
  const record = (unit: string[], t: TableDTO) => { place(unit, t); unit.forEach((id) => (assignments[id] = t.externalId)); };

  const placeUnit = (unit: string[], key: string, side: string): boolean => {
    const ranked = tables
      .filter((t) => canPlace(unit, t))
      .map((t) => ({
        t,
        sameGroup: countAt(t, (g) => groupKeyOf(g) === key),
        sameSide: countAt(t, (g) => g.side === side),
        others: countAt(t, (g) => g.side !== side),
      }))
      .sort((a, b) =>
        b.sameGroup - a.sameGroup ||
        (b.sameSide > 0 && b.others === 0 ? 1 : 0) - (a.sameSide > 0 && a.others === 0 ? 1 : 0) ||
        remaining(b.t) - remaining(a.t),
      );
    if (ranked.length) { record(unit, ranked[0].t); return true; }
    if (unit.length > 1) { // too big for any table: seat members individually
      let ok = true;
      for (const id of unit) ok = placeUnit([id], key, side) && ok;
      return ok;
    }
    unplaced.push(unit[0]);
    return false;
  };

  // Anchored units first (join a partner who is already seated).
  const free: string[][] = [];
  for (const unit of units) {
    const target = unit.map((id) => anchor.get(id)).find(Boolean);
    const t = target ? tables.find((x) => x.externalId === target) : undefined;
    if (t && canPlace(unit, t)) record(unit, t);
    else free.push(unit);
  }

  // Group the rest and seat the biggest groups first.
  const groups = new Map<string, string[][]>();
  for (const unit of free) {
    const key = groupKeyOf(byId.get(unit[0])!);
    groups.set(key, [...(groups.get(key) ?? []), unit]);
  }
  const ordered = [...groups.entries()].sort(
    ([, a], [, b]) => b.flat().length - a.flat().length,
  );
  for (const [key, groupUnits] of ordered) {
    const all = groupUnits.flat();
    const side = byId.get(all[0])!.side;
    // Prefer a table that already holds this group, then the tightest fit.
    const whole = tables
      .filter((t) => canPlace(all, t))
      .sort(
        (a, b) =>
          countAt(b, (g) => groupKeyOf(g) === key) - countAt(a, (g) => groupKeyOf(g) === key) ||
          remaining(a) - remaining(b),
      )[0];
    if (whole) { record(all, whole); continue; }
    for (const unit of [...groupUnits].sort((a, b) => b.length - a.length)) placeUnit(unit, key, side);
  }

  return { assignments, unplaced };
}
