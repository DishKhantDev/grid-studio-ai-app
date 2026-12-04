/**
 * Output schemas and prompts for the Gemini generator.
 * Schemas stay simple (no regex or length rules) because providers support only part of
 * JSON Schema; finalise.ts enforces the real limits afterwards.
 */

import type { ModelMessage, UserContent } from "ai";
import { z } from "zod";

import {
  CONTENT_LANGUAGE_LABELS,
  CONTENT_LANGUAGES,
  POST_TYPE_LABELS,
  TILE_ATTRIBUTE_LABELS,
  TILE_ATTRIBUTES,
} from "@/domain/constants";

import type {
  AnalysisDraft,
  DirectionDraft,
  GenerationContext,
  RegenerateRequest,
  TileDraft,
} from "./types";

// ── Output schemas ──────────────────────────────────────────────────────────────

export const analysisOutputSchema = z.object({
  identitySummary: z.string().describe("2–3 sentences: who the brand is and what it stands for."),
  audienceSummary: z.string().describe("1–2 sentences: who the posts are for."),
  visualIdentity: z
    .string()
    .describe("2–3 sentences: colours, imagery and feel seen in the assets."),
  featuredProducts: z
    .array(z.object({ assetId: z.string(), reason: z.string().describe("One short sentence.") }))
    .describe(
      "Up to 6 product assets worth featuring this month. Use asset IDs from the list only.",
    ),
  recurringPatterns: z.array(z.string()).describe("Up to 6 patterns seen in prior posts or grids."),
  watchOuts: z
    .array(z.string())
    .describe("Up to 6 things to avoid, such as repeats or off-brand choices."),
});

export const directionsOutputSchema = z.object({
  directions: z.array(
    z.object({
      name: z.string().describe("2–4 words, memorable."),
      rationale: z.string().describe("2–3 sentences: why this suits the brand and this month."),
      palette: z
        .array(
          z.object({
            hex: z.string().describe("#RRGGBB. Prefer the brand's own colours."),
            role: z.string().describe("For example: Main background, Accent, Text."),
            share: z.number().describe("Percent of the grid using this colour; all add up to 100."),
          }),
        )
        .describe("3–5 colours."),
      typographyNotes: z.string().describe("Typography mood, sizes and casing."),
      photographyNotes: z.string().describe("How products and photos are shown."),
      graphicElements: z.string().describe("Shapes, textures, frames or icons."),
      compositionRules: z.string().describe("Layout language across the grid."),
      variationNotes: z.string().describe("How tiles vary so the grid doesn't repeat."),
      moodboardKeywords: z.array(z.string()).describe("4–8 single words or short phrases."),
      moodboardAssetIds: z
        .array(z.string())
        .describe("Up to 6 asset IDs from the list that set the mood."),
    }),
  ),
});

/** The parts of a tile the AI writes, shared by full plans and single-tile regeneration. */
const tileFields = {
  topic: z.string(),
  objective: z.string().describe("What the post should achieve, in one sentence."),
  keyMessage: z.string().describe("The one thing a viewer should take away."),
  contentPillar: z.string(),
  label: z
    .string()
    .describe("2–4 words shown on the grid preview, in English. Example: Hero: turmeric jar."),
  summary: z.string().describe("1–2 sentences describing the tile's visual, in English."),
  headline: z
    .string()
    .describe("Text on the tile, in the tile's language and script. Up to 8 words."),
  supportingText: z
    .string()
    .describe("Optional second line on the tile, in the tile's language. Can be empty."),
  backgroundHex: z.string().describe("One hex colour from the direction's palette."),
  backgroundTreatment: z.string(),
  designNotes: z.string().describe("Notes for the designer, in English."),
  assetIds: z
    .array(z.string())
    .describe(
      "0–3 product asset IDs from the list, placed on the tile as uploaded. The logo is added automatically; never list it. Never invent IDs.",
    ),
  composition: z.string().describe("One or two words, e.g. centred, split, close-up, text-led."),
  background: z.string().describe("One or two words, e.g. solid, gradient, texture, photo."),
  layout: z.string().describe("One or two words, e.g. single image, collage, typographic."),
  density: z.string().describe("light, medium or busy."),
  visualRole: z.string().describe("hero, support or breather."),
};

export const gridPlanOutputSchema = z.object({
  tiles: z.array(
    z.object({
      sequence: z
        .number()
        .int()
        .describe("The slot number given in the plan. 1 is published first."),
      isPinned: z.boolean(),
      language: z.enum(CONTENT_LANGUAGES),
      ...tileFields,
    }),
  ),
});

export const tileOutputSchema = z.object(tileFields);

// ── Prompts ─────────────────────────────────────────────────────────────────────

