import { index, integer, sqliteTable, text, type AnySQLiteColumn } from "drizzle-orm/sqlite-core";

import {
  ASSET_KINDS,
  ASSET_STATUSES,
  BRAND_STATUSES,
  COLOR_ROLES,
  DEFAULT_LOGO_PLACEMENT,
  LOGO_VARIANTS,
  type ContentLanguage,
  type LogoPlacement,
} from "@/domain/constants";

import { user } from "./auth";
import { id, timestamps } from "./columns";

export const brand = sqliteTable(
  "brand",
  {
    id: id(),
    // Required
    name: text("name").notNull(),
    industry: text("industry").notNull(),
    description: text("description").notNull(),
    // Recommended
    productsAndServices: text("products_and_services"),
    audience: text("audience"),
    personality: text("personality"),
    tone: text("tone"),
    website: text("website"),
    instagramHandle: text("instagram_handle"),
    typographyNotes: text("typography_notes"),
    // Optional
    inspirationLinks: text("inspiration_links"),
    campaignNotes: text("campaign_notes"),
    // Settings
    contentLanguages: text("content_languages", { mode: "json" })
      .$type<ContentLanguage[]>()
      .notNull()
      .$defaultFn(() => ["en"]),
    logoPlacement: text("logo_placement", { mode: "json" })
      .$type<LogoPlacement>()
      .notNull()
      .$defaultFn(() => DEFAULT_LOGO_PLACEMENT),
    /**
     * Uploaded font used for headlines on posts and exports (Q21). Null means the default
     * font. Cleared when the font asset is deleted.
     */
    headlineFontId: text("headline_font_id").references((): AnySQLiteColumn => brandAsset.id, {
      onDelete: "set null",
    }),
    /** Per-brand switch that turns AI off for clients who do not allow it (Q5). */
    aiEnabled: integer("ai_enabled", { mode: "boolean" }).notNull().default(true),
    /** Sample brands exist for internal testing only and are never shown to clients (R7). */
    isSample: integer("is_sample", { mode: "boolean" }).notNull().default(false),
    status: text("status", { enum: BRAND_STATUSES }).notNull().default("active"),
    archivedAt: integer("archived_at", { mode: "timestamp_ms" }),
    createdById: text("created_by_id").references(() => user.id, { onDelete: "set null" }),
    ...timestamps(),
  },
  (table) => [index("brand_status_idx").on(table.status)],
);

/** Colours are typed rows so designers can add as many as they need (Q19). */
export const brandColor = sqliteTable(
  "brand_color",
  {
    id: id(),
    brandId: text("brand_id")
      .notNull()
      .references(() => brand.id, { onDelete: "cascade" }),
    role: text("role", { enum: COLOR_ROLES }).notNull(),
    name: text("name"),
    /** Uppercase hex, for example #1F4D3A. Entered by the designer, never guessed. */
    hex: text("hex").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    ...timestamps(),
  },
  (table) => [index("brand_color_brand_id_idx").on(table.brandId)],
);

export const brandAsset = sqliteTable(
  "brand_asset",
  {
    id: id(),
    brandId: text("brand_id")
      .notNull()
      .references(() => brand.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ASSET_KINDS }).notNull(),
    name: text("name").notNull(),
    storageKey: text("storage_key").notNull().unique(),
    /** Small WebP preview made on upload (none for PDFs and fonts). */
    thumbnailKey: text("thumbnail_key"),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    width: integer("width"),
    height: integer("height"),
    status: text("status", { enum: ASSET_STATUSES }).notNull().default("active"),
    logoVariant: text("logo_variant", { enum: LOGO_VARIANTS }),
    productName: text("product_name"),
    productCategory: text("product_category"),
    productVariant: text("product_variant"),
    notes: text("notes"),
    tags: text("tags", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .$defaultFn(() => []),
    /** Set when the app removed the background; the original stays untouched (R8). */
    sourceAssetId: text("source_asset_id"),
    /** Designer confirmed the right to use an uploaded font (R9). */
    fontRightsConfirmed: integer("font_rights_confirmed", { mode: "boolean" }),
    /** Fonts only: the file's weight (100 thin to 900 black), read on upload. */
    fontWeight: integer("font_weight"),
    createdById: text("created_by_id").references(() => user.id, { onDelete: "set null" }),
    ...timestamps(),
  },
  (table) => [
    index("brand_asset_brand_id_idx").on(table.brandId),
    index("brand_asset_kind_idx").on(table.brandId, table.kind),
  ],
);
