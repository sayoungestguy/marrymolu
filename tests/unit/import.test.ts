import { describe, expect, it } from "vitest";
import { mapRows, MAX_IMPORT_ROWS, parseDate, parseStatus } from "@/features/tasks/import";
import { TEMPLATE_COLUMNS, TEMPLATE_EXAMPLES, templateCsv } from "@/features/tasks/template";

describe("parseDate", () => {
  it("reads ISO, DD/MM/YYYY, Excel serials and Date cells", () => {
    expect(parseDate("2027-01-15")).toBe("2027-01-15");
    expect(parseDate("15/01/2027")).toBe("2027-01-15");
    expect(parseDate(46402)).toBe("2027-01-15");
    expect(parseDate(new Date(Date.UTC(2027, 0, 15)))).toBe("2027-01-15");
    expect(parseDate("")).toBeNull();
  });
  it("rejects nonsense and impossible dates", () => {
    expect(parseDate("soon")).toBeUndefined();
    expect(parseDate("31/02/2027")).toBeUndefined();
  });
});

describe("parseStatus", () => {
  it("maps labels case-insensitively", () => {
    expect(parseStatus("In Progress")).toBe("in_progress");
    expect(parseStatus("DONE")).toBe("done");
    expect(parseStatus("")).toBe("todo");
    expect(parseStatus("maybe")).toBeUndefined();
  });
});

describe("mapRows", () => {
  it("round-trips the template", () => {
    const { rows, errors } = mapRows([[...TEMPLATE_COLUMNS], ...TEMPLATE_EXAMPLES]);
    expect(errors).toEqual([]);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ title: "Book the solemnisation venue", dueDate: "2027-01-15", status: "todo", tags: ["Venue", "Must-do"] });
    expect(rows[1].sheetRowRef).toBe("A12");
    expect(templateCsv().split("\r\n")[0]).toBe(TEMPLATE_COLUMNS.join(","));
  });
  it("accepts header aliases and skips blank rows", () => {
    const { rows, unknownHeaders } = mapRows([["Task", "Deadline", "Remarks", "Budget"], ["Florist", "01/03/2027", "peonies", 500], ["", "", "", ""]]);
    expect(rows).toEqual([expect.objectContaining({ title: "Florist", dueDate: "2027-03-01", notes: "peonies" })]);
    expect(unknownHeaders).toEqual(["Budget"]);
  });
  it("reports bad rows with line numbers", () => {
    const { rows, errors } = mapRows([["Title", "Due date", "Status"], ["", "2027-01-01", ""], ["Cake", "later", "nope"]]);
    expect(rows).toEqual([]);
    expect(errors[0]).toEqual({ line: 2, message: "missing title" });
    expect(errors[1].line).toBe(3);
  });
  it("requires a title column", () => {
    expect(mapRows([["Foo"], ["bar"]]).errors[0].message).toMatch(/Title/);
  });
  it("caps the row count", () => {
    const table = [["Title"], ...Array.from({ length: MAX_IMPORT_ROWS + 5 }, (_, i) => [`T${i}`])];
    const { rows, errors } = mapRows(table);
    expect(rows).toHaveLength(MAX_IMPORT_ROWS);
    expect(errors).toHaveLength(1);
  });
});
