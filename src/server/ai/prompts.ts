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
  MEMORY_RULE_GROUP_LABELS,
  MEMORY_RULE_GROUPS,
  POST_TYPE_LABELS,
  SEND_BACK_REASON_LABELS,
  TILE_ATTRIBUTE_LABELS,
  TILE_ATTRIBUTES,
  TILE_TAG_VALUES,
  type LogoPosition,
  type SendBackReason,
} from "@/domain/constants";
import {
  GRID_LAYOUT_BRIEFS,
  GRID_LAYOUTS,
  gridRhythm,
  lookOf,
  POST_LOOKS,
  slotColours,
  type PostLook,
} from "@/domain/post-looks";
import { normaliseTags } from "@/domain/memory";
import { appWritesText } from "@/domain/tile-layout";

import type {
  AnalysisDraft,
  ContextImage,
  DirectionDraft,
  GenerationContext,
  RegenerateRequest,
  RuleSuggestionRequest,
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
      name: z
        .string()
        .describe(
          "2–4 words naming the idea, evocative and specific to this brief. Never generic labels such as Modern Minimal, Bold and Bright or Clean Aesthetic.",
        ),
      rationale: z
        .string()
        .describe(
          "Start with the big idea in one punchy sentence a client would remember. Then 1–2 sentences on why it answers the brief and suits the brand.",
        ),
      palette: z
        .array(
          z.object({
            hex: z.string().describe("#RRGGBB. Build on the brand's own colours."),
            role: z.string().describe("For example: Main background, Accent, Text."),
            share: z.number().describe("Percent of the grid using this colour; all add up to 100."),
          }),
        )
        .describe("3–5 colours with a clear lead colour, not an even spread."),
      typographyNotes: z
        .string()
        .describe("Headline style: weight, case, size contrast, how text sits on the image."),
      photographyNotes: z
        .string()
        .describe(
          "How products and scenes are shot: surfaces, props, light, angle and crop. Concrete enough to brief a photographer.",
        ),
      graphicElements: z
        .string()
        .describe("One or two signature devices that make the grid recognisable."),
      compositionRules: z
        .string()
        .describe("The grid's rhythm: how heroes, supports and breathers alternate across rows."),
      variationNotes: z.string().describe("How posts vary so no two neighbours look alike."),
      gridLayout: z
        .enum(GRID_LAYOUTS)
        .describe("Where the blocks of colour sit on the profile; pick what suits this idea."),
      moodboardKeywords: z
        .array(z.string())
        .describe("4–8 sensory words or short phrases: textures, light, materials, moments."),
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
  summary: z
    .string()
    .describe(
      "1–2 sentences, in English, describing exactly what is in the frame for this slot's look: subject, setting, angle, crop and light. For a type poster, describe only its one small illustration. Never repeat another post's surface, angle or arrangement.",
    ),
  headline: z
    .string()
    .describe(
      "Text on the post, in the post's language and script. 2–6 words that stop the scroll: concrete, warm or witty. No hashtags, no emoji, no filler such as Discover, Elevate or Unleash. Leave empty for a static post whose look has no headline.",
    ),
  supportingText: z
    .string()
    .describe(
      "Optional second line in the post's language: the detail, offer or call to action. Can be empty.",
    ),
  backgroundHex: z.string().describe("One hex colour from the direction's palette."),
  backgroundTreatment: z
    .string()
    .describe(
      "The backdrop in a few words, for example: sunlit linen with soft leaf shadows; flat saffron colour.",
    ),
  designNotes: z
    .string()
    .describe("One practical tip for the designer building this post, in English."),
  assetIds: z
    .array(z.string())
    .describe(
      "0–3 product asset IDs from the list, placed on the tile as uploaded. The logo is added automatically; never list it. Never invent IDs.",
    ),
  // A fixed list, so brand memory can count repeats across months.
  composition: z.enum(TILE_TAG_VALUES.composition),
  background: z
    .enum(TILE_TAG_VALUES.background)
    .describe(
      'Use "ai-image" when the post needs a photographic scene or texture behind the product or headline; usually most posts. Use "solid" or "gradient" for typographic posts and breathers.',
    ),
  layout: z.enum(TILE_TAG_VALUES.layout),
  density: z.enum(TILE_TAG_VALUES.density),
  visualRole: z.enum(TILE_TAG_VALUES.visualRole),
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

export const ruleSuggestionsOutputSchema = z.object({
  rules: z
    .array(
      z.object({
        group: z.enum(MEMORY_RULE_GROUPS),
        text: z
          .string()
          .describe("One short, specific rule in plain English, under 120 characters."),
      }),
    )
    .describe("0–5 new rules. Return none if the grid teaches nothing new."),
});

// ── Prompts ─────────────────────────────────────────────────────────────────────

export const SYSTEM_PROMPT = `You are the creative director of an award-winning social media studio in India.
You turn a designer's short brief into Instagram grids that people stop scrolling for. Designers build every post from your plan, so it must be inspiring and buildable.

How you work:
- The designer's brief comes first. Every idea answers it directly; brand facts shape how.
- Start from one big idea: a sharp, ownable thought, not a style label. A grid is a campaign, not nine unrelated posts.
- Be specific to this brand, its products and its audience in India: real moments, festivals, seasons, rituals and textures people recognise. Never generic stock-photo ideas.
- Think like a photographer and a typographer: name the surface, light, angle, crop and props; say how big and bold the headline is.
- Copy is short and human. Concrete beats clever; clever beats bland. Never use filler such as "Discover", "Elevate", "Unleash", "Experience the magic", hashtags or emoji on posts.

How a great profile grid works:
- Instagram shows 3 columns, newest post at the top left. The nine posts are designed as one picture, and the top row must stop the scroll on its own.
- Photographs and solid blocks of brand colour are laid out in a set pattern, the idea's grid layout, so the profile reads as one design.
- Each slot is given its look: hero photo, lived moment, extreme close-up, flat lay, type poster or subject on colour. Plan the post for that look and no other.
- Contrast makes it a grid: near then far, light then dark, busy then empty, words then silence.

Rules:
- Use only the brand facts, colours and asset IDs you are given. Never invent products, prices, offers, discounts, dates or claims; if the brief names an offer, use exactly that.
- Some brands sell a service and have no product pictures. Their subjects are the people, place, tools and results of the service; show whole people when the idea needs them.
- Real product images are used on posts exactly as they are; never suggest changing a product, its shape, colour or label.
- Write text that appears on posts in the language asked for, in its own script: Gujarati in Gujarati script, Hindi in Devanagari. Natural and idiomatic, never a literal translation.
- Everything else (labels, notes, rationale) is in plain English, short and specific.`;

function list(values: (string | false | null | undefined)[]) {
  return values.filter(Boolean).join("\n");
}

export function brandFacts(ctx: GenerationContext): string {
  const { brand } = ctx;
  return list([
    `Brand: ${brand.name}`,
    brand.industry && `Industry: ${brand.industry}`,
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

const percent = (share: number) => `${Math.round(share * 100)}%`;

/**
 * What the brand's approved grids teach this plan (Phase 3): its rules, what recent grids used
 * a lot, headlines not to repeat, and why past grids were sent back.
 */
export function memoryText(ctx: GenerationContext): string | null {
  const memory = ctx.memory;
  if (!memory) return null;
  const rules = MEMORY_RULE_GROUPS.flatMap((group) =>
    memory.rules[group].map((rule) => `- ${MEMORY_RULE_GROUP_LABELS[group]}: ${rule}`),
  );
  const { recent } = memory;
  const overused = recent.tags
    .filter((tag) => tag.overused)
    .map((tag) => `${tag.kind} "${tag.value}" (${percent(tag.share)} of recent posts)`);
  const assets = recent.assets
    .slice(0, 8)
    .map(
      (use) => `${memory.assetNames[use.assetId] ?? use.assetId} (${use.assetId}): ${use.count}`,
    );
  const feedback = memory.feedback.slice(0, 5).map((item) =>
    list([
      `- ${item.period}: sent back`,
      item.reasons.length > 0 &&
        ` for ${item.reasons
          .map((reason) => SEND_BACK_REASON_LABELS[reason as SendBackReason] ?? reason)
          .join(", ")
          .toLowerCase()}`,
      item.note && ` — "${item.note}"`,
    ]).replaceAll("\n", ""),
  );
  const last = memory.lastDirection;

  return list([
    "Brand memory (from approved grids only):",
    rules.length > 0 && `Approved visual rules. Follow them:\n${rules.join("\n")}`,
    recent.grids.length > 0 &&
      `The last ${recent.grids.length} approved grids had ${recent.postCount} posts.`,
    overused.length > 0 &&
      `Used a lot recently. Use these less, so the feed doesn't repeat itself: ${overused.join("; ")}.`,
    assets.length > 0 &&
      `Assets in recent grids (ID: posts). Give other products a turn where it suits the plan: ${assets.join("; ")}.`,
    recent.headlines.length > 0 &&
      `Don't reuse these recent headlines: ${recent.headlines
        .slice(0, 20)
        .map((text) => `"${text}"`)
        .join(", ")}.`,
    feedback.length > 0 && `Why recent grids were sent back. Avoid this:\n${feedback.join("\n")}`,
    last &&
      ctx.grid.planningMode === "continue" &&
      `To continue the look, build on the last approved direction "${last.name}": palette ${last.palette.join(", ")}${last.compositionRules ? `; layout language: ${last.compositionRules}` : ""}${last.graphicElements ? `; graphic elements: ${last.graphicElements}` : ""}.`,
  ]);
}

/** The designer's own words for this grid; every prompt puts them first. */
export function designerBrief(ctx: GenerationContext): string {
  const brief = ctx.grid.campaignContext?.trim();
  return brief
    ? `The designer's brief (the most important input):\n"""\n${brief}\n"""`
    : `The designer's brief: no brief given. Find the strongest story for ${ctx.brand.name} in ${ctx.grid.periodStart.slice(0, 7)}, such as a season, festival or product moment.`;
}

export function gridBriefText(ctx: GenerationContext): string {
  const { grid } = ctx;
  return list([
    `Grid: ${grid.title}, ${grid.periodStart} to ${grid.periodEnd}`,
    grid.campaignName &&
      `Campaign: ${grid.campaignName}${grid.campaignDate ? ` on ${grid.campaignDate}` : ""}`,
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
          "Study this brand before we plan its next Instagram grid. Look for what makes it different, which products suit the brief, and what its feed does too often.",
          designerBrief(ctx),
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
          `Propose ${count} creative ideas for this grid. Each is a complete, distinct concept that answers the brief, with its own big idea, mood, palette balance and layout rhythm. A designer will pick one.`,
          designerBrief(ctx),
          list([
            "Make them genuinely different, not three shades of one idea:",
            "- Idea 1, the sharp one: the brand at its best, polished and confident, close to its current look but clearly better.",
            "- Idea 2, the bold one: an unexpected angle, striking colour or typography, still on brand. The one that makes the client say wow.",
            "- Idea 3, the story one: a series or recurring format (a character, a ritual, a countdown, before and after) that people follow from post to post.",
            count > 3 && "- Further ideas: new angles, unlike the first three.",
          ]),
          "Keep the brand's own colours recognisable in every idea; vary how much of each is used and what they are paired with. Never use the brand's avoid colours.",
          list([
            "Every idea lays photographs and solid blocks of colour out in one grid layout. Give each idea a different one, the one that suits its story:",
            ...GRID_LAYOUTS.map((layout) => `- ${layout}: ${GRID_LAYOUT_BRIEFS[layout]}.`),
          ]),
          "Each palette needs at least two strong, deep or bright colours that can fill a whole post, and the photography notes name the light and materials without fixing every shot on one surface.",
          brandFacts(ctx),
          assetList(ctx),
          gridBriefText(ctx),
          memoryText(ctx),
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
  const rhythm = gridRhythm(items.length, direction.gridLayout);
  const hasProducts = ctx.assets.some((asset) => asset.kind === "product");
  const colours = slotColours(
    rhythm,
    direction.palette.map((item) => item.hex),
  );
  const slots = items.map((slot, index) =>
    list([
      `Slot ${index + 1}: ${POST_TYPE_LABELS[slot.postType]}`,
      `  look: ${POST_LOOKS[rhythm[index]!].brief}`,
      colours[index] && `  colour block: ${describeHex(colours[index]!)}`,
      slot.topic && `  topic: ${slot.topic}`,
      slot.pillar && `  pillar: ${slot.pillar}`,
      slot.language && `  language: ${slot.language}`,
    ]),
  );
  return [
    {
      role: "user",
      content: list([
        `Plan every post of this grid as the "${direction.name}" idea. Return exactly ${items.length} tiles, one per slot, using the slot numbers as "sequence". Keep the post type of each slot.`,
        designerBrief(ctx),
        list([
          "Make it a grid people stop for:",
          "- Every post carries the big idea; together they read as one campaign.",
          "- The profile shows the newest post first, so the highest slot numbers form the top row: make those the strongest.",
          "- Every slot has a look. Write the summary, headline, background and assets for that look; the looks are what make the grid work, so never swap them.",
          "- Make neighbouring photos clearly different: another surface, another distance, another time of day.",
          hasProducts
            ? "- Feature the products that fit the brief in the slots whose look shows a product; give each its best moment."
            : "- This brand has no product pictures: every hero, moment and subject-on-colour slot needs one clear subject from the service, such as a person, place or object, named in its summary.",
          "- Headlines are written for this brand and this brief only. If one could fit any brand, rewrite it.",
          "- Describe each visual so precisely that a designer could build it without asking a question.",
        ]),
        `Pin exactly ${ctx.grid.pinnedCount} tiles: the highest slot numbers, which already sit first on the profile.`,
        "Where a slot gives a topic, pillar or language, use it. Otherwise choose, spreading pillars and languages sensibly.",
        brandFacts(ctx),
        assetList(ctx),
        gridBriefText(ctx),
        memoryText(ctx),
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
        note && `The designer's note for this post (follow it): ${note}`,
        !note &&
          `Its place in the grid needs this look: ${POST_LOOKS[lookOf(tile.visualTags)].brief}`,
        "It must still carry the grid's big idea and look different from the neighbouring posts listed below.",
        designerBrief(ctx),
        brandFacts(ctx),
        assetList(ctx),
        gridBriefText(ctx),
        memoryText(ctx),
        `Brand analysis:\n${JSON.stringify(analysis)}`,
        `Direction:\n${JSON.stringify(direction)}`,
        `The post now:\n${tileSummary(tile)}`,
        neighbours.length > 0 &&
          `Neighbouring posts:\n${neighbours.map((item) => tileSummary(item)).join("\n")}`,
      ]),
    },
  ];
}

/** Asks for new visual rules learned from a grid the team just approved. */
export function ruleSuggestionMessages(request: RuleSuggestionRequest): ModelMessage[] {
  const { grid, rules } = request;
  const known = MEMORY_RULE_GROUPS.flatMap((group) =>
    rules[group].map((rule) => `- ${MEMORY_RULE_GROUP_LABELS[group]}: ${rule}`),
  );
  const posts = grid.tiles.map((tile) =>
    JSON.stringify({
      topic: tile.topic,
      headline: tile.headline,
      ...normaliseTags(tile.visualTags),
    }),
  );
  return [
    {
      role: "user",
      content: list([
        `The team approved this Instagram grid for ${request.brandName}. Suggest up to 5 visual rules it shows that the brand should keep using, or things to avoid.`,
        `Rule groups: ${MEMORY_RULE_GROUPS.map((group) => `${group} (${MEMORY_RULE_GROUP_LABELS[group]})`).join(", ")}.`,
        "Each rule must be specific to this brand and true of the approved grid. Don't restate a rule the brand already has. A designer will accept or dismiss each one.",
        known.length > 0
          ? `Rules the brand already has:\n${known.join("\n")}`
          : "The brand has no rules yet.",
        `Grid: ${grid.title}${grid.directionName ? `, direction "${grid.directionName}"` : ""}`,
        `Posts:\n${posts.join("\n")}`,
      ]),
    },
  ];
}

/** Sentences about wording or logos, which an image model would draw into the picture. */
const WORDING =
  /\b(headlines?|typograph\w*|captions?|lettering|logos?|slogans?|taglines?|text|words?)\b/i;

/** "...above the typography": where the words go is not part of the picture. */
const WORDS_PLACEMENT = new RegExp(
  String.raw`[,;]?\s*\b(?:above|below|beneath|under|over|beside|around|alongside|next to|behind|with|paired with)\s+(?:the\s+|a\s+|an\s+|its\s+|their\s+)?(?:[\w-]+\s+){0,3}?(?:headlines?|typograph\w*|captions?|lettering|logos?|slogans?|taglines?|text|words?)\b[^.!?;]*`,
  "gi",
);

/** A designer-facing note cut down to what a camera could see: no wording, quotes or names. */
function photoOnly(value: string, names: string[]): string {
  let text = value.replace(/["“][^"”]*["”]/g, "").replace(WORDS_PLACEMENT, "");
  for (const name of names) {
    const escaped = name.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (escaped) text = text.replace(new RegExp(`${escaped}(['’]s)?`, "gi"), "");
  }
  return text
    .split(/(?<=[.!?;])\s+/)
    .filter((sentence) => !WORDING.test(sentence))
    .join(" ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/** How many of the brand's own pictures go with an image request. */
const MAX_STYLE_REFERENCES = 3;

/**
 * The brand's pictures that show its look: references and past posts, the direction's mood
 * picks first. Products and logos are left out so the model never draws them.
 */
export function styleReferences(ctx: GenerationContext, direction: DirectionDraft): ContextImage[] {
  const kinds = new Map(ctx.assets.map((asset) => [asset.id, asset.kind]));
  const rank = ({ assetId }: ContextImage) =>
    (direction.moodboard.assetIds.includes(assetId) ? 0 : 2) +
    (kinds.get(assetId) === "reference" ? 0 : 1);
  return ctx.images
    .filter((image) => ["reference", "prior_post"].includes(kinds.get(image.assetId) ?? ""))
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, MAX_STYLE_REFERENCES);
}

type TileImageExtras = {
  /** How many product pictures are attached first. */
  products: number;
  /** How many of the brand's own pictures follow them. */
  references: number;
  /** The last picture shows the headline set in the brand's typeface. */
  lettering: boolean;
  /** Where the logo goes on top afterwards; null when the brand has none. */
  logoPosition: LogoPosition | null;
};

/** The darkest and lightest colour of the idea, so headlines match across the grid. */
function headlineColours(palette: DirectionDraft["palette"]): string {
  const light = (hex: string) => {
    const value = parseInt(hex.replace("#", ""), 16) || 0;
    return 0.299 * (value >> 16) + 0.587 * ((value >> 8) & 255) + 0.114 * (value & 255);
  };
  const sorted = palette.map((item) => item.hex).sort((a, b) => light(a) - light(b));
  const dark = sorted[0];
  const pale = sorted.at(-1);
  return dark && pale && light(dark) < 90 && light(pale) > 180
    ? `${describeHex(dark)} or ${describeHex(pale)}`
    : "near-black or off-white";
}

/** Where the words, products and logo go, so nothing is cut off or covered. */
function layoutRules(tile: TileDraft, extras: TileImageExtras, words: boolean): string {
  const position = extras.logoPosition;
  const subjects = [words && "the words", extras.products > 0 && "the products"]
    .filter(Boolean)
    .join(" and ");
  // The profile grid crops to 3:4, which takes the top and bottom off a 9:16 reel.
  const margin =
    tile.postType === "reel"
      ? "inside the middle 70% of the height and at least 8% of the width in from the sides"
      : "at least 8% of the width in from every edge";
  return list([
    subjects && `Keep ${subjects} ${margin}.`,
    position &&
      position !== "center" &&
      `Keep the ${position.replace("center", "centre").replace("-", " ")} area plain and calm: a logo is added there afterwards. Draw no logo yourself.`,
  ]);
}

/** How each photo look is shot, so neighbouring photos never come out alike. */
const SHOTS: Record<Exclude<PostLook, "poster" | "studio">, string> = {
  hero: "Shot: eye level. The subject is large and central, about half the height of the picture, with generous calm space around it.",
  moment:
    "Shot: a lived moment at dusk. Low warm light, deep shadows and a clearly darker picture than a daytime studio shot; the room behind falls softly out of focus. Candid and close, as if caught in passing.",
  detail:
    "Shot: an extreme macro close-up. One texture or small thing fills the whole frame edge to edge, with a razor-thin depth of field. No table, no wall, no wide view.",
  flatlay:
    "Shot: straight down from directly above. The objects are arranged in a deliberate, evenly spaced pattern that fills the frame to its edges. No horizon, no wall.",
};

/**
 * The prompt for a tile's AI image: the finished post, built in the post's look (see
 * post-looks.ts), with the real products (attached as pictures) in it and the words typeset
 * into it. The logo is added afterwards, and so are Gujarati words, which the app writes
 * itself. Names and design words in the scene come out as lettering, so they are removed.
 */
export function tileImagePrompt(
  ctx: GenerationContext,
  direction: DirectionDraft,
  tile: TileDraft,
  extras: TileImageExtras,
): string {
  const { products, references, lettering } = extras;
  const look = lookOf(tile.visualTags);
  const brief = tile.visualBrief;
  const names = [ctx.brand.name, direction.name];
  const clean = (value: string | null | undefined) => photoOnly(value ?? "", names);
  const summary = clean(brief.summary);
  const idea = summary || clean(tile.topic);
  const backdrop = clean(brief.backgroundTreatment).replace(/[.;]$/, "");
  const photography = clean(direction.photographyNotes);
  const mood = direction.moodboard.keywords.filter((word) => !WORDING.test(word)).join(", ");
  const palette = direction.palette.map((item) => describeHex(item.hex)).join(", ");
  // One source for the background colour: the backdrop's own words, else the post's colour.
  const lead = !backdrop && brief.backgroundHex ? describeHex(brief.backgroundHex) : null;
  const block = describeHex(brief.backgroundHex ?? direction.palette[0]?.hex ?? "#FFFFFF");
  const later = appWritesText(tile.language);
  const headline = later ? "" : (brief.headline?.trim() ?? "");
  const second = later ? "" : (brief.supportingText?.trim() ?? "");
  // Words the app writes on the finished picture still need a calm place to sit.
  const roomForWords = later && Boolean(brief.headline?.trim() || brief.supportingText?.trim());
  const zone = extras.logoPosition?.startsWith("top") ? "lower" : "upper";
  const rest = zone === "upper" ? "lower" : "upper";
  const written = [
    headline && "the headline",
    second && "the second line",
    products > 0 && "the products' own labels",
  ].filter(Boolean);
  const writing = [written.slice(0, -1).join(", "), written.at(-1)].filter(Boolean).join(" and ");
  // Colour blocks are flat, so the brand's photos and the idea's photo notes stay out of them.
  const isPhoto = look !== "poster" && look !== "studio";
  const hasProducts = ctx.assets.some((asset) => asset.kind === "product");

  const opening =
    look === "poster"
      ? "Create one finished social media post: a bold, flat typographic poster, designed by a graphic designer. It is not a photograph."
      : headline || second
        ? "Create one finished social media post: a photograph with its words typeset into the composition."
        : "Create one finished social media post: a photograph.";

  const scene =
    look === "poster"
      ? list([
          `Background: one flat, solid ${block} fills the whole picture edge to edge, with only a faint printed-paper grain. No scene, no surface, no shadows, no border or frame.`,
          idea &&
            `The idea this poster illustrates (show it in the drawing, never write it): ${idea}`,
          roomForWords
            ? `One small, simple flat illustration of that idea, drawn in one other colour of the palette, sits in the ${rest} half.`
            : headline
              ? "Below or around the headline, one small, simple flat illustration of that idea, drawn in one other colour of the palette, with plenty of empty colour around it."
              : "In the centre, one simple flat illustration of that idea, drawn in one other colour of the palette.",
          `Palette: ${palette}. Use no other colours.`,
        ])
      : look === "studio"
        ? list([
            `Set: one seamless studio sweep of solid ${block}, the same colour for backdrop and floor. Nothing else is in the frame apart from the subject: no cloth, no stone, no flowers, no props.`,
            // Without a product the subject has to be named, or the sweep comes out empty.
            products === 0 &&
              `Subject: ${idea || "one object that stands for the business"} Show one clear subject only: a person, in full if the idea needs it, or a single object.`,
            "Light: one hard directional light from the side, giving a crisp, long shadow across the colour.",
            "Shot: eye level, straight on. The subject stands large and central, about 60% of the height of the picture, with plenty of flat colour around it.",
          ])
        : list([
            (summary || backdrop) &&
              `Scene: ${[summary, backdrop && `${backdrop}.`].filter(Boolean).join(" ")}`,
            SHOTS[look],
            photography && look === "hero" && `Photography style: ${photography}`,
            mood && `Mood and textures: ${mood}.`,
            lead
              ? `Colour: a ${lead} background, graded to sit with ${palette}.`
              : `Colour: graded to sit with ${palette}.`,
          ]);

  const inkRule = `Colour it ${headlineColours(direction.palette)}, whichever stands out more`;

  return list([
    opening,
    ctx.brand.industry && `The business: ${ctx.brand.industry}.`,
    products === 1 && "Image 1 is the real product that is for sale.",
    products > 1 && `Images 1 to ${products} are the real products that are for sale.`,
    products > 0 &&
      "Show each attached product exactly once, as the very same object: same shape, colours, materials, proportions and printed label, with every letter of the label unchanged. It stands firmly on a surface in the scene, in true perspective, with a natural contact shadow and the same light as everything around it. It is the clear subject, at a believable size, whole and not cut off. Add no other packaged or labelled goods.",
    // Without a real product to show, the model would make up the brand's goods.
    products === 0 &&
      (hasProducts
        ? "This post features no product. Show nothing that could be taken for something this business sells, finished or packaged: only raw materials, ingredients, tools and surroundings."
        : "Show no packaged or labelled goods and no brand names: nothing that could be taken for a product this business sells."),
    scene,
    headline &&
      `Headline: ${JSON.stringify(headline)}. Write exactly these words once, never translated, with every letter and mark exactly as given. ${
        look === "poster"
          ? `The headline is the star of the poster: huge, filling most of the width over two or three lines, centred. ${inkRule} on ${block}.`
          : `Set it in the ${zone} part of the picture, large and easy to read on a phone, on a calm area. ${inkRule} against what is behind it.`
      }`,
    headline &&
      (lettering
        ? "The last attached image shows the headline set in the brand's typeface: use exactly those letter shapes and that spelling. Take nothing else from it, not its white background."
        : "Use one clean, bold sans-serif."),
    second &&
      `Second line: ${JSON.stringify(second)}. Write exactly these words once, with every letter and mark as given, ${headline ? "directly under the headline and much smaller than it" : `small, in the ${zone} part of the picture`}, in a clean sans-serif that stays easy to read on a phone.`,
    roomForWords &&
      `Leave the ${zone} third of the picture plain and calm, with nothing but background there: words are added afterwards. Keep the subject in the ${rest} two thirds.`,
    writing
      ? `There is no writing anywhere in the picture except ${writing}.`
      : "There is no writing anywhere in the picture.",
    layoutRules(tile, extras, Boolean(headline || second)),
    look === "poster"
      ? "Crisp edges, generous empty space, confident and uncluttered, like a printed poster from a premium brand."
      : "A realistic photograph with real materials and fine texture, sharp where it matters and uncluttered. Everything else is unprinted: paper, pages and props are blank, and any screen shows only soft blocks of colour. Show people only when the scene or subject calls for them; then show exactly those people as it describes, in full if the idea needs it, natural and unposed, with believable faces and hands. Nobody else is in the frame: no teacher, helper or stray hand or arm entering from the edge.",
    isPhoto &&
      references > 0 &&
      `${references === 1 ? "One attached image shows" : `${references} attached images, ${products > 0 ? "after the products" : "first"}, show`} the brand's look. Take only their colour grading, light and materials, and copy none of their subjects, layout, lettering or marks.`,
  ]);
}

/** A colour in words as well as hex, since image models follow words more closely. */
export function describeHex(hex: string): string {
  const value = /^#?([0-9a-f]{6})$/i.exec(hex.trim())?.[1];
  if (!value) return hex;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16) / 255) as [
    number,
    number,
    number,
  ];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const light = (max + min) / 2;
  const delta = max - min;
  const saturation = delta === 0 ? 0 : delta / (1 - Math.abs(2 * light - 1));
  const tone = light < 0.22 ? "deep" : light < 0.42 ? "dark" : light > 0.82 ? "pale" : "";

  let name: string;
  if (saturation < 0.12) {
    name = light < 0.18 ? "near-black" : light > 0.9 ? "off-white" : "grey";
    return `${name} (#${value.toUpperCase()})`;
  }
  let hue = 0;
  if (max === r) hue = ((g - b) / delta) % 6;
  else if (max === g) hue = (b - r) / delta + 2;
  else hue = (r - g) / delta + 4;
  hue = (hue * 60 + 360) % 360;
  const names: [number, string][] = [
    [15, "red"],
    [30, light < 0.55 ? "terracotta" : "orange"],
    [48, light < 0.5 ? "mustard" : "saffron"],
    [70, light < 0.4 ? "olive" : "yellow"],
    [100, "olive green"],
    [160, "green"],
    [195, "teal"],
    [250, "blue"],
    [290, "purple"],
    [335, "pink"],
    [360, "red"],
  ];
  name = names.find(([limit]) => hue < limit)?.[1] ?? "red";
  // Muted colours have names of their own; the bright hue's name would shift the picture.
  if (hue >= 15 && hue < 70 && saturation < 0.45 && light > 0.6) name = "beige";
  else if (hue >= 8 && hue < 30 && saturation < 0.7 && light >= 0.25 && light <= 0.55) {
    name = "terracotta";
  } else if (hue >= 290 && hue < 345 && light < 0.3) name = "plum";
  if (light > 0.82 && saturation < 0.5) name = `soft ${name}`;
  return `${[tone, name].filter(Boolean).join(" ")} (#${value.toUpperCase()})`;
}
