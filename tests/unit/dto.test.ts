import { describe, expect, it } from "vitest";
import { assertNoInternalIds, findInternalKeys } from "../../src/lib/dto";

describe("DTO id guard", () => {
  it("allows external ids", () => {
    expect(() => assertNoInternalIds({ external_id: "x", project_external_id: "y", title: "t" })).not.toThrow();
  });
  it("flags internal ids and FKs", () => {
    expect(findInternalKeys({ id: 1, project_id: 2, name: "n" })).toEqual(["id", "project_id"]);
  });
});
