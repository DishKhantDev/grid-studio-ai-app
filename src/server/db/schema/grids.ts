import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

import {
  CONTENT_LANGUAGES,
  DIRECTION_STATUSES,
  GENERATION_SOURCES,
  GRID_COLUMNS,
  GRID_STATUSES,
  PLANNING_MODES,
  POST_TYPES,
  VERSION_STATUSES,
  type LogoPlacement,
  type TileAttribute,
} from "@/domain/constants";
import { EXPORT_FORMATS, EXPORT_KINDS } from "@/domain/exports";
import { GRID_LAYOUTS } from "@/domain/post-looks";

import { user } from "./auth";
import { brand, brandAsset } from "./brands";
import { id, timestamps } from "./columns";

/** What the designer asked for before generation (Q13, brief section 4). */
export type ContentPlan = {
  pillars: string[];
  /** Optional per-post wishes; the AI fills in anything left empty. */
  items: {
    postType: (typeof POST_TYPES)[number];
    topic?: string;
    pillar?: string;
    language?: (typeof CONTENT_LANGUAGES)[number];
  }[];
  notes?: string;
};

/** Step A of the AI workflow: what the AI understood about the brand for this grid. */
export type BrandAnalysis = {
  identitySummary: string;
  audienceSummary: string;
  visualIdentity: string;
  featuredProducts: { assetId: string; reason: string }[];
  recurringPatterns: string[];
  watchOuts: string[];
  source: (typeof GENERATION_SOURCES)[number];
};

/** One planning period (usually a month) for one brand. */
export const gridProject = sqliteTable(
  "grid_project",
  {
    id: id(),
    brandId: text("brand_id")
      .notNull()
      .references(() => brand.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    /** ISO dates (YYYY-MM-DD). One calendar month by default (Q15). */
    periodStart: text("period_start").notNull(),
    periodEnd: text("period_end").notNull(),
    campaignName: text("campaign_name"),
    campaignDate: text("campaign_date"),
    campaignContext: text("campaign_context"),
    staticCount: integer("static_count").notNull().default(0),
    carouselCount: integer("carousel_count").notNull().default(0),
    reelCount: integer("reel_count").notNull().default(0),
    pinnedCount: integer("pinned_count").notNull().default(0),
    columns: integer("columns").notNull().default(GRID_COLUMNS),
    planningMode: text("planning_mode", { enum: PLANNING_MODES }).notNull().default("explore"),
    contentPlan: text("content_plan", { mode: "json" })
      .$type<ContentPlan>()
      .notNull()
      .$defaultFn(() => ({ pillars: [], items: [] })),
    brandAnalysis: text("brand_analysis", { mode: "json" }).$type<BrandAnalysis>(),
    selectedDirectionId: text("selected_direction_id"),
    status: text("status", { enum: GRID_STATUSES }).notNull().default("draft"),
    createdById: text("created_by_id").references(() => user.id, { onDelete: "set null" }),
    ...timestamps(),
  },
  (table) => [
    index("grid_project_brand_id_idx").on(table.brandId),
    index("grid_project_period_idx").on(table.brandId, table.periodStart),
  ],
);

export type DirectionPalette = { hex: string; role: string; share: number }[];

/** A compact moodboard: brand assets and words that set the direction's feel. */
export type DirectionMoodboard = { keywords: string[]; assetIds: string[] };

export const creativeDirection = sqliteTable(
  "creative_direction",
  {
    id: id(),
    gridProjectId: text("grid_project_id")
      .notNull()
      .references(() => gridProject.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    rationale: text("rationale").notNull(),
    palette: text("palette", { mode: "json" })
      .$type<DirectionPalette>()
      .notNull()
      .$defaultFn(() => []),
    typographyNotes: text("typography_notes"),
    photographyNotes: text("photography_notes"),
    graphicElements: text("graphic_elements"),
    compositionRules: text("composition_rules"),
    variationNotes: text("variation_notes"),
    /** Where the blocks of colour sit among the photographs on the profile. */
    gridLayout: text("grid_layout", { enum: GRID_LAYOUTS }).notNull().default("checkerboard"),
    moodboard: text("moodboard", { mode: "json" })
      .$type<DirectionMoodboard>()
      .notNull()
      .$defaultFn(() => ({ keywords: [], assetIds: [] })),
    source: text("source", { enum: GENERATION_SOURCES }).notNull(),
    status: text("status", { enum: DIRECTION_STATUSES }).notNull().default("proposed"),
    ...timestamps(),
  },
  (table) => [index("creative_direction_project_idx").on(table.gridProjectId)],
);

/** Visual tags used to detect repetition across tiles and months (plain code, no AI). */
export type TileVisualTags = {
  composition?: string;
  background?: string;
  layout?: string;
  density?: string;
  visualRole?: string;
};

export type TileVisualBrief = {
  summary: string;
  /** Short label shown on the grid, for example "Hero: turmeric jar". */
  label?: string;
  /** Background colour for the layout mock, taken from the direction palette. */
  backgroundHex?: string;
  headline?: string;
  supportingText?: string;
  backgroundTreatment?: string;
  designNotes?: string;
};

export const contentTile = sqliteTable(
  "content_tile",
  {
    id: id(),
    gridProjectId: text("grid_project_id")
      .notNull()
      .references(() => gridProject.id, { onDelete: "cascade" }),
    directionId: text("direction_id").references(() => creativeDirection.id, {
      onDelete: "cascade",
    }),
    /** Publishing order: 1 is published first. Display order (newest top-left) is derived. */
    sequence: integer("sequence").notNull(),
    postType: text("post_type", { enum: POST_TYPES }).notNull(),
    isPinned: integer("is_pinned", { mode: "boolean" }).notNull().default(false),
    language: text("language", { enum: CONTENT_LANGUAGES }).notNull().default("en"),
    topic: text("topic"),
    objective: text("objective"),
    keyMessage: text("key_message"),
    contentPillar: text("content_pillar"),
    visualBrief: text("visual_brief", { mode: "json" }).$type<TileVisualBrief>(),
    visualTags: text("visual_tags", { mode: "json" })
      .$type<TileVisualTags>()
      .notNull()
      .$defaultFn(() => ({})),
    isLocked: integer("is_locked", { mode: "boolean" }).notNull().default(false),
    lockedAttributes: text("locked_attributes", { mode: "json" })
      .$type<TileAttribute[]>()
      .notNull()
      .$defaultFn(() => []),
    /** This post's logo size, position and version (R4). Null uses the brand's default. */
    logoPlacement: text("logo_placement", { mode: "json" }).$type<LogoPlacement>(),
    /** Picture from the AI image model, made per tile once a direction is chosen. */
    aiImageKey: text("ai_image_key"),
    aiImagePrompt: text("ai_image_prompt"),
    /**
     * The picture is the finished post: the product and headline are drawn into it, so only
     * the logo goes on top. False for older pictures that are a background only.
     */
    aiImageComplete: integer("ai_image_complete", { mode: "boolean" }).notNull().default(false),
    /** The picture was drawn without words; the app writes them on it (Gujarati). */
    aiImageNeedsText: integer("ai_image_needs_text", { mode: "boolean" }).notNull().default(false),
    source: text("source", { enum: GENERATION_SOURCES }),
    ...timestamps(),
  },
  (table) => [
    index("content_tile_project_idx").on(table.gridProjectId),
    index("content_tile_direction_idx").on(table.directionId),
  ],
);

export const tileAsset = sqliteTable(
  "tile_asset",
  {
    tileId: text("tile_id")
      .notNull()
      .references(() => contentTile.id, { onDelete: "cascade" }),
    assetId: text("asset_id")
      .notNull()
      .references(() => brandAsset.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.tileId, table.assetId] })],
);

