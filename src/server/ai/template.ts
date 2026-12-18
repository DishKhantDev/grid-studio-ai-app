/**
 * Template generator: used when no AI key is configured or the brand has AI turned off.
 * Deterministic and offline. Everything it makes is labelled "Template" in the app,
 * so nobody mistakes it for an AI recommendation.
 */

import { GRID_COLUMNS, type ColorRole } from "@/domain/constants";
import { suggestRulesFromTiles } from "@/domain/memory";
import {
  blockColours,
  POST_LOOKS,
  quietColour,
  slotColours,
  templateRhythm,
  type GridLayout,
  type PostLook,
} from "@/domain/post-looks";

import { applyLook, clip, needsWords } from "./finalise";
import type {
  AnalysisDraft,
  ContextAsset,
  DirectionDraft,
  GenerationContext,
  PlanningGenerator,
  RegenerateRequest,
  TileDraft,
} from "./types";

const ROLE_WEIGHT: Record<ColorRole, number> = {
  primary: 40,
  secondary: 25,
  neutral: 25,
  accent: 10,
  avoid: 0,
};

function byPreference<T extends { status: string }>(items: T[]): T[] {
  return [...items].sort(
    (a, b) => Number(b.status === "preferred") - Number(a.status === "preferred"),
  );
}

/**
 * Products to feature, preferred first. With brand memory, products that recent approved
 * grids used less come first, so the range rotates month to month.
 */
function productsOf(ctx: GenerationContext): ContextAsset[] {
  const products = byPreference(ctx.assets.filter((asset) => asset.kind === "product"));
  const uses = new Map(ctx.memory?.recent.assets.map((use) => [use.assetId, use.count]) ?? []);
  if (uses.size === 0) return products;
  return [...products].sort(
    (a, b) =>
      Number(b.status === "preferred") - Number(a.status === "preferred") ||
      (uses.get(a.id) ?? 0) - (uses.get(b.id) ?? 0),
  );
}
const productLabel = (asset: ContextAsset | undefined) => asset?.productName || asset?.name || "";

function colourOrder(ctx: GenerationContext, order: ColorRole[]) {
  const colours = ctx.brand.colors.filter((color) => color.role !== "avoid");
  return order.flatMap((role) => colours.filter((color) => color.role === role));
}

function paletteFor(ctx: GenerationContext, order: ColorRole[]) {
  return colourOrder(ctx, order)
    .slice(0, 5)
    .map((color, index) => ({
      hex: color.hex,
      role: color.name || `${color.role[0]!.toUpperCase()}${color.role.slice(1)}`,
      // The colour listed first leads the direction.
      share: index === 0 ? ROLE_WEIGHT[color.role] + 20 : ROLE_WEIGHT[color.role],
    }));
}

function analyseBrand(ctx: GenerationContext): AnalysisDraft {
  const { brand } = ctx;
  const products = productsOf(ctx);
  return {
    identitySummary: clip(
      [brand.description, brand.personality && `Personality: ${brand.personality}.`]
        .filter(Boolean)
        .join(" "),
      600,
    ),
    audienceSummary: clip(brand.audience || "Audience not set on the brand profile.", 400),
    visualIdentity: clip(
      `Built from the brand's ${ctx.brand.colors.filter((c) => c.role !== "avoid").length} colours` +
        (brand.typographyNotes ? ` and its typography notes: ${brand.typographyNotes}` : "."),
      600,
    ),
    featuredProducts: products.slice(0, 4).map((asset) => ({
      assetId: asset.id,
      reason: asset.status === "preferred" ? "Marked as preferred." : "Available product image.",
    })),
    recurringPatterns: (ctx.memory?.rules.preferredLayouts ?? []).slice(0, 4),
    watchOuts: [
      "Template mode: review every tile before sharing.",
      ...(ctx.memory?.rules.avoid ?? []).slice(0, 4),
    ],
  };
}

const TEMPLATES: {
  name: string;
  rationale: string;
  colourOrder: ColorRole[];
  layout: GridLayout;
  typography: string;
  photography: string;
  graphics: string;
  composition: string;
  variation: string;
  keywords: string[];
}[] = [
  {
    name: "Product spotlight",
    rationale:
      "Puts each product at the centre on clean brand-colour backgrounds, so the range is easy to recognise.",
    colourOrder: ["primary", "neutral", "secondary", "accent"],
    layout: "checkerboard",
    typography: "One short headline per tile in the brand's heading style. Generous spacing.",
    photography: "Cut-out product images, centred, with room around them.",
    graphics: "Minimal: a thin frame or one accent shape at most.",
    composition: "Product centred, headline above or below, logo in the brand's set position.",
    variation: "Alternate background colours so no two neighbouring tiles match.",
    keywords: ["clean", "centred", "product-first", "calm"],
  },
  {
    name: "Everyday warmth",
    rationale: "Softer neutral backgrounds with accent highlights, for a friendly, lived-in feel.",
    colourOrder: ["neutral", "secondary", "primary", "accent"],
    layout: "diagonal",
    typography: "Friendly headlines with a supporting line; sentence case.",
    photography: "Products placed off-centre, as if on a table or shelf.",
    graphics: "Small accent shapes and soft corners.",
    composition: "Product to one side, text on the other, balanced across the row.",
    variation: "Mix close-ups with wider layouts every few tiles.",
    keywords: ["warm", "friendly", "everyday", "soft"],
  },
  {
    name: "Bold statements",
    rationale: "Large type on strong colour blocks, so key messages stand out in the feed.",
    colourOrder: ["secondary", "primary", "accent", "neutral"],
    layout: "centre-column",
    typography: "Big, confident headlines; few words.",
    photography: "Products smaller, supporting the message.",
    graphics: "Solid colour blocks and strong contrast.",
    composition: "Text-led tiles alternate with product tiles to keep rhythm.",
    variation: "Every third tile is text-led; others lead with the product.",
    keywords: ["bold", "graphic", "confident", "high contrast"],
  },
];

