import { describe, expect, it } from "vitest";

import {
  applyPinned,
  clip,
  finaliseDirection,
  finalisePalette,
  finaliseTiles,
  keepParts,
  normaliseHex,
} from "./finalise";
import { costMicroUsd, monthStart } from "./pricing";
import { templateBackground, templateGenerator, templateTile } from "./template";
import type { ContextAsset, GenerationContext, TileDraft } from "./types";

const product = (id: string, status: ContextAsset["status"] = "active"): ContextAsset => ({
  id,
  kind: "product",
  name: `Product ${id}`,
  status,
  logoVariant: null,
  productName: `Jar ${id}`,
  productCategory: null,
  productVariant: null,
  tags: [],
  notes: null,
});

function context(overrides: Partial<GenerationContext["grid"]> = {}): GenerationContext {
  return {
    brand: {
      id: "b1",
      name: "Saanvi",
      industry: "Food",
      description: "Organic spices.",
      productsAndServices: null,
      audience: null,
      personality: null,
      tone: null,
      typographyNotes: null,
      campaignNotes: null,
      contentLanguages: ["en", "gu"],
      colors: [
        { id: "c1", role: "primary", name: "Leaf", hex: "#3F5E2A" },
        { id: "c2", role: "secondary", name: "Turmeric", hex: "#D99A1E" },
        { id: "c3", role: "avoid", name: null, hex: "#FF0000" },
      ],
    },
    assets: [product("p1"), product("p2", "preferred")],
    images: [],
    grid: {
      title: "January",
      periodStart: "2027-01-01",
      periodEnd: "2027-01-31",
      campaignName: null,
      campaignDate: null,
      campaignContext: null,
      planningMode: "explore",
      pinnedCount: 1,
      contentPlan: {
        pillars: ["Recipes", "Farm"],
        items: [
          { postType: "static" },
          { postType: "reel", topic: "Harvest day", language: "gu" },
          { postType: "carousel" },
        ],
      },
      ...overrides,
    },
    memory: null,
  };
}

describe("costMicroUsd", () => {
  it("uses the launch price until the end of 2026", () => {
    const usage = { inputTokens: 1_000_000, outputTokens: 1_000_000 };
    expect(costMicroUsd("gemini-3.8-flash", usage, new Date("2026-12-31T23:59:00Z"))).toBe(
      4_500_000,
    );
    expect(costMicroUsd("gemini-3.8-flash", usage, new Date("2027-01-01T00:00:00Z"))).toBe(
      9_000_000,
    );
  });

  it("adds a flat price per image for image models", () => {
    const usage = { inputTokens: 1_000, images: 1 };
    expect(costMicroUsd("gemini-3.1-flash-lite-image", usage, new Date())).toBe(250 + 33_600);
  });

  it("rounds up and ignores missing counts", () => {
    expect(costMicroUsd("gemini-3.5-flash-lite", { inputTokens: 1 }, new Date())).toBe(1);
    expect(costMicroUsd("gemini-3.5-flash-lite", {}, new Date())).toBe(0);
  });
});

describe("monthStart", () => {
  it("returns the first of the month in UTC", () => {
    expect(monthStart(new Date("2026-12-31T23:30:00Z")).toISOString()).toBe(
      "2026-12-01T00:00:00.000Z",
    );
  });
});

describe("text helpers", () => {
  it("normalises hex colours and rejects anything else", () => {
    expect(normaliseHex("3f5e2a")).toBe("#3F5E2A");
    expect(normaliseHex("#abc")).toBeNull();
    expect(normaliseHex("red")).toBeNull();
  });

  it("clips at a word boundary", () => {
    expect(clip("Fresh turmeric from our own farms", 20)).toBe("Fresh turmeric from…");
    expect(clip("  short  ", 20)).toBe("short");
  });
});

describe("finalisePalette", () => {
  it("drops invalid and duplicate colours and makes shares add up to 100", () => {
    const palette = finalisePalette(
      [
        { hex: "#3f5e2a", role: "Main", share: 2 },
        { hex: "#3F5E2A", role: "Duplicate", share: 5 },
        { hex: "nope", role: "Bad", share: 1 },
        { hex: "#D99A1E", role: "Accent", share: 1 },
      ],
      [],
    );
    expect(palette.map((item) => item.hex)).toEqual(["#3F5E2A", "#D99A1E"]);
    expect(palette.reduce((sum, item) => sum + item.share, 0)).toBe(100);
  });

  it("falls back to brand colours when nothing is valid", () => {
    expect(finalisePalette([], ["#111111"])).toEqual([
      { hex: "#111111", role: "Brand colour", share: 100 },
    ]);
  });
});

