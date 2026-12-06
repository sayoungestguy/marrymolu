import { describe, expect, it } from "vitest";
import { isValidPhotoPath, mapsLinkFor, moveItem, routeLink } from "../../src/features/photoshoot/route";
import { toLocationDTO } from "../../src/features/photoshoot/types";
import { assertNoInternalIds } from "../../src/lib/dto";

const P = "11111111-1111-4111-8111-111111111111";
const L = "22222222-2222-4222-8222-222222222222";
const F = "33333333-3333-4333-8333-333333333333";

describe("maps links", () => {
  it("uses a saved https link, else searches the address or name", () => {
    expect(mapsLinkFor({ name: "Chijmes", address: null, mapsUrl: "https://maps.app.goo.gl/abc" })).toBe("https://maps.app.goo.gl/abc");
    expect(mapsLinkFor({ name: "Chijmes", address: "30 Victoria St", mapsUrl: "javascript:alert(1)" })).toBe(
      "https://www.google.com/maps/search/?api=1&query=30%20Victoria%20St",
    );
    expect(mapsLinkFor({ name: "Marina Barrage", address: " ", mapsUrl: null })).toContain("query=Marina%20Barrage");
  });
  it("builds a directions route through all stops in order", () => {
    const url = new URL(routeLink([{ name: "A", address: null }, { name: "B", address: "b st" }, { name: "C", address: null }, { name: "D", address: null }])!);
    expect(url.searchParams.get("origin")).toBe("A");
    expect(url.searchParams.get("waypoints")).toBe("b st|C");
    expect(url.searchParams.get("destination")).toBe("D");
    expect(routeLink([{ name: "only", address: null }])).toBeNull();
  });
});

describe("moveItem", () => {
  it("moves and ignores out-of-range moves", () => {
    expect(moveItem(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
    expect(moveItem(["a", "b", "c"], 2, 1)).toEqual(["a", "c", "b"]);
    expect(moveItem(["a", "b"], 0, 5)).toEqual(["a", "b"]);
  });
});

describe("photo paths", () => {
  it("accepts only uuid filenames under the right project and location", () => {
    expect(isValidPhotoPath(`${P}/${L}/${F}.jpg`, P, L)).toBe(true);
    expect(isValidPhotoPath(`${P}/${L}/../other/${F}.jpg`, P, L)).toBe(false);
    expect(isValidPhotoPath(`${P}/${F}/${F}.jpg`, P, L)).toBe(false);
    expect(isValidPhotoPath(`${P}/${L}/${F}.exe`, P, L)).toBe(false);
  });
});

describe("location DTO", () => {
  it("signs photos in upload order and never leaks ids or paths", () => {
    const dto = toLocationDTO(
      {
        id: 1, project_id: 2, external_id: "loc", name: "Chijmes", permit_status: "pending", sort_order: 3,
        photoshoot_location_photos: [
          { id: 9, location_id: 1, external_id: "p2", storage_path: "x/y/2.jpg", created_at: "2027-01-02" },
          { id: 8, location_id: 1, external_id: "p1", storage_path: "x/y/1.jpg", created_at: "2027-01-01" },
        ],
      },
      new Map([["x/y/1.jpg", "https://signed/1"]]),
    );
    expect(dto.photos).toEqual([{ externalId: "p1", url: "https://signed/1" }, { externalId: "p2", url: null }]);
    expect(dto.permit).toBe("pending");
    assertNoInternalIds(dto);
    dto.photos.forEach(assertNoInternalIds);
    expect(JSON.stringify(dto)).not.toContain("storage_path");
  });
});