export const SYSTEM_PROMPT = `You are a senior social media art director at a design studio in India.
You plan Instagram grids for small and mid-sized brands. Your plans are handed to designers, who build every post by hand.

Rules:
- Use only the brand facts, colours and asset IDs you are given. Never invent products, prices, offers, dates or claims.
- Real product images are placed on tiles exactly as uploaded; never suggest redrawing or changing a product.
- Write text that appears on posts in the language asked for, in its own script: Gujarati in Gujarati script, Hindi in Devanagari. Keep it short and natural, not a literal translation.
- Everything else (labels, notes, rationale) is in plain English, short and specific.
- Instagram profile grids have 3 columns and show the newest post at the top left. Plan so neighbouring tiles look different and the whole grid feels balanced.`;

function list(values: (string | false | null | undefined)[]) {
  return values.filter(Boolean).join("\n");
}

export function brandFacts(ctx: GenerationContext): string {
  const { brand } = ctx;
  return list([
    `Brand: ${brand.name}`,
    `Industry: ${brand.industry}`,
    `About: ${brand.description}`,
    brand.productsAndServices && `Products and services: ${brand.productsAndServices}`,
    brand.audience && `Audience: ${brand.audience}`,
    brand.personality && `Personality: ${brand.personality}`,
    brand.tone && `Tone of voice: ${brand.tone}`,
    brand.typographyNotes && `Typography: ${brand.typographyNotes}`,
    brand.campaignNotes && `Campaign notes: ${brand.campaignNotes}`,
    `Post languages: ${brand.contentLanguages.map((code) => `${code} (${CONTENT_LANGUAGE_LABELS[code]})`).join(", ")}`,
    `Colours: ${brand.colors.map((color) => `${color.hex} ${color.role}${color.name ? ` "${color.name}"` : ""}`).join("; ")}`,
    `("avoid" colours must never be used.)`,
  ]);
}

export function assetList(ctx: GenerationContext): string {
  if (ctx.assets.length === 0) return "Assets: none uploaded.";
  return [
    "Assets (ID | type | name | details):",
    ...ctx.assets.map((asset) =>
      [
        asset.id,
        asset.kind === "logo" ? `logo (${asset.logoVariant ?? "primary"})` : asset.kind,
        asset.name,
        list([
          asset.status === "preferred" ? "preferred" : null,
          asset.productName,
          asset.productCategory,
          asset.productVariant,
          asset.tags.length ? `tags: ${asset.tags.join(", ")}` : null,
          asset.notes,
        ]).replaceAll("\n", "; "),
      ].join(" | "),
    ),
  ].join("\n");
}

export function gridBriefText(ctx: GenerationContext): string {
  const { grid } = ctx;
  return list([
    `Grid: ${grid.title}, ${grid.periodStart} to ${grid.periodEnd}`,
    grid.campaignName &&
      `Campaign: ${grid.campaignName}${grid.campaignDate ? ` on ${grid.campaignDate}` : ""}`,
    grid.campaignContext && `Campaign context: ${grid.campaignContext}`,
    grid.planningMode === "continue"
      ? "Planning mode: continue the look of recent grids."
      : "Planning mode: explore a fresh look.",
    grid.contentPlan.pillars.length > 0 &&
      `Content pillars: ${grid.contentPlan.pillars.join(", ")}`,
    grid.contentPlan.notes && `Designer notes: ${grid.contentPlan.notes}`,
  ]);
}

/** Text then images, each image introduced by its asset ID so the model can refer to it. */
function withImages(ctx: GenerationContext, text: string): UserContent {
  const parts: UserContent = [{ type: "text", text }];
  for (const image of ctx.images) {
    const asset = ctx.assets.find((item) => item.id === image.assetId);
    parts.push({
      type: "text",
      text: `Image of asset ${image.assetId} (${asset?.kind ?? "asset"}: ${asset?.name ?? ""})`,
    });
    parts.push({ type: "image", image: image.bytes, mediaType: image.mediaType });
  }
  return parts;
}

export function analysisMessages(ctx: GenerationContext): ModelMessage[] {
  return [
    {
      role: "user",
      content: withImages(
        ctx,
        list([
          "Study this brand before we plan its next Instagram grid.",
          brandFacts(ctx),
          assetList(ctx),
          gridBriefText(ctx),
          "Images of the assets follow. Prior posts and grid screenshots show what the feed looks like today.",
        ]),
      ),
    },
  ];
}

export function directionsMessages(
  ctx: GenerationContext,
  analysis: AnalysisDraft,
  count: number,
): ModelMessage[] {
  return [
    {
      role: "user",
      content: withImages(
        ctx,
        list([
          `Propose ${count} clearly different creative directions for this grid. Each must suit the brand; differ in palette balance, layout language and mood.`,
          brandFacts(ctx),
          assetList(ctx),
          gridBriefText(ctx),
          `What we know about the brand:\n${JSON.stringify(analysis)}`,
        ]),
      ),
    },
  ];
}

