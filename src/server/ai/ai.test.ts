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
import { describeHex, styleReferences, tileImagePrompt } from "./prompts";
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
    const usage = { inputTokens: 1_000, outputTokens: 200, images: 1 };
    expect(costMicroUsd("gemini-nano-banana-3", usage, new Date())).toBe(1_500 + 1_500 + 50_400);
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

describe("tile images", () => {
  const direction = {
    name: "The Spice Ledger",
    rationale: "",
    palette: [{ hex: "#3F5E2A", role: "Main", share: 100 }],
    typographyNotes: "",
    photographyNotes: "Flat daylight on stone. Bold headline typography sits above.",
    graphicElements: "",
    compositionRules: "",
    variationNotes: "",
    moodboard: { keywords: ["brass", "headline space"], assetIds: ["past2"] },
  };
  const tile = (assetIds: string[]): TileDraft => {
    const base = templateTile(context(), direction, 1);
    return {
      ...base,
      assetIds,
      visualBrief: {
        ...base.visualBrief,
        summary: 'Saanvi turmeric on linen. A headline reads "Pure gold".',
        backgroundTreatment: "Sunlit linen",
        backgroundHex: "#FFFFFF",
      },
    };
  };

  const extras = { products: 0, references: 0, lettering: false, logoPosition: null };

  it("leaves names and design words out of the scene", () => {
    const prompt = tileImagePrompt(context(), direction, tile([]), extras);
    expect(prompt).toContain("Scene: turmeric on linen.");
    expect(prompt).toContain("Flat daylight on stone.");
    expect(prompt).not.toMatch(/Saanvi|Spice Ledger|Pure gold|Instagram|headline space/i);
  });

  it("takes the background from the backdrop, else from the post's colour", () => {
    expect(tileImagePrompt(context(), direction, tile([]), extras)).not.toContain("#FFFFFF");
    const plain = tile([]);
    plain.visualBrief.backgroundTreatment = "";
    expect(tileImagePrompt(context(), direction, plain, extras)).toContain("off-white (#FFFFFF)");
  });

  it("asks for the headline to be drawn, word for word", () => {
    const post = tile([]);
    post.visualBrief.headline = "ઠંડીમાં સુગંધ";
    const prompt = tileImagePrompt(context(), direction, post, extras);
    expect(prompt).toContain('Headline: "ઠંડીમાં સુગંધ". Write exactly these words once');
    expect(prompt).toContain("no writing anywhere in the picture except the headline.");
    delete post.visualBrief.headline;
    const silent = tileImagePrompt(context(), direction, post, extras);
    expect(silent).not.toContain("Headline:");
    expect(silent).toContain("There is no writing anywhere in the picture.");
  });

  it("asks for no made-up goods on a post without a product", () => {
    expect(tileImagePrompt(context(), direction, tile([]), extras)).toContain(
      "features no product",
    );
    const sold = tileImagePrompt(context(), direction, tile(["p1"]), { ...extras, products: 1 });
    expect(sold).not.toContain("features no product");
  });

  it("puts the real products in the scene and keeps the logo's corner clear", () => {
    const prompt = tileImagePrompt(context(), direction, tile(["p1"]), {
      ...extras,
      products: 1,
      logoPosition: "bottom-right",
    });
    expect(prompt).toContain("Image 1 is the real product");
    expect(prompt).toContain("Keep the bottom right area plain");
    expect(prompt).toContain("Set it in the upper part");
    const below = tileImagePrompt(context(), direction, tile(["p1"]), {
      ...extras,
      logoPosition: "top-center",
    });
    expect(below).toContain("Set it in the lower part");
    expect(below).toContain("Keep the top centre area plain");
  });

  it("sends past posts and references, mood picks first, never products or logos", () => {
    const ctx = context();
    const asset = (id: string, kind: ContextAsset["kind"]) => ({ ...product(id), kind });
    ctx.assets = [
      product("p1"),
      asset("logo", "logo"),
      asset("past1", "prior_post"),
      asset("past2", "prior_post"),
      asset("ref", "reference"),
      asset("past3", "prior_post"),
    ];
    ctx.images = ctx.assets.map(({ id }) => ({
      assetId: id,
      bytes: new Uint8Array(),
      mediaType: "image/webp",
    }));
    expect(styleReferences(ctx, direction).map((image) => image.assetId)).toEqual([
      "past2",
      "ref",
      "past1",
    ]);
    expect(tileImagePrompt(ctx, direction, tile([]), { ...extras, references: 3 })).toContain(
      "3 attached images, first, show the brand's look",
    );
  });

  it("names yellows and golds as such, not terracotta", () => {
    expect(describeHex("#CA8A10")).toBe("mustard (#CA8A10)");
    expect(describeHex("#D99A1E")).toBe("mustard (#D99A1E)");
    expect(describeHex("#C0643C")).toBe("terracotta (#C0643C)");
    expect(describeHex("#A2624E")).toBe("terracotta (#A2624E)");
    expect(describeHex("#D8C7B5")).toBe("beige (#D8C7B5)");
    expect(describeHex("#3B1F2B")).toBe("deep plum (#3B1F2B)");
  });
});
