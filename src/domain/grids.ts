import { z } from "zod";
import type { GridLayout } from "./post-looks";
import type { MemoryReport } from "./memory";

import {
  CONTENT_LANGUAGES,
  GRID_COLUMNS,
  MAX_PINNED_POSTS,
  PLANNING_MODES,
  POST_TYPES,
  type ContentLanguage,
  type GenerationSource,
  type GridStatus,
  type LogoPlacement,
  type PlanningMode,
  type PostType,
  type SendBackReason,
  type TileAttribute,
  type VersionStatus,
} from "./constants";

// ── Post counts and rows ────────────────────────────────────────────────────────

export type PostCounts = Record<PostType, number>;

export const MAX_POSTS_PER_GRID = 36;
export const MAX_POSTS_PER_TYPE = 30;

export const totalPosts = (counts: PostCounts) => counts.static + counts.carousel + counts.reel;

/**
 * Publishing order for the post types, spread evenly so reels and carousels don't bunch up.
 * Deterministic: the same counts always give the same order.
 */
export function spreadPostTypes(counts: PostCounts): PostType[] {
  const total = totalPosts(counts);
  const placed: PostCounts = { static: 0, carousel: 0, reel: 0 };
  const order: PostType[] = [];
  for (let index = 0; index < total; index++) {
    // Pick the type furthest behind its fair share at this point.
    let best: PostType | null = null;
    let bestLag = -Infinity;
    for (const type of POST_TYPES) {
      if (placed[type] >= counts[type]) continue;
      const lag = (counts[type] * (index + 1)) / total - placed[type];
      if (lag > bestLag) {
        best = type;
        bestLag = lag;
      }
    }
    order.push(best!);
    placed[best!]++;
  }
  return order;
}

/** Grid sizes offered when starting a grid: whole rows of 3. */
export const GRID_SIZES = [3, 6, 9, 12] as const;
export type GridSize = (typeof GRID_SIZES)[number];

/**
 * Post types for a grid of `total` posts. A mix keeps most posts static, with about a fifth
 * each as carousels and reels (at least one of each).
 */
export function postMix(total: number, mixed: boolean): PostCounts {
  if (!mixed || total < 3) return { static: total, carousel: 0, reel: 0 };
  const share = Math.max(1, Math.round(total * 0.2));
  return { static: total - share * 2, carousel: share, reel: share };
}

/** A short grid title from the designer's brief, or the month when there is no brief. */
export function titleFromBrief(brief: string, month: string): string {
  const first = brief
    .trim()
    .split(/[\n.!?;:—–]|\s-\s/)[0]
    ?.replace(/\s+/g, " ")
    .trim();
  if (!first) return `${formatMonth(month)} grid`;
  const words = first.split(" ");
  let title = "";
  for (const word of words) {
    if ((title ? `${title} ${word}` : word).length > 48) break;
    title = title ? `${title} ${word}` : word;
  }
  title ||= first.slice(0, 48);
  return title.charAt(0).toUpperCase() + title.slice(1);
}

export type RowSuggestion = { label: string; counts: PostCounts };

/**
 * Instagram shows 3 posts per row, so an uneven total leaves a gap in the top row (Q13).
 * Suggests the nearest full-row totals by adding or removing static posts.
 */
export function rowSuggestions(counts: PostCounts): RowSuggestion[] {
  const total = totalPosts(counts);
  const remainder = total % GRID_COLUMNS;
  if (total === 0 || remainder === 0) return [];
  const add = GRID_COLUMNS - remainder;
  const plural = (n: number) => (n === 1 ? "post" : "posts");
  const suggestions: RowSuggestion[] = [];
  if (total + add <= MAX_POSTS_PER_GRID && counts.static + add <= MAX_POSTS_PER_TYPE) {
    suggestions.push({
      label: `Add ${add} static ${plural(add)}`,
      counts: { ...counts, static: counts.static + add },
    });
  }
  if (counts.static >= remainder && total - remainder > 0) {
    suggestions.push({
      label: `Remove ${remainder} static ${plural(remainder)}`,
      counts: { ...counts, static: counts.static - remainder },
    });
  }
  return suggestions;
}

