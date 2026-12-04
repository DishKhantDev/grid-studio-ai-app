import "server-only";

import { count, eq, gte, sum } from "drizzle-orm";

import { AI_FEATURES, type AiFeature, type AiSettings } from "@/domain/ai";
import { env } from "@/env";
import { ApiError } from "@/server/api/errors";
import { db } from "@/server/db/client";
import { aiUsage, appSetting } from "@/server/db/schema";

import {
  costMicroUsd,
  DEFAULT_MONTHLY_CAP_USD,
  microToUsd,
  monthStart,
  usdToMicro,
  type AiModelId,
  type TokenUsage,
} from "./pricing";

const CAP_KEY = "ai.monthlyCapUsd";

export async function getMonthlyCapUsd(): Promise<number> {
  const row = await db.query.appSetting.findFirst({ where: eq(appSetting.key, CAP_KEY) });
  return typeof row?.value === "number" ? row.value : DEFAULT_MONTHLY_CAP_USD;
}

export async function setMonthlyCapUsd(value: number): Promise<void> {
  await db
    .insert(appSetting)
    .values({ key: CAP_KEY, value })
    .onConflictDoUpdate({ target: appSetting.key, set: { value, updatedAt: new Date() } });
}

async function monthToDateMicroUsd(now: Date): Promise<number> {
  const [row] = await db
    .select({ total: sum(aiUsage.costMicroUsd) })
    .from(aiUsage)
    .where(gte(aiUsage.createdAt, monthStart(now)));
  return Number(row?.total ?? 0);
}

/**
 * Refuses a call when this month's spend plus a rough estimate would pass the cap.
 * Calls running at the same moment can pass the cap by at most their own cost.
 */
export async function assertWithinBudget(
  estimateMicroUsd: number,
  now = new Date(),
): Promise<void> {
  const [cap, spent] = await Promise.all([getMonthlyCapUsd(), monthToDateMicroUsd(now)]);
  if (spent + estimateMicroUsd > usdToMicro(cap)) {
    throw new ApiError(
      "ai_budget_reached",
      "This month's AI budget is used up. An admin can raise it in Settings, or use templates for now.",
    );
  }
}

type UsageRecord = {
  feature: AiFeature;
  model: AiModelId;
  usage: TokenUsage;
  userId: string;
  brandId: string;
};

export async function recordUsage({ feature, model, usage, userId, brandId }: UsageRecord) {
  const now = new Date();
  await db.insert(aiUsage).values({
    feature,
    provider: "google",
    model,
    userId,
    brandId,
    inputTokens: usage.inputTokens ?? 0,
    outputTokens: usage.outputTokens ?? 0,
    imageCount: usage.images ?? 0,
    costMicroUsd: costMicroUsd(model, usage, now),
    createdAt: now,
  });
}

export async function getAiSettings(now = new Date()): Promise<AiSettings> {
  const start = monthStart(now);
  const [cap, rows] = await Promise.all([
    getMonthlyCapUsd(),
    db
      .select({ feature: aiUsage.feature, calls: count(), total: sum(aiUsage.costMicroUsd) })
      .from(aiUsage)
      .where(gte(aiUsage.createdAt, start))
      .groupBy(aiUsage.feature),
  ]);
  const byFeature = AI_FEATURES.map((feature) => {
    const row = rows.find((item) => item.feature === feature);
    return { feature, calls: row?.calls ?? 0, costUsd: microToUsd(Number(row?.total ?? 0)) };
  });
  return {
    providerConfigured: Boolean(env.GOOGLE_GENERATIVE_AI_API_KEY),
    monthlyCapUsd: cap,
    monthToDateUsd: microToUsd(rows.reduce((total, row) => total + Number(row.total ?? 0), 0)),
    monthStart: start.toISOString().slice(0, 10),
    byFeature,
  };
}
