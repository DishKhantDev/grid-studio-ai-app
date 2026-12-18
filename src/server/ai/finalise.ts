/**
 * Plain-code checks applied to every generator's output before it is saved.
 * The AI suggests; these rules decide. The designer's plan (post types, topics, languages,
 * pinned count) always wins, unknown asset IDs are dropped, and colours must be valid.
 */

import type { ContentLanguage, TileAttribute } from "@/domain/constants";
import {
  GRID_LAYOUTS,
  gridRhythm,
  POST_LOOKS,
  quietColour,
  slotColours,
  templateRhythm,
  type PostLook,
} from "@/domain/post-looks";
import type { ContentPlan, DirectionPalette } from "@/server/db/schema/grids";

import type { AnalysisDraft, DirectionDraft, GenerationContext, TileDraft } from "./types";

const HEX = /^#?([0-9a-f]{6})$/i;

export function normaliseHex(value: string | undefined | null): string | null {
  const match = value?.trim().match(HEX);
  return match ? `#${match[1]!.toUpperCase()}` : null;
}

/** Trims text and cuts it at a word boundary so it never overflows its slot. */
export function clip(value: string | undefined | null, max: number): string {
  const text = (value ?? "").replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  // The cut already ends on a whole word when the next character is a space.
  const space = text[cut.length] === " " ? cut.length : cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

const clipList = (values: string[] | undefined, maxItems: number, maxLength: number) =>
  [...new Set((values ?? []).map((value) => clip(value, maxLength)).filter(Boolean))].slice(
    0,
    maxItems,
  );

export function finaliseAnalysis(draft: AnalysisDraft, ctx: GenerationContext): AnalysisDraft {
  const products = new Set(
    ctx.assets.filter((asset) => asset.kind === "product").map((asset) => asset.id),
  );
  const seen = new Set<string>();
  return {
    identitySummary: clip(draft.identitySummary, 600),
    audienceSummary: clip(draft.audienceSummary, 400),
    visualIdentity: clip(draft.visualIdentity, 600),
    featuredProducts: draft.featuredProducts
      .filter(
        (item) => products.has(item.assetId) && !seen.has(item.assetId) && seen.add(item.assetId),
      )
      .slice(0, 6)
      .map((item) => ({ assetId: item.assetId, reason: clip(item.reason, 200) })),
    recurringPatterns: clipList(draft.recurringPatterns, 6, 200),
    watchOuts: clipList(draft.watchOuts, 6, 200),
  };
}

/** Valid hexes only, no duplicates, shares rounded so they add up to 100. */
export function finalisePalette(palette: DirectionPalette, fallback: string[]): DirectionPalette {
  const seen = new Set<string>();
  const valid = palette
    .map((item) => ({ ...item, hex: normaliseHex(item.hex) }))
    .filter((item): item is DirectionPalette[number] => {
      if (!item.hex || seen.has(item.hex)) return false;
      seen.add(item.hex);
      return true;
    })
    .slice(0, 6);
  const items =
    valid.length > 0 ? valid : fallback.map((hex) => ({ hex, role: "Brand colour", share: 1 }));
  const total = items.reduce((sum, item) => sum + Math.max(0, item.share), 0) || items.length;
  const shares = items.map((item) =>
    Math.round(((Math.max(0, item.share) || total / items.length) / total) * 100),
  );
  // Put any rounding difference on the largest share.
  const largest = shares.indexOf(Math.max(...shares));
  shares[largest]! += 100 - shares.reduce((sum, share) => sum + share, 0);
  return items.map((item, index) => ({
    hex: item.hex,
    role: clip(item.role, 40),
    share: shares[index]!,
  }));
}

function brandHexes(ctx: GenerationContext): string[] {
  return ctx.brand.colors.filter((color) => color.role !== "avoid").map((color) => color.hex);
}

export function finaliseDirection(draft: DirectionDraft, ctx: GenerationContext): DirectionDraft {
  const assetIds = new Set(ctx.assets.map((asset) => asset.id));
  return {
    name: clip(draft.name, 40),
    rationale: clip(draft.rationale, 500),
    palette: finalisePalette(draft.palette, brandHexes(ctx)),
    typographyNotes: clip(draft.typographyNotes, 300),
    photographyNotes: clip(draft.photographyNotes, 300),
    graphicElements: clip(draft.graphicElements, 300),
    compositionRules: clip(draft.compositionRules, 300),
    variationNotes: clip(draft.variationNotes, 300),
    gridLayout: GRID_LAYOUTS.includes(draft.gridLayout) ? draft.gridLayout : "checkerboard",
    moodboard: {
      keywords: clipList(draft.moodboard.keywords, 8, 30),
      assetIds: [...new Set(draft.moodboard.assetIds.filter((id) => assetIds.has(id)))].slice(0, 6),
    },
  };
}

/**
 * Builds the final tiles from the designer's plan, filling each slot with the generator's
 * draft for that sequence, or with `fallback` when the generator skipped it. A `template`
 * plan has no AI pictures to count on, so its photo slots must work without them.
 */
export function finaliseTiles(
  drafts: TileDraft[],
  ctx: GenerationContext,
  direction: DirectionDraft,
  fallback: (sequence: number) => TileDraft,
  { template = false }: { template?: boolean } = {},
): TileDraft[] {
  const { items } = ctx.grid.contentPlan;
  const bySequence = new Map(drafts.map((draft) => [draft.sequence, draft]));

  const rhythmFor = template ? templateRhythm : gridRhythm;
  const rhythm = rhythmFor(items.length, direction.gridLayout);
  const hexes = direction.palette.map((item) => item.hex);
  const colours = slotColours(rhythm, hexes);
  const tiles = items.map((slot, index): TileDraft => {
    const sequence = index + 1;
    const tile = finaliseTile(bySequence.get(sequence) ?? fallback(sequence), ctx, direction, {
      ...slot,
      sequence,
    });
    const keepWords = needsWords(ctx, template);
    const shaped = applyLook(tile, rhythm[index]!, ctx, colours[index] ?? null, keepWords);
    // Photo slots stay quiet, so the blocks of colour stand out between them.
    if (template && !colours[index]) {
      shaped.visualBrief.backgroundHex = quietColour(hexes, index);
    }
    // The newest posts are pinned, so pinning never breaks the grid's pattern.
    return { ...shaped, isPinned: false };
  });

  return applyPinned(tiles, ctx.grid.pinnedCount);
}

/** A post the app draws itself for a brand with no products has only its words to show. */
export function needsWords(ctx: GenerationContext, template: boolean): boolean {
  return template && !ctx.assets.some((asset) => asset.kind === "product");
}

/**
 * Makes a post follow its look in the grid: its tags, its block of colour, whether it has a
 * headline and whether a product is in it. Carousels and reels keep their headline, since
 * their cover needs one.
 */
export function applyLook(
  tile: TileDraft,
  look: PostLook,
  ctx: GenerationContext,
  colour: string | null,
  keepWords = false,
): TileDraft {
  const spec = POST_LOOKS[look];
  const brief = { ...tile.visualBrief };
  if (colour) {
    brief.backgroundHex = colour;
    brief.backgroundTreatment = "Flat brand colour, edge to edge.";
  }
  if (!spec.words && !keepWords && tile.postType === "static") {
    brief.headline = undefined;
    brief.supportingText = undefined;
  }
  const products = ctx.assets.filter((asset) => asset.kind === "product");
  const isProduct = new Set(products.map((asset) => asset.id));
  let assetIds = tile.assetIds;
  if (!spec.product) assetIds = assetIds.filter((id) => !isProduct.has(id));
  else if (!assetIds.some((id) => isProduct.has(id)) && products.length > 0) {
    assetIds = [...assetIds, products[tile.sequence % products.length]!.id].slice(0, 3);
  }
  return {
    ...tile,
    visualBrief: brief,
    visualTags: { ...tile.visualTags, ...spec.tags },
    assetIds,
  };
}

type Slot = ContentPlan["items"][number] & { sequence: number };

/** Cleans one tile: the slot's wishes win, text is clipped, IDs and colours must be valid. */
export function finaliseTile(
  draft: TileDraft,
  ctx: GenerationContext,
  direction: DirectionDraft,
  slot: Slot,
): TileDraft {
  const languages = ctx.brand.contentLanguages;
  const assetIds = new Set(ctx.assets.map((asset) => asset.id));
  const paletteHexes = new Set(direction.palette.map((item) => item.hex));
  const pickLanguage = (...options: (ContentLanguage | undefined)[]) =>
    options.find((option): option is ContentLanguage => !!option && languages.includes(option)) ??
    languages[0] ??
    "en";
  const brief = draft.visualBrief;
  const backgroundHex = normaliseHex(brief.backgroundHex);
  return {
    sequence: slot.sequence,
    postType: slot.postType,
    isPinned: draft.isPinned,
    language: pickLanguage(slot.language, draft.language),
    topic: clip(slot.topic || draft.topic, 120),
    objective: clip(draft.objective, 200),
    keyMessage: clip(draft.keyMessage, 200),
    contentPillar: clip(slot.pillar || draft.contentPillar, 60) || null,
    visualBrief: {
      summary: clip(brief.summary, 300),
      label: clip(brief.label, 40),
      backgroundHex:
        backgroundHex && paletteHexes.has(backgroundHex)
          ? backgroundHex
          : direction.palette[0]?.hex,
      headline: clip(brief.headline, 60) || undefined,
      supportingText: clip(brief.supportingText, 120) || undefined,
      backgroundTreatment: clip(brief.backgroundTreatment, 200) || undefined,
      designNotes: clip(brief.designNotes, 300) || undefined,
    },
    visualTags: Object.fromEntries(
      Object.entries(draft.visualTags).map(([key, value]) => [key, clip(value, 40).toLowerCase()]),
    ),
    assetIds: [...new Set(draft.assetIds.filter((id) => assetIds.has(id)))].slice(0, 3),
  };
}

/**
 * A regenerated tile with the kept parts copied back from the current one, so nothing the
 * designer kept or locked can change, whatever the generator returned. Publishing slot,
 * post type, pin and language always stay.
 */
export function keepParts(current: TileDraft, next: TileDraft, keep: TileAttribute[]): TileDraft {
  const kept = new Set(keep);
  const merged: TileDraft = {
    ...next,
    sequence: current.sequence,
    postType: current.postType,
    isPinned: current.isPinned,
    language: current.language,
    visualBrief: { ...next.visualBrief },
    visualTags: { ...next.visualTags },
  };
  if (kept.has("content")) {
    merged.topic = current.topic;
    merged.objective = current.objective;
    merged.keyMessage = current.keyMessage;
    merged.contentPillar = current.contentPillar;
    merged.visualBrief.label = current.visualBrief.label;
    merged.visualBrief.headline = current.visualBrief.headline;
    merged.visualBrief.supportingText = current.visualBrief.supportingText;
  }
  if (kept.has("asset")) merged.assetIds = current.assetIds;
  if (kept.has("composition")) {
    for (const key of ["composition", "layout", "density", "visualRole"] as const) {
      merged.visualTags[key] = current.visualTags[key];
    }
  }
  if (kept.has("background")) {
    merged.visualBrief.backgroundTreatment = current.visualBrief.backgroundTreatment;
    merged.visualTags.background = current.visualTags.background;
  }
  if (kept.has("colour")) merged.visualBrief.backgroundHex = current.visualBrief.backgroundHex;
  return merged;
}

/** Exactly `count` tiles pinned: the generator's picks first, then the newest posts. */
export function applyPinned(tiles: TileDraft[], count: number): TileDraft[] {
  const target = Math.min(Math.max(0, count), tiles.length);
  const chosen = tiles
    .filter((tile) => tile.isPinned)
    .map((tile) => tile.sequence)
    .slice(0, target);
  for (const tile of [...tiles].reverse()) {
    if (chosen.length >= target) break;
    if (!chosen.includes(tile.sequence)) chosen.push(tile.sequence);
  }
  return tiles.map((tile) => ({ ...tile, isPinned: chosen.includes(tile.sequence) }));
}
