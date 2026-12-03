import { relations } from "drizzle-orm";

import { account, session, user } from "./auth";
import { brand, brandAsset, brandColor } from "./brands";
import { contentTile, creativeDirection, gridProject, gridVersion, tileAsset } from "./grids";
import { brandMemory, feedback } from "./memory";

export const userRelations = relations(user, ({ many }) => ({
  sessions: many(session),
  accounts: many(account),
}));

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, { fields: [session.userId], references: [user.id] }),
}));

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, { fields: [account.userId], references: [user.id] }),
}));

export const brandRelations = relations(brand, ({ many, one }) => ({
  colors: many(brandColor),
  assets: many(brandAsset),
  gridProjects: many(gridProject),
  memory: one(brandMemory, { fields: [brand.id], references: [brandMemory.brandId] }),
}));

export const brandColorRelations = relations(brandColor, ({ one }) => ({
  brand: one(brand, { fields: [brandColor.brandId], references: [brand.id] }),
}));

export const brandAssetRelations = relations(brandAsset, ({ one }) => ({
  brand: one(brand, { fields: [brandAsset.brandId], references: [brand.id] }),
}));

export const gridProjectRelations = relations(gridProject, ({ one, many }) => ({
  brand: one(brand, { fields: [gridProject.brandId], references: [brand.id] }),
  directions: many(creativeDirection),
  tiles: many(contentTile),
  versions: many(gridVersion),
  feedback: many(feedback),
}));

export const creativeDirectionRelations = relations(creativeDirection, ({ one, many }) => ({
  gridProject: one(gridProject, {
    fields: [creativeDirection.gridProjectId],
    references: [gridProject.id],
  }),
  tiles: many(contentTile),
}));

export const contentTileRelations = relations(contentTile, ({ one, many }) => ({
  gridProject: one(gridProject, {
    fields: [contentTile.gridProjectId],
    references: [gridProject.id],
  }),
  direction: one(creativeDirection, {
    fields: [contentTile.directionId],
    references: [creativeDirection.id],
  }),
  assets: many(tileAsset),
}));

export const tileAssetRelations = relations(tileAsset, ({ one }) => ({
  tile: one(contentTile, { fields: [tileAsset.tileId], references: [contentTile.id] }),
  asset: one(brandAsset, { fields: [tileAsset.assetId], references: [brandAsset.id] }),
}));

export const gridVersionRelations = relations(gridVersion, ({ one }) => ({
  gridProject: one(gridProject, {
    fields: [gridVersion.gridProjectId],
    references: [gridProject.id],
  }),
  direction: one(creativeDirection, {
    fields: [gridVersion.directionId],
    references: [creativeDirection.id],
  }),
}));

export const feedbackRelations = relations(feedback, ({ one }) => ({
  gridProject: one(gridProject, {
    fields: [feedback.gridProjectId],
    references: [gridProject.id],
  }),
}));

export const brandMemoryRelations = relations(brandMemory, ({ one }) => ({
  brand: one(brand, { fields: [brandMemory.brandId], references: [brand.id] }),
}));
