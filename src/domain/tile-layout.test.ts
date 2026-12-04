import { describe, expect, it } from "vitest";

import type { AssetStatus } from "./constants";
import { headlineFontAsset } from "./tile-layout";

const asset = (id: string, kind: string, status: AssetStatus = "active") => ({ id, kind, status });

describe("headline font", () => {
  const assets = [
    asset("font-a", "font"),
    asset("font-old", "font", "outdated"),
    asset("font-no", "font", "do_not_use"),
    asset("logo", "logo"),
  ];

  it("uses the chosen font while it can be used on posts", () => {
    expect(headlineFontAsset(assets, "font-a")?.id).toBe("font-a");
    expect(headlineFontAsset([asset("font-p", "font", "preferred")], "font-p")?.id).toBe("font-p");
  });

  it("falls back to the default font otherwise", () => {
    expect(headlineFontAsset(assets, null)).toBeNull();
    expect(headlineFontAsset(assets, "font-old")).toBeNull();
    expect(headlineFontAsset(assets, "font-no")).toBeNull();
    expect(headlineFontAsset(assets, "logo")).toBeNull();
    expect(headlineFontAsset(assets, "deleted")).toBeNull();
  });
});
