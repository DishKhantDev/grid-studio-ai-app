import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

import { FEEDBACK_DECISIONS, type MemoryRuleGroup } from "@/domain/constants";

import { user } from "./auth";
import { brand } from "./brands";
import { id, timestamps } from "./columns";
import { contentTile, creativeDirection, gridProject } from "./grids";

/** Designer feedback. Rejected work is kept for history but never used as a reference. */
export const feedback = sqliteTable(
  "feedback",
  {
    id: id(),
    gridProjectId: text("grid_project_id")
      .notNull()
      .references(() => gridProject.id, { onDelete: "cascade" }),
    tileId: text("tile_id").references(() => contentTile.id, { onDelete: "set null" }),
    directionId: text("direction_id").references(() => creativeDirection.id, {
      onDelete: "set null",
    }),
    authorId: text("author_id").references(() => user.id, { onDelete: "set null" }),
    decision: text("decision", { enum: FEEDBACK_DECISIONS }).notNull(),
    reasonCodes: text("reason_codes", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .$defaultFn(() => []),
    note: text("note"),
    ...timestamps(),
  },
  (table) => [index("feedback_project_idx").on(table.gridProjectId)],
);

/** Approved visual rules, written by designers or accepted from suggestions. */
export type BrandMemoryRules = Partial<Record<MemoryRuleGroup, string[]>>;

/** A rule the app proposed from an approved grid, waiting for a designer to accept it. */
export type RuleSuggestion = {
  id: string;
  group: MemoryRuleGroup;
  text: string;
  gridProjectId: string;
  createdAt: string;
};

export type RecentPattern = { tag: string; value: string; count: number; lastUsedPeriod: string };

/** Structured brand memory, built only from approved grids. */
export const brandMemory = sqliteTable("brand_memory", {
  brandId: text("brand_id")
    .primaryKey()
    .references(() => brand.id, { onDelete: "cascade" }),
  approvedRules: text("approved_rules", { mode: "json" }).$type<BrandMemoryRules>(),
  recentPatterns: text("recent_patterns", { mode: "json" })
    .$type<RecentPattern[]>()
    .notNull()
    .$defaultFn(() => []),
  ruleSuggestions: text("rule_suggestions", { mode: "json" })
    .$type<RuleSuggestion[]>()
    .notNull()
    .$defaultFn(() => []),
  preferences: text("preferences"),
  exclusions: text("exclusions"),
  approvedGridCount: integer("approved_grid_count").notNull().default(0),
  ...timestamps(),
});
