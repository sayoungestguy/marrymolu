import { describe, expect, it } from "vitest";
import { buildSheetLink, normaliseRowRef, parseSheetUrl } from "../../src/features/sheets/link";

const ID = "1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789";

describe("sheets link helpers", () => {
  it("parses URL with gid", () => {
    expect(parseSheetUrl(`https://docs.google.com/spreadsheets/d/${ID}/edit#gid=42`)).toEqual({ spreadsheetId: ID, gid: "42" });
  });
  it("accepts a bare id and rejects junk", () => {
    expect(parseSheetUrl(ID)?.spreadsheetId).toBe(ID);
    expect(parseSheetUrl("https://example.com")).toBeNull();
  });
  it("normalises row refs", () => {
    expect(normaliseRowRef("12")).toBe("A12");
    expect(normaliseRowRef("b7")).toBe("B7");
    expect(normaliseRowRef("A12:F12")).toBe("A12:F12");
    expect(normaliseRowRef("hello")).toBeNull();
  });
  it("builds deep links", () => {
    expect(buildSheetLink(ID, "42", "A12")).toBe(`https://docs.google.com/spreadsheets/d/${ID}/edit#gid=42&range=A12`);
    expect(buildSheetLink(ID, null)).toBe(`https://docs.google.com/spreadsheets/d/${ID}/edit`);
  });
});
