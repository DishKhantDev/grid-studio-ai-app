import "server-only";

import { and, desc, eq } from "drizzle-orm";
import DOMPurify from "isomorphic-dompurify";
import sharp from "sharp";

import {
  assetNameFromFile,
  type AssetUpdate,
  type BrandAssetItem,
  type CompleteUpload,
  type UploadRequest,
  type UploadTicket,
  assetUpdateSchema,
} from "@/domain/assets";
import { checkUpload } from "@/domain/uploads";
import { ApiError, notFound } from "@/server/api/errors";
import type { CurrentUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { brand, brandAsset } from "@/server/db/schema";
import { fontWeight, toSfnt } from "@/server/export/font-files";
import { buildAssetKey, getStorage } from "@/server/storage";
import { sniffMimeType } from "@/server/storage/sniff";

import { requireBrand } from "./brands";

type AssetRow = typeof brandAsset.$inferSelect;

const THUMBNAIL_SIZE = 480;
const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/svg+xml"]);

async function toItem(row: AssetRow): Promise<BrandAssetItem> {
  const storage = getStorage();
  const [fileUrl, thumbnailUrl] = await Promise.all([
    storage.getReadUrl(row.storageKey),
    row.thumbnailKey ? storage.getReadUrl(row.thumbnailKey) : Promise.resolve(null),
  ]);
  return {
    id: row.id,
    brandId: row.brandId,
    kind: row.kind,
    name: row.name,
    fileName:
      row.storageKey
        .split("/")
        .pop()
        ?.replace(/^[0-9a-f-]{36}-/, "") ?? row.name,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    width: row.width,
    height: row.height,
    status: row.status,
    logoVariant: row.logoVariant,
    productName: row.productName,
    productCategory: row.productCategory,
    productVariant: row.productVariant,
    notes: row.notes,
    tags: row.tags,
    thumbnailUrl,
    fileUrl,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listAssets(brandId: string): Promise<BrandAssetItem[]> {
  await requireBrand(brandId);
  const rows = await db
    .select()
    .from(brandAsset)
    .where(eq(brandAsset.brandId, brandId))
    .orderBy(desc(brandAsset.createdAt));
  return Promise.all(rows.map(toItem));
}

/** Step 1: a short-lived link the browser uploads the file to directly. */
export async function createUploadTicket(
  brandId: string,
  request: UploadRequest,
): Promise<UploadTicket> {
  const target = await requireBrand(brandId);
  if (target.status === "archived") {
    throw new ApiError("conflict", "Restore this brand before adding assets.");
  }
  const key = buildAssetKey(brandId, request.kind, request.fileName);
  const upload = await getStorage().createUploadTarget({ key, contentType: request.contentType });
  return { key, url: upload.url, headers: upload.headers };
}

function sanitizeSvg(bytes: Uint8Array): Uint8Array {
  const text = new TextDecoder().decode(bytes);
  const clean = DOMPurify.sanitize(text, {
    USE_PROFILES: { svg: true, svgFilters: true },
    // Scripts, event handlers and foreign content are removed; shapes and gradients stay.
  });
  if (!/<svg[\s>]/i.test(clean))
    throw new ApiError("invalid_request", "This SVG couldn't be read.");
  return new TextEncoder().encode(clean);
}

async function imageDetails(bytes: Uint8Array, mimeType: string) {
  const isSvg = mimeType === "image/svg+xml";
  // SVGs are rasterised at a higher density so the thumbnail stays sharp, but their
  // size is read at the default density so it matches the file's own width and height.
  const input = sharp(bytes, isSvg ? { density: 300 } : {});
  const metadata = await (isSvg ? sharp(bytes) : input).metadata();
  const thumbnail = await input
    .rotate()
    .resize(THUMBNAIL_SIZE, THUMBNAIL_SIZE, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();
  return {
    width: metadata.autoOrient?.width ?? metadata.width ?? null,
    height: metadata.autoOrient?.height ?? metadata.height ?? null,
    thumbnail: new Uint8Array(thumbnail),
  };
}

/**
 * Step 3: the file is in storage. Check what it really is, clean SVGs, make a thumbnail and
 * save the asset. Anything that fails the checks is removed from storage again.
 */
export async function completeUpload(
  brandId: string,
  input: CompleteUpload,
  user: CurrentUser,
): Promise<BrandAssetItem> {
  await requireBrand(brandId);
  if (!input.key.startsWith(`brands/${brandId}/${input.kind}/`)) {
    throw new ApiError("invalid_request", "This upload doesn't belong to this brand.");
  }
  if (input.kind === "font" && !input.fontRightsConfirmed) {
    throw new ApiError("invalid_request", "Confirm the brand has the right to use this font.", {
      fontRightsConfirmed: ["Confirm the brand has the right to use this font."],
    });
  }
  const existing = await db
    .select({ id: brandAsset.id })
    .from(brandAsset)
    .where(eq(brandAsset.storageKey, input.key))
    .get();
  if (existing) throw new ApiError("conflict", "This file was already added.");

  const storage = getStorage();
  let bytes: Uint8Array;
  try {
    bytes = await storage.read(input.key);
  } catch {
    throw new ApiError("invalid_request", "The upload didn't finish. Try again.");
  }

  const reject = async (message: string): Promise<never> => {
    await storage.delete(input.key).catch(() => undefined);
    throw new ApiError("invalid_request", message);
  };

  const mimeType = sniffMimeType(bytes);
  if (!mimeType) return reject("This file type isn't supported here.");
  const check = checkUpload(input.kind, { type: mimeType, size: bytes.byteLength });
  if (!check.ok) return reject(check.reason);

  // Fonts are drawn into exported posts, so one that can't be read is turned away now.
  let weight: number | null = null;
  if (input.kind === "font") {
    try {
      weight = fontWeight(await toSfnt(bytes));
    } catch {
      return reject("This font couldn't be read. It may be damaged.");
    }
  }

  let width: number | null = null;
  let height: number | null = null;
  let thumbnailKey: string | null = null;

  if (mimeType === "image/svg+xml") {
    bytes = sanitizeSvg(bytes);
    await storage.put({ key: input.key, body: bytes, contentType: mimeType });
  }
  if (IMAGE_TYPES.has(mimeType)) {
    try {
      const details = await imageDetails(bytes, mimeType);
      width = details.width;
      height = details.height;
      thumbnailKey = `${input.key}.thumb.webp`;
      await storage.put({ key: thumbnailKey, body: details.thumbnail, contentType: "image/webp" });
    } catch (error) {
      if (error instanceof ApiError) throw error;
      return reject("This image couldn't be read. It may be damaged.");
    }
  }

  const [row] = await db
    .insert(brandAsset)
    .values({
      brandId,
      kind: input.kind,
      name: assetNameFromFile(input.fileName),
      storageKey: input.key,
      thumbnailKey,
      mimeType,
      sizeBytes: bytes.byteLength,
      width,
      height,
      logoVariant: input.kind === "logo" ? (input.logoVariant ?? "primary") : null,
      fontRightsConfirmed: input.kind === "font" ? true : null,
      fontWeight: weight,
      createdById: user.id,
    })
    .returning();
  if (!row) throw new Error("Asset insert returned no row");
  await db.update(brand).set({ updatedAt: new Date() }).where(eq(brand.id, brandId));
  return toItem(row);
}

async function requireAsset(brandId: string, assetId: string): Promise<AssetRow> {
  const row = await db
    .select()
    .from(brandAsset)
    .where(and(eq(brandAsset.id, assetId), eq(brandAsset.brandId, brandId)))
    .get();
  if (!row) throw notFound("This asset");
  return row;
}

export async function updateAsset(
  brandId: string,
  assetId: string,
  update: AssetUpdate,
): Promise<BrandAssetItem> {
  const row = await requireAsset(brandId, assetId);
  const values = assetUpdateSchema.parse(update);
  if (row.kind !== "logo") delete values.logoVariant;
  const [updated] = await db
    .update(brandAsset)
    .set(values)
    .where(eq(brandAsset.id, assetId))
    .returning();
  if (!updated) throw notFound("This asset");
  return toItem(updated);
}

/** Permanent delete (admin only). Everyone else marks an asset "Do not use". */
export async function deleteAsset(brandId: string, assetId: string): Promise<void> {
  const row = await requireAsset(brandId, assetId);
  // The foreign key clears it too; this also covers databases that don't enforce keys.
  await db.update(brand).set({ headlineFontId: null }).where(eq(brand.headlineFontId, assetId));
  await db.delete(brandAsset).where(eq(brandAsset.id, assetId));
  const storage = getStorage();
  await Promise.allSettled(
    [row.storageKey, row.thumbnailKey]
      .filter((key) => key !== null)
      .map((key) => storage.delete(key)),
  );
}
