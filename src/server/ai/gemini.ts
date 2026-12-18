import "server-only";

import { createGoogleGenerativeAI, type GoogleLanguageModelOptions } from "@ai-sdk/google";
import {
  APICallError,
  generateText,
  NoImageGeneratedError,
  NoObjectGeneratedError,
  Output,
  type ModelMessage,
} from "ai";
import type { z } from "zod";

import type { AiFeature } from "@/domain/ai";
import { ApiError } from "@/server/api/errors";

import { assertWithinBudget, recordUsage } from "./budget";
import { hasNoQuota, providerError, withFallback } from "./fallback";
import { AI_MODELS, costMicroUsd, type AiModelId } from "./pricing";
import {
  analysisMessages,
  analysisOutputSchema,
  directionsMessages,
  directionsOutputSchema,
  gridPlanMessages,
  gridPlanOutputSchema,
  SYSTEM_PROMPT,
  ruleSuggestionMessages,
  ruleSuggestionsOutputSchema,
  tileOutputSchema,
  tileRegenerateMessages,
} from "./prompts";
import type { PlanningGenerator, TileDraft } from "./types";

type TileOutput = z.infer<typeof tileOutputSchema>;

function toDraft(
  tile: TileOutput,
  slot: Pick<TileDraft, "sequence" | "postType" | "isPinned" | "language">,
): TileDraft {
  return {
    ...slot,
    topic: tile.topic,
    objective: tile.objective,
    keyMessage: tile.keyMessage,
    contentPillar: tile.contentPillar,
    visualBrief: {
      summary: tile.summary,
      label: tile.label,
      backgroundHex: tile.backgroundHex,
      headline: tile.headline,
      supportingText: tile.supportingText,
      backgroundTreatment: tile.backgroundTreatment,
      designNotes: tile.designNotes,
    },
    visualTags: {
      composition: tile.composition,
      background: tile.background,
      layout: tile.layout,
      density: tile.density,
      visualRole: tile.visualRole,
    },
    assetIds: tile.assetIds,
  };
}

/** Long enough for a full grid plan; routes that call the AI set maxDuration above this. */
const CALL_TIMEOUT_MS = 150_000;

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
    thinkingLevel: "medium",
    maxOutputTokens: 16_000,
    estimate: { inputTokens: 18_000, outputTokens: 8_000 },
  },
  grid_plan: {
    feature: "grid_plan",
    models: MODELS,
    thinkingLevel: "medium",
    maxOutputTokens: 32_000,
    estimate: { inputTokens: 10_000, outputTokens: 16_000 },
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
