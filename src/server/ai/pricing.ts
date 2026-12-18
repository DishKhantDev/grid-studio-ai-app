/**
 * Models and their prices. Pure code so it can be unit tested.
 *
 * Prices are in micro-USD (millionths of a dollar) per million tokens, so a price of
 * $1.50 per 1M tokens is 1_500_000. Costs are stored as whole micro-USD.
 * Re-check prices when changing a model: https://ai.google.dev/gemini-api/docs/pricing
 */

export const AI_MODELS = {
  /** Brand analysis, creative directions and grid plans. */
  planning: "gemini-3.8-flash",
  /** Small, frequent tasks such as tile rewrites and asset help. */
  light: "gemini-3.5-flash-lite",
  /** Background images for single tiles, at 2K. Never shows products or logos. */
  image: "gemini-nano-banana-3",
} as const;

export type AiModelId = (typeof AI_MODELS)[keyof typeof AI_MODELS];

type PriceWindow = {
  inputPerMillion: number;
  outputPerMillion: number;
  /** First day this price applies, as YYYY-MM-DD (UTC). Omit for "always". */
  from?: string;
  /** First day this price no longer applies, as YYYY-MM-DD (UTC). */
  until?: string;
  /** Flat price per generated image, for image models. */
  perImage?: number;
};

/** Checked against Google's pricing page on 2026-12-11. Output prices include thinking tokens. */
const PRICES: Record<AiModelId, PriceWindow[]> = {
  "gemini-3.8-flash": [
    // Launch offer: half price until 31 Dec 2026.
    { inputPerMillion: 750_000, outputPerMillion: 3_750_000, until: "2027-01-01" },
    { inputPerMillion: 1_500_000, outputPerMillion: 7_500_000, from: "2027-01-01" },
  ],
  "gemini-3.5-flash-lite": [{ inputPerMillion: 300_000, outputPerMillion: 2_500_000 }],
  // $0.0504 per 2K image, priced through `perImage`; output tokens here are thinking only.
  "gemini-nano-banana-3": [
    { inputPerMillion: 1_500_000, outputPerMillion: 7_500_000, perImage: 50_400 },
  ],
};

export function priceFor(model: AiModelId, at: Date): PriceWindow {
  const day = at.toISOString().slice(0, 10);
  const price = PRICES[model].find(
    (window) => (!window.from || day >= window.from) && (!window.until || day < window.until),
  );
  if (!price) throw new Error(`No price for ${model} on ${day}.`);
  return price;
}

export type TokenUsage = { inputTokens?: number; outputTokens?: number; images?: number };

/** Cost of one call in micro-USD, rounded up so the monthly total never under-counts. */
export function costMicroUsd(model: AiModelId, usage: TokenUsage, at: Date): number {
  const price = priceFor(model, at);
  const input = Math.max(0, usage.inputTokens ?? 0);
  const output = Math.max(0, usage.outputTokens ?? 0);
  const images = Math.max(0, usage.images ?? 0) * (price.perImage ?? 0);
  return (
    Math.ceil((input * price.inputPerMillion + output * price.outputPerMillion) / 1_000_000) +
    images
  );
}

export const DEFAULT_MONTHLY_CAP_USD = 40;

export const microToUsd = (micro: number) => micro / 1_000_000;
export const usdToMicro = (usd: number) => Math.round(usd * 1_000_000);

/** First moment of the month containing `at`, in UTC. Budgets reset on the 1st (UTC). */
export function monthStart(at: Date): Date {
  return new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), 1));
}
