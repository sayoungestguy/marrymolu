import { describe, expect, it } from "vitest";
import { seatingExportRows } from "@/features/seating/export";
import { guestKey, mapGuestRows, MAX_GUEST_ROWS, normaliseTableName, parseRsvp, parseSide } from "@/features/seating/import";
import { fmtSeats, keptTotals, parsePriority, priorityBreakdown, seatLoad, tablesNeeded } from "@/features/seating/headcount";
import { GUEST_COLUMNS, guestTemplateRows } from "@/features/seating/template";
import type { GuestDTO, TableDTO } from "@/features/seating/types";

describe("parseSide / parseRsvp", () => {
  it("accepts common spellings", () => {
    expect(parseSide("Bride's")).toBe("bride");
    expect(parseSide("G")).toBe("groom");
    expect(parseSide("")).toBe("both");
    expect(parseSide("aunt")).toBeUndefined();
    expect(parseRsvp("Yes")).toBe("attending");
    expect(parseRsvp("not attending")).toBe("declined");
    expect(parseRsvp("")).toBe("pending");
    expect(parseRsvp("perhaps?")).toBeUndefined();
  });
  it("turns bare numbers into table names", () => {
    expect(normaliseTableName("3")).toBe("Table 3");
    expect(normaliseTableName("VIP")).toBe("VIP");
  });
});

describe("mapGuestRows", () => {
  it("round-trips the template", () => {
    const { rows, errors } = mapGuestRows(guestTemplateRows());
    expect(errors).toEqual([]);
    expect(rows).toHaveLength(4);
    expect(rows[1]).toMatchObject({ name: "Lim Mei Ling", side: "groom", dietary: "Vegetarian", plusOneOf: "Tan Wei Ming", table: "Table 1" });
    expect(rows[2]).toMatchObject({ rsvp: "pending", table: null });
  });
  it("accepts header aliases", () => {
    const { rows, unknownHeaders } = mapGuestRows([["Guest Name", "Diet", "Table No", "Phone"], ["Ann", "Halal", 4, "9123"]]);
    expect(rows[0]).toMatchObject({ name: "Ann", dietary: "Halal", table: "Table 4" });
    expect(unknownHeaders).toEqual(["Phone"]);
  });
  it("flags missing names, duplicates, bad values and self plus-ones", () => {
    const { rows, errors } = mapGuestRows([
      ["Name", "Side", "RSVP", "Plus-one of"],
      ["Ann", "", "", ""],
      ["", "Bride", "", ""],
      ["Dee", "", "", ""],
      ["Bob", "uncle", "maybe later", ""],
      ["Cat", "", "", "Cat"],
    ]);
    expect(rows.map((r) => r.name)).toEqual(["Ann", "Dee"]);
    expect(errors.map((e) => e.line)).toEqual([3, 5, 6]);
  });
  it("skips repeats by Name + Side + Relationship, ignoring case", () => {
    const { rows, duplicates, errors } = mapGuestRows([
      ["Name", "Side", "Relationship"],
      ["Ann Tan", "Bride", "Aunt"],
      ["ann  tan ", "bride", "AUNT"],
      ["Ann Tan", "Groom", "Aunt"],
      ["Ann Tan", "Bride", "Cousin"],
    ]);
    expect(errors).toEqual([]);
    expect(rows).toHaveLength(3);
    expect(duplicates).toEqual([{ line: 3, message: "same name, side and relationship as row 2" }]);
    expect(guestKey({ name: " Ann  TAN", side: "bride", relationship: null })).toBe(guestKey({ name: "ann tan", side: "BRIDE", relationship: "" }));
  });
  it("requires a Name column and caps rows", () => {
    expect(mapGuestRows([["Foo"], ["x"]]).errors[0].message).toMatch(/Name/);
    const big = [["Name"], ...Array.from({ length: MAX_GUEST_ROWS + 3 }, (_, i) => [`G${i}`])];
    expect(mapGuestRows(big).rows).toHaveLength(MAX_GUEST_ROWS);
  });
});

