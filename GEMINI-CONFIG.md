# Gemini configuration: Grid Studio AI

For review by an AI expert. Written from the code on 14 December 2026 (branch `feature/instagram-grid`).

## What the app does

A designer writes a short brief. The app plans a nine-post Instagram grid for one brand, then
makes one finished picture per post, with the real product and the headline inside the picture.
The logo is placed on top by the app afterwards.

## Libraries

- Vercel AI SDK (`ai` ^7.0.188) with `@ai-sdk/google` ^4.0.130
- Text calls: `generateText` with structured output (a Zod schema)
- Picture calls: `generateImage`
- Temperature, top-p, top-k and safety settings are not set, so Google's defaults apply

## Models

| Use | Model | Thinking | Max output tokens |
|---|---|---|---|
| Brand analysis | gemini-3.8-flash | low | 8,000 |
| Three creative ideas | gemini-3.8-flash | high | 32,000 |
| Grid plan (nine posts) | gemini-3.8-flash | high | 48,000 |
| Rewrite one post | gemini-3.5-flash-lite | low | 4,000 |
| Learn brand rules | gemini-3.5-flash-lite | low | 2,000 |
| Post picture | gemini-nano-banana-3 | high with a headline, else medium | not set |

## Picture settings

| Setting | Value |
|---|---|
| imageSize | "2K" |
| aspectRatio | 3:4 for posts and carousels, 9:16 for reels |
| thinkingLevel | high when the picture has a headline, otherwise medium |
| Pictures per call | 1 |
| Retries | 1 |
| Timeout | 280 seconds |
| Saved as | WebP, quality 90, at most 2160 px wide (never enlarged) |

Pictures sent with the prompt, in this order:

1. Up to 3 real product pictures (longest side 1536 px, PNG)
2. Up to 3 of the brand's reference pictures or past posts (photo looks only)
3. One sample of the headline set in the brand's font (only when the post has a headline and the brand has a font)

## Retries, fallback and limits

- Text calls: if the main model answers 429 or 503, the request goes to the other model
  (flash to flash-lite, or the reverse for the two small tasks). Only the last model retries once.
- Text call timeout: 240 seconds.
- Picture calls have no fallback model.
- Planning sends small WebP thumbnails: 1 logo, up to 5 products, 3 past posts, 2 grid
  screenshots, 2 references.
- A monthly budget cap (default $40) is checked before every call.

## Prices the app uses (USD)

| Model | Input per 1M tokens | Output per 1M tokens | Per picture |
|---|---|---|---|
| gemini-3.8-flash (until 31 Dec 2026) | 0.75 | 3.75 | |
| gemini-3.8-flash (from 1 Jan 2027) | 1.50 | 7.50 | |
| gemini-3.5-flash-lite | 0.30 | 2.50 | |
| gemini-nano-banana-3 | 1.50 | 7.50 (thinking) | 0.0504 at 2K (1,680 tokens) |

