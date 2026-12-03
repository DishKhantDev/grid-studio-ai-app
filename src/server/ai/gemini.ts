import "server-only";

import { createGoogleGenerativeAI, type GoogleLanguageModelOptions } from "@ai-sdk/google";
import { APICallError, generateText, NoObjectGeneratedError, Output, type ModelMessage } from "ai";
import type { z } from "zod";

import type { AiFeature } from "@/domain/ai";
import { ApiError } from "@/server/api/errors";

import { assertWithinBudget, recordUsage } from "./budget";
import { providerError, withFallback } from "./fallback";
import { AI_MODELS, costMicroUsd, type AiModelId } from "./pricing";
import {
  analysisMessages,
  analysisOutputSchema,
  directionsMessages,
  directionsOutputSchema,
  gridPlanMessages,
  gridPlanOutputSchema,
  SYSTEM_PROMPT,
} from "./prompts";
import type { PlanningGenerator, TileDraft } from "./types";

/** Long enough for a full grid plan; routes that call the AI set maxDuration above this. */
const CALL_TIMEOUT_MS = 150_000;

/**
 * Tried in order. When the main model is overloaded the request goes to the lighter one, which
 * usually has room. Its results are still AI results, labelled the same way.
 */
const MODELS = [AI_MODELS.planning, AI_MODELS.light] as const satisfies readonly AiModelId[];

type CallSettings = {
  feature: AiFeature;
  thinkingLevel: "low" | "medium" | "high";
  maxOutputTokens: number;
  /** A generous guess at token use, checked against the budget before calling. */
  estimate: { inputTokens: number; outputTokens: number };
};

const SETTINGS = {
  brand_analysis: {
    feature: "brand_analysis",
    thinkingLevel: "low",
    maxOutputTokens: 8_000,
    estimate: { inputTokens: 15_000, outputTokens: 4_000 },
  },
  directions: {
    feature: "directions",
    thinkingLevel: "medium",
    maxOutputTokens: 16_000,
    estimate: { inputTokens: 18_000, outputTokens: 8_000 },
  },
  grid_plan: {
    feature: "grid_plan",
    thinkingLevel: "medium",
    maxOutputTokens: 32_000,
    estimate: { inputTokens: 10_000, outputTokens: 16_000 },
  },
} satisfies Record<AiFeature, CallSettings>;

type Caller = { userId: string; brandId: string };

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
      return await withFallback(MODELS, attempt, (from, to) =>
        console.warn(`[ai] ${settings.feature}: ${from} is busy, trying ${to}`),
      );
    } catch (caught) {
      const error = providerError(caught);
      if (NoObjectGeneratedError.isInstance(error)) {
        console.error(`[ai] ${settings.feature}: unusable reply (${error.finishReason})`);
        throw new ApiError("ai_unavailable", "The AI's reply couldn't be used. Please try again.");
      }
      if (APICallError.isInstance(error)) {
        console.error(
          `[ai] ${settings.feature}: provider error ${error.statusCode}`,
          error.message,
        );
        throw new ApiError(
          "ai_unavailable",
          error.statusCode === 429 || error.statusCode === 503
            ? "The AI service is busy. Please try again in a minute."
            : "The AI service didn't respond. Please try again.",
        );
      }
      if (error instanceof DOMException && error.name === "TimeoutError") {
        throw new ApiError("ai_unavailable", "The AI took too long to reply. Please try again.");
      }
      throw caught;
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
      return output.tiles.map((tile): TileDraft => ({
        sequence: tile.sequence,
        postType: ctx.grid.contentPlan.items[tile.sequence - 1]?.postType ?? "static",
        isPinned: tile.isPinned,
        language: tile.language,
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
      }));
    },
  };
}