// ── Months ──────────────────────────────────────────────────────────────────────

/** "2027-01" → first and last day as ISO dates. */
export function monthRange(month: string): { start: string; end: string } {
  const [year, monthIndex] = month.split("-").map(Number) as [number, number];
  const last = new Date(Date.UTC(year, monthIndex, 0)).getUTCDate();
  return { start: `${month}-01`, end: `${month}-${String(last).padStart(2, "0")}` };
}

const monthLabel = new Intl.DateTimeFormat("en-GB", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export function formatMonth(month: string): string {
  return monthLabel.format(new Date(`${month}-01T00:00:00Z`));
}

const dayLabel = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** "4 Dec 2026", in the viewer's time zone. */
export function formatDay(iso: string): string {
  return dayLabel.format(new Date(iso));
}

/** This month and the next five, as "YYYY-MM". */
export function monthOptions(now: Date, count = 6): string[] {
  return Array.from({ length: count }, (_, offset) => {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1));
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
  });
}

// ── Create a grid ───────────────────────────────────────────────────────────────

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters.`)
    .transform((value) => value || null)
    .nullish()
    .transform((value) => value ?? null);

export const gridCreateSchema = z
  .object({
    brandId: z.string().min(1),
    title: z
      .string()
      .trim()
      .min(1, "Enter a title.")
      .max(80, "Keep the title under 80 characters."),
    month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Choose a month."),
    campaignName: optionalText(80),
    campaignDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a full date.")
      .nullish()
      .or(z.literal("").transform(() => null))
      .transform((value) => value ?? null),
    // The designer's brief: the main input for every idea.
    campaignContext: optionalText(1000),
    planningMode: z.enum(PLANNING_MODES),
    counts: z.object(
      Object.fromEntries(
        POST_TYPES.map((type) => [type, z.number().int().min(0).max(MAX_POSTS_PER_TYPE)]),
      ) as Record<PostType, z.ZodNumber>,
    ),
    pinnedCount: z.number().int().min(0).max(MAX_PINNED_POSTS),
    pillars: z.array(z.string().trim().min(1).max(60)).max(8, "Use up to 8 pillars."),
    topics: z
      .array(
        z.object({
          topic: z.string().trim().max(120, "Keep topics under 120 characters."),
          language: z.enum(CONTENT_LANGUAGES).nullable(),
        }),
      )
      .max(MAX_POSTS_PER_GRID),
    notes: optionalText(600),
  })
  .superRefine((value, ctx) => {
    const total = totalPosts(value.counts);
    if (total === 0) {
      ctx.addIssue({ code: "custom", path: ["counts"], message: "Add at least one post." });
    } else if (total > MAX_POSTS_PER_GRID) {
      ctx.addIssue({
        code: "custom",
        path: ["counts"],
        message: `Plan up to ${MAX_POSTS_PER_GRID} posts per grid.`,
      });
    }
    if (value.pinnedCount > total) {
      ctx.addIssue({
        code: "custom",
        path: ["pinnedCount"],
        message: "You can't pin more posts than the grid has.",
      });
    }
    if (value.campaignDate && !value.campaignDate.startsWith(value.month)) {
      ctx.addIssue({
        code: "custom",
        path: ["campaignDate"],
        message: "Pick a date in the grid's month.",
      });
    }
  });

export type GridCreateInput = z.input<typeof gridCreateSchema>;
export type GridCreateValues = z.output<typeof gridCreateSchema>;

// ── Read models ─────────────────────────────────────────────────────────────────

export type GridListItem = {
  id: string;
  brandId: string;
  brandName: string;
  title: string;
  periodStart: string;
  postCount: number;
  status: GridStatus;
  /** True once a direction is chosen and its grid can be previewed. */
  hasSelection: boolean;
  /** ISO timestamp */
  updatedAt: string;
};

export type GridTile = {
  id: string;
  directionId: string;
  sequence: number;
  postType: PostType;
  isPinned: boolean;
  language: ContentLanguage;
  topic: string | null;
  objective: string | null;
  keyMessage: string | null;
  contentPillar: string | null;
  visualBrief: {
    summary: string;
    label?: string;
    backgroundHex?: string;
    headline?: string;
    supportingText?: string;
    backgroundTreatment?: string;
    designNotes?: string;
  } | null;
  visualTags: Record<string, string | undefined>;
  assetIds: string[];
  source: GenerationSource | null;
  /** A locked post can't be edited or regenerated. */
  isLocked: boolean;
  /** Parts kept as they are when the post is edited or regenerated (Q17). */
  lockedAttributes: TileAttribute[];
  /** This post's own logo size, position and version; null uses the brand's default (R4). */
  logoPlacement: LogoPlacement | null;
  /** Signed link to the AI image, if one was made. Labelled "AI image". */
  aiImageUrl: string | null;
  /** The AI image already shows the product and headline, so they aren't placed on top. */
  aiImageComplete: boolean;
  /** The picture has no words in it, so the post writes them on top. */
  aiImageNeedsText: boolean;
};

export type GridDirection = {
  id: string;
  name: string;
  rationale: string;
  palette: { hex: string; role: string; share: number }[];
  typographyNotes: string | null;
  photographyNotes: string | null;
  graphicElements: string | null;
  compositionRules: string | null;
  variationNotes: string | null;
  gridLayout: GridLayout;
  moodboard: { keywords: string[]; assetIds: string[] };
  source: GenerationSource;
  status: "proposed" | "selected" | "rejected";
  tiles: GridTile[];
  /** How this plan compares with the brand's recent approved grids. Null until it has posts. */
  memory: MemoryReport | null;
};

export type GridVersionItem = {
  id: string;
  versionNumber: number;
  name: string;
  status: VersionStatus;
  postCount: number;
  createdByName: string | null;
  /** ISO timestamp */
  createdAt: string;
  approvedByName: string | null;
  /** ISO timestamp */
  approvedAt: string | null;
};

export type GridVersionDetail = GridVersionItem & { tiles: GridTile[] };

/** The brand's most recent approved grid before this one, shown in grey for reference (Q14). */
export type PreviousApprovedGrid = {
  gridId: string;
  title: string;
  periodStart: string;
  versionName: string;
  approvedByName: string | null;
  /** ISO timestamp */
  approvedAt: string;
  tiles: GridTile[];
};

/** The latest time a grid in review was sent back, so the designer sees what to fix. */
export type SendBackNote = {
  reasons: SendBackReason[];
  note: string | null;
  authorName: string | null;
  /** ISO timestamp */
  createdAt: string;
};

export type GridDetail = {
  id: string;
  brandId: string;
  title: string;
  periodStart: string;
  periodEnd: string;
  campaignName: string | null;
  campaignDate: string | null;
  campaignContext: string | null;
  planningMode: PlanningMode;
  counts: PostCounts;
  pinnedCount: number;
  columns: number;
  contentPlan: {
    pillars: string[];
    items: { postType: PostType; topic?: string; pillar?: string; language?: ContentLanguage }[];
    notes?: string;
  };
  brandAnalysis: {
    identitySummary: string;
    audienceSummary: string;
    visualIdentity: string;
    featuredProducts: { assetId: string; reason: string }[];
    recurringPatterns: string[];
    watchOuts: string[];
    source: GenerationSource;
  } | null;
  directions: GridDirection[];
  selectedDirectionId: string | null;
  status: GridStatus;
  /** Saved versions, newest first. */
  versions: GridVersionItem[];
  /** Set while the grid is in review and after it was sent back, until the next review. */
  lastSendBack: SendBackNote | null;
  previousApproved: PreviousApprovedGrid | null;
  /** True when this brand can use AI images: a key is configured and the brand allows AI. */
  aiImagesAvailable: boolean;
  createdAt: string;
  updatedAt: string;
};