/** A frozen copy of every tile, so versions can be compared and restored. */
export type GridVersionSnapshot = {
  tiles: (Omit<typeof contentTile.$inferSelect, "createdAt" | "updatedAt"> & {
    assetIds: string[];
  })[];
};

export const gridVersion = sqliteTable(
  "grid_version",
  {
    id: id(),
    gridProjectId: text("grid_project_id")
      .notNull()
      .references(() => gridProject.id, { onDelete: "cascade" }),
    versionNumber: integer("version_number").notNull(),
    name: text("name").notNull(),
    directionId: text("direction_id").references(() => creativeDirection.id, {
      onDelete: "set null",
    }),
    snapshot: text("snapshot", { mode: "json" }).$type<GridVersionSnapshot>().notNull(),
    previewStorageKey: text("preview_storage_key"),
    status: text("status", { enum: VERSION_STATUSES }).notNull().default("draft"),
    approvedById: text("approved_by_id").references(() => user.id, { onDelete: "set null" }),
    approvedAt: integer("approved_at", { mode: "timestamp_ms" }),
    createdById: text("created_by_id").references(() => user.id, { onDelete: "set null" }),
    ...timestamps(),
  },
  (table) => [
    uniqueIndex("grid_version_number_uq").on(table.gridProjectId, table.versionNumber),
    index("grid_version_status_idx").on(table.status),
  ],
);

/**
 * A file made from a saved version (Phase 4): grid preview, posts ZIP, one post or PDF brief.
 * The file lives in storage; this row is the export history shown on the grid page.
 */
export const gridExport = sqliteTable(
  "grid_export",
  {
    id: id(),
    gridProjectId: text("grid_project_id")
      .notNull()
      .references(() => gridProject.id, { onDelete: "cascade" }),
    versionId: text("version_id").references(() => gridVersion.id, { onDelete: "set null" }),
    kind: text("kind", { enum: EXPORT_KINDS }).notNull(),
    format: text("format", { enum: EXPORT_FORMATS }).notNull(),
    fileName: text("file_name").notNull(),
    storageKey: text("storage_key").notNull().unique(),
    sizeBytes: integer("size_bytes").notNull(),
    width: integer("width"),
    height: integer("height"),
    createdById: text("created_by_id").references(() => user.id, { onDelete: "set null" }),
    ...timestamps(),
  },
  (table) => [index("grid_export_grid_idx").on(table.gridProjectId, table.createdAt)],
);
