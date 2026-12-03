import { describe, expect, it } from "vitest";

import { safeNextPath } from "./safe-next-path";

describe("safeNextPath", () => {
  it("keeps same-site paths", () => {
    expect(safeNextPath("/brands")).toBe("/brands");
    expect(safeNextPath("/brands/abc?tab=assets")).toBe("/brands/abc?tab=assets");
  });

  it("falls back to the dashboard when empty", () => {
    expect(safeNextPath(null)).toBe("/");
    expect(safeNextPath(undefined)).toBe("/");
    expect(safeNextPath("")).toBe("/");
  });

  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "javascript:alert(1)",
    "brands",
  ])("refuses %j", (value) => {
    expect(safeNextPath(value)).toBe("/");
  });
});
