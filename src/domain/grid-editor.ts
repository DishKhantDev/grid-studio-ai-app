/**
 * The grid editor's rules (Phase 2): what a designer can change on a post, which parts each
 * lock protects, and how a new order maps back to publishing sequence. Pure code, shared by
 * the API and the UI.
 */

import { z } from "zod";

import { logoPlacementSchema } from "./brands";
import { SEND_BACK_REASONS, TILE_ATTRIBUTES, type TileAttribute } from "./constants";

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters.`)
    .transform((value) => value || null)
    .nullable();

/** Every field is optional: only the fields sent are changed. */
export const tileUpdateSchema = z
  .object({
    topic: text(120),
    objective: text(200),
    keyMessage: text(200),
    contentPillar: text(60),
    headline: text(60),
    supportingText: text(120),
    designNotes: text(300),
    backgroundTreatment: text(200),
    backgroundHex: z
      .string()
      .regex(/^#[0-9a-f]{6}$/i, "Use a colour like #1A2B3C.")
      .transform((value) => value.toUpperCase()),
    composition: text(40),
    visualRole: text(40),
    /** Product images placed on the post, in order. The first one is drawn on the mock. */
    assetIds: z.array(z.string().min(1)).max(3, "Use up to 3 product images."),
    logoPlacement: logoPlacementSchema.nullable(),
    isLocked: z.boolean(),
    lockedAttributes: z.array(z.enum(TILE_ATTRIBUTES)),
  })
  .partial();

export type TileUpdateInput = z.input<typeof tileUpdateSchema>;
export type TileUpdateValues = z.output<typeof tileUpdateSchema>;

/** Which lockable part each editable field belongs to. Unlisted fields follow the post lock only. */
export const FIELD_ATTRIBUTE: Partial<Record<keyof TileUpdateValues, TileAttribute>> = {
  topic: "content",
  objective: "content",
  keyMessage: "content",
  contentPillar: "content",
  headline: "content",
  supportingText: "content",
  assetIds: "asset",
  composition: "composition",
  visualRole: "composition",
  backgroundTreatment: "background",
  backgroundHex: "colour",
};

const LOCK_FIELDS = new Set<keyof TileUpdateValues>(["isLocked", "lockedAttributes"]);

type Pictured = {
  visualBrief: { headline?: string; supportingText?: string } | null;
  assetIds: readonly string[];
};

/**
 * Whether what a finished AI picture has drawn into it changed: the product, and the words
 * unless the app writes them on top.
 */
export function picturedChanged(
  before: Pictured & { aiImageNeedsText?: boolean },
  after: Pictured,
): boolean {
  const drawn = (tile: Pictured) =>
    JSON.stringify([
      before.aiImageNeedsText ? "" : (tile.visualBrief?.headline?.trim() ?? ""),
      before.aiImageNeedsText ? "" : (tile.visualBrief?.supportingText?.trim() ?? ""),
      [...tile.assetIds].sort(),
    ]);
  return drawn(before) !== drawn(after);
}

/**
 * Why an update can't be applied, or null when it can. Lock changes always apply, and
 * unlocking in the same request lets the rest through.
 */
export function lockConflict(
  tile: {
    isLocked: boolean;
    lockedAttributes: TileAttribute[];
    aiImageComplete?: boolean;
    aiImageNeedsText?: boolean;
  },
  update: TileUpdateValues,
): string | null {
  const isLocked = update.isLocked ?? tile.isLocked;
  const locked = new Set(update.lockedAttributes ?? tile.lockedAttributes);
  const fields = (Object.keys(update) as (keyof TileUpdateValues)[]).filter(
    (field) => !LOCK_FIELDS.has(field) && update[field] !== undefined,
  );
  if (fields.length === 0) return null;
  if (isLocked) return "This post is locked. Unlock it to make changes.";
  // A locked background keeps the picture, and a finished picture shows these.
  const words = fields.includes("headline") || fields.includes("supportingText");
  const redraws = fields.includes("assetIds") || (words && !tile.aiImageNeedsText);
  if (tile.aiImageComplete && locked.has("background") && redraws) {
    return "The AI image shows the headline and product. Unlock the background to change them.";
  }
  const blocked = fields
    .map((field) => FIELD_ATTRIBUTE[field])
    .find((part) => part && locked.has(part));
  return blocked ? `This part of the post is locked. Unlock it to make changes.` : null;
}

export const tileRegenerateSchema = z.object({
  /** Parts to keep as they are. Locked parts are always kept. */
  keep: z.array(z.enum(TILE_ATTRIBUTES)),
  note: text(300).optional(),
  useTemplates: z.boolean().optional(),
});
export type TileRegenerateInput = z.input<typeof tileRegenerateSchema>;

export const tileOrderSchema = z.object({
  /** Every post of the chosen direction, in profile order (top left first). */
  tileIds: z.array(z.string().min(1)).min(1).max(60),
});

export const versionNameSchema = z
  .string()
  .trim()
  .min(1, "Enter a name.")
  .max(60, "Keep the name under 60 characters.");

export const versionCreateSchema = z.object({ name: versionNameSchema });

export const gridStatusActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("submit"), name: versionNameSchema.optional() }),
  z.object({ action: z.literal("approve") }),
  z.object({
    action: z.literal("send_back"),
    reasons: z.array(z.enum(SEND_BACK_REASONS)).max(SEND_BACK_REASONS.length),
    note: text(600).optional(),
  }),
  z.object({ action: z.literal("reopen") }),
]);
export type GridStatusAction = z.input<typeof gridStatusActionSchema>;
export type GridStatusValues = z.output<typeof gridStatusActionSchema>;

type Orderable = { id: string; sequence: number; isPinned: boolean };

/**
 * Publishing sequences for a new profile order. Pinned posts must stay first. Each group
 * (pinned, not pinned) reuses the sequence numbers it already had, newest at the top left,
 * so the publishing plan keeps its shape and only the order within a group changes.
 * Returns null when the order isn't a valid arrangement of exactly these posts.
 */
export function resequence(tiles: Orderable[], displayIds: string[]): Map<string, number> | null {
  const byId = new Map(tiles.map((tile) => [tile.id, tile]));
  if (displayIds.length !== tiles.length || new Set(displayIds).size !== displayIds.length) {
    return null;
  }
  const ordered = displayIds.map((id) => byId.get(id));
  if (ordered.some((tile) => !tile)) return null;
  const pinnedCount = tiles.filter((tile) => tile.isPinned).length;
  if (ordered.some((tile, index) => tile!.isPinned !== index < pinnedCount)) return null;

  const result = new Map<string, number>();
  for (const pinned of [true, false]) {
    const group = ordered.filter((tile) => tile!.isPinned === pinned) as Orderable[];
    const sequences = group.map((tile) => tile.sequence).sort((a, b) => b - a);
    group.forEach((tile, index) => result.set(tile.id, sequences[index]!));
  }
  return result;
}

/** Moves one item by `offset` places within its own group; null when it can't move. */
export function moveWithinGroup<T extends { id: string; isPinned: boolean }>(
  ordered: T[],
  id: string,
  offset: -1 | 1,
): T[] | null {
  const index = ordered.findIndex((item) => item.id === id);
  const target = index + offset;
  if (index < 0 || target < 0 || target >= ordered.length) return null;
  if (ordered[target]!.isPinned !== ordered[index]!.isPinned) return null;
  const next = [...ordered];
  [next[index], next[target]] = [next[target]!, next[index]!];
  return next;
}