describe("finaliseTiles", () => {
  it("keeps the designer's slots and drops unknown asset IDs", async () => {
    const ctx = context();
    const [direction] = await templateGenerator.proposeDirections(ctx, {} as never, 1);
    const drafts: TileDraft[] = [
      {
        ...templateTile(ctx, direction!, 2),
        postType: "static",
        language: "hi",
        topic: "Something else",
        assetIds: ["p1", "made-up"],
      },
    ];
    const tiles = finaliseTiles(drafts, ctx, finaliseDirection(direction!, ctx), (sequence) =>
      templateTile(ctx, direction!, sequence),
    );

    expect(tiles).toHaveLength(3);
    expect(tiles.map((tile) => tile.postType)).toEqual(["static", "reel", "carousel"]);
    // The slot asked for Gujarati and a topic; those win over the AI's choice.
    expect(tiles[1]).toMatchObject({ language: "gu", topic: "Harvest day", assetIds: ["p1"] });
    expect(tiles.filter((tile) => tile.isPinned)).toHaveLength(1);
  });
});

describe("applyPinned", () => {
  const tiles = [1, 2, 3, 4].map(
    (sequence) => ({ sequence, isPinned: sequence === 2 }) as TileDraft,
  );

  it("keeps the generator's picks, then pins the newest", () => {
    expect(
      applyPinned(tiles, 2)
        .filter((t) => t.isPinned)
        .map((t) => t.sequence),
    ).toEqual([2, 4]);
  });

  it("unpins extras", () => {
    expect(applyPinned(tiles, 0).some((t) => t.isPinned)).toBe(false);
  });
});

describe("templateGenerator", () => {
  it("never uses colours marked avoid", async () => {
    const directions = await templateGenerator.proposeDirections(context(), {} as never, 3);
    expect(directions).toHaveLength(3);
    for (const direction of directions) {
      expect(direction.palette.map((item) => item.hex)).not.toContain("#FF0000");
    }
  });

  it("puts preferred products first", async () => {
    const analysis = await templateGenerator.analyseBrand(context());
    expect(analysis.featuredProducts[0]?.assetId).toBe("p2");
  });
});

describe("templateBackground", () => {
  it("never repeats a colour beside or above a tile, for 2 to 6 colours", () => {
    for (let size = 2; size <= 6; size++) {
      const hexes = Array.from({ length: size }, (_, i) => `#00000${i}`);
      for (let index = 0; index < 33; index++) {
        const here = templateBackground(hexes, index);
        expect(templateBackground(hexes, index + 1)).not.toBe(here);
        expect(templateBackground(hexes, index + 3)).not.toBe(here);
      }
    }
  });
});

describe("keepParts", () => {
  const ctx = context();
  const direction = {
    name: "Product spotlight",
    rationale: "",
    palette: [
      { hex: "#3F5E2A", role: "Main", share: 60 },
      { hex: "#D99A1E", role: "Accent", share: 40 },
    ],
    typographyNotes: "",
    photographyNotes: "",
    graphicElements: "",
    compositionRules: "",
    variationNotes: "",
    moodboard: { keywords: [], assetIds: [] },
  };
  const current = templateTile(ctx, direction, 1);

  it("copies kept parts back and always keeps the slot", async () => {
    const next = await templateGenerator.regenerateTile(ctx, {} as never, direction, {
      tile: current,
      keep: ["content", "colour"],
      note: null,
      neighbours: [],
    });
    const merged = keepParts(current, { ...next, sequence: 9, isPinned: true }, [
      "content",
      "colour",
    ]);
    expect(merged.topic).toBe(current.topic);
    expect(merged.visualBrief.headline).toBe(current.visualBrief.headline);
    expect(merged.visualBrief.label).toBe(current.visualBrief.label);
    expect(merged.visualBrief.backgroundHex).toBe(current.visualBrief.backgroundHex);
    expect(merged.sequence).toBe(1);
    expect(merged.isPinned).toBe(current.isPinned);
  });

  it("gives a template tile that differs from the current one", async () => {
    const next = await templateGenerator.regenerateTile(ctx, {} as never, direction, {
      tile: current,
      keep: [],
      note: null,
      neighbours: [],
    });
    const changed =
      next.visualBrief.backgroundHex !== current.visualBrief.backgroundHex ||
      next.assetIds.join() !== current.assetIds.join();
    expect(changed).toBe(true);
  });
});
