import { z } from "zod";

/** What an AI call was for. Stored with each usage row and shown in Settings. */
export const AI_FEATURES = [
  "brand_analysis",
  "directions",
  "grid_plan",
  "tile_regenerate",
  "tile_image",
  "memory_rules",
] as const;
export type AiFeature = (typeof AI_FEATURES)[number];

export const AI_FEATURE_LABELS: Record<AiFeature, string> = {
  brand_analysis: "Brand analysis",
  directions: "Creative directions",
  grid_plan: "Grid plans",
  tile_regenerate: "Regenerated posts",
  tile_image: "AI images",
  memory_rules: "Rule suggestions",
};

/** AI settings and this month's spend, for the Settings page. Amounts are in US dollars. */
export type AiSettings = {
  /** False when no Gemini key is configured: every brand uses templates. */
  providerConfigured: boolean;
  monthlyCapUsd: number;
  monthToDateUsd: number;
  /** ISO date the current budget month started (UTC). */
  monthStart: string;
  byFeature: { feature: AiFeature; calls: number; costUsd: number }[];
};

export const MAX_MONTHLY_CAP_USD = 1000;

export const aiSettingsUpdateSchema = z.object({
  monthlyCapUsd: z
    .number({ error: "Enter an amount in US dollars." })
    .min(0, "Enter 0 or more.")
    .int("Use whole dollars.")
    .max(MAX_MONTHLY_CAP_USD, `Enter ${MAX_MONTHLY_CAP_USD} or less.`),
});
export type AiSettingsUpdate = z.infer<typeof aiSettingsUpdateSchema>;

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

/** "$1.23"; tiny non-zero amounts show as "< $0.01" rather than "$0.00". */
export function formatUsd(amount: number): string {
  if (amount > 0 && amount < 0.01) return "< $0.01";
  return usd.format(amount);
}
