import "server-only";

import { and, count, desc, eq, inArray } from "drizzle-orm";

import type { BrandDetail, BrandListItem, BrandValues } from "@/domain/brands";
import type { BrandStatus } from "@/domain/constants";
import { headlineFontAsset } from "@/domain/tile-layout";
import { ApiError, notFound } from "@/server/api/errors";
import type { CurrentUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { brand, brandAsset, brandColor, gridProject } from "@/server/db/schema";
import { fontWeight, toSfnt } from "@/server/export/font-files";
import { getStorage } from "@/server/storage";

type BrandRow = typeof brand.$inferSelect;

/** Brands by status, most recently updated first, with their colours and grid counts. */
export async function listBrands(status: BrandStatus = "active"): Promise<BrandListItem[]> {
  const brands = await db
    .select()
    .from(brand)
    .where(eq(brand.status, status))
    .orderBy(desc(brand.updatedAt));
  if (brands.length === 0) return [];

  const ids = brands.map((b) => b.id);
  const [colors, gridCounts] = await Promise.all([
    db
      .select()
      .from(brandColor)
      .where(inArray(brandColor.brandId, ids))
      .orderBy(brandColor.sortOrder),
    db
      .select({ brandId: gridProject.brandId, total: count() })
      .from(gridProject)
      .where(inArray(gridProject.brandId, ids))
      .groupBy(gridProject.brandId),
  ]);

  return brands.map((b) => ({
    id: b.id,
    name: b.name,
    industry: b.industry,
    description: b.description,
    instagramHandle: b.instagramHandle,
    contentLanguages: b.contentLanguages,
    isSample: b.isSample,
    colors: colors
      .filter((c) => c.brandId === b.id && c.role !== "avoid")
      .map((c) => ({ hex: c.hex, role: c.role, name: c.name })),
    gridCount: gridCounts.find((g) => g.brandId === b.id)?.total ?? 0,
    updatedAt: b.updatedAt.toISOString(),
  }));
}

/** Loads a brand row or throws a 404 the API turns into a friendly message. */
export async function requireBrand(brandId: string): Promise<BrandRow> {
  const row = await db.select().from(brand).where(eq(brand.id, brandId)).get();
  if (!row) throw notFound("This brand");
  return row;
}

export async function getBrandDetail(brandId: string): Promise<BrandDetail> {
  const row = await requireBrand(brandId);
  const [colors, assetTotal, gridTotal, primaryLogo, fonts] = await Promise.all([
    db
      .select()
      .from(brandColor)
      .where(eq(brandColor.brandId, brandId))
      .orderBy(brandColor.sortOrder),
    db.select({ total: count() }).from(brandAsset).where(eq(brandAsset.brandId, brandId)).get(),
    db.select({ total: count() }).from(gridProject).where(eq(gridProject.brandId, brandId)).get(),
    db
      .select({ id: brandAsset.id })
      .from(brandAsset)
      .where(
        and(
          eq(brandAsset.brandId, brandId),
          eq(brandAsset.kind, "logo"),
          eq(brandAsset.logoVariant, "primary"),
          inArray(brandAsset.status, ["preferred", "active"]),
        ),
      )
      .get(),
    row.headlineFontId
      ? db
          .select({
            id: brandAsset.id,
            name: brandAsset.name,
            kind: brandAsset.kind,
            status: brandAsset.status,
            storageKey: brandAsset.storageKey,
            fontWeight: brandAsset.fontWeight,
          })
          .from(brandAsset)
          .where(eq(brandAsset.id, row.headlineFontId))
      : Promise.resolve([]),
  ]);
  const headlineFont = headlineFontAsset(fonts, row.headlineFontId);

  return {
    id: row.id,
    name: row.name,
    industry: row.industry,
    description: row.description,
    productsAndServices: row.productsAndServices,
    audience: row.audience,
    personality: row.personality,
    tone: row.tone,
    website: row.website,
    instagramHandle: row.instagramHandle,
    typographyNotes: row.typographyNotes,
    inspirationLinks: row.inspirationLinks,
    campaignNotes: row.campaignNotes,
    contentLanguages: row.contentLanguages,
    logoPlacement: row.logoPlacement,
    headlineFont: headlineFont
      ? {
          id: headlineFont.id,
          name: headlineFont.name,
          weight: headlineFont.fontWeight ?? (await readFontWeight(headlineFont)),
        }
      : null,
    aiEnabled: row.aiEnabled,
    isSample: row.isSample,
    status: row.status,
    colors: colors.map((c) => ({ id: c.id, role: c.role, name: c.name, hex: c.hex })),
    assetCount: assetTotal?.total ?? 0,
    gridCount: gridTotal?.total ?? 0,
    hasPrimaryLogo: Boolean(primaryLogo),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/**
 * The weight of a font uploaded before weights were recorded: read from the file once and
 * saved. A file that can't be read counts as regular (400).
 */
async function readFontWeight(font: { id: string; storageKey: string }): Promise<number> {
  let weight = 400;
  try {
    weight = fontWeight(await toSfnt(await getStorage().read(font.storageKey)));
  } catch (error) {
    console.error(`[brands] couldn't read the weight of font ${font.id}`, error);
    return weight;
  }
  await db.update(brandAsset).set({ fontWeight: weight }).where(eq(brandAsset.id, font.id));
  return weight;
}

function brandFields(values: BrandValues): Omit<BrandValues, "colors"> {
  const fields: Partial<BrandValues> = { ...values };
  delete fields.colors;
  return fields as Omit<BrandValues, "colors">;
}

async function replaceColors(
  tx: Pick<typeof db, "delete" | "insert">,
  brandId: string,
  colors: BrandValues["colors"],
) {
  await tx.delete(brandColor).where(eq(brandColor.brandId, brandId));
  if (colors.length > 0) {
    await tx
      .insert(brandColor)
      .values(colors.map((color, index) => ({ ...color, brandId, sortOrder: index })));
  }
}

/**
 * The headline font must be a usable font uploaded to this brand. A new brand has no
 * assets yet, so it always starts with the default font.
 */
async function checkHeadlineFont(brandId: string | null, fontId: string | null): Promise<void> {
  if (!fontId) return;
  const fonts = brandId
    ? await db
        .select({ id: brandAsset.id, kind: brandAsset.kind, status: brandAsset.status })
        .from(brandAsset)
        .where(and(eq(brandAsset.id, fontId), eq(brandAsset.brandId, brandId)))
    : [];
  if (!headlineFontAsset(fonts, fontId)) {
    const message =
      "Choose a font uploaded to this brand that isn't marked outdated or do not use.";
    throw new ApiError("invalid_request", message, { headlineFontId: [message] });
  }
}

export async function createBrand(values: BrandValues, user: CurrentUser): Promise<{ id: string }> {
  await checkHeadlineFont(null, values.headlineFontId);
  return db.transaction(async (tx) => {
    const [created] = await tx
      .insert(brand)
      .values({ ...brandFields(values), createdById: user.id })
      .returning({ id: brand.id });
    if (!created) throw new Error("Brand insert returned no row");
    await replaceColors(tx, created.id, values.colors);
    return created;
  });
}

export async function updateBrand(brandId: string, values: BrandValues): Promise<void> {
  await requireBrand(brandId);
  await checkHeadlineFont(brandId, values.headlineFontId);
  await db.transaction(async (tx) => {
    await tx.update(brand).set(brandFields(values)).where(eq(brand.id, brandId));
    await replaceColors(tx, brandId, values.colors);
  });
}

/** Archiving hides a brand from lists but keeps everything (Q26). */
export async function setBrandArchived(brandId: string, archived: boolean): Promise<void> {
  await requireBrand(brandId);
  await db
    .update(brand)
    .set({ status: archived ? "archived" : "active", archivedAt: archived ? new Date() : null })
    .where(eq(brand.id, brandId));
}

/** Permanent delete (admin only): removes the brand, its grids and its stored files. */
export async function deleteBrand(brandId: string): Promise<void> {
  await requireBrand(brandId);
  const assets = await db
    .select({ storageKey: brandAsset.storageKey, thumbnailKey: brandAsset.thumbnailKey })
    .from(brandAsset)
    .where(eq(brandAsset.brandId, brandId));

  await db.delete(brand).where(eq(brand.id, brandId));

  // Files go after the rows, so a storage hiccup never leaves rows pointing at nothing.
  const storage = getStorage();
  const keys = assets.flatMap((a) => [a.storageKey, a.thumbnailKey]).filter((k) => k !== null);
  await Promise.allSettled(keys.map((key) => storage.delete(key)));
}
