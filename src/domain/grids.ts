import { z } from "zod";

import {
  CONTENT_LANGUAGES,
  GRID_COLUMNS,
  MAX_PINNED_POSTS,
  PLANNING_MODES,
  POST_TYPES,
  type ContentLanguage,
  type GenerationSource,
  type GridStatus,
  type PlanningMode,
  type PostType,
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
    campaignContext: optionalText(600),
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
  moodboard: { keywords: string[]; assetIds: string[] };
  source: GenerationSource;
  status: "proposed" | "selected" | "rejected";
  tiles: GridTile[];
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
  createdAt: string;
  updatedAt: string;
};