function proposeDirections(ctx: GenerationContext, count: number): DirectionDraft[] {
  const products = productsOf(ctx);
  return TEMPLATES.slice(0, count).map((template, index) => ({
    name: template.name,
    rationale: template.rationale,
    palette: paletteFor(ctx, template.colourOrder),
    typographyNotes: template.typography,
    photographyNotes: template.photography,
    graphicElements: template.graphics,
    compositionRules: template.composition,
    variationNotes: template.variation,
    gridLayout: template.layout,
    moodboard: {
      keywords: template.keywords,
      assetIds: products.slice(index, index + 3).map((asset) => asset.id),
    },
  }));
}

/** What a template post shows, said for the designer rather than for the AI. */
const SUMMARIES: Record<PostLook, string> = {
  hero: "One subject, large and centred, with a short headline.",
  moment: "The product or service in real use, darker and warmer than the rest.",
  detail: "A close-up of one texture or detail.",
  flatlay: "Ingredients or tools arranged and seen from above.",
  poster: "A large headline on a block of brand colour.",
  studio: "One subject on a block of brand colour.",
};

/**
 * The template tile for a slot. `variant` shifts the product, colour and layout picks, so a
 * regenerated tile comes out different from the one it replaces.
 */
function tileFor(
  ctx: GenerationContext,
  direction: DirectionDraft,
  sequence: number,
  variant = 0,
): TileDraft {
  const index = sequence - 1;
  // Shifted on each row, so one product doesn't run down a whole column of the grid.
  const pick = index + Math.floor(index / GRID_COLUMNS) + variant;
  const slot = ctx.grid.contentPlan.items[index];
  const pillars = ctx.grid.contentPlan.pillars;
  const products = productsOf(ctx);
  const product = products.length > 0 ? products[pick % products.length] : undefined;
  const pillar = slot?.pillar || pillars[pick % Math.max(1, pillars.length)] || "Brand";
  const postType = slot?.postType ?? "static";
  const name = productLabel(product);
  const hexes = direction.palette.map((item) => item.hex);
  const count = Math.max(1, ctx.grid.contentPlan.items.length);
  const rhythm = templateRhythm(count, direction.gridLayout);
  const look = rhythm[index % rhythm.length]!;
  const spec = POST_LOOKS[look];
  const blocks = slotColours(rhythm, hexes);
  // A block of colour takes the slot's own colour; another variant moves it on.
  const block = blocks[index % rhythm.length];
  const colours = blockColours(hexes);
  const colour =
    block && colours.length > 0
      ? colours[(colours.indexOf(block) + variant) % colours.length]!
      : null;

  const tile: TileDraft = {
    sequence,
    postType,
    isPinned: false,
    language: slot?.language ?? ctx.brand.contentLanguages[0] ?? "en",
    topic: slot?.topic || (name ? `${pillar}: ${name}` : pillar),
    objective: `Support the "${pillar}" pillar.`,
    keyMessage: name ? `${name} from ${ctx.brand.name}.` : `${ctx.brand.name}: ${pillar}.`,
    contentPillar: pillar,
    visualBrief: {
      summary: SUMMARIES[look],
      label: clip((spec.product && name) || pillar, 40),
      backgroundHex: quietColour(hexes, pick),
      headline: clip(slot?.topic || name || pillar, 60),
      backgroundTreatment: "",
    },
    visualTags: { ...spec.tags },
    assetIds: spec.product && product ? [product.id] : [],
  };
  return applyLook(tile, look, ctx, colour, needsWords(ctx, true));
}

export const templateTile = (ctx: GenerationContext, direction: DirectionDraft, sequence: number) =>
  tileFor(ctx, direction, sequence);

/** The next template variant that looks different from the current tile. */
function regenerateTile(
  ctx: GenerationContext,
  direction: DirectionDraft,
  request: RegenerateRequest,
): TileDraft {
  const { tile } = request;
  for (let variant = 1; variant <= 6; variant++) {
    const next = tileFor(ctx, direction, tile.sequence, variant);
    const changed =
      next.visualBrief.backgroundHex !== tile.visualBrief.backgroundHex ||
      next.assetIds.join() !== tile.assetIds.join() ||
      next.visualTags.composition !== tile.visualTags.composition;
    if (changed) return next;
  }
  return tileFor(ctx, direction, tile.sequence, 1);
}

export const templateGenerator: PlanningGenerator = {
  analyseBrand: async (ctx) => analyseBrand(ctx),
  proposeDirections: async (ctx, _analysis, count) => proposeDirections(ctx, count),
  planGrid: async (ctx, _analysis, direction) =>
    ctx.grid.contentPlan.items.map((_, index) => tileFor(ctx, direction, index + 1)),
  regenerateTile: async (ctx, _analysis, direction, request) =>
    regenerateTile(ctx, direction, request),
  suggestRules: async (request) => suggestRulesFromTiles(request.grid.tiles, request.rules),
};
