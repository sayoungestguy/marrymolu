import { describe, expect, it } from "vitest";
import { suggestSeating } from "../../src/features/seating/recommend";
import { toConstraintDTO, toGuestDTO, toTableDTO, type GuestDTO, type TableDTO } from "../../src/features/seating/types";
import { assertNoInternalIds } from "../../src/lib/dto";

let n = 0;
const g = (over: Partial<GuestDTO> = {}): GuestDTO => ({
  externalId: `g${++n}`, name: `Guest ${n}`, side: "bride", relationship: null, groupLabel: null, events: "banquet",
  dietary: null, rsvp: "attending", plusOneOf: null, tableExternalId: null, churchPriority: null, banquetPriority: null, isYoungChild: false, ...over,
});
const t = (id: string, capacity: number): TableDTO => ({ externalId: id, name: id, capacity, shape: "round" });
const tableCounts = (a: Record<string, string>) =>
  Object.values(a).reduce<Record<string, number>>((acc, id) => ((acc[id] = (acc[id] ?? 0) + 1), acc), {});

describe("suggestSeating", () => {
  it("keeps a group together at the tightest table that fits", () => {
    const fam = [1, 2, 3].map(() => g({ groupLabel: "Tan family" }));
    const { assignments, unplaced } = suggestSeating(fam, [t("big", 10), t("small", 4)], []);
    expect(unplaced).toEqual([]);
    expect(new Set(fam.map((x) => assignments[x.externalId]))).toEqual(new Set(["small"]));
  });

  it("joins group members who are already seated", () => {
    const sarah = g({ groupLabel: "Uni friends", tableExternalId: "t1" });
    const rachel = g({ groupLabel: "Uni friends" });
    const plus = g({ groupLabel: "Uni friends", plusOneOf: rachel.externalId });
    const { assignments } = suggestSeating([sarah, rachel, plus], [t("t1", 8), t("t2", 2)], []);
    expect(assignments[rachel.externalId]).toBe("t1");
    expect(assignments[plus.externalId]).toBe("t1");
  });

  it("never exceeds capacity and reports who could not be placed", () => {
    const guests = Array.from({ length: 7 }, () => g());
    const { assignments, unplaced } = suggestSeating(guests, [t("a", 3), t("b", 3)], []);
    expect(Object.keys(assignments)).toHaveLength(6);
    expect(unplaced).toHaveLength(1);
    expect(Math.max(...Object.values(tableCounts(assignments)))).toBeLessThanOrEqual(3);
  });

  it("seats plus-ones with their partner, including a partner already seated", () => {
    const host = g({ tableExternalId: "a" });
    const plus = g({ plusOneOf: host.externalId, side: "groom" });
    const { assignments } = suggestSeating([host, plus], [t("a", 4), t("b", 4)], []);
    expect(assignments[plus.externalId]).toBe("a");
    expect(assignments[host.externalId]).toBeUndefined(); // existing seats are not touched
  });

  it("respects apart constraints even within the same group", () => {
    const [x, y] = [g({ groupLabel: "uncles" }), g({ groupLabel: "uncles" })];
    const { assignments } = suggestSeating([x, y], [t("a", 10), t("b", 10)], [
      { externalId: "c1", guestA: x.externalId, guestB: y.externalId, type: "apart" },
    ]);
    expect(assignments[x.externalId]).not.toBe(assignments[y.externalId]);
  });

  it("keeps together pairs at one table and ignores declined guests", () => {
    const [x, y] = [g({ groupLabel: "uni" }), g({ groupLabel: "work", side: "groom" })];
    const declined = g({ rsvp: "declined" });
    const { assignments, unplaced } = suggestSeating([x, y, declined], [t("a", 2), t("b", 2)], [
      { externalId: "c1", guestA: x.externalId, guestB: y.externalId, type: "together" },
    ]);
    expect(assignments[x.externalId]).toBe(assignments[y.externalId]);
    expect(assignments[declined.externalId]).toBeUndefined();
    expect(unplaced).toEqual([]);
  });

  it("splits a big group but keeps it on as few tables as possible", () => {
    const fam = Array.from({ length: 6 }, () => g({ groupLabel: "Goh family", side: "groom" }));
    const { assignments } = suggestSeating(fam, [t("a", 4), t("b", 4), t("c", 4)], []);
    expect(Object.keys(tableCounts(assignments))).toHaveLength(2);
  });
});

describe("seating DTO mappers never leak internal ids", () => {
  it("guest, table, constraint", () => {
    const guest = toGuestDTO({
      id: 1, project_id: 2, plus_one_of: 3, external_id: "x", name: "A", side: "bride", rsvp_status: "attending",
      plus_one: { id: 3, external_id: "p" }, seating_assignments: { table_id: 9, seating_tables: { id: 9, external_id: "t" } },
    });
    expect(guest.tableExternalId).toBe("t");
    expect(guest.plusOneOf).toBe("p");
    assertNoInternalIds(guest);
    assertNoInternalIds(toTableDTO({ id: 1, project_id: 2, external_id: "t", name: "T1", capacity: 10, shape: "round" }));
    assertNoInternalIds(toConstraintDTO({ id: 1, guest_a_id: 2, external_id: "c", type: "apart", a: { external_id: "a" }, b: [{ external_id: "b" }] }));
  });
});
