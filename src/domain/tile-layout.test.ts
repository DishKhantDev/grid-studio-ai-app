import { describe, expect, it } from "vitest";

import type { AssetStatus } from "./constants";
import { headlineFontAsset, photoScrims } from "./tile-layout";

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

describe("photoScrims", () => {
  it("fades behind the headline only, at the edge away from the logo", () => {
    const low = photoScrims({
      hasHeadline: true,
      logo: { position: "bottom-right", reversed: true },
    });
    expect(low.top?.tone).toBe("dark");
    expect(low.bottom).toBeNull();
    const high = photoScrims({
      hasHeadline: true,
      logo: { position: "top-left", reversed: false },
    });
    expect(high.top).toBeNull();
    expect(high.bottom?.tone).toBe("dark");
  });

  it("never fades behind the logo alone", () => {
    for (const position of ["top-left", "top-right", "bottom-left", "bottom-right"] as const) {
      for (const reversed of [true, false]) {
        expect(photoScrims({ hasHeadline: false, logo: { position, reversed } })).toEqual({
          top: null,
          bottom: null,
        });
      }
    }
  });

  it("adds nothing where there is nothing to read", () => {
    expect(photoScrims({ hasHeadline: false, logo: null })).toEqual({ top: null, bottom: null });
    const middle = photoScrims({
      hasHeadline: true,
      logo: { position: "center", reversed: false },
    });
    expect(middle.bottom).toBeNull();
    expect(middle.top?.tone).toBe("dark");
  });
});