export function gridPlanMessages(
  ctx: GenerationContext,
  analysis: AnalysisDraft,
  direction: DirectionDraft,
): ModelMessage[] {
  const { items } = ctx.grid.contentPlan;
  const slots = items.map((slot, index) =>
    list([
      `Slot ${index + 1}: ${POST_TYPE_LABELS[slot.postType]}`,
      slot.topic && `  topic: ${slot.topic}`,
      slot.pillar && `  pillar: ${slot.pillar}`,
      slot.language && `  language: ${slot.language}`,
    ]),
  );
  return [
    {
      role: "user",
      content: list([
        `Plan every post of this grid in the "${direction.name}" direction. Return exactly ${items.length} tiles, one per slot, using the slot numbers as "sequence". Keep the post type of each slot.`,
        `Pin exactly ${ctx.grid.pinnedCount} tiles (pinned posts show first on the profile; pick the strongest).`,
        "Where a slot gives a topic, pillar or language, use it. Otherwise choose, spreading pillars and languages sensibly.",
        brandFacts(ctx),
        assetList(ctx),
        gridBriefText(ctx),
        `Brand analysis:\n${JSON.stringify(analysis)}`,
        `Direction:\n${JSON.stringify(direction)}`,
        `Slots:\n${slots.join("\n")}`,
      ]),
    },
  ];
}

/** The parts of a tile the regenerate prompt talks about, in plain words. */
function tileSummary(tile: TileDraft): string {
  return JSON.stringify({
    postType: tile.postType,
    language: tile.language,
    topic: tile.topic,
    objective: tile.objective,
    keyMessage: tile.keyMessage,
    contentPillar: tile.contentPillar,
    ...tile.visualBrief,
    ...tile.visualTags,
    assetIds: tile.assetIds,
  });
}

export function tileRegenerateMessages(
  ctx: GenerationContext,
  analysis: AnalysisDraft,
  direction: DirectionDraft,
  request: RegenerateRequest,
): ModelMessage[] {
  const { tile, keep, note, neighbours } = request;
  const change = TILE_ATTRIBUTES.filter((part) => !keep.includes(part));
  const label = (parts: readonly (typeof TILE_ATTRIBUTES)[number][]) =>
    parts.map((part) => TILE_ATTRIBUTE_LABELS[part].toLowerCase()).join(", ");
  return [
    {
      role: "user",
      content: list([
        `Plan post ${tile.sequence} of this grid again, in the "${direction.name}" direction. It stays a ${POST_TYPE_LABELS[tile.postType].toLowerCase()} in ${CONTENT_LANGUAGE_LABELS[tile.language]}.`,
        `Change: ${label(change)}. Make the change clearly visible, not a small tweak.`,
        keep.length > 0 &&
          `Keep exactly as they are: ${label(keep)}. Return those parts unchanged.`,
        note && `The designer's note: ${note}`,
        "It must look different from the neighbouring posts listed below.",
        brandFacts(ctx),
        assetList(ctx),
        gridBriefText(ctx),
        `Brand analysis:\n${JSON.stringify(analysis)}`,
        `Direction:\n${JSON.stringify(direction)}`,
        `The post now:\n${tileSummary(tile)}`,
        neighbours.length > 0 &&
          `Neighbouring posts:\n${neighbours.map((item) => tileSummary(item)).join("\n")}`,
      ]),
    },
  ];
}

/**
 * The prompt for a tile's AI background image. The real product and logo are placed on top
 * afterwards, so the image must never contain them, or any text (R2).
 */
export function tileImagePrompt(
  ctx: GenerationContext,
  direction: DirectionDraft,
  tile: TileDraft,
): string {
  const brief = tile.visualBrief;
  return list([
    `A background image for an Instagram post by ${ctx.brand.name} (${ctx.brand.industry}).`,
    brief.backgroundTreatment && `Background: ${brief.backgroundTreatment}.`,
    brief.summary && `The post: ${brief.summary}`,
    brief.backgroundHex && `Main colour: ${brief.backgroundHex}.`,
    `Palette: ${direction.palette.map((item) => item.hex).join(", ")}.`,
    direction.photographyNotes && `Photography style: ${direction.photographyNotes}`,
    direction.moodboard.keywords.length > 0 && `Mood: ${direction.moodboard.keywords.join(", ")}.`,
    tile.assetIds.length > 0
      ? "Leave a calm, uncluttered area in the middle where a product photo will be placed later."
      : "Leave calm space for a short headline to be placed later.",
    "Strict rules: no products, packaging, bottles, jars or boxes. No logos, brand marks, text, letters, numbers or watermarks. No people's faces.",
  ]);
}
