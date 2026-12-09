import { describe, expect, it } from "vitest";
import { checkMember, mapMemberRows, memberKey, parsePasted, volunteerTemplateRows } from "../../src/features/volunteers/import";
import { MAX_VOLUNTEER_ROWS } from "../../src/features/volunteers/schema";
import { neutraliseFormula, toCsv } from "../../src/lib/spreadsheet";
import { fromDMY, maskDMY, toDMY } from "../../src/lib/dates";

describe("volunteer import", () => {
  it("round-trips the template", () => {
    const { rows, errors } = mapMemberRows(volunteerTemplateRows());
    expect(errors).toEqual([]);
    expect(rows[0]).toEqual({ name: "Marcus Lee", phone: "+65 9123 4567", role: "Groomsman, Best man", notes: "Confirmed" });
  });
  it("reads the planning-sheet layout (Role 1, Confirmed, Role 2, Confirmed)", () => {
    const { rows } = mapMemberRows([
      ["Name", "Role 1", "Confirmed", "Role 2", "Confirmed"],
      ["Marcus", "Groomsman/Best Man", "Best man", "", ""],
      ["Wei Hao", "Groomsman", "Driver", "Church Usher", "Yes"],
    ]);
    expect(rows.map((r) => [r.name, r.role, r.notes])).toEqual([
      ["Marcus", "Groomsman/Best Man", "Best man"],
      ["Wei Hao", "Groomsman, Church Usher", "Driver · Yes"],
    ]);
  });
  it("rejects formula injection, bad phones and long text; skips repeats", () => {
    const { rows, errors, duplicates } = mapMemberRows([
      ["Name", "Phone", "Role"],
      ["=HYPERLINK(\"http://x\")", "", ""],
      ["Amy", "call me", ""],
      ["Bob", "", "@SUM(A1)"],
      ["Cat", "+65 (9123)-4567", "Usher"],
      ["cat ", "+65 91234567", ""],
      ["X".repeat(81), "", ""],
      ["", "", ""],
    ]);
    expect(rows.map((r) => r.name)).toEqual(["Cat"]);
    expect(duplicates).toBe(1);
    expect(errors.map((e) => e.line)).toEqual([2, 3, 4, 7]);
    expect(errors[0].message).toMatch(/can't start with/);
    expect(errors[1].message).toMatch(/Phone/);
  });
  it("caps the number of rows", () => {
    const big = [["Name"], ...Array.from({ length: MAX_VOLUNTEER_ROWS + 5 }, (_, i) => [`V${i}`])];
    expect(mapMemberRows(big).rows).toHaveLength(MAX_VOLUNTEER_ROWS);
  });
  it("matches people by name + phone digits", () => {
    expect(memberKey({ name: " Kel  Teo", phone: "+65 9123-4567" })).toBe(memberKey({ name: "kel teo", phone: "6591234567" }));
    expect(memberKey({ name: "Kel", phone: null })).not.toBe(memberKey({ name: "Kel", phone: "9" }));
    expect(checkMember({ name: "", phone: "", role: "", notes: "" }).error).toMatch(/name/);
  });
  it("parses pasted rows", () => {
    expect(parsePasted("A\t1\tUsher\r\nB\t2\t\n\n")).toEqual([["A", "1", "Usher"], ["B", "2", ""]]);
  });
  it("neutralises formulas in CSV exports but keeps phone numbers", () => {
    expect(neutraliseFormula("=1+1")).toBe("'=1+1");
    expect(neutraliseFormula("@cmd")).toBe("'@cmd");
    expect(neutraliseFormula("+65 9123 4567")).toBe("+65 9123 4567");
    expect(neutraliseFormula("-20")).toBe("-20");
    expect(toCsv([["=2+3", 5]])).toBe("'=2+3,5\r\n");
  });
});

describe("dd/mm/yyyy dates", () => {
  it("converts both ways", () => {
    expect(toDMY("2027-09-18")).toBe("18/09/2027");
    expect(toDMY(null)).toBe("");
    expect(fromDMY("18/09/2027")).toBe("2027-09-18");
    expect(fromDMY("1/2/2027")).toBe("2027-02-01");
    expect(fromDMY("18-09-2027")).toBe("2027-09-18");
    expect(fromDMY("")).toBe("");
  });
  it("rejects impossible or US-style dates", () => {
    expect(fromDMY("31/02/2027")).toBeNull();
    expect(fromDMY("09/18/2027")).toBeNull();
    expect(fromDMY("2027-09-18")).toBeNull();
  });
  it("adds slashes while typing", () => {
    expect(maskDMY("18")).toBe("18");
    expect(maskDMY("1809")).toBe("18/09");
    expect(maskDMY("18092027")).toBe("18/09/2027");
    expect(maskDMY("18/09/2027")).toBe("18/09/2027");
  });
});
