import { describe, expect, it } from "vitest";
import { findClashes, findOverlaps, groupByDay, initials, telHref } from "../../src/features/volunteers/runsheet";
import { toShiftDTO, type ShiftDTO } from "../../src/features/volunteers/types";
import { assertNoInternalIds } from "../../src/lib/dto";
import { formatTime, utcToZoned, zonedToUtc } from "../../src/lib/timezone";

const kelvin = { externalId: "m1", name: "Kelvin Teo", phone: "+65 9123 4567", role: null, notes: null };
type M = typeof kelvin;
const s = (id: string, startAt: string | null, endAt: string | null = null, ...members: M[]): ShiftDTO => ({
  externalId: id, duty: id, startAt, endAt, location: null,
  assignees: (members.length ? members : [kelvin]).map((member) => ({ externalId: `${id}-${member.externalId}`, isCheckedIn: false, member })),
});

describe("time zones", () => {
  it("converts Singapore local time to UTC and back", () => {
    const utc = zonedToUtc("2027-09-18", "18:30", "Asia/Singapore");
    expect(utc.toISOString()).toBe("2027-09-18T10:30:00.000Z");
    expect(utcToZoned(utc.toISOString(), "Asia/Singapore")).toEqual({ date: "2027-09-18", time: "18:30" });
    expect(formatTime(utc.toISOString(), "Asia/Singapore")).toBe("6:30pm");
  });
  it("handles daylight saving zones", () => {
    expect(zonedToUtc("2027-07-01", "09:00", "America/New_York").toISOString()).toBe("2027-07-01T13:00:00.000Z");
    expect(zonedToUtc("2027-01-15", "09:00", "America/New_York").toISOString()).toBe("2027-01-15T14:00:00.000Z");
  });
  it("puts late-night UTC times on the right local day", () => {
    expect(utcToZoned("2027-09-17T17:00:00.000Z", "Asia/Singapore").date).toBe("2027-09-18");
  });
});

describe("run sheet", () => {
  it("flags only overlapping duties of the same volunteer", () => {
    const other = { ...kelvin, externalId: "m2" };
    const clashes = findOverlaps([
      s("a", "2027-09-18T10:00:00Z", "2027-09-18T12:00:00Z"),
      s("b", "2027-09-18T11:00:00Z"), // inside a
      s("c", "2027-09-18T12:00:00Z", "2027-09-18T13:00:00Z"), // starts exactly when a and b end: no clash
      s("d", "2027-09-18T10:30:00Z", null, other),
      s("e", null),
    ]);
    expect([...clashes].sort()).toEqual(["a", "b"]);
  });
  it("checks every person on a shared duty", () => {
    const amy = { ...kelvin, externalId: "m2", name: "Amy" };
    const clashes = findClashes([
      s("usher", "2027-09-18T10:00:00Z", "2027-09-18T11:00:00Z", kelvin, amy),
      s("desk", "2027-09-18T10:30:00Z", null, amy),
    ]);
    expect([...clashes].sort()).toEqual(["desk|m2", "usher|m2"]);
  });
  it("groups by local day with undated last", () => {
    const groups = groupByDay([s("late", "2027-09-18T12:00:00Z"), s("x", null), s("early", "2027-09-17T23:00:00Z")], "Asia/Singapore");
    expect(groups.map((g) => g.date)).toEqual(["2027-09-18", null]);
    expect(groups[0].shifts.map((x) => x.externalId)).toEqual(["early", "late"]);
  });
  it("formats helpers", () => {
    expect(telHref("+65 9123-4567")).toBe("tel:+6591234567");
    expect(initials("Kelvin Teo")).toBe("KT");
  });
  it("shift DTO never leaks internal ids", () => {
    const dto = toShiftDTO({
      id: 1, project_id: 2, external_id: "s", duty: "Usher",
      assignees: [{ id: 9, shift_id: 1, member_id: 3, external_id: "a", is_checked_in: true, member: { id: 3, external_id: "m", name: "K" } }],
    });
    assertNoInternalIds(dto);
    assertNoInternalIds(dto.assignees[0]);
    assertNoInternalIds(dto.assignees[0].member);
    expect(dto.assignees[0].isCheckedIn).toBe(true);
  });
});
