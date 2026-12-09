import { describe, expect, it } from "vitest";
import { seatingExportRows } from "@/features/seating/export";
import { guestKey, mapGuestRows, MAX_GUEST_ROWS, normaliseTableName, parseRsvp, parseSide } from "@/features/seating/import";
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
    expect(rows).toHaveLength(3);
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
    externalId: o.name!, name: "", side: "both", relationship: null, groupLabel: null, events: "banquet", dietary: null, rsvp: "attending", plusOneOf: null, tableExternalId: null, ...o,
  });
  const guests = [g({ name: "Zed" }), g({ name: "Amy", tableExternalId: "t1", plusOneOf: "Zed", side: "bride" })];
  it("sorts seated first and re-imports cleanly", () => {
    const rows = seatingExportRows(guests, tables);
    expect(rows[0]).toEqual([...GUEST_COLUMNS]);
    expect(rows[1]).toEqual(["Amy", "Bride", "", "", "", "Attending", "Banquet", "Zed", "Table 1"]);
    const back = mapGuestRows(rows);
    expect(back.errors).toEqual([]);
    expect(back.rows.map((r) => [r.name, r.table, r.plusOneOf])).toEqual([["Amy", "Table 1", "Zed"], ["Zed", null, null]]);
  });
});
