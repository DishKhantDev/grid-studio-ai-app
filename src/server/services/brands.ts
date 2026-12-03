import "server-only";

import { count, desc, eq, inArray } from "drizzle-orm";

import type { BrandListItem } from "@/domain/brands";
import { db } from "@/server/db/client";
import { brand, brandColor, gridProject } from "@/server/db/schema";

/** Active brands, most recently updated first, with their colours and grid counts. */
export async function listBrands(): Promise<BrandListItem[]> {
  const brands = await db
    .select()
    .from(brand)
    .where(eq(brand.status, "active"))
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
