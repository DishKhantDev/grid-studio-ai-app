import "server-only";

import { and, desc, eq, inArray, max } from "drizzle-orm";

import { TILE_ATTRIBUTES, type TileAttribute } from "@/domain/constants";
import {
  lockConflict,
  picturedChanged,
  resequence,
  type GridStatusValues,
  type TileUpdateValues,
} from "@/domain/grid-editor";
import { lookOf } from "@/domain/post-looks";
import { appWritesText } from "@/domain/tile-layout";
import type { GridDetail, GridVersionDetail } from "@/domain/grids";
import {
  generateTileImage,
  imageApiKey,
  loadGenerationContext,
  referenceImage,
  regenerateTile as regenerate,
  styleReferences,
  tileImagePrompt,
  type AnalysisDraft,
  type DirectionDraft,
  type TileDraft,
} from "@/server/ai";
import { ApiError, notFound } from "@/server/api/errors";
import type { CurrentUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import {
  brand,
  brandAsset,
  contentTile,
  creativeDirection,
  feedback,
  gridProject,
  gridVersion,
  tileAsset,
  type GridVersionSnapshot,
} from "@/server/db/schema";
import { loadBrandFont } from "@/server/export/fonts";
import { letteringSample } from "@/server/export/render";
import { buildAssetKey, getStorage } from "@/server/storage";

import { getBrandDetail } from "./brands";
import {
  assertDraft,
  briefOf,
  generationSetup,
  getGridDetail,
  loadTiles,
  requireGrid,
  toGridTiles,
  type ProjectRow,
  type TileWithAssets,
} from "./grids";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

// ── Shared checks ───────────────────────────────────────────────────────────────

/** A draft grid with a chosen direction: the only state in which posts can change. */
async function editableGrid(gridId: string): Promise<ProjectRow & { selectedDirectionId: string }> {
  const project = await requireGrid(gridId);
  assertDraft(project);
  const { selectedDirectionId } = project;
  if (!selectedDirectionId) {
    throw new ApiError("conflict", "Choose a direction before editing posts.");
  }
  return { ...project, selectedDirectionId };
}

async function requireTile(
  project: ProjectRow & { selectedDirectionId: string },
  tileId: string,
): Promise<TileWithAssets> {
  const tiles = await loadTiles({ directionId: project.selectedDirectionId });
  const tile = tiles.find((item) => item.id === tileId);
  if (!tile) throw notFound("This post");
  return tile;
}

const touch = (tx: Tx | typeof db, gridId: string) =>
  tx.update(gridProject).set({ updatedAt: new Date() }).where(eq(gridProject.id, gridId));

async function replaceLinks(tx: Tx, tileId: string, assetIds: string[]) {
  await tx.delete(tileAsset).where(eq(tileAsset.tileId, tileId));
  if (assetIds.length > 0) {
    await tx.insert(tileAsset).values(assetIds.map((assetId) => ({ tileId, assetId })));
  }
}

/** Only this brand's usable product images can be placed on a post. */
async function assertProducts(brandId: string, assetIds: string[]) {
  if (assetIds.length === 0) return;
  const rows = await db
    .select({ id: brandAsset.id })
    .from(brandAsset)
    .where(
      and(
        eq(brandAsset.brandId, brandId),
        eq(brandAsset.kind, "product"),
        inArray(brandAsset.status, ["preferred", "active"]),
        inArray(brandAsset.id, assetIds),
      ),
    );
  if (rows.length !== new Set(assetIds).size) {
    throw new ApiError("invalid_request", "Choose a product image from this brand's assets.");
  }
}

/** Fields that drop a post's AI image. */
const NO_AI_IMAGE = {
  aiImageKey: null,
  aiImagePrompt: null,
  aiImageComplete: false,
  aiImageNeedsText: false,
};

// ── Editing posts ───────────────────────────────────────────────────────────────

/** Text fields that live inside the visual brief; null removes the text. */
const BRIEF_FIELDS = [
  "headline",
  "supportingText",
  "designNotes",
  "backgroundTreatment",
  "backgroundHex",
] as const;
const TAG_FIELDS = ["composition", "visualRole"] as const;

export async function updateTile(
  gridId: string,
  tileId: string,
  values: TileUpdateValues,
): Promise<GridDetail> {
  const project = await editableGrid(gridId);
  const tile = await requireTile(project, tileId);
  const conflict = lockConflict(tile, values);
  if (conflict) throw new ApiError("conflict", conflict);
  if (values.assetIds) await assertProducts(project.brandId, values.assetIds);

  const visualBrief = { ...(tile.visualBrief ?? { summary: "" }) };
  for (const field of BRIEF_FIELDS) {
    const value = values[field];
    if (value === undefined) continue;
    if (value === null) delete visualBrief[field];
    else visualBrief[field] = value;
  }
  const visualTags = { ...tile.visualTags };
  for (const field of TAG_FIELDS) {
    const value = values[field];
    if (value === undefined) continue;
    if (value === null) delete visualTags[field];
    else visualTags[field] = value.toLowerCase();
  }

  // A finished picture with the old headline or product drawn in would be wrong.
  const redraw =
    tile.aiImageComplete &&
    picturedChanged(tile, { visualBrief, assetIds: values.assetIds ?? tile.assetIds });

  await db.transaction(async (tx) => {
    await tx
      .update(contentTile)
      .set({
        ...(redraw ? NO_AI_IMAGE : {}),
        topic: values.topic,
        objective: values.objective,
        keyMessage: values.keyMessage,
        contentPillar: values.contentPillar,
        visualBrief,
        visualTags,
        logoPlacement: values.logoPlacement,
        isLocked: values.isLocked,
        lockedAttributes: values.lockedAttributes && [...new Set(values.lockedAttributes)],
        updatedAt: new Date(),
      })
      .where(eq(contentTile.id, tile.id));
    if (values.assetIds) await replaceLinks(tx, tile.id, [...new Set(values.assetIds)]);
    await touch(tx, gridId);
  });
  return getGridDetail(gridId);
}

/** Saves a new profile order. Pinned posts stay first; publishing slots are reused. */
export async function reorderTiles(gridId: string, tileIds: string[]): Promise<GridDetail> {
  const project = await editableGrid(gridId);
  const tiles = await loadTiles({ directionId: project.selectedDirectionId });
  const sequences = resequence(tiles, tileIds);
  if (!sequences) {
    throw new ApiError(
      "invalid_request",
      "That order can't be saved. Pinned posts stay first. Refresh and try again.",
    );
  }
  const changed = tiles.filter((tile) => sequences.get(tile.id) !== tile.sequence);
  if (changed.length > 0) {
    await db.transaction(async (tx) => {
      for (const tile of changed) {
        await tx
          .update(contentTile)
          .set({ sequence: sequences.get(tile.id)!, updatedAt: new Date() })
          .where(eq(contentTile.id, tile.id));
      }
      await touch(tx, gridId);
    });
  }
  return getGridDetail(gridId);
}

function toDraft(tile: TileWithAssets): TileDraft {
  return {
    sequence: tile.sequence,
    postType: tile.postType,
    isPinned: tile.isPinned,
    language: tile.language,
    topic: tile.topic ?? "",
    objective: tile.objective ?? "",
    keyMessage: tile.keyMessage ?? "",
    contentPillar: tile.contentPillar,
    visualBrief: tile.visualBrief ?? { summary: "" },
    visualTags: tile.visualTags,
    assetIds: tile.assetIds,
  };
}

async function directionDraft(directionId: string): Promise<DirectionDraft> {
  const row = await db.query.creativeDirection.findFirst({
    where: eq(creativeDirection.id, directionId),
  });
  if (!row) throw notFound("This direction");
  return {
    name: row.name,
    rationale: row.rationale,
    palette: row.palette,
    typographyNotes: row.typographyNotes ?? "",
    photographyNotes: row.photographyNotes ?? "",
    graphicElements: row.graphicElements ?? "",
    compositionRules: row.compositionRules ?? "",
    variationNotes: row.variationNotes ?? "",
    gridLayout: row.gridLayout,
    moodboard: row.moodboard,
  };
}

/** Posts next to this one in the profile grid: either side and directly above and below. */
function neighboursOf(tiles: TileWithAssets[], tileId: string): TileWithAssets[] {
  const ordered = [
    ...tiles.filter((tile) => tile.isPinned).sort((a, b) => b.sequence - a.sequence),
    ...tiles.filter((tile) => !tile.isPinned).sort((a, b) => b.sequence - a.sequence),
  ];
  const index = ordered.findIndex((tile) => tile.id === tileId);
  return [-3, -1, 1, 3].flatMap((offset) => ordered[index + offset] ?? []);
}

/**
 * Plans one post again (Q17). The designer chooses what to keep; locked parts are always
 * kept. A new background drops the post's AI image, which no longer matches.
 */
export async function regenerateTile(
  gridId: string,
  tileId: string,
  user: CurrentUser,
  options: { keep: TileAttribute[]; note?: string | null; useTemplates?: boolean },
): Promise<GridDetail> {
  const project = await editableGrid(gridId);
  const tiles = await loadTiles({ directionId: project.selectedDirectionId });
  const tile = tiles.find((item) => item.id === tileId);
  if (!tile) throw notFound("This post");
  if (tile.isLocked) {
    throw new ApiError("conflict", "This post is locked. Unlock it to regenerate.");
  }
  const keep = [...new Set([...options.keep, ...tile.lockedAttributes])];
  if (TILE_ATTRIBUTES.every((part) => keep.includes(part))) {
    throw new ApiError("invalid_request", "Choose at least one part to change.");
  }
  if (!project.brandAnalysis) {
    throw new ApiError("conflict", "Create directions before regenerating posts.");
  }

  const { planner, ctx } = await generationSetup(gridId, user, options.useTemplates ?? false);
  const analysis: AnalysisDraft = {
    identitySummary: project.brandAnalysis.identitySummary,
    audienceSummary: project.brandAnalysis.audienceSummary,
    visualIdentity: project.brandAnalysis.visualIdentity,
    featuredProducts: project.brandAnalysis.featuredProducts,
    recurringPatterns: project.brandAnalysis.recurringPatterns,
    watchOuts: project.brandAnalysis.watchOuts,
  };
  const next = await regenerate(
    planner,
    ctx,
    analysis,
    await directionDraft(project.selectedDirectionId),
    {
      tile: toDraft(tile),
      keep,
      note: options.note ?? null,
      neighbours: neighboursOf(tiles, tileId).map(toDraft),
    },
  );

  // A locked background keeps a finished picture, so what it shows stays as it is.
  if (tile.aiImageComplete && tile.lockedAttributes.includes("background")) {
    next.assetIds = tile.assetIds;
    next.visualBrief = { ...next.visualBrief, headline: tile.visualBrief?.headline };
  }
  const keepsImage =
    keep.includes("background") && !(tile.aiImageComplete && picturedChanged(tile, next));
  await db.transaction(async (tx) => {
    await tx
      .update(contentTile)
      .set({
        topic: next.topic,
        objective: next.objective,
        keyMessage: next.keyMessage,
        contentPillar: next.contentPillar,
        visualBrief: next.visualBrief,
        visualTags: next.visualTags,
        source: planner.source,
        ...(keepsImage ? {} : NO_AI_IMAGE),
        updatedAt: new Date(),
      })
      .where(eq(contentTile.id, tile.id));
    await replaceLinks(tx, tile.id, next.assetIds);
    await touch(tx, gridId);
  });
  return getGridDetail(gridId);
}

// ── AI images ───────────────────────────────────────────────────────────────────

function assertImageEditable(tile: TileWithAssets) {
  if (tile.isLocked) throw new ApiError("conflict", "This post is locked. Unlock it to change it.");
  if (tile.lockedAttributes.includes("background")) {
    throw new ApiError("conflict", "The background is locked. Unlock it to change the AI image.");
  }
}

/** How many of a post's products go into one picture. */
const MAX_PICTURED_PRODUCTS = 3;

/**
 * What the image model is shown besides the words: the post's real products, and the headline
 * set in the brand's own typeface when it has one.
 */
async function pictureSources(
  brandId: string,
  fontId: string | null,
  tile: TileWithAssets,
): Promise<{ products: Uint8Array[]; lettering: Uint8Array | null }> {
  const storage = getStorage();
  const assets = await db.select().from(brandAsset).where(eq(brandAsset.brandId, brandId));
  const byId = new Map(assets.map((asset) => [asset.id, asset]));

  const linked = tile.assetIds
    .flatMap((id) => byId.get(id) ?? [])
    .filter((asset) => asset.kind === "product")
    .slice(0, MAX_PICTURED_PRODUCTS);
  let products: Uint8Array[];
  try {
    products = await Promise.all(
      linked.map(async (asset) => referenceImage(await storage.read(asset.storageKey))),
    );
  } catch (error) {
    console.error("[ai] a product image couldn't be read", error);
    throw new ApiError("conflict", "A product image couldn't be read. Upload it again.");
  }

  const headline = appWritesText(tile.language) ? "" : tile.visualBrief?.headline?.trim();
  const fontAsset = fontId ? byId.get(fontId) : undefined;
  const font =
    headline && fontAsset
      ? await loadBrandFont(fontAsset, (key) => storage.read(key).catch(() => null))
      : null;
  return {
    products,
    lettering: font && headline ? await letteringSample(headline, tile.language, font) : null,
  };
}

/**
 * Makes (or replaces) the post's AI image: the finished post, with the real products standing
 * in the scene and the headline drawn in. Only after a direction is chosen. The logo is never
 * drawn: the brand's own file is placed on top.
 */
export async function createTileImage(
  gridId: string,
  tileId: string,
  user: CurrentUser,
): Promise<GridDetail> {
  const project = await editableGrid(gridId);
  const tile = await requireTile(project, tileId);
  assertImageEditable(tile);
  const detail = await getBrandDetail(project.brandId);
  const apiKey = imageApiKey(detail);
  if (!apiKey) {
    throw new ApiError("conflict", "AI images need AI turned on for this brand.");
  }

  const ctx = await loadGenerationContext(detail, briefOf(project), { withImages: true });
  const direction = await directionDraft(project.selectedDirectionId);
  const look = lookOf(tile.visualTags);
  // A block of colour takes nothing from the brand's photos, which would turn it into one.
  const references =
    look === "poster" || look === "studio"
      ? []
      : styleReferences(ctx, direction).map((image) => image.bytes);
  // Gujarati is written by the app, so the model gets no words and no lettering sample.
  const needsText = appWritesText(tile.language);
  const { products, lettering } = await pictureSources(
    detail.id,
    detail.headlineFont?.id ?? null,
    tile,
  );
  const prompt = tileImagePrompt(ctx, direction, toDraft(tile), {
    products: products.length,
    references: references.length,
    lettering: lettering !== null,
    logoPosition: detail.hasPrimaryLogo
      ? (tile.logoPlacement ?? detail.logoPlacement).position
      : null,
  });
  const bytes = await generateTileImage({
    apiKey,
    caller: { userId: user.id, brandId: detail.id },
    prompt,
    // The order the prompt describes them in.
    images: [...products, ...references, ...(lettering ? [lettering] : [])],
    aspectRatio: tile.postType === "reel" ? "9:16" : "3:4",
    hasWords: !needsText && Boolean(tile.visualBrief?.headline?.trim()),
  });
  // Old images are kept: saved versions may still show them.
  const key = buildAssetKey(detail.id, "ai_image", `post-${tile.sequence}.webp`);
  await getStorage().put({ key, body: bytes, contentType: "image/webp" });
  await db
    .update(contentTile)
    .set({
      aiImageKey: key,
      aiImagePrompt: prompt,
      aiImageComplete: true,
      aiImageNeedsText: needsText,
      updatedAt: new Date(),
    })
    .where(eq(contentTile.id, tile.id));
  await touch(db, gridId);
  return getGridDetail(gridId);
}

export async function removeTileImage(gridId: string, tileId: string): Promise<GridDetail> {
  const project = await editableGrid(gridId);
  const tile = await requireTile(project, tileId);
  assertImageEditable(tile);
  await db
    .update(contentTile)
    .set({ ...NO_AI_IMAGE, updatedAt: new Date() })
    .where(eq(contentTile.id, tile.id));
  await touch(db, gridId);
  return getGridDetail(gridId);
}

// ── Versions ────────────────────────────────────────────────────────────────────

async function snapshotOf(directionId: string): Promise<GridVersionSnapshot> {
  const tiles = await loadTiles({ directionId });
  if (tiles.length === 0) throw new ApiError("conflict", "This grid has no posts to save yet.");
  // Row timestamps would come back from JSON as strings; restore sets fresh ones.
  return { tiles: tiles.map(withoutTimestamps) };
}

/** Drops row timestamps that a query may include at runtime even when the type leaves them out. */
function withoutTimestamps<T extends object>(row: T): T {
  const copy = { ...row } as Record<string, unknown>;
  delete copy.createdAt;
  delete copy.updatedAt;
  return copy as T;
}

async function insertVersion(
  tx: Tx,
  project: ProjectRow & { selectedDirectionId: string },
  user: CurrentUser,
  snapshot: GridVersionSnapshot,
  { name, status }: { name?: string; status: "draft" | "in_review" },
) {
  const [row] = await tx
    .select({ last: max(gridVersion.versionNumber) })
    .from(gridVersion)
    .where(eq(gridVersion.gridProjectId, project.id));
  const versionNumber = (row?.last ?? 0) + 1;
  await tx.insert(gridVersion).values({
    gridProjectId: project.id,
    versionNumber,
    name: name ?? `Version ${versionNumber}`,
    directionId: project.selectedDirectionId,
    snapshot,
    status,
    createdById: user.id,
  });
}

/** Saves the current posts as a named version that can be viewed or restored later. */
export async function createVersion(
  gridId: string,
  user: CurrentUser,
  name: string,
): Promise<GridDetail> {
  const project = await editableGrid(gridId);
  const snapshot = await snapshotOf(project.selectedDirectionId);
  await db.transaction(async (tx) => {
    await insertVersion(tx, project, user, snapshot, { name, status: "draft" });
    await touch(tx, gridId);
  });
  return getGridDetail(gridId);
}

export async function getVersion(gridId: string, versionId: string): Promise<GridVersionDetail> {
  await requireGrid(gridId);
  const detail = await getGridDetail(gridId);
  const item = detail.versions.find((version) => version.id === versionId);
  const row = await db.query.gridVersion.findFirst({
    where: and(eq(gridVersion.id, versionId), eq(gridVersion.gridProjectId, gridId)),
  });
  if (!item || !row) throw notFound("This version");
  return { ...item, tiles: await toGridTiles(row.snapshot.tiles) };
}

/**
 * Puts a saved version's posts back as the working grid. The version's own direction is
 * chosen again if it still exists; otherwise the posts go into the chosen direction.
 */
export async function restoreVersion(gridId: string, versionId: string): Promise<GridDetail> {
  const project = await requireGrid(gridId);
  assertDraft(project);
  const version = await db.query.gridVersion.findFirst({
    where: and(eq(gridVersion.id, versionId), eq(gridVersion.gridProjectId, gridId)),
  });
  if (!version) throw notFound("This version");
  const own = version.directionId
    ? await db.query.creativeDirection.findFirst({
        where: and(
          eq(creativeDirection.id, version.directionId),
          eq(creativeDirection.gridProjectId, gridId),
        ),
      })
    : undefined;
  const targetId = own?.id ?? project.selectedDirectionId;
  if (!targetId) {
    throw new ApiError("conflict", "Choose a direction before restoring this version.");
  }
  const sameDirection = targetId === version.directionId;

  const assetIds = [...new Set(version.snapshot.tiles.flatMap((tile) => tile.assetIds))];
  const existing = new Set(
    assetIds.length
      ? (
          await db
            .select({ id: brandAsset.id })
            .from(brandAsset)
            .where(inArray(brandAsset.id, assetIds))
        ).map((row) => row.id)
      : [],
  );

  await db.transaction(async (tx) => {
    await tx.delete(contentTile).where(eq(contentTile.directionId, targetId));
    for (const saved of version.snapshot.tiles) {
      // Versions saved before timestamps were left out still carry them, as strings.
      const { assetIds: links, ...tile } = withoutTimestamps(saved);
      const [row] = await tx
        .insert(contentTile)
        .values({
          ...tile,
          // Keep post IDs when restoring into the same direction, so links stay stable.
          id: sameDirection ? tile.id : crypto.randomUUID(),
          gridProjectId: gridId,
          directionId: targetId,
        })
        .returning({ id: contentTile.id });
      const kept = links.filter((id) => existing.has(id));
      if (kept.length > 0) {
        await tx.insert(tileAsset).values(kept.map((assetId) => ({ tileId: row!.id, assetId })));
      }
    }
    await tx
      .update(creativeDirection)
      .set({ status: "rejected" })
      .where(eq(creativeDirection.gridProjectId, gridId));
    await tx
      .update(creativeDirection)
      .set({ status: "selected" })
      .where(eq(creativeDirection.id, targetId));
    await tx
      .update(gridProject)
      .set({ selectedDirectionId: targetId, updatedAt: new Date() })
      .where(eq(gridProject.id, gridId));
  });
  return getGridDetail(gridId);
}

// ── Review and approval ─────────────────────────────────────────────────────────

async function latestVersionWith(gridId: string, status: "in_review") {
  const row = await db.query.gridVersion.findFirst({
    where: and(eq(gridVersion.gridProjectId, gridId), eq(gridVersion.status, status)),
    orderBy: desc(gridVersion.versionNumber),
  });
  if (!row) throw new ApiError("conflict", "There's no version in review. Refresh and try again.");
  return row;
}

/**
 * Draft → in review → approved (Q9, Q16). Sending for review saves a version and makes the
 * grid read-only. Approving records who and when, and replaces the grid's earlier approved
 * version. Editing an approved grid starts a new draft; the approved version stays in history.
 */
export async function changeGridStatus(
  gridId: string,
  user: CurrentUser,
  action: GridStatusValues,
): Promise<GridDetail> {
  const project = await requireGrid(gridId);
  const now = new Date();

  switch (action.action) {
    case "submit": {
      const editable = await editableGrid(gridId);
      const snapshot = await snapshotOf(editable.selectedDirectionId);
      await db.transaction(async (tx) => {
        await insertVersion(tx, editable, user, snapshot, {
          name: action.name,
          status: "in_review",
        });
        await tx
          .update(gridProject)
          .set({ status: "in_review", updatedAt: now })
          .where(eq(gridProject.id, gridId));
      });
      break;
    }
    case "approve": {
      if (project.status !== "in_review") {
        throw new ApiError("conflict", "Only a grid in review can be approved.");
      }
      const version = await latestVersionWith(gridId, "in_review");
      await db.transaction(async (tx) => {
        await tx
          .update(gridVersion)
          .set({ status: "superseded", updatedAt: now })
          .where(and(eq(gridVersion.gridProjectId, gridId), eq(gridVersion.status, "approved")));
        await tx
          .update(gridVersion)
          .set({ status: "approved", approvedById: user.id, approvedAt: now, updatedAt: now })
          .where(eq(gridVersion.id, version.id));
        await tx
          .update(gridProject)
          .set({ status: "approved", updatedAt: now })
          .where(eq(gridProject.id, gridId));
        await tx.update(brand).set({ updatedAt: now }).where(eq(brand.id, project.brandId));
      });
      break;
    }
    case "send_back": {
      if (project.status !== "in_review") {
        throw new ApiError("conflict", "Only a grid in review can be sent back.");
      }
      const version = await latestVersionWith(gridId, "in_review");
      await db.transaction(async (tx) => {
        await tx
          .update(gridVersion)
          .set({ status: "draft", updatedAt: now })
          .where(eq(gridVersion.id, version.id));
        await tx.insert(feedback).values({
          gridProjectId: gridId,
          directionId: project.selectedDirectionId,
          authorId: user.id,
          decision: "rejected",
          reasonCodes: action.reasons ?? [],
          note: action.note ?? null,
          createdAt: now,
          updatedAt: now,
        });
        await tx
          .update(gridProject)
          .set({ status: "draft", updatedAt: now })
          .where(eq(gridProject.id, gridId));
      });
      break;
    }
    case "reopen": {
      if (project.status !== "approved") {
        throw new ApiError("conflict", "Only an approved grid can be reopened.");
      }
      await db
        .update(gridProject)
        .set({ status: "draft", updatedAt: now })
        .where(eq(gridProject.id, gridId));
      break;
    }
  }
  return getGridDetail(gridId);
}
