import { describe, expect, it } from "vitest";

import {
  cleanRules,
  emptyRules,
  memoryReport,
  memoryRulesSchema,
  normaliseTag,
  suggestRulesFromTiles,
  summariseRecentUse,
  type MemoryGrid,
  type MemoryTile,
} from "./memory";

const tile = (
  composition: string,
  layout: string,
  assetIds: string[] = [],
  headline?: string,
): MemoryTile => ({ visualTags: { composition, layout, background: "solid" }, assetIds, headline });

const grid = (id: string, periodStart: string, tiles: MemoryTile[]): MemoryGrid => ({
  id,
  title: `Grid ${id}`,
  periodStart,
  tiles,
});

describe("normaliseTag", () => {
  it("keeps values from the fixed list", () => {
    expect(normaliseTag("composition", "close-up")).toBe("close-up");
    expect(normaliseTag("layout", "single image")).toBe("single-image");
  });

  it("maps older free-text tags onto the list", () => {
    expect(normaliseTag("composition", "centred product")).toBe("centred");
    expect(normaliseTag("composition", "product left, text right")).toBe("split");
    expect(normaliseTag("background", "Wood texture")).toBe("texture");
    expect(normaliseTag("layout", "full bleed")).toBe("single-image");
    expect(normaliseTag("density", "airy")).toBe("light");
  });

  it("drops what it can't place", () => {
    expect(normaliseTag("composition", "whimsical")).toBeUndefined();
    expect(normaliseTag("composition", undefined)).toBeUndefined();
  });
});

describe("summariseRecentUse", () => {
  const recent = summariseRecentUse([
    grid("b", "2026-12-01", [
      tile("centred product", "single image", ["jar"], "Farm to jar"),
      tile("centred", "single image", ["jar"]),
      tile("close-up", "split", ["oil"]),
    ]),
    grid("a", "2026-11-01", [tile("centred", "collage", ["jar"], "farm to JAR!")]),
  ]);

  it("counts posts, tags and assets across grids", () => {
    expect(recent.postCount).toBe(4);
    expect(recent.grids.map((item) => item.id)).toEqual(["b", "a"]);
    const centred = recent.tags.find(
      (tag) => tag.kind === "composition" && tag.value === "centred",
    );
    expect(centred).toMatchObject({ count: 3, share: 0.75, overused: true });
    expect(recent.assets[0]).toEqual({ assetId: "jar", count: 3, lastPeriod: "2026-12" });
  });

  it("keeps each headline once, ignoring case and punctuation", () => {
    expect(recent.headlines).toEqual(["Farm to jar"]);
  });

  it("doesn't call a tag overused below three uses", () => {
    const small = summariseRecentUse([grid("a", "2026-11-01", [tile("split", "split")])]);
    expect(small.tags.every((tag) => !tag.overused)).toBe(true);
  });
});

describe("memoryReport", () => {
  const recent = summariseRecentUse([
    grid("a", "2026-11-01", [
      tile("centred", "single image", ["jar"], "Farm to jar"),
      tile("centred", "single image", ["jar"]),
      tile("centred", "split", ["oil"]),
      tile("split", "single image"),
    ]),
  ]);
  const names = new Map([
    ["jar", "Turmeric jar"],
    ["oil", "Mustard oil"],
    ["ghee", "Desi ghee"],
  ]);

  it("is empty when there are no approved grids to compare with", () => {
    const report = memoryReport([tile("centred", "split")], summariseRecentUse([]), names);
    expect(report).toEqual({ gridCount: 0, reused: [], avoided: [], repeated: [] });
  });

  it("reports reused assets, avoided overused tags and fresh products", () => {
    const report = memoryReport(
      [
        tile("split", "collage", ["jar"], "New season"),
        tile("close-up", "collage", ["ghee"]),
        tile("centred", "collage"),
      ],
      recent,
      names,
    );
    expect(report.gridCount).toBe(1);
    expect(report.reused).toContainEqual({
      label: "Turmeric jar",
      detail: "Approved before in 2 posts",
    });
    expect(report.avoided).toContainEqual({
      label: "Centred composition",
      detail: "1 of 3 posts, down from 75%",
    });
    expect(report.avoided).toContainEqual({
      label: "Single image layout",
      detail: "Not used, after 75% of recent posts",
    });
    expect(report.avoided.find((item) => item.label === "Products in rotation")?.detail).toContain(
      "Desi ghee",
    );
    expect(report.avoided).toContainEqual({
      label: "Repeated headlines",
      detail: "None of the 1 recent headlines are used again",
    });
    expect(report.repeated).toEqual([]);
  });

  it("flags repeated headlines and tags still used as much as before", () => {
    const report = memoryReport(
      [tile("centred", "split", [], "Farm to Jar"), tile("centred", "split")],
      recent,
      names,
    );
    expect(report.repeated).toContainEqual({
      label: '"Farm to Jar"',
      detail: "Headline used in a recent grid",
    });
    expect(report.repeated.map((item) => item.label)).toContain("Centred composition");
  });
});

describe("rules", () => {
  it("cleans rules: trims, drops blanks and repeats, fills every group", () => {
    const rules = cleanRules({ avoid: ["  Red backgrounds ", "red backgrounds", ""] });
    expect(rules.avoid).toEqual(["Red backgrounds"]);
    expect(rules.preferredLayouts).toEqual([]);
  });

  it("checks rule input", () => {
    const valid = memoryRulesSchema.safeParse({
      rules: { ...emptyRules(), avoid: ["No red", " "] },
    });
    expect(valid.success && valid.data.rules.avoid).toEqual(["No red"]);
    const tooLong = memoryRulesSchema.safeParse({
      rules: { ...emptyRules(), avoid: ["x".repeat(200)] },
    });
    expect(tooLong.success).toBe(false);
  });

  it("suggests rules from an approved grid's most-used tags, skipping known ones", () => {
    const tiles = [
      tile("centred", "single image"),
      tile("centred", "single image"),
      tile("split", "split"),
    ];
    const suggestions = suggestRulesFromTiles(tiles, emptyRules());
    expect(suggestions).toEqual([
      { group: "preferredLayouts", text: "Lean on centred compositions and single image layouts." },
      { group: "paletteUsage", text: "Solid colour backgrounds work well for this brand." },
    ]);
    const known = {
      ...emptyRules(),
      paletteUsage: ["Solid colour backgrounds work well for this brand."],
    };
    expect(suggestRulesFromTiles(tiles, known)).toHaveLength(1);
  });
});