Measured on 18 December 2026 (21 pictures, as recorded by the app): a picture with a headline costs $0.07 to $0.13, a picture without words $0.056 to $0.08. A full nine-post grid cost about $0.75 for the product brand and about $0.65 for the service brand (the service brand's total was higher because of one repeated picture and two redraws), plus about $0.13 to plan it.

## What has and has not been tested

- Planning (brand analysis, three ideas, three grid plans) ran once with these prompts and
  returned usable grids. The app recorded about $0.16 for it.
- **Pictures have now been generated with these settings** for a product brand and a service brand with no products, nine posts each.

## Changes after the first review

- Grid layouts: checkerboard, centre column or diagonal; each creative idea picks one.
- Service brands with no products: "subject on colour" posts name a subject, and whole people are allowed.
- Gujarati: the picture is drawn without words; the app writes them in a real font.
- Supporting text is typeset under the headline, and poster prompts now get the planned idea.
- 2K pictures, 3:4 posts, thinking by post type.

## Still open

- Nothing else is untested from the review list, except Hindi, which the image model still draws itself.
- Hindi is still drawn by the image model. Only Gujarati is placed by the app.

## System prompt (sent with every text call)

````ts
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
````

## Example picture prompts (sample data)

Each block is the full text sent with the pictures for one post, produced by the app's own prompt function.

### Hero photo, with both lines

````text
Create one finished social media post: a photograph with its words typeset into the composition.
The business: Hand-poured soy wax candles.
Image 1 is the real product that is for sale.
Show each attached product exactly once, as the very same object: same shape, colours, materials, proportions and printed label, with every letter of the label unchanged. It stands firmly on a surface in the scene, in true perspective, with a natural contact shadow and the same light as everything around it. It is the clear subject, at a believable size, whole and not cut off. Add no other packaged or labelled goods.
Scene: A terracotta candle on a hammered brass tray with loose mogra flowers. warm beige wall with a soft evening shadow.
Shot: eye level. The subject is large and central, about half the height of the picture, with generous calm space around it.
Photography style: Terracotta and brass surfaces, low warm side light, close and honest crops.
Mood and textures: kiln dust, brass, mogra flowers.
Colour: graded to sit with deep plum (#3D1F2B), dark terracotta (#6B3220), mustard (#E0A100), pale soft beige (#EBDCCB).
Headline: "Light that returns home.". Write exactly these words once, never translated, with every letter and mark exactly as given. Set it in the upper part of the picture, large and easy to read on a phone, on a calm area. Colour it deep plum (#3D1F2B) or pale soft beige (#EBDCCB), whichever stands out more against what is behind it.
The last attached image shows the headline set in the brand's typeface: use exactly those letter shapes and that spelling. Take nothing else from it, not its white background.
Second line: "Gift boxes till 2 November". Write exactly these words once, with every letter and mark as given, directly under the headline and much smaller than it, in a clean sans-serif that stays easy to read on a phone.
There is no writing anywhere in the picture except the headline, the second line and the products' own labels.
Keep the words and the products at least 8% of the width in from every edge.
Keep the bottom right area plain and calm: a logo is added there afterwards. Draw no logo yourself.
A realistic photograph with real materials and fine texture, sharp where it matters and uncluttered. Everything else is unprinted: paper, pages and props are blank, and any screen shows only soft blocks of colour. Show people only when the scene or subject calls for them; then show them as it describes, in full if the idea needs it, natural and unposed, with believable faces and hands.
2 attached images, after the products, show the brand's look. Take only their colour grading, light and materials, and copy none of their subjects, layout, lettering or marks.
````

### Lived moment

````text
Create one finished social media post: a photograph.
The business: Hand-poured soy wax candles.
Image 1 is the real product that is for sale.
Show each attached product exactly once, as the very same object: same shape, colours, materials, proportions and printed label, with every letter of the label unchanged. It stands firmly on a surface in the scene, in true perspective, with a natural contact shadow and the same light as everything around it. It is the clear subject, at a believable size, whole and not cut off. Add no other packaged or labelled goods.
Scene: A woman sets the lit candle on a wooden threshold at dusk. a dim doorway with warm light behind.
Shot: a lived moment at dusk. Low warm light, deep shadows and a clearly darker picture than a daytime studio shot; the room behind falls softly out of focus. Candid and close, as if caught in passing.
Mood and textures: kiln dust, brass, mogra flowers.
Colour: graded to sit with deep plum (#3D1F2B), dark terracotta (#6B3220), mustard (#E0A100), pale soft beige (#EBDCCB).
There is no writing anywhere in the picture except the products' own labels.
Keep the products at least 8% of the width in from every edge.
Keep the bottom right area plain and calm: a logo is added there afterwards. Draw no logo yourself.
A realistic photograph with real materials and fine texture, sharp where it matters and uncluttered. Everything else is unprinted: paper, pages and props are blank, and any screen shows only soft blocks of colour. Show people only when the scene or subject calls for them; then show them as it describes, in full if the idea needs it, natural and unposed, with believable faces and hands.
2 attached images, after the products, show the brand's look. Take only their colour grading, light and materials, and copy none of their subjects, layout, lettering or marks.
````

### Close-up

````text
Create one finished social media post: a photograph.
The business: Hand-poured soy wax candles.
This post features no product. Show nothing that could be taken for something this business sells, finished or packaged: only raw materials, ingredients, tools and surroundings.
Scene: Soy wax cooling, seen very close.
Shot: an extreme macro close-up. One texture or small thing fills the whole frame edge to edge, with a razor-thin depth of field. No table, no wall, no wide view.
Mood and textures: kiln dust, brass, mogra flowers.
Colour: a dark terracotta (#6B3220) background, graded to sit with deep plum (#3D1F2B), dark terracotta (#6B3220), mustard (#E0A100), pale soft beige (#EBDCCB).
There is no writing anywhere in the picture.
Keep the bottom right area plain and calm: a logo is added there afterwards. Draw no logo yourself.
A realistic photograph with real materials and fine texture, sharp where it matters and uncluttered. Everything else is unprinted: paper, pages and props are blank, and any screen shows only soft blocks of colour. Show people only when the scene or subject calls for them; then show them as it describes, in full if the idea needs it, natural and unposed, with believable faces and hands.
2 attached images, first, show the brand's look. Take only their colour grading, light and materials, and copy none of their subjects, layout, lettering or marks.
````

### Flat lay

````text
Create one finished social media post: a photograph.
The business: Hand-poured soy wax candles.
This post features no product. Show nothing that could be taken for something this business sells, finished or packaged: only raw materials, ingredients, tools and surroundings.
Scene: Wicks, wax flakes, mogra buds and a thread spool in a neat pattern. raw linen.
Shot: straight down from directly above. The objects are arranged in a deliberate, evenly spaced pattern that fills the frame to its edges. No horizon, no wall.
Mood and textures: kiln dust, brass, mogra flowers.
Colour: graded to sit with deep plum (#3D1F2B), dark terracotta (#6B3220), mustard (#E0A100), pale soft beige (#EBDCCB).
There is no writing anywhere in the picture.
Keep the bottom right area plain and calm: a logo is added there afterwards. Draw no logo yourself.
A realistic photograph with real materials and fine texture, sharp where it matters and uncluttered. Everything else is unprinted: paper, pages and props are blank, and any screen shows only soft blocks of colour. Show people only when the scene or subject calls for them; then show them as it describes, in full if the idea needs it, natural and unposed, with believable faces and hands.
2 attached images, first, show the brand's look. Take only their colour grading, light and materials, and copy none of their subjects, layout, lettering or marks.
````

### Type poster

````text
Create one finished social media post: a bold, flat typographic poster, designed by a graphic designer. It is not a photograph.
The business: Hand-poured soy wax candles.
This post features no product. Show nothing that could be taken for something this business sells, finished or packaged: only raw materials, ingredients, tools and surroundings.
Background: one flat, solid deep plum (#3D1F2B) fills the whole picture edge to edge, with only a faint printed-paper grain. No scene, no surface, no shadows, no border or frame.
The idea this poster illustrates (show it in the drawing, never write it): A single brass diya seen from the side.
Below or around the headline, one small, simple flat illustration of that idea, drawn in one other colour of the palette, with plenty of empty colour around it.
Palette: deep plum (#3D1F2B), dark terracotta (#6B3220), mustard (#E0A100), pale soft beige (#EBDCCB). Use no other colours.
Headline: "May your evenings linger.". Write exactly these words once, never translated, with every letter and mark exactly as given. The headline is the star of the poster: huge, filling most of the width over two or three lines, centred. Colour it deep plum (#3D1F2B) or pale soft beige (#EBDCCB), whichever stands out more on deep plum (#3D1F2B).
The last attached image shows the headline set in the brand's typeface: use exactly those letter shapes and that spelling. Take nothing else from it, not its white background.
There is no writing anywhere in the picture except the headline.
Keep the words at least 8% of the width in from every edge.
Keep the bottom right area plain and calm: a logo is added there afterwards. Draw no logo yourself.
Crisp edges, generous empty space, confident and uncluttered, like a printed poster from a premium brand.
````

### Subject on colour

````text
Create one finished social media post: a photograph.
The business: Hand-poured soy wax candles.
Image 1 is the real product that is for sale.
Show each attached product exactly once, as the very same object: same shape, colours, materials, proportions and printed label, with every letter of the label unchanged. It stands firmly on a surface in the scene, in true perspective, with a natural contact shadow and the same light as everything around it. It is the clear subject, at a believable size, whole and not cut off. Add no other packaged or labelled goods.
Set: one seamless studio sweep of solid mustard (#E0A100), the same colour for backdrop and floor. Nothing else is in the frame apart from the subject: no cloth, no stone, no flowers, no props.
Light: one hard directional light from the side, giving a crisp, long shadow across the colour.
Shot: eye level, straight on. The subject stands large and central, about 60% of the height of the picture, with plenty of flat colour around it.
There is no writing anywhere in the picture except the products' own labels.
Keep the products at least 8% of the width in from every edge.
Keep the bottom right area plain and calm: a logo is added there afterwards. Draw no logo yourself.
A realistic photograph with real materials and fine texture, sharp where it matters and uncluttered. Everything else is unprinted: paper, pages and props are blank, and any screen shows only soft blocks of colour. Show people only when the scene or subject calls for them; then show them as it describes, in full if the idea needs it, natural and unposed, with believable faces and hands.
````

### Gujarati poster (words added by the app)

````text
Create one finished social media post: a bold, flat typographic poster, designed by a graphic designer. It is not a photograph.
The business: Hand-poured soy wax candles.
This post features no product. Show nothing that could be taken for something this business sells, finished or packaged: only raw materials, ingredients, tools and surroundings.
Background: one flat, solid deep plum (#3D1F2B) fills the whole picture edge to edge, with only a faint printed-paper grain. No scene, no surface, no shadows, no border or frame.
The idea this poster illustrates (show it in the drawing, never write it): A single brass diya seen from the side.
One small, simple flat illustration of that idea, drawn in one other colour of the palette, sits in the lower half.
Palette: deep plum (#3D1F2B), dark terracotta (#6B3220), mustard (#E0A100), pale soft beige (#EBDCCB). Use no other colours.
Leave the upper third of the picture plain and calm, with nothing but background there: words are added afterwards. Keep the subject in the lower two thirds.
There is no writing anywhere in the picture.
Keep the bottom right area plain and calm: a logo is added there afterwards. Draw no logo yourself.
Crisp edges, generous empty space, confident and uncluttered, like a printed poster from a premium brand.
````

## Source: the picture call (`src/server/ai/images.ts`)

````ts
import "server-only";

import { createGoogleGenerativeAI, type GoogleImageModelOptions } from "@ai-sdk/google";
import { generateImage } from "ai";
import sharp from "sharp";

import { assertWithinBudget, recordUsage } from "./budget";
import { aiFailure, type Caller } from "./gemini";
import { AI_MODELS, costMicroUsd } from "./pricing";

const IMAGE_TIMEOUT_MS = 280_000;
/** The output tokens Google counts for one 2K picture; anything above them is thinking. */
const IMAGE_TOKENS = 1_680;
/** Twice Instagram's width. A 2K picture is a little narrower and is stored as it is. */
const STORED_WIDTH = 2160;
/** Longest side of a picture sent to the model: enough to read a product's label. */
const REFERENCE_SIZE = 1536;

/** A stored picture made ready to send to the image model, keeping any transparency. */
export async function referenceImage(bytes: Uint8Array): Promise<Uint8Array> {
  const png = await sharp(bytes)
    .rotate()
    .resize({
      width: REFERENCE_SIZE,
      height: REFERENCE_SIZE,
      fit: "inside",
      withoutEnlargement: true,
    })
    .png()
    .toBuffer();
  return new Uint8Array(png);
}

type TileImageRequest = {
  apiKey: string;
  caller: Caller;
  prompt: string;
  /** Products, the brand's own pictures and a lettering sample, as the prompt describes them. */
  images: Uint8Array[];
  /** The post's own frame: 3:4 for posts and carousels, 9:16 for reels. */
  aspectRatio: "3:4" | "9:16";
  /** Whether the model writes words into the picture, which is worth more thinking. */
  hasWords: boolean;
};

/** One post image at 2K, recorded against the monthly budget. Returns WebP bytes. */
export async function generateTileImage({
  apiKey,
  caller,
  prompt,
  images,
  aspectRatio,
  hasWords,
}: TileImageRequest): Promise<Uint8Array> {
  const google = createGoogleGenerativeAI({ apiKey });
  const model = AI_MODELS.image;
  // Lettering needs the most planning; other pictures use Google's default.
  const thinkingLevel = hasWords ? "high" : "medium";
  const estimate = { inputTokens: 8_000, outputTokens: hasWords ? 6_000 : 3_000, images: 1 };
  await assertWithinBudget(costMicroUsd(model, estimate, new Date()));
  try {
    const result = await generateImage({
      model: google.image(model),
      prompt: images.length > 0 ? { text: prompt, images } : prompt,
      aspectRatio,
      n: 1,
      maxRetries: 1,
      abortSignal: AbortSignal.timeout(IMAGE_TIMEOUT_MS),
      providerOptions: {
        google: {
          imageConfig: { imageSize: "2K" },
          // The model plans the layout, the lettering and the product before drawing.
          thinkingConfig: { thinkingLevel },
        } satisfies GoogleImageModelOptions,
      },
    });
    await recordUsage({
      ...caller,
      feature: "tile_image",
      model,
      usage: {
        inputTokens: result.usage.inputTokens,
        outputTokens: Math.max(
          0,
          (result.usage.outputTokens ?? 0) - IMAGE_TOKENS * result.images.length,
        ),
        images: result.images.length,
      },
    });
    const webp = await sharp(result.image.uint8Array)
      .resize({ width: STORED_WIDTH, withoutEnlargement: true })
      .webp({ quality: 90 })
      .toBuffer();
    return new Uint8Array(webp);
  } catch (caught) {
    throw aiFailure(caught, "tile_image");
  }
}
````

## Source: text call settings and the call itself (`src/server/ai/gemini.ts`)

````ts
/** Long enough for a full grid plan; routes that call the AI set maxDuration above this. */
const CALL_TIMEOUT_MS = 240_000;

/**
 * Tried in order. When the main model is overloaded the request goes to the lighter one, which
 * usually has room. Its results are still AI results, labelled the same way.
 */
const MODELS = [AI_MODELS.planning, AI_MODELS.light] as const satisfies readonly AiModelId[];

type CallSettings = {
  feature: TextFeature;
  /** Tried in order when one is overloaded. */
  models: readonly AiModelId[];
  thinkingLevel: "low" | "medium" | "high";
  maxOutputTokens: number;
  /** A generous guess at token use, checked against the budget before calling. */
  estimate: { inputTokens: number; outputTokens: number };
};

type TextFeature = Exclude<AiFeature, "tile_image">;

const SETTINGS = {
  brand_analysis: {
    feature: "brand_analysis",
    models: MODELS,
    thinkingLevel: "low",
    maxOutputTokens: 8_000,
    estimate: { inputTokens: 15_000, outputTokens: 4_000 },
  },
  directions: {
    feature: "directions",
    models: MODELS,
    thinkingLevel: "high",
    maxOutputTokens: 32_000,
    estimate: { inputTokens: 18_000, outputTokens: 16_000 },
  },
  grid_plan: {
    feature: "grid_plan",
    models: MODELS,
    thinkingLevel: "high",
    maxOutputTokens: 48_000,
    estimate: { inputTokens: 12_000, outputTokens: 24_000 },
  },
  // One post: the light model first (Phase 1 plan), the main model if it is busy.
  tile_regenerate: {
    feature: "tile_regenerate",
    models: [AI_MODELS.light, AI_MODELS.planning],
    thinkingLevel: "low",
    maxOutputTokens: 4_000,
    estimate: { inputTokens: 8_000, outputTokens: 2_000 },
  },
  // A few short rules from an approved grid: the light model is plenty.
  memory_rules: {
    feature: "memory_rules",
    models: [AI_MODELS.light, AI_MODELS.planning],
    thinkingLevel: "low",
    maxOutputTokens: 2_000,
    estimate: { inputTokens: 3_000, outputTokens: 800 },
  },
} satisfies Record<TextFeature, CallSettings>;

export type Caller = { userId: string; brandId: string };

/** Turns a provider failure into a message the designer can act on. Unknown errors pass through. */
export function aiFailure(caught: unknown, feature: AiFeature): unknown {
  const error = providerError(caught);
  if (NoObjectGeneratedError.isInstance(error) || NoImageGeneratedError.isInstance(error)) {
    console.error(`[ai] ${feature}: unusable reply`, error.message);
    return new ApiError("ai_unavailable", "The AI's reply couldn't be used. Please try again.");
  }
  if (APICallError.isInstance(error)) {
    console.error(`[ai] ${feature}: provider error ${error.statusCode}`, error.message);
    if (error.statusCode === 402) {
      return new ApiError(
        "ai_unavailable",
        "The Gemini account is out of credit. Add credit in Google AI Studio, then try again.",
      );
    }
    if (hasNoQuota(error)) {
      return new ApiError(
        "ai_unavailable",
        "The server's Gemini key is on Google's free tier, which doesn't include this model. Use a key from a project with billing turned on.",
      );
    }
    return new ApiError(
      "ai_unavailable",
      error.statusCode === 429 || error.statusCode === 503
        ? "The AI service is busy. Please try again in a minute."
        : "The AI service didn't respond. Please try again.",
    );
  }
  if (error instanceof DOMException && error.name === "TimeoutError") {
    return new ApiError("ai_unavailable", "The AI took too long to reply. Please try again.");
  }
  return caught;
}

/** Creates a generator that calls Gemini and records every call against the monthly budget. */
export function createGeminiGenerator(apiKey: string, caller: Caller): PlanningGenerator {
  const google = createGoogleGenerativeAI({ apiKey });

  async function call<T>(
    settings: CallSettings,
    schema: z.ZodType<T>,
    messages: ModelMessage[],
  ): Promise<T> {
    async function attempt(model: AiModelId, isLast: boolean): Promise<T> {
      await assertWithinBudget(costMicroUsd(model, settings.estimate, new Date()));
      const record = (usage: { inputTokens?: number; outputTokens?: number } | undefined) =>
        usage ? recordUsage({ ...caller, feature: settings.feature, model, usage }) : undefined;
      try {
        const result = await generateText({
          model: google(model),
          system: SYSTEM_PROMPT,
          messages,
          output: Output.object({ schema }),
          maxOutputTokens: settings.maxOutputTokens,
          // The fallback model is the retry for the main one; only the last model retries itself.
          maxRetries: isLast ? 1 : 0,
          abortSignal: AbortSignal.timeout(CALL_TIMEOUT_MS),
          providerOptions: {
            google: {
              thinkingConfig: { thinkingLevel: settings.thinkingLevel },
            } satisfies GoogleLanguageModelOptions,
          },
        });
        await record(result.usage);
        return result.output;
      } catch (error) {
        // A reply that didn't match the schema is still billed.
        if (NoObjectGeneratedError.isInstance(error)) await record(error.usage);
        throw error;
      }
    }

    try {
      return await withFallback(settings.models, attempt, (from, to) =>
        console.warn(`[ai] ${settings.feature}: ${from} is busy, trying ${to}`),
      );
    } catch (caught) {
      throw aiFailure(caught, settings.feature);
    }
  }

  return {
    async analyseBrand(ctx) {
      const output = await call(
        SETTINGS.brand_analysis,
        analysisOutputSchema,
        analysisMessages(ctx),
      );
      return output;
    },

    async proposeDirections(ctx, analysis, count) {
      const output = await call(
        SETTINGS.directions,
        directionsOutputSchema,
        directionsMessages(ctx, analysis, count),
      );
      return output.directions
        .slice(0, count)
        .map(({ moodboardKeywords, moodboardAssetIds, ...direction }) => ({
          ...direction,
          moodboard: { keywords: moodboardKeywords, assetIds: moodboardAssetIds },
        }));
    },

    async planGrid(ctx, analysis, direction) {
      const output = await call(
        SETTINGS.grid_plan,
        gridPlanOutputSchema,
        gridPlanMessages(ctx, analysis, direction),
      );
      return output.tiles.map((tile) =>
        toDraft(tile, {
          sequence: tile.sequence,
          postType: ctx.grid.contentPlan.items[tile.sequence - 1]?.postType ?? "static",
          isPinned: tile.isPinned,
          language: tile.language,
        }),
      );
    },

    async regenerateTile(ctx, analysis, direction, request) {
      const output = await call(
        SETTINGS.tile_regenerate,
        tileOutputSchema,
        tileRegenerateMessages(ctx, analysis, direction, request),
      );
      return toDraft(output, request.tile);
    },

    async suggestRules(request) {
      const output = await call(
        SETTINGS.memory_rules,
        ruleSuggestionsOutputSchema,
        ruleSuggestionMessages(request),
      );
      return output.rules;
    },
  };
}
````

## Source: all prompts and output schemas (`src/server/ai/prompts.ts`)

````ts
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

/** A designer-facing note cut down to what a camera could see: no wording, quotes or names. */
function photoOnly(value: string, names: string[]): string {
  let text = value.replace(/["“][^"”]*["”]/g, "");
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
      : "A realistic photograph with real materials and fine texture, sharp where it matters and uncluttered. Everything else is unprinted: paper, pages and props are blank, and any screen shows only soft blocks of colour. Show people only when the scene or subject calls for them; then show them as it describes, in full if the idea needs it, natural and unposed, with believable faces and hands.",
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
````

## Source: the looks and grid layouts (`src/domain/post-looks.ts`)

````ts
/**
 * The looks and layouts that make posts read as one designed Instagram grid instead of
 * similar photos. Each idea picks a layout, which says where the blocks of solid colour sit
 * among the photographs. Pure code, shared by planning, the built-in template and the picture
 * prompt.
 */
import { luminance } from "./tile-layout";

export type PostLook = "hero" | "moment" | "detail" | "flatlay" | "poster" | "studio";

export const GRID_LAYOUTS = ["checkerboard", "centre-column", "diagonal"] as const;
export type GridLayout = (typeof GRID_LAYOUTS)[number];

export const GRID_LAYOUT_LABELS: Record<GridLayout, string> = {
  checkerboard: "Checkerboard",
  "centre-column": "Centre column",
  diagonal: "Diagonal",
};

/** Told to the planner: what each layout looks like on the profile. */
export const GRID_LAYOUT_BRIEFS: Record<GridLayout, string> = {
  checkerboard:
    "photographs and blocks of colour take turns in every direction; lively and graphic",
  "centre-column":
    "the middle column is blocks of colour between two columns of photographs; calm, ordered, good for a series",
  diagonal:
    "one block of colour in each row, stepping across, among mostly photographs; rich and photographic",
};

/** Whether the post at this profile position (0 is the top left) is a block of colour. */
function isColourBlock(layout: GridLayout, position: number): boolean {
  if (layout === "centre-column") return position % 3 === 1;
  if (layout === "diagonal") return position % 3 === Math.floor(position / 3) % 3;
  // Three columns is an odd number, so alternating through the grid gives a checkerboard.
  return position % 2 === 1;
}

type LookSpec = {
  /** Saved on the post, so it keeps its look when it is redrawn or edited. */
  tags: {
    composition: string;
    background: string;
    layout: string;
    density: string;
    visualRole: string;
  };
  /** Whether the post carries a headline. Not every post should. */
  words: boolean;
  /** Whether the post shows one of the brand's products, when it has any. */
  product: boolean;
  /** Told to the planner for this slot. */
  brief: string;
};

export const POST_LOOKS: Record<PostLook, LookSpec> = {
  hero: {
    tags: {
      composition: "centred",
      background: "ai-image",
      layout: "single-image",
      density: "light",
      visualRole: "hero",
    },
    words: true,
    product: true,
    brief:
      "Hero photo: one subject (the product, or for a service the person or object at the heart of it), large and centred, eye level, in a styled setting with calm space for a short headline.",
  },
  moment: {
    tags: {
      composition: "full-bleed",
      background: "photo",
      layout: "single-image",
      density: "medium",
      visualRole: "support",
    },
    words: false,
    product: true,
    brief:
      "A lived moment: the product or service in real use, in an evening room or at a window, darker and warmer than the other posts, people welcome. No headline.",
  },
  detail: {
    tags: {
      composition: "close-up",
      background: "ai-image",
      layout: "single-image",
      density: "light",
      visualRole: "support",
    },
    words: false,
    product: false,
    brief:
      "Extreme close-up: one texture, ingredient or detail of the work fills the whole frame, shallow focus. No headline, no packaging.",
  },
  flatlay: {
    tags: {
      composition: "full-bleed",
      background: "texture",
      layout: "collage",
      density: "busy",
      visualRole: "support",
    },
    words: false,
    product: false,
    brief:
      "Flat lay from straight above: the ingredients, tools or things the work is done with, arranged in a deliberate pattern across the whole frame, on a surface unlike the other posts. No headline, no packaging.",
  },
  poster: {
    tags: {
      composition: "text-led",
      background: "solid",
      layout: "typographic",
      density: "light",
      visualRole: "breather",
    },
    words: true,
    product: false,
    brief:
      "Type poster: a flat block of brand colour, a very large headline and one small simple illustration of the idea. No photograph.",
  },
  studio: {
    tags: {
      composition: "centred",
      background: "solid",
      layout: "single-image",
      density: "light",
      visualRole: "hero",
    },
    words: false,
    product: true,
    brief:
      "Subject on colour: one clear subject on a seamless sweep of solid brand colour with a crisp shadow. It is the product, or for a business without products one person or object from the service, named in the summary. Nothing else in frame. No headline.",
  },
};

/** The look a post has, read from its tags, so edits to its composition are followed. */
export function lookOf(tags: Partial<Record<string, string>>): PostLook {
  if (tags.composition === "text-led") return "poster";
  if (tags.composition === "close-up") return "detail";
  if (tags.background === "solid" || tags.background === "gradient") return "studio";
  if (tags.layout === "collage") return "flatlay";
  if (tags.composition === "full-bleed") return "moment";
  return "hero";
}

/** Whether a post is mostly one solid colour, so words go straight on it without a fade. */
export function isColourLook(tags: Partial<Record<string, string>>): boolean {
  const look = lookOf(tags);
  return look === "poster" || look === "studio";
}

const PHOTO_CYCLE = ["hero", "moment", "detail", "flatlay"] as const;
const COLOUR_CYCLE = ["poster", "studio"] as const;

/**
 * The look of each publishing slot (index 0 is published first). The profile shows the newest
 * post at the top left, so the layout is filled from the last slot backwards. Photo looks and
 * colour looks each take turns in their own order.
 */
export function gridRhythm(count: number, layout: GridLayout = "checkerboard"): PostLook[] {
  const looks: PostLook[] = [];
  let photos = 0;
  let blocks = 0;
  for (let position = 0; position < count; position++) {
    looks[count - 1 - position] = isColourBlock(layout, position)
      ? COLOUR_CYCLE[blocks++ % COLOUR_CYCLE.length]!
      : PHOTO_CYCLE[photos++ % PHOTO_CYCLE.length]!;
  }
  return looks;
}

/**
 * The same pattern for posts the app draws itself. Without AI there is no close-up or flat
 * lay to show, only an empty square, so those slots show a product.
 */
export function templateRhythm(count: number, layout?: GridLayout): PostLook[] {
  return gridRhythm(count, layout).map((look) =>
    look === "detail" ? "hero" : look === "flatlay" ? "moment" : look,
  );
}

/** What a photo slot shows behind its product before it has a picture: a quiet colour. */
export function quietColour(hexes: string[], index = 0): string {
  const quiet = hexes.filter((hex) => luminance(hex) >= 0.55);
  return quiet.length > 0 ? quiet[index % quiet.length]! : "#FFFFFF";
}

/** The idea's colours that are strong enough to fill a whole post; else all of them. */
export function blockColours(hexes: string[]): string[] {
  const strong = hexes.filter((hex) => luminance(hex) < 0.55);
  return strong.length > 0 ? strong : hexes;
}

/**
 * The colour of each slot that is a block of colour (null for photo slots). They take turns
 * through the strong colours, in the order the profile shows them.
 */
export function slotColours(rhythm: PostLook[], hexes: string[]): (string | null)[] {
  const blocks = blockColours(hexes);
  const colours: (string | null)[] = rhythm.map(() => null);
  let used = 0;
  for (let index = rhythm.length - 1; index >= 0; index--) {
    const look = rhythm[index]!;
    if (look !== "poster" && look !== "studio") continue;
    colours[index] = blocks.length > 0 ? blocks[used++ % blocks.length]! : null;
  }
  return colours;
}
````
