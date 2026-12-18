import "server-only";

import { and, asc, desc, eq, inArray } from "drizzle-orm";

import type { BrandDetail } from "@/domain/brands";
import type { AssetKind, GenerationSource } from "@/domain/constants";
import { lookOf } from "@/domain/post-looks";
import { env } from "@/env";
import type { CurrentUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { brandAsset, type BrandAnalysis } from "@/server/db/schema";
import { getStorage } from "@/server/storage";

import {
  finaliseAnalysis,
  finaliseDirection,
  applyLook,
  needsWords,
  finaliseTile,
  finaliseTiles,
  keepParts,
} from "./finalise";
import { createGeminiGenerator } from "./gemini";
import { templateGenerator, templateTile } from "./template";
import type {
  AnalysisDraft,
  ContextAsset,
  ContextImage,
  DirectionDraft,
  GenerationContext,
  GridBrief,
  MemoryContext,
  PlanningGenerator,
  RegenerateRequest,
  TileDraft,
} from "./types";

export type {
  AnalysisDraft,
  DirectionDraft,
  GenerationContext,
  GridBrief,
  MemoryContext,
  RuleSuggestionDraft,
  RuleSuggestionRequest,
  RegenerateRequest,
  TileDraft,
} from "./types";
export { generateTileImage, referenceImage } from "./images";
export { styleReferences, tileImagePrompt } from "./prompts";

/** How many previews of each kind the AI sees. Small WebP thumbnails keep the cost low. */
const IMAGE_LIMITS: Partial<Record<AssetKind, number>> = {
  logo: 1,
  product: 5,
  prior_post: 3,
  grid_screenshot: 2,
  reference: 2,
};

export type Planner = { generator: PlanningGenerator; source: GenerationSource };

/**
 * Gemini when a key is configured and the brand allows AI; templates otherwise,
 * or when the designer asks for templates (for example after the budget is reached).
 */
export function plannerFor(
  brand: Pick<BrandDetail, "id" | "aiEnabled">,
  user: CurrentUser,
  { useTemplates = false }: { useTemplates?: boolean } = {},
): Planner {
  const apiKey = env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (apiKey && brand.aiEnabled && !useTemplates) {
    return {
      generator: createGeminiGenerator(apiKey, { userId: user.id, brandId: brand.id }),
      source: "ai",
    };
  }
  return { generator: templateGenerator, source: "mock" };
}

/** The Gemini key when this brand may use AI images, otherwise null. */
export function imageApiKey(brand: Pick<BrandDetail, "aiEnabled">): string | null {
  const apiKey = env.GOOGLE_GENERATIVE_AI_API_KEY;
  return apiKey && brand.aiEnabled ? apiKey : null;
}

export async function loadGenerationContext(
  brand: BrandDetail,
  grid: GridBrief,
  { withImages, memory = null }: { withImages: boolean; memory?: MemoryContext | null },
): Promise<GenerationContext> {
  const rows = await db
    .select()
    .from(brandAsset)
    .where(
      and(eq(brandAsset.brandId, brand.id), inArray(brandAsset.status, ["preferred", "active"])),
    )
    .orderBy(desc(eq(brandAsset.status, "preferred")), asc(brandAsset.createdAt));

  const assets: ContextAsset[] = rows
    .filter((row) => row.kind !== "font" && row.kind !== "guideline")
    .map((row) => ({
      id: row.id,
      kind: row.kind,
      name: row.name,
      status: row.status as ContextAsset["status"],
      logoVariant: row.logoVariant,
      productName: row.productName,
      productCategory: row.productCategory,
      productVariant: row.productVariant,
      tags: row.tags,
      notes: row.notes,
    }));

  let images: ContextImage[] = [];
  if (withImages) {
    const used: Partial<Record<AssetKind, number>> = {};
    const picked = rows.filter((row) => {
      const limit = IMAGE_LIMITS[row.kind] ?? 0;
      if (!row.thumbnailKey || (used[row.kind] ?? 0) >= limit) return false;
      if (row.kind === "logo" && row.logoVariant !== "primary") return false;
      used[row.kind] = (used[row.kind] ?? 0) + 1;
      return true;
    });
    const storage = getStorage();
    const results = await Promise.allSettled(
      picked.map(async (row) => ({
        assetId: row.id,
        bytes: await storage.read(row.thumbnailKey!),
        mediaType: "image/webp",
      })),
    );
    // A missing preview shouldn't stop planning; the asset is still described in text.
    images = results.flatMap((result) => (result.status === "fulfilled" ? [result.value] : []));
  }

  return {
    brand: {
      id: brand.id,
      name: brand.name,
      industry: brand.industry,
      description: brand.description,
      productsAndServices: brand.productsAndServices,
      audience: brand.audience,
      personality: brand.personality,
      tone: brand.tone,
      typographyNotes: brand.typographyNotes,
      campaignNotes: brand.campaignNotes,
      contentLanguages: brand.contentLanguages,
      colors: brand.colors,
    },
    assets,
    images,
    grid,
    memory,
  };
}

export async function analyseBrand(
  planner: Planner,
  ctx: GenerationContext,
): Promise<BrandAnalysis> {
  const draft = await planner.generator.analyseBrand(ctx);
  return { ...finaliseAnalysis(draft, ctx), source: planner.source };
}

export async function proposeDirections(
  planner: Planner,
  ctx: GenerationContext,
  analysis: AnalysisDraft,
  count: number,
): Promise<DirectionDraft[]> {
  const drafts = await planner.generator.proposeDirections(ctx, analysis, count);
  return drafts.slice(0, count).map((draft) => finaliseDirection(draft, ctx));
}

export async function planGrid(
  planner: Planner,
  ctx: GenerationContext,
  analysis: AnalysisDraft,
  direction: DirectionDraft,
): Promise<TileDraft[]> {
  const drafts = await planner.generator.planGrid(ctx, analysis, direction);
  // Any slot the AI skipped is filled from the template, so the grid is always complete.
  return finaliseTiles(
    drafts,
    ctx,
    direction,
    (sequence) => templateTile(ctx, direction, sequence),
    { template: planner.source === "mock" },
  );
}

/** One post planned again. Kept and locked parts are copied back whatever the generator did. */
export async function regenerateTile(
  planner: Planner,
  ctx: GenerationContext,
  analysis: AnalysisDraft,
  direction: DirectionDraft,
  request: RegenerateRequest,
): Promise<TileDraft> {
  const draft = await planner.generator.regenerateTile(ctx, analysis, direction, request);
  const { tile } = request;
  const clean = finaliseTile(draft, ctx, direction, {
    sequence: tile.sequence,
    postType: tile.postType,
    language: tile.language,
  });
  // A note may ask for another kind of post; without one it keeps its place in the pattern.
  const look = lookOf(tile.visualTags);
  const isBlock = look === "poster" || look === "studio";
  const next = request.note
    ? clean
    : applyLook(
        clean,
        look,
        ctx,
        (isBlock && clean.visualBrief.backgroundHex) || null,
        needsWords(ctx, planner.source === "mock"),
      );
  // A template redraw of a photo post keeps its quiet background.
  if (planner.source === "mock" && !isBlock) {
    next.visualBrief.backgroundHex = tile.visualBrief.backgroundHex;
  }
  return keepParts(tile, next, request.keep);
}
