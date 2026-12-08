import { describe, expect, it } from "vitest";
import { assertNoInternalIds } from "@/lib/dto";
import {
  isValidFloorplanPath, missingNumberedTables, nextUnplaced, occupancy, pinLabel, pointToFraction,
} from "@/features/seating/floorplan";
import { toFloorplanDTO, toTableDTO, type TableDTO } from "@/features/seating/types";

const PID = "11111111-1111-4111-8111-111111111111";

describe("pointToFraction", () => {
  it("maps a tap to a fraction of the image, at any zoom/scroll", () => {
    expect(pointToFraction(150, 120, { left: 100, top: 100, width: 200, height: 100 })).toEqual({ x: 0.25, y: 0.2 });
    // zoomed 2x and scrolled so the image starts off-screen to the left
    expect(pointToFraction(100, 50, { left: -300, top: 0, width: 800, height: 400 })).toEqual({ x: 0.5, y: 0.125 });
  });
  it("clamps taps outside the image", () => {
    expect(pointToFraction(-5, 999, { left: 0, top: 0, width: 100, height: 100 })).toEqual({ x: 0, y: 1 });
    expect(pointToFraction(1, 1, { left: 0, top: 0, width: 0, height: 0 })).toEqual({ x: 0, y: 0 });
  });
});

describe("numbered tables", () => {
  it("creates only the missing ones", () => {
    expect(missingNumberedTables(["Table 2", "table 3", "VIP"], 4)).toEqual(["Table 1", "Table 4"]);
    expect(missingNumberedTables([], 500)).toHaveLength(100);
  });
  it("places in natural order and honours skips", () => {
    const t = (name: string, placed = false): TableDTO => ({ externalId: name, name, capacity: 10, shape: "round", position: placed ? { x: 0.1, y: 0.1 } : null });
    const tables = [t("Table 10"), t("Table 2"), t("Table 1", true)];
    expect(nextUnplaced(tables)?.name).toBe("Table 2");
    expect(nextUnplaced(tables, new Set(["Table 2"]))?.name).toBe("Table 10");
  });
});

describe("pins", () => {
  it("labels and occupancy", () => {
    expect(pinLabel("Table 12")).toBe("12");
    expect(pinLabel("Head table")).toBe("Head ta…");
    expect([occupancy(0, 10), occupancy(4, 10), occupancy(10, 10), occupancy(11, 10)]).toEqual(["empty", "partial", "full", "over"]);
  });
  it("only accepts the project's own floorplan paths", () => {
    expect(isValidFloorplanPath(`${PID}/floorplan/22222222-2222-4222-8222-222222222222.jpg`, PID)).toBe(true);
    expect(isValidFloorplanPath(`${PID}/floorplan/../x.jpg`, PID)).toBe(false);
    expect(isValidFloorplanPath(`99999999-1111-4111-8111-111111111111/floorplan/22222222-2222-4222-8222-222222222222.jpg`, PID)).toBe(false);
  });
});

describe("DTOs", () => {
  it("strip internal ids and expose positions only when placed", () => {
    const row = { id: 7, project_id: 3, external_id: "t", name: "Table 1", capacity: 10, shape: "round", pos_x: 0.4, pos_y: 0.6, is_placed: true };
    expect(toTableDTO(row).position).toEqual({ x: 0.4, y: 0.6 });
    expect(toTableDTO({ ...row, is_placed: false }).position).toBeNull();
    assertNoInternalIds(toTableDTO(row));
    const fp = toFloorplanDTO({ id: 1, project_id: 3, external_id: "f", storage_path: "p", width: 916, height: 647 }, "https://signed");
    expect(fp).toEqual({ externalId: "f", url: "https://signed", width: 916, height: 647 });
    assertNoInternalIds(fp);
  });
});
