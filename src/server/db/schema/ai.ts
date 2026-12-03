import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

import { user } from "./auth";
import { brand } from "./brands";
import { createdAt, id, updatedAt } from "./columns";

/** Every AI call is recorded, so the app can enforce its own monthly spending cap. */
export const aiUsage = sqliteTable(
  "ai_usage",
  {
    id: id(),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    brandId: text("brand_id").references(() => brand.id, { onDelete: "set null" }),
    feature: text("feature").notNull(),
    provider: text("provider").notNull(),
    model: text("model").notNull(),
    inputTokens: integer("input_tokens").notNull().default(0),
    outputTokens: integer("output_tokens").notNull().default(0),
    imageCount: integer("image_count").notNull().default(0),
    /** Cost in millionths of a US dollar, to avoid floating-point rounding. */
    costMicroUsd: integer("cost_micro_usd").notNull().default(0),
    createdAt: createdAt(),
  },
  (table) => [index("ai_usage_created_at_idx").on(table.createdAt)],
);

/** Small key/value store for app-wide settings, such as the monthly AI cap. */
export const appSetting = sqliteTable("app_setting", {
  key: text("key").primaryKey(),
  value: text("value", { mode: "json" }).$type<unknown>().notNull(),
  updatedAt: updatedAt(),
});
