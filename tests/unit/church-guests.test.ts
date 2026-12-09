import { describe, expect, it } from "vitest";
import { projectSchema } from "@/features/projects/schema";
import { toProjectDTO } from "@/features/projects/types";
import { guestListRows } from "@/features/seating/export";
import { mapGuestRows, parseEvents } from "@/features/seating/import";
import { guestTemplateRows } from "@/features/seating/template";
import { eventFlags, eventsFrom, toGuestDTO, type GuestDTO } from "@/features/seating/types";
import { assertNoInternalIds } from "@/lib/dto";

describe("guest events", () => {
  it("parses common spellings", () => {
    expect(parseEvents("")).toBe("banquet");
    expect(parseEvents("Dinner")).toBe("banquet");
    expect(parseEvents("Church only")).toBe("church");
    expect(parseEvents("Church + Banquet")).toBe("both");
    expect(parseEvents("church/banquet")).toBe("both");
    expect(parseEvents("BOTH")).toBe("both");
    expect(parseEvents("tea ceremony")).toBeUndefined();
  });
  it("maps to and from the two DB flags", () => {
    expect(eventFlags("church")).toEqual({ attends_church: true, attends_banquet: false });
    expect(eventFlags("both")).toEqual({ attends_church: true, attends_banquet: true });
    expect(eventsFrom(false, true)).toBe("banquet");
    const g = toGuestDTO({ id: 1, project_id: 2, external_id: "x", name: "A", side: "bride", rsvp_status: "pending", attends_church: true, attends_banquet: false });
    expect(g.events).toBe("church");
    assertNoInternalIds(g);
  });
  it("template has an Event column that round-trips", () => {
    const { rows, errors } = mapGuestRows(guestTemplateRows());
    expect(errors).toEqual([]);
    expect(rows.map((r) => r.events)).toEqual(["both", "banquet", "church", "banquet"]);
    const bad = mapGuestRows([["Name", "Event"], ["A", "picnic"]]);
    expect(bad.errors[0].message).toMatch(/unknown event/);
  });
  it("guest list download is sorted by name with the Event column", () => {
    const g = (name: string, events: GuestDTO["events"]): GuestDTO => ({
      externalId: name, name, side: "both", relationship: null, groupLabel: null, events, dietary: null, rsvp: "pending", plusOneOf: null, tableExternalId: null, churchPriority: null, banquetPriority: null, isYoungChild: false,
    });
    const rows = guestListRows([g("Zed", "church"), g("Amy", "both")], []);
    expect(rows.slice(1).map((r) => [r[0], r[6]])).toEqual([["Amy", "Both"], ["Zed", "Church"]]);
  });
});

describe("church settings", () => {
  const base = { name: "W", coupleNames: "", weddingDate: "", venue: "", timeZone: "Asia/Singapore", churchName: "", churchAddress: "", churchTime: "" };
  it("is optional", () => {
    const r = projectSchema.safeParse(base);
    expect(r.success && r.data.hasChurch).toBe(false);
  });
  it("needs a church name when switched on", () => {
    expect(projectSchema.safeParse({ ...base, hasChurch: "on" }).success).toBe(false);
    const r = projectSchema.safeParse({ ...base, hasChurch: "on", churchName: "St Andrew's", churchTime: "10:30" });
    expect(r.success && r.data).toMatchObject({ hasChurch: true, churchName: "St Andrew's", churchTime: "10:30" });
    expect(projectSchema.safeParse({ ...base, hasChurch: "on", churchName: "X", churchTime: "late" }).success).toBe(false);
  });
  it("DTO exposes church only when enabled", () => {
    const row = { id: 1, external_id: "p", name: "W", has_church: true, church_name: "St Andrew's", church_address: null, church_time: "10:30:00" };
    expect(toProjectDTO(row).church).toEqual({ name: "St Andrew's", address: null, time: "10:30" });
    expect(toProjectDTO({ ...row, has_church: false }).church).toBeNull();
  });
});
