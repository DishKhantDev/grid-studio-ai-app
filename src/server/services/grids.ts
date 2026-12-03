import "server-only";

import { and, desc, eq, inArray } from "drizzle-orm";

import type { BrandDetail } from "@/domain/brands";
import {
  monthRange,
  spreadPostTypes,
  type GridCreateValues,
  type GridDetail,
  type GridDirection,
  type GridListItem,
  type GridTile,
} from "@/domain/grids";
import {
  analyseBrand,
  loadGenerationContext,
  planGrid,
  plannerFor,
  proposeDirections,
  type AnalysisDraft,
  type GridBrief,
} from "@/server/ai";
import { ApiError, notFound } from "@/server/api/errors";
import type { CurrentUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import {
  brand,
  contentTile,
  creativeDirection,
  gridProject,
  tileAsset,
  type ContentPlan,
} from "@/server/db/schema";

import { getBrandDetail } from "./brands";

/** How many creative directions to propose (brief: 2–3). */
export const DIRECTION_COUNT = 3;

type ProjectRow = typeof gridProject.$inferSelect;

async function requireGrid(gridId: string): Promise<ProjectRow> {
  const row = await db.query.gridProject.findFirst({ where: eq(gridProject.id, gridId) });
  if (!row) throw notFound("This grid");
  return row;
}

function assertBrandReady(detail: BrandDetail) {
  if (detail.status === "archived") {
    throw new ApiError("conflict", "This brand is archived. Restore it to plan a grid.");
  }
  if (!detail.hasPrimaryLogo) {
    throw new ApiError("conflict", "Upload a primary logo for this brand before planning a grid.");
  }
}

export async function createGrid(
  values: GridCreateValues,
  user: CurrentUser,
): Promise<{ id: string }> {
  const detail = await getBrandDetail(values.brandId);
  assertBrandReady(detail);

  const order = spreadPostTypes(values.counts);
  const items: ContentPlan["items"] = order.map((postType, index) => {
    const wish = values.topics[index];
    const language =
      wish?.language && detail.contentLanguages.includes(wish.language) ? wish.language : undefined;
    return {
      postType,
      ...(wish?.topic ? { topic: wish.topic } : {}),
      ...(language ? { language } : {}),
    };
  });
  const { start, end } = monthRange(values.month);

  const [row] = await db
    .insert(gridProject)
    .values({
      brandId: detail.id,
      title: values.title,
      periodStart: start,
      periodEnd: end,
      campaignName: values.campaignName,
      campaignDate: values.campaignDate,
      campaignContext: values.campaignContext,
      staticCount: values.counts.static,
      carouselCount: values.counts.carousel,
      reelCount: values.counts.reel,
      pinnedCount: values.pinnedCount,
      planningMode: values.planningMode,
      contentPlan: {
        pillars: [...new Set(values.pillars)],
        items,
        ...(values.notes ? { notes: values.notes } : {}),
      },
      createdById: user.id,
    })
    .returning({ id: gridProject.id });
  await db.update(brand).set({ updatedAt: new Date() }).where(eq(brand.id, detail.id));
  return { id: row!.id };
}

export async function listGrids({
  brandId,
  limit,
}: { brandId?: string; limit?: number } = {}): Promise<GridListItem[]> {
  const query = db
    .select({ project: gridProject, brandName: brand.name })
    .from(gridProject)
    .innerJoin(brand, eq(brand.id, gridProject.brandId))
    .where(brandId ? eq(gridProject.brandId, brandId) : eq(brand.status, "active"))
    .orderBy(desc(gridProject.updatedAt))
    .$dynamic();
  const rows = await (limit ? query.limit(limit) : query);
  return rows.map(({ project, brandName }) => ({
    id: project.id,
    brandId: project.brandId,
    brandName,
    title: project.title,
    periodStart: project.periodStart,
    postCount: project.contentPlan.items.length,
    status: project.status,
    hasSelection: project.selectedDirectionId !== null,
    updatedAt: project.updatedAt.toISOString(),
  }));
}

export async function getGridDetail(gridId: string): Promise<GridDetail> {
  const project = await requireGrid(gridId);
  const directions = await db
    .select()
    .from(creativeDirection)
    .where(eq(creativeDirection.gridProjectId, gridId))
    .orderBy(creativeDirection.createdAt);
  const tiles = directions.length
    ? await db
        .select()
        .from(contentTile)
        .where(eq(contentTile.gridProjectId, gridId))
        .orderBy(contentTile.sequence)
    : [];
  const links = tiles.length
    ? await db
        .select()
        .from(tileAsset)
        .where(
          inArray(
            tileAsset.tileId,
            tiles.map((tile) => tile.id),
          ),
        )
    : [];

  const tilesFor = (directionId: string): GridTile[] =>
    tiles
      .filter((tile) => tile.directionId === directionId)
      .map((tile) => ({
        id: tile.id,
        directionId,
        sequence: tile.sequence,
        postType: tile.postType,
        isPinned: tile.isPinned,
        language: tile.language,
        topic: tile.topic,
        objective: tile.objective,
        keyMessage: tile.keyMessage,
        contentPillar: tile.contentPillar,
        visualBrief: tile.visualBrief,
        visualTags: tile.visualTags,
        assetIds: links.filter((link) => link.tileId === tile.id).map((link) => link.assetId),
        source: tile.source,
      }));

  return {
    id: project.id,
    brandId: project.brandId,
    title: project.title,
    periodStart: project.periodStart,
    periodEnd: project.periodEnd,
    campaignName: project.campaignName,
    campaignDate: project.campaignDate,
    campaignContext: project.campaignContext,
    planningMode: project.planningMode,
    counts: {
      static: project.staticCount,
      carousel: project.carouselCount,
      reel: project.reelCount,
    },
    pinnedCount: project.pinnedCount,
    columns: project.columns,
    contentPlan: project.contentPlan,
    brandAnalysis: project.brandAnalysis,
    directions: directions.map((direction): GridDirection => ({
      id: direction.id,
      name: direction.name,
      rationale: direction.rationale,
      palette: direction.palette,
      typographyNotes: direction.typographyNotes,
      photographyNotes: direction.photographyNotes,
      graphicElements: direction.graphicElements,
      compositionRules: direction.compositionRules,
      variationNotes: direction.variationNotes,
      moodboard: direction.moodboard,
      source: direction.source,
      status: direction.status,
      tiles: tilesFor(direction.id),
    })),
    selectedDirectionId: project.selectedDirectionId,
    status: project.status,
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
  };
}

function briefOf(project: ProjectRow): GridBrief {
  return {
    title: project.title,
    periodStart: project.periodStart,
    periodEnd: project.periodEnd,
    campaignName: project.campaignName,
    campaignDate: project.campaignDate,
    campaignContext: project.campaignContext,
    planningMode: project.planningMode,
    pinnedCount: project.pinnedCount,
    contentPlan: project.contentPlan,
  };
}

async function generationSetup(gridId: string, user: CurrentUser, useTemplates: boolean) {
  const project = await requireGrid(gridId);
  const detail = await getBrandDetail(project.brandId);
  assertBrandReady(detail);
  const planner = plannerFor(detail, user, { useTemplates });
  const ctx = await loadGenerationContext(detail, briefOf(project), {
    withImages: planner.source === "ai",
  });
  return { project, planner, ctx };
}

/**
 * Step A + B: analyse the brand, then propose creative directions.
 * Replaces any earlier directions and their plans.
 */
export async function generateDirections(
  gridId: string,
  user: CurrentUser,
  { useTemplates = false } = {},
) {
  const { planner, ctx } = await generationSetup(gridId, user, useTemplates);
  const analysis = await analyseBrand(planner, ctx);
  const drafts = await proposeDirections(planner, ctx, analysis, DIRECTION_COUNT);
  if (drafts.length === 0)
    throw new ApiError("ai_unavailable", "No directions came back. Please try again.");

  await db.transaction(async (tx) => {
    await tx.delete(creativeDirection).where(eq(creativeDirection.gridProjectId, gridId));
    await tx
      .update(gridProject)
      .set({ brandAnalysis: analysis, selectedDirectionId: null, status: "draft" })
      .where(eq(gridProject.id, gridId));
    await tx
      .insert(creativeDirection)
      .values(drafts.map((draft) => ({ gridProjectId: gridId, ...draft, source: planner.source })));
  });
  return getGridDetail(gridId);
}

/**
 * Step C: one complete grid plan per direction, made in parallel so they can be compared.
 * Directions that already have a plan are skipped unless `directionIds` names them.
 */
export async function generatePlans(
  gridId: string,
  user: CurrentUser,
  { useTemplates = false, directionIds }: { useTemplates?: boolean; directionIds?: string[] } = {},
) {
  const { project, planner, ctx } = await generationSetup(gridId, user, useTemplates);
  if (!project.brandAnalysis)
    throw new ApiError("conflict", "Create directions before planning the grid.");
  const analysis: AnalysisDraft = {
    identitySummary: project.brandAnalysis.identitySummary,
    audienceSummary: project.brandAnalysis.audienceSummary,
    visualIdentity: project.brandAnalysis.visualIdentity,
    featuredProducts: project.brandAnalysis.featuredProducts,
    recurringPatterns: project.brandAnalysis.recurringPatterns,
    watchOuts: project.brandAnalysis.watchOuts,
  };

  const current = await getGridDetail(gridId);
  const targets = current.directions.filter((direction) =>
    directionIds ? directionIds.includes(direction.id) : direction.tiles.length === 0,
  );
  if (targets.length === 0) return { grid: current, failed: 0 };

  const results = await Promise.allSettled(
    targets.map(async (direction) => {
      const draft = {
        name: direction.name,
        rationale: direction.rationale,
        palette: direction.palette,
        typographyNotes: direction.typographyNotes ?? "",
        photographyNotes: direction.photographyNotes ?? "",
        graphicElements: direction.graphicElements ?? "",
        compositionRules: direction.compositionRules ?? "",
        variationNotes: direction.variationNotes ?? "",
        moodboard: direction.moodboard,
      };
      return { direction, tiles: await planGrid(planner, ctx, analysis, draft) };
    }),
  );

  const done = results.flatMap((result) => (result.status === "fulfilled" ? [result.value] : []));
  const failures = results.flatMap((result) =>
    result.status === "rejected" ? [result.reason as unknown] : [],
  );
  if (done.length === 0) throw failures[0];

  await db.transaction(async (tx) => {
    for (const { direction, tiles } of done) {
      await tx.delete(contentTile).where(eq(contentTile.directionId, direction.id));
      const inserted = await tx
        .insert(contentTile)
        .values(
          tiles.map((tile) => ({
            gridProjectId: gridId,
            directionId: direction.id,
            sequence: tile.sequence,
            postType: tile.postType,
            isPinned: tile.isPinned,
            language: tile.language,
            topic: tile.topic,
            objective: tile.objective,
            keyMessage: tile.keyMessage,
            contentPillar: tile.contentPillar,
            visualBrief: tile.visualBrief,
            visualTags: tile.visualTags,
            source: planner.source,
          })),
        )
        .returning({ id: contentTile.id, sequence: contentTile.sequence });
      const links = inserted.flatMap((row) =>
        (tiles.find((tile) => tile.sequence === row.sequence)?.assetIds ?? []).map((assetId) => ({
          tileId: row.id,
          assetId,
        })),
      );
      if (links.length > 0) await tx.insert(tileAsset).values(links);
    }
    await tx.update(gridProject).set({ updatedAt: new Date() }).where(eq(gridProject.id, gridId));
  });

  return { grid: await getGridDetail(gridId), failed: failures.length };
}

/** Choose the direction to take forward; the others are kept for comparison. */
export async function selectDirection(gridId: string, directionId: string) {
  await requireGrid(gridId);
  const direction = await db.query.creativeDirection.findFirst({
    where: and(eq(creativeDirection.id, directionId), eq(creativeDirection.gridProjectId, gridId)),
  });
  if (!direction) throw notFound("This direction");
  const hasTiles = await db.query.contentTile.findFirst({
    where: eq(contentTile.directionId, directionId),
  });
  if (!hasTiles) throw new ApiError("conflict", "Plan this direction's grid before choosing it.");

  await db.transaction(async (tx) => {
    await tx
      .update(creativeDirection)
      .set({ status: "rejected" })
      .where(eq(creativeDirection.gridProjectId, gridId));
    await tx
      .update(creativeDirection)
      .set({ status: "selected" })
      .where(eq(creativeDirection.id, directionId));
    await tx
      .update(gridProject)
      .set({ selectedDirectionId: directionId })
      .where(eq(gridProject.id, gridId));
  });
  return getGridDetail(gridId);
}
