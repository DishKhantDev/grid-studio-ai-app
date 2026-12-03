import { describe, expect, it } from "vitest";

import { buildAssetKey } from "./keys";

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

describe("buildAssetKey", () => {
  it("groups by brand and kind and keeps a readable name", () => {
    const key = buildAssetKey("brand-1", "logo", "Saanvi Logo (Final).PNG");
    expect(key).toMatch(new RegExp(`^brands/brand-1/logo/${UUID}-saanvi-logo-final-.png$`));
  });

  it("never produces path segments that climb folders", () => {
    const key = buildAssetKey("b", "product", "../../etc/passwd");
    expect(key.split("/")).not.toContain("..");
    expect(key).not.toContain("..");
  });

  it("uses a fallback name when nothing safe is left", () => {
    expect(buildAssetKey("b", "font", "ગુજરાતી")).toMatch(new RegExp(`/${UUID}-file$`));
  });

  it("makes a new key for every upload of the same file", () => {
    expect(buildAssetKey("b", "logo", "a.png")).not.toBe(buildAssetKey("b", "logo", "a.png"));
  });
});
