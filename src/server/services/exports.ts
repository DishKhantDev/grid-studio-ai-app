import "server-only";

import { and, desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { zipSync } from "fflate";
import sharp from "sharp";

import {
  exportFileName,
  exportFormatOf,
  type ExportCreateValues,
  type ExportFormat,
  type ExportItem,
  type ExportKind,
} from "@/domain/exports";
import { formatDay, formatMonth } from "@/domain/grids";
import { isColourLook } from "@/domain/post-looks";
import { headlineFontAsset, pickLogos } from "@/domain/tile-layout";
import { ApiError, notFound } from "@/server/api/errors";
import type { CurrentUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import {
  brand as brandTable,
  brandAsset,
  creativeDirection,
  gridExport,
  gridVersion,
  user as userTable,
} from "@/server/db/schema";
import type { GridVersionSnapshot } from "@/server/db/schema/grids";
import { loadBrandFont } from "@/server/export/fonts";
import { renderBrief, type BriefData } from "@/server/export/pdf";
import { renderGrid, renderPost, type ExportTile, type ImageLoader } from "@/server/export/render";
import { buildAssetKey, getStorage } from "@/server/storage";

import { requireGrid } from "./grids";

const CONTENT_TYPES: Record<ExportFormat, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  zip: "application/zip",
  pdf: "application/pdf",
};

/** How many past exports the grid page lists. */
const EXPORT_HISTORY_LIMIT = 20;
/** Post pictures in the PDF are drawn full size, then made small. */
const BRIEF_THUMB_WIDTH = 324;

type SnapshotTile = GridVersionSnapshot["tiles"][number];

/** Reads stored files once per export; a missing file is logged and left out. */
function cachedLoader(): ImageLoader {
  const storage = getStorage();
  const cache = new Map<string, Promise<Uint8Array | null>>();
  return (key) => {
    let pending = cache.get(key);
    if (!pending) {
      pending = storage.read(key).catch((error: unknown) => {
        console.error(`[export] couldn't read ${key}`, error);
        return null;
      });
      cache.set(key, pending);
    }
    return pending;
  };
}

const creator = alias(userTable, "export_creator");
const approver = alias(userTable, "export_approver");

async function toItems(
  rows: {
    item: typeof gridExport.$inferSelect;
    versionNumber: number | null;
    versionName: string | null;
    createdByName: string | null;
  }[],
): Promise<ExportItem[]> {
  const storage = getStorage();
  return Promise.all(
    rows.map(async ({ item, versionNumber, versionName, createdByName }) => ({
      id: item.id,
      versionId: item.versionId,
      versionNumber,
      versionName,
      kind: item.kind,
      format: item.format,
      fileName: item.fileName,
      sizeBytes: item.sizeBytes,
      width: item.width,
      height: item.height,
      createdByName,
      createdAt: item.createdAt.toISOString(),
      downloadUrl: await storage.getDownloadUrl(item.storageKey, item.fileName),
    })),
  );
}

function exportRows(where: ReturnType<typeof eq>) {
  return db
    .select({
      item: gridExport,
      versionNumber: gridVersion.versionNumber,
      versionName: gridVersion.name,
      createdByName: creator.name,
    })
    .from(gridExport)
    .leftJoin(gridVersion, eq(gridVersion.id, gridExport.versionId))
    .leftJoin(creator, eq(creator.id, gridExport.createdById))
    .where(where);
}

/** The grid's export history, newest first, with fresh download links. */
export async function listExports(gridId: string): Promise<ExportItem[]> {
  await requireGrid(gridId);
  const rows = await exportRows(eq(gridExport.gridProjectId, gridId))
    .orderBy(desc(gridExport.createdAt))
    .limit(EXPORT_HISTORY_LIMIT);
  return toItems(rows);
}

type Rendered = { data: Uint8Array; width: number | null; height: number | null };

/**
 * Makes an export from a saved version, stores the file and records it. Only saved
 * versions are exported, so every file matches something that can be opened again.
 */
export async function createExport(
  gridId: string,
  input: ExportCreateValues,
  user: CurrentUser,
): Promise<ExportItem> {
  const project = await requireGrid(gridId);
  const [found] = await db
    .select({ version: gridVersion, approvedByName: approver.name })
    .from(gridVersion)
    .leftJoin(approver, eq(approver.id, gridVersion.approvedById))
    .where(and(eq(gridVersion.id, input.versionId), eq(gridVersion.gridProjectId, gridId)));
  if (!found) throw notFound("This version");
  const { version } = found;
  const brand = await db.query.brand.findFirst({ where: eq(brandTable.id, project.brandId) });
  if (!brand) throw notFound("This brand");

  const snapshotTiles = [...version.snapshot.tiles].sort((a, b) => a.sequence - b.sequence);
  if (snapshotTiles.length === 0) {
    throw new ApiError("conflict", "This version has no posts to export.");
  }

  const assets = await db.select().from(brandAsset).where(eq(brandAsset.brandId, brand.id));
  const assetsById = new Map(assets.map((asset) => [asset.id, asset]));
  const load = cachedLoader();
  const fontAsset = headlineFontAsset(assets, brand.headlineFontId);
  const context = {
    logos: pickLogos(assets),
    load,
    headlineFont: fontAsset ? await loadBrandFont(fontAsset, load) : null,
  };
  const toExportTile = (tile: SnapshotTile): ExportTile => ({
    id: tile.id,
    sequence: tile.sequence,
    postType: tile.postType,
    isPinned: tile.isPinned,
    language: tile.language,
    headline: tile.visualBrief?.headline ?? null,
    supportingText: tile.visualBrief?.supportingText ?? null,
    backgroundHex: tile.visualBrief?.backgroundHex ?? null,
    aiImageKey: tile.aiImageKey ?? null,
    aiImageComplete: Boolean(tile.aiImageComplete),
    aiImageNeedsText: Boolean(tile.aiImageNeedsText),
    colourBlock: isColourLook(tile.visualTags ?? {}),
    productKey:
      tile.assetIds.map((id) => assetsById.get(id)).find((asset) => asset?.kind === "product")
        ?.storageKey ?? null,
    logoPlacement: tile.logoPlacement ?? brand.logoPlacement,
  });
  const tiles = snapshotTiles.map(toExportTile);

  const kind: ExportKind = input.kind;
  const format = input.format;
  const names = {
    brandName: brand.name,
    periodStart: project.periodStart,
    format,
    versionNumber: version.versionNumber,
    status: version.status,
  };
  let rendered: Rendered;
  let fileName: string;

  if (kind === "grid") {
    rendered = await renderGrid(tiles, context, format);
    fileName = exportFileName({ ...names, kind });
  } else if (kind === "post") {
    const tile = tiles.find((item) => item.id === input.tileId);
    if (!tile) throw notFound("This post");
    rendered = await renderPost(tile, context, format);
    fileName = exportFileName({ ...names, kind, sequence: tile.sequence });
  } else if (kind === "posts") {
    const files: Record<string, Uint8Array> = {};
    for (const tile of tiles) {
      const post = await renderPost(tile, context, format);
      files[exportFileName({ ...names, kind: "post", sequence: tile.sequence })] = post.data;
    }
    // PNG and JPG are already compressed, so the ZIP only stores them.
    rendered = { data: zipSync(files, { level: 0 }), width: null, height: null };
    fileName = exportFileName({ ...names, kind });
  } else {
    rendered = {
      data: await renderBrief(
        await briefData({ project, brand, found, snapshotTiles, tiles, context }),
      ),
      width: null,
      height: null,
    };
    fileName = exportFileName({ ...names, kind });
  }

  const storageKey = buildAssetKey(brand.id, "exports", fileName);
  const exportFormat = exportFormatOf(kind, format);
  await getStorage().put({
    key: storageKey,
    body: rendered.data,
    contentType: CONTENT_TYPES[exportFormat],
  });
  const [row] = await db
    .insert(gridExport)
    .values({
      gridProjectId: gridId,
      versionId: version.id,
      kind,
      format: exportFormat,
      fileName,
      storageKey,
      sizeBytes: rendered.data.byteLength,
      width: rendered.width,
      height: rendered.height,
      createdById: user.id,
    })
    .returning();
  if (!row) throw new Error("The export wasn't saved.");
  const [item] = await toItems([
    {
      item: row,
      versionNumber: version.versionNumber,
      versionName: version.name,
      createdByName: user.name,
    },
  ]);
  return item!;
}

const DIRECTION_NOTES = [
  ["typographyNotes", "Typography"],
  ["photographyNotes", "Photography"],
  ["graphicElements", "Graphic elements"],
  ["compositionRules", "Composition"],
  ["variationNotes", "Variation"],
] as const;

async function briefData({
  project,
  brand,
  found,
  snapshotTiles,
  tiles,
  context,
}: {
  project: Awaited<ReturnType<typeof requireGrid>>;
  brand: typeof brandTable.$inferSelect;
  found: { version: typeof gridVersion.$inferSelect; approvedByName: string | null };
  snapshotTiles: SnapshotTile[];
  tiles: ExportTile[];
  context: Parameters<typeof renderGrid>[1];
}): Promise<BriefData> {
  const { version } = found;
  const direction = version.directionId
    ? await db.query.creativeDirection.findFirst({
        where: eq(creativeDirection.id, version.directionId),
      })
    : undefined;
  const grid = await renderGrid(tiles, context, "jpg");
  const posts: BriefData["posts"] = [];
  for (const [index, tile] of snapshotTiles.entries()) {
    const post = await renderPost(tiles[index]!, context, "jpg");
    posts.push({
      sequence: tile.sequence,
      postType: tile.postType,
      isPinned: tile.isPinned,
      language: tile.language,
      label: tile.visualBrief?.label ?? null,
      topic: tile.topic,
      contentPillar: tile.contentPillar,
      objective: tile.objective,
      keyMessage: tile.keyMessage,
      headline: tile.visualBrief?.headline ?? null,
      supportingText: tile.visualBrief?.supportingText ?? null,
      backgroundTreatment: tile.visualBrief?.backgroundTreatment ?? null,
      designNotes: tile.visualBrief?.designNotes ?? null,
      hasAiImage: Boolean(tile.aiImageKey),
      image: await sharp(post.data)
        .resize({ width: BRIEF_THUMB_WIDTH })
        .jpeg({ quality: 85 })
        .toBuffer(),
      imageWidth: post.width,
      imageHeight: post.height,
    });
  }

  const sameName = version.name === `Version ${version.versionNumber}`;
  return {
    brandName: brand.name,
    gridTitle: project.title,
    month: formatMonth(project.periodStart.slice(0, 7)),
    versionLabel: sameName ? version.name : `${version.name} (version ${version.versionNumber})`,
    isDraft: version.status !== "approved",
    approval: version.approvedAt
      ? `Approved by ${found.approvedByName ?? "a former designer"} on ${formatDay(
          version.approvedAt.toISOString(),
        )}`
      : null,
    campaign: project.campaignName,
    direction: direction
      ? {
          name: direction.name,
          rationale: direction.rationale,
          palette: direction.palette.map(({ hex, role }) => ({ hex, role })),
          notes: DIRECTION_NOTES.flatMap(([field, label]) =>
            direction[field] ? [{ label, text: direction[field] }] : [],
          ),
        }
      : null,
    gridImage: grid.data,
    posts,
    exportedOn: formatDay(new Date().toISOString()),
  };
}
