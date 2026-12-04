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
  type SendBackReason,
} from "@/domain/constants";
import { normaliseTags } from "@/domain/memory";

import type {
  AnalysisDraft,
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
      "1–2 sentences, in English, describing exactly what is in the frame: subject, setting, angle, crop and light.",
    ),
  headline: z
    .string()
    .describe(
      "Text on the post, in the post's language and script. 2–6 words that stop the scroll: concrete, warm or witty. No hashtags, no emoji, no filler such as Discover, Elevate or Unleash.",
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
- Instagram shows 3 columns, newest post at the top left. Plan the grid as one picture: the top row must stop the scroll on its own.
- Alternate roles: heroes (product, big moment), supports (detail, use, proof) and breathers (bold type, calm colour) so the eye has places to rest.
- No two neighbours (left, right, above, below) share the same composition or background. Use rhythm such as a checkerboard of image and colour, a strong diagonal, or a row that tells a story.
- Mix the kinds of post: product hero, close-up detail, product in use, typographic statement, proof or testimonial, offer or call to action, behind the scenes.

Rules:
- Use only the brand facts, colours and asset IDs you are given. Never invent products, prices, offers, discounts, dates or claims; if the brief names an offer, use exactly that.
- Real product images are placed on posts exactly as uploaded; never suggest redrawing or changing a product.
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
        `Plan every post of this grid as the "${direction.name}" idea. Return exactly ${items.length} tiles, one per slot, using the slot numbers as "sequence". Keep the post type of each slot.`,
        designerBrief(ctx),
        list([
          "Make it a grid people stop for:",
          "- Every post carries the big idea; together they read as one campaign.",
          "- Slots 1–3 are the top row, the first thing people see: make them the strongest.",
          "- Follow the idea's rhythm. No two neighbours (3 columns, so slot n sits beside n±1 in its row and above n+3) share composition, background or layout.",
          "- Give each post a different job: hero, detail, in use, statement, proof, offer. Feature the products that fit the brief; give each its best moment.",
          "- Headlines are written for this brand and this brief only. If one could fit any brand, rewrite it.",
          "- Describe each visual so precisely that a designer could build it without asking a question.",
        ]),
        `Pin exactly ${ctx.grid.pinnedCount} tiles (pinned posts show first on the profile; pick the strongest).`,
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
  const industry = ctx.brand.industry ? ` (${ctx.brand.industry})` : "";
  const lead = brief.backgroundHex ? describeHex(brief.backgroundHex) : null;
  const palette = direction.palette.map((item) => describeHex(item.hex)).join(", ");
  const space =
    tile.assetIds.length > 0
      ? "Keep the centre clear and softly lit, like an empty set waiting for the product: a real product photo is placed there afterwards, so the surface and light must make sense under it."
      : "Keep the upper third calm and even, so a bold headline can be set on it later.";
  return list([
    `A premium editorial photograph used as the backdrop for an Instagram post by ${ctx.brand.name}${industry}, part of a campaign called "${direction.name}".`,
    brief.backgroundTreatment && `The scene: ${brief.backgroundTreatment}.`,
    brief.summary && `The post it is for: ${brief.summary}`,
    direction.photographyNotes && `Photography direction: ${direction.photographyNotes}`,
    direction.moodboard.keywords.length > 0 &&
      `Mood and textures: ${direction.moodboard.keywords.join(", ")}.`,
    lead
      ? `Colour: led by ${lead}, graded to sit with ${palette}.`
      : `Colour: graded to sit with ${palette}.`,
    space,
    "Shot on a full-frame camera with natural, directional light, real materials and fine texture, shallow depth of field. Calm and uncluttered, never busy or stock-like.",
    "Strict rules: no products, packaging, bottles, jars or boxes. No logos, brand marks, text, letters, numbers or watermarks. No people's faces.",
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
    [40, light < 0.5 ? "terracotta" : "orange"],
    [55, "saffron"],
    [70, "yellow"],
    [100, "olive green"],
    [160, "green"],
    [195, "teal"],
    [250, "blue"],
    [290, "purple"],
    [335, "pink"],
    [360, "red"],
  ];
  name = names.find(([limit]) => hue < limit)?.[1] ?? "red";
  if (light > 0.82 && saturation < 0.5) name = `soft ${name}`;
  return `${[tone, name].filter(Boolean).join(" ")} (#${value.toUpperCase()})`;
}
