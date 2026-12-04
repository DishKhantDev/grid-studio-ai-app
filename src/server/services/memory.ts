import "server-only";

import { and, desc, eq, inArray, ne } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";

import {
  MEMORY_GRID_COUNT,
  MEMORY_RULE_MAX_PER_GROUP,
  type MemoryRuleGroup,
} from "@/domain/constants";
import {
  cleanRules,
  memoryReport,
  summariseRecentUse,
  type ApprovedGridItem,
  type BrandMemoryView,
  type FeedbackHistoryItem,
  type MemoryGrid,
  type MemoryReport,
  type MemoryRules,
  type MemoryTile,
  type RecentUse,
  type RuleSuggestionItem,
} from "@/domain/memory";
import { plannerFor, type MemoryContext } from "@/server/ai";
import { ApiError, notFound } from "@/server/api/errors";
import type { CurrentUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import {
  brand,
  brandAsset,
  brandMemory,
  creativeDirection,
  feedback,
  gridProject,
  gridVersion,
  user as userTable,
  type GridVersionSnapshot,
  type RuleSuggestion,
} from "@/server/db/schema";

import { getBrandDetail, requireBrand } from "./brands";

const approver = alias(userTable, "approver");

/** Pending suggestions kept per brand; the oldest drop off past this. */
const MAX_SUGGESTIONS = 20;

const memoryTile = (tile: GridVersionSnapshot["tiles"][number]): MemoryTile => ({
  headline: tile.visualBrief?.headline ?? null,
  visualTags: tile.visualTags ?? {},
  assetIds: tile.assetIds,
});

// ── Approved grids ──────────────────────────────────────────────────────────────

/**
 * Approved versions, newest month first. Each grid has at most one approved version (Q16); it
 * stays approved while a new draft of the grid is being edited.
 */
async function approvedVersions({
  brandId,
  excludeGridId,
  limit,
}: {
  brandId?: string;
  excludeGridId?: string;
  limit: number;
}) {
  return db
    .select({
      gridId: gridProject.id,
      brandId: gridProject.brandId,
      brandName: brand.name,
      title: gridProject.title,
      periodStart: gridProject.periodStart,
      versionName: gridVersion.name,
      snapshot: gridVersion.snapshot,
      approvedAt: gridVersion.approvedAt,
      approvedByName: approver.name,
      directionName: creativeDirection.name,
      direction: creativeDirection,
    })
    .from(gridVersion)
    .innerJoin(gridProject, eq(gridProject.id, gridVersion.gridProjectId))
    .innerJoin(brand, eq(brand.id, gridProject.brandId))
    .leftJoin(approver, eq(approver.id, gridVersion.approvedById))
    .leftJoin(creativeDirection, eq(creativeDirection.id, gridVersion.directionId))
    .where(
      and(
        eq(gridVersion.status, "approved"),
        brandId ? eq(gridProject.brandId, brandId) : undefined,
        excludeGridId ? ne(gridProject.id, excludeGridId) : undefined,
      ),
    )
    .orderBy(desc(gridProject.periodStart), desc(gridVersion.approvedAt))
    .limit(limit);
}

type ApprovedRow = Awaited<ReturnType<typeof approvedVersions>>[number];

const toApprovedItem = (row: ApprovedRow): ApprovedGridItem => ({
  id: row.gridId,
  brandId: row.brandId,
  brandName: row.brandName,
  title: row.title,
  periodStart: row.periodStart,
  versionName: row.versionName,
  directionName: row.directionName,
  postCount: row.snapshot.tiles.length,
  approvedAt: (row.approvedAt ?? new Date(0)).toISOString(),
  approvedByName: row.approvedByName,
});

/** Every approved grid, for the History page. Optionally for one brand. */
export async function listApprovedGrids(brandId?: string): Promise<ApprovedGridItem[]> {
  if (brandId) await requireBrand(brandId);
  return (await approvedVersions({ brandId, limit: 200 })).map(toApprovedItem);
}

// ── Recent use ──────────────────────────────────────────────────────────────────

async function assetNamesFor(assetIds: string[]): Promise<Map<string, string>> {
  if (assetIds.length === 0) return new Map();
  const rows = await db
    .select({ id: brandAsset.id, name: brandAsset.name, productName: brandAsset.productName })
    .from(brandAsset)
    .where(inArray(brandAsset.id, assetIds));
  return new Map(rows.map((row) => [row.id, row.productName || row.name]));
}

/** What the brand's last few approved grids used, leaving out one grid (the one being made). */
async function recentMemory(brandId: string, excludeGridId?: string) {
  const rows = await approvedVersions({ brandId, excludeGridId, limit: MEMORY_GRID_COUNT });
  const grids: MemoryGrid[] = rows.map((row) => ({
    id: row.gridId,
    title: row.title,
    periodStart: row.periodStart,
    tiles: row.snapshot.tiles.map(memoryTile),
  }));
  const recent = summariseRecentUse(grids);
  const assetNames = await assetNamesFor(recent.assets.map((use) => use.assetId));
  // Deleted assets have nothing to show or reuse.
  recent.assets = recent.assets.filter((use) => assetNames.has(use.assetId));
  return { rows, recent, assetNames };
}

// ── Rules ───────────────────────────────────────────────────────────────────────

async function memoryRow(brandId: string) {
  return db.query.brandMemory.findFirst({ where: eq(brandMemory.brandId, brandId) });
}

async function saveMemory(
  brandId: string,
  values: { approvedRules?: MemoryRules; ruleSuggestions?: RuleSuggestion[] },
) {
  const now = new Date();
  await db
    .insert(brandMemory)
    .values({ brandId, ...values, createdAt: now, updatedAt: now })
    .onConflictDoUpdate({ target: brandMemory.brandId, set: { ...values, updatedAt: now } });
}

async function feedbackHistory(brandId: string, limit: number): Promise<FeedbackHistoryItem[]> {
  const rows = await db
    .select({
      feedback,
      gridTitle: gridProject.title,
      periodStart: gridProject.periodStart,
      authorName: userTable.name,
    })
    .from(feedback)
    .innerJoin(gridProject, eq(gridProject.id, feedback.gridProjectId))
    .leftJoin(userTable, eq(userTable.id, feedback.authorId))
    .where(and(eq(gridProject.brandId, brandId), eq(feedback.decision, "rejected")))
    .orderBy(desc(feedback.createdAt))
    .limit(limit);
  return rows.map((row) => ({
    id: row.feedback.id,
    gridProjectId: row.feedback.gridProjectId,
    gridTitle: row.gridTitle,
    periodStart: row.periodStart,
    reasons: row.feedback.reasonCodes,
    note: row.feedback.note,
    authorName: row.authorName,
    createdAt: row.feedback.createdAt.toISOString(),
  }));
}

export async function getBrandMemory(brandId: string): Promise<BrandMemoryView> {
  await requireBrand(brandId);
  const [row, { recent, assetNames }, approved, history] = await Promise.all([
    memoryRow(brandId),
    recentMemory(brandId),
    approvedVersions({ brandId, limit: 100 }),
    feedbackHistory(brandId, 50),
  ]);

  const suggestions = row?.ruleSuggestions ?? [];
  const gridIds = [...new Set(suggestions.map((item) => item.gridProjectId))];
  const titles = new Map(
    gridIds.length
      ? (
          await db
            .select({ id: gridProject.id, title: gridProject.title })
            .from(gridProject)
            .where(inArray(gridProject.id, gridIds))
        ).map((grid) => [grid.id, grid.title])
      : [],
  );

  return {
    brandId,
    rules: cleanRules(row?.approvedRules),
    suggestions: suggestions.map((item): RuleSuggestionItem => ({
      ...item,
      gridTitle: titles.get(item.gridProjectId) ?? null,
    })),
    recent,
    assetNames: Object.fromEntries(assetNames),
    approvedGrids: approved.map(toApprovedItem),
    feedback: history,
  };
}

export async function updateRules(brandId: string, rules: MemoryRules): Promise<BrandMemoryView> {
  await requireBrand(brandId);
  await saveMemory(brandId, { approvedRules: cleanRules(rules) });
  return getBrandMemory(brandId);
}

export async function actOnSuggestion(
  brandId: string,
  suggestionId: string,
  action: "accept" | "dismiss",
): Promise<BrandMemoryView> {
  await requireBrand(brandId);
  const row = await memoryRow(brandId);
  const suggestion = row?.ruleSuggestions.find((item) => item.id === suggestionId);
  if (!row || !suggestion) throw notFound("This suggestion");

  const rules = cleanRules(row.approvedRules);
  if (action === "accept") {
    const group = rules[suggestion.group];
    const known = group.some((rule) => rule.toLowerCase() === suggestion.text.toLowerCase());
    if (!known && group.length >= MEMORY_RULE_MAX_PER_GROUP) {
      throw new ApiError(
        "conflict",
        `This group already has ${MEMORY_RULE_MAX_PER_GROUP} rules. Remove one before adding another.`,
      );
    }
    if (!known) group.push(suggestion.text);
  }
  await saveMemory(brandId, {
    approvedRules: rules,
    ruleSuggestions: row.ruleSuggestions.filter((item) => item.id !== suggestionId),
  });
  return getBrandMemory(brandId);
}

/**
 * Suggests rules from a grid that was just approved: with AI when the brand allows it, from
 * the grid's tags otherwise. Best effort: runs after the approval response, and a failure
 * only means no suggestions this time.
 */
export async function suggestRulesForApprovedGrid(gridId: string, user: CurrentUser) {
  try {
    const [approved] = await db
      .select({ version: gridVersion, grid: gridProject, directionName: creativeDirection.name })
      .from(gridVersion)
      .innerJoin(gridProject, eq(gridProject.id, gridVersion.gridProjectId))
      .leftJoin(creativeDirection, eq(creativeDirection.id, gridVersion.directionId))
      .where(and(eq(gridVersion.gridProjectId, gridId), eq(gridVersion.status, "approved")))
      .limit(1);
    if (!approved) return;

    const detail = await getBrandDetail(approved.grid.brandId);
    const row = await memoryRow(detail.id);
    const rules = cleanRules(row?.approvedRules);
    const { generator } = plannerFor(detail, user, { useTemplates: false });
    const drafts = await generator.suggestRules({
      brandName: detail.name,
      rules,
      grid: {
        title: approved.grid.title,
        directionName: approved.directionName,
        tiles: approved.version.snapshot.tiles.map((tile) => ({
          ...memoryTile(tile),
          topic: tile.topic ?? "",
        })),
      },
    });

    const pending = row?.ruleSuggestions ?? [];
    const seen = new Set(
      [...Object.values(rules).flat(), ...pending.map((item) => item.text)].map((text) =>
        text.toLowerCase(),
      ),
    );
    const now = new Date().toISOString();
    const fresh: RuleSuggestion[] = [];
    for (const draft of drafts) {
      const text = draft.text.trim().replace(/\s+/g, " ").slice(0, 160);
      if (!text || seen.has(text.toLowerCase())) continue;
      seen.add(text.toLowerCase());
      fresh.push({
        id: crypto.randomUUID(),
        group: draft.group as MemoryRuleGroup,
        text,
        gridProjectId: gridId,
        createdAt: now,
      });
    }
    if (fresh.length === 0) return;
    await saveMemory(detail.id, {
      approvedRules: rules,
      ruleSuggestions: [...fresh, ...pending].slice(0, MAX_SUGGESTIONS),
    });
  } catch (error) {
    console.error("[memory] rule suggestions failed", error);
  }
}

// ── Memory for planning and for the grid page ──────────────────────────────────

/** What a new plan for this grid should know. Null when the brand has no memory yet. */
export async function memoryContextFor(
  brandId: string,
  gridId: string,
): Promise<MemoryContext | null> {
  const [row, { rows, recent, assetNames }, history] = await Promise.all([
    memoryRow(brandId),
    recentMemory(brandId, gridId),
    feedbackHistory(brandId, 5),
  ]);
  const rules = cleanRules(row?.approvedRules);
  const hasRules = Object.values(rules).some((group) => group.length > 0);
  if (!hasRules && recent.postCount === 0 && history.length === 0) return null;

  const last = rows[0]?.direction;
  return {
    rules,
    recent,
    assetNames: Object.fromEntries(assetNames),
    lastDirection: last
      ? {
          name: last.name,
          palette: last.palette.map((item) => item.hex),
          compositionRules: last.compositionRules,
          graphicElements: last.graphicElements,
        }
      : null,
    feedback: history.map((item) => ({
      period: item.periodStart.slice(0, 7),
      reasons: item.reasons,
      note: item.note,
    })),
  };
}

/** Recent use for a grid's brand, without the grid itself, for memory reports on its plans. */
export async function recentUseFor(
  brandId: string,
  gridId: string,
): Promise<{ recent: RecentUse; assetNames: Map<string, string> }> {
  const { recent, assetNames } = await recentMemory(brandId, gridId);
  return { recent, assetNames };
}

export function reportFor(
  tiles: MemoryTile[],
  memory: { recent: RecentUse; assetNames: Map<string, string> },
): MemoryReport {
  return memoryReport(tiles, memory.recent, memory.assetNames);
}