describe("seatingExportRows", () => {
  const tables: TableDTO[] = [{ externalId: "t1", name: "Table 1", capacity: 10, shape: "round" }];
  const g = (o: Partial<GuestDTO>): GuestDTO => ({
    externalId: o.name!, name: "", side: "both", relationship: null, groupLabel: null, events: "banquet", dietary: null, rsvp: "attending", plusOneOf: null, tableExternalId: null, churchPriority: null, banquetPriority: null, isYoungChild: false, ...o,
  });
  const guests = [g({ name: "Zed" }), g({ name: "Amy", tableExternalId: "t1", plusOneOf: "Zed", side: "bride" })];
  it("sorts seated first and re-imports cleanly", () => {
    const rows = seatingExportRows(guests, tables);
    expect(rows[0]).toEqual([...GUEST_COLUMNS]);
    expect(rows[1]).toEqual(["Amy", "Bride", "", "", "", "Attending", "Banquet", "Zed", "Table 1", "", "", ""]);
    const back = mapGuestRows(rows);
    expect(back.errors).toEqual([]);
    expect(back.rows.map((r) => [r.name, r.table, r.plusOneOf])).toEqual([["Amy", "Table 1", "Zed"], ["Zed", null, null]]);
  });
});

describe("priority, kid rule and invite columns", () => {
  it("reads the planning-sheet layout (Inviter, Invite to Church/Banquet, priorities, baby seat)", () => {
    const { rows, errors } = mapGuestRows([
      ["Potential Guest Name", "Inviter", "Relationship", "Invite to Church", "Church Priority", "Invite to Banquet", "Banquet Priority"],
      ["Jo's Dad", "Bride", "Jo parents", "Yes Church", "A", "Yes Banquet", "A"],
      ["Colleague", "Groom", "Work", "Yes Church", "B", "No Banquet", ""],
      ["Baby Lim", "Bride", "Family", "No Church", "", "Yes Banquet", "A (Baby Seat)"],
      ["Nobody", "Bride", "Other", "No Church", "", "No Banquet", ""],
      ["Bad", "Bride", "Other", "Yes", "Z", "Yes", "A"],
    ]);
    expect(rows.map((r) => [r.name, r.side, r.events, r.churchPriority, r.banquetPriority, r.isYoungChild])).toEqual([
      ["Jo's Dad", "bride", "both", "A", "A", false],
      ["Colleague", "groom", "church", "B", null, false],
      ["Baby Lim", "bride", "banquet", null, "A", true],
    ]);
    expect(errors.map((e) => e.line)).toEqual([5, 6]);
  });
  it("parses priorities", () => {
    expect(["A", " b ", "c", "", "A (Baby Seat)", "Z"].map(parsePriority)).toEqual(["A", "B", "C", null, "A", undefined]);
  });
});

describe("headcount with the kid rule", () => {
  const base = { externalId: "", name: "", side: "both", relationship: null, groupLabel: null, events: "banquet", dietary: null, rsvp: "attending", plusOneOf: null, tableExternalId: null, churchPriority: null, banquetPriority: null, isYoungChild: false } as const;
  const kid = { ...base, isYoungChild: true };
  it("weights young children only when the rule is on", () => {
    expect(seatLoad([base, kid, kid], null)).toBe(3);
    expect(seatLoad([base, kid, kid], { ageLimit: 6, seatWeight: 0 })).toBe(1);
    expect(seatLoad([base, kid, kid], { ageLimit: 6, seatWeight: 0.5 })).toBe(2);
    expect(fmtSeats(9.5)).toBe("9.5");
  });
  it("breaks down by priority and keeps chosen levels", () => {
    const guests = [
      { ...base, banquetPriority: "A" as const }, { ...base, banquetPriority: "B" as const },
      { ...kid, banquetPriority: "A" as const }, { ...base, events: "both" as const, churchPriority: "A" as const, banquetPriority: "C" as const },
      { ...base, rsvp: "declined" as const, banquetPriority: "A" as const },
    ];
    const { church, banquet } = priorityBreakdown(guests, { ageLimit: 6, seatWeight: 0.5 });
    expect(banquet.A).toEqual({ guests: 2, kids: 1, seats: 1.5 });
    expect(church.A.guests).toBe(1);
    expect(keptTotals(banquet, new Set(["A", "B"]))).toEqual({ guests: 3, kids: 1, seats: 2.5 });
    expect(tablesNeeded(21, 10)).toBe(3);
  });
});
