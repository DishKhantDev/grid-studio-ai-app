/**
 * Brand memory (Phase 3): what a brand's recent approved grids used, and how a new grid
 * compares with them. Pure code with no server imports, so it can be unit tested and shared
 * with the client.
 */

import { z } from "zod";

import {
  MEMORY_RULE_GROUPS,
  MEMORY_RULE_MAX_LENGTH,
  MEMORY_RULE_MAX_PER_GROUP,
  TILE_TAG_KIND_LABELS,
  TILE_TAG_KINDS,
  TILE_TAG_VALUE_LABELS,
  TILE_TAG_VALUES,
  type MemoryRuleGroup,
  type TileTagKind,
} from "./constants";

export type MemoryRules = Record<MemoryRuleGroup, string[]>;

export type RuleSuggestionItem = {
  id: string;
  group: MemoryRuleGroup;
  text: string;
  gridProjectId: string;
  /** The approved grid it came from, when that grid still exists. */
  gridTitle: string | null;
  createdAt: string;
};

/** The parts of a post that memory looks at. */
export type MemoryTile = {
  headline?: string | null;
  visualTags: Partial<Record<string, string | undefined>>;
  assetIds: string[];
};

export type MemoryGrid = {
  id: string;
  title: string;
  /** First day of the grid's month, YYYY-MM-DD. */
  periodStart: string;
  tiles: MemoryTile[];
};

export type TagCount = {
  kind: TileTagKind;
  value: string;
  count: number;
  /** Share of recent posts that carry this tag kind, from 0 to 1. */
  share: number;
  /** Used so often that a new grid should use it less. */
  overused: boolean;
};

export type AssetUse = { assetId: string; count: number; lastPeriod: string };

export type RecentUse = {
  grids: { id: string; title: string; periodStart: string }[];
  postCount: number;
  tags: TagCount[];
  assets: AssetUse[];
  headlines: string[];
};

export type MemoryReportItem = { label: string; detail: string };

export type MemoryReport = {
  /** How many approved grids the comparison used. 0 means there is nothing to compare with. */
  gridCount: number;
  reused: MemoryReportItem[];
  avoided: MemoryReportItem[];
  /** Things a designer may want to change: a repeated headline, or a tag still used a lot. */
  repeated: MemoryReportItem[];
};

/**
 * Tag kinds where variety matters. A steady background or density is usually the brand's style,
 * so only composition and layout are checked for overuse.
 */
const VARIETY_KINDS: readonly TileTagKind[] = ["composition", "layout"];

/** A tag value counts as overused at this share of recent posts, if seen at least 3 times. */
const OVERUSED_SHARE = 0.4;
const OVERUSED_MIN_COUNT = 3;

export function emptyRules(): MemoryRules {
  return Object.fromEntries(
    MEMORY_RULE_GROUPS.map((group) => [group, []]),
  ) as unknown as MemoryRules;
}

/** Rules with every group present, trimmed, without blanks or repeats. */
export function cleanRules(rules: Partial<Record<MemoryRuleGroup, string[]>> | null | undefined) {
  const clean = emptyRules();
  for (const group of MEMORY_RULE_GROUPS) {
    const seen = new Set<string>();
    for (const rule of rules?.[group] ?? []) {
      const text = rule.trim().replace(/\s+/g, " ");
      if (text && !seen.has(text.toLowerCase())) {
        seen.add(text.toLowerCase());
        clean[group].push(text);
      }
    }
  }
  return clean;
}

export function tagLabel(kind: TileTagKind, value: string): string {
  const valueLabel = TILE_TAG_VALUE_LABELS[value] ?? value;
  return `${valueLabel} ${TILE_TAG_KIND_LABELS[kind].toLowerCase()}`;
}

const KEYWORDS: Record<TileTagKind, [string, RegExp][]> = {
  composition: [
    // Split first: "product left, text right" is a split, not a text-led post.
    ["split", /split|left|right|side|half|diagonal/],
    ["text-led", /text|type|headline|quote/],
    ["close-up", /close|macro|detail/],
    ["full-bleed", /full|bleed|edge/],
    ["centred", /cent(re|er)|middle|symmetr/],
  ],
  background: [
    ["ai-image", /\bai\b/],
    ["gradient", /gradient|fade/],
    ["texture", /textur|pattern|paper|wood|grain|fabric|stone/],
    ["photo", /photo|image|video|scene|lifestyle/],
    ["solid", /solid|flat|plain|colou?r|block/],
  ],
  layout: [
    ["collage", /collage|grid|carousel|multi|mosaic|several/],
    ["typographic", /typo|text|word|quote/],
    ["split", /split|two|half/],
    ["single-image", /single|one|full|hero|bleed/],
  ],
  density: [
    ["light", /light|minimal|airy|sparse|clean|calm/],
    ["busy", /busy|dense|rich|full|bold/],
    ["medium", /medium|balanced|moderate/],
  ],
  visualRole: [
    ["hero", /hero|lead|main|anchor/],
    ["breather", /breath|rest|pause|calm|quiet/],
    ["support", /support|secondary|filler/],
  ],
};

/** Maps a tag onto the fixed list. Older plans used free text, such as "centred product". */
export function normaliseTag(
  kind: TileTagKind,
  raw: string | null | undefined,
): string | undefined {
  if (!raw) return undefined;
  const text = raw.trim().toLowerCase();
  const allowed: readonly string[] = TILE_TAG_VALUES[kind];
  const exact = text.replace(/\s+/g, "-");
  if (allowed.includes(exact)) return exact;
  return KEYWORDS[kind].find(([, pattern]) => pattern.test(text))?.[0];
}

export function normaliseTags(
  tags: Partial<Record<string, string | undefined>>,
): Partial<Record<TileTagKind, string>> {
  const out: Partial<Record<TileTagKind, string>> = {};
  for (const kind of TILE_TAG_KINDS) {
    const value = normaliseTag(kind, tags[kind]);
    if (value) out[kind] = value;
  }
  return out;
}

const headlineKey = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** Counts what the recent approved grids used: tags, assets and headlines. Newest grid first. */
export function summariseRecentUse(grids: MemoryGrid[]): RecentUse {
  const tagCounts = new Map<string, { kind: TileTagKind; value: string; count: number }>();
  const tagged: Record<TileTagKind, number> = {
    composition: 0,
    background: 0,
    layout: 0,
    density: 0,
    visualRole: 0,
  };
  const assets = new Map<string, AssetUse>();
  const headlines = new Map<string, string>();
  let postCount = 0;

  for (const grid of grids) {
    const period = grid.periodStart.slice(0, 7);
    for (const tile of grid.tiles) {
      postCount += 1;
      const tags = normaliseTags(tile.visualTags);
      for (const kind of TILE_TAG_KINDS) {
        const value = tags[kind];
        if (!value) continue;
        tagged[kind] += 1;
        const key = `${kind}:${value}`;
        const entry = tagCounts.get(key) ?? { kind, value, count: 0 };
        entry.count += 1;
        tagCounts.set(key, entry);
      }
      for (const assetId of new Set(tile.assetIds)) {
        const entry = assets.get(assetId) ?? { assetId, count: 0, lastPeriod: period };
        entry.count += 1;
        if (period > entry.lastPeriod) entry.lastPeriod = period;
        assets.set(assetId, entry);
      }
      const headline = tile.headline?.trim();
      if (headline && !headlines.has(headlineKey(headline))) {
        headlines.set(headlineKey(headline), headline);
      }
    }
  }

  const tags = [...tagCounts.values()]
    .map((entry) => {
      const share = tagged[entry.kind] > 0 ? entry.count / tagged[entry.kind] : 0;
      return {
        ...entry,
        share,
        overused:
          VARIETY_KINDS.includes(entry.kind) &&
          entry.count >= OVERUSED_MIN_COUNT &&
          share >= OVERUSED_SHARE,
      };
    })
    .sort(
      (a, b) =>
        TILE_TAG_KINDS.indexOf(a.kind) - TILE_TAG_KINDS.indexOf(b.kind) || b.count - a.count,
    );

  return {
    grids: grids.map(({ id, title, periodStart }) => ({ id, title, periodStart })),
    postCount,
    tags,
    assets: [...assets.values()].sort((a, b) => b.count - a.count),
    headlines: [...headlines.values()],
  };
}

const percent = (share: number) => `${Math.round(share * 100)}%`;

/**
 * Compares a grid with the brand's recent approved grids: what it reuses, what it avoids, and
 * what it repeats. Plain counts, so the same grid always gets the same report.
 */
export function memoryReport(
  tiles: MemoryTile[],
  recent: RecentUse,
  assetNames: Map<string, string>,
): MemoryReport {
  const report: MemoryReport = {
    gridCount: recent.grids.length,
    reused: [],
    avoided: [],
    repeated: [],
  };
  if (recent.postCount === 0 || tiles.length === 0) return report;

  const current = tiles.map((tile) => normaliseTags(tile.visualTags));

  // Products and other assets seen in recent approved grids.
  const recentAssets = new Map(recent.assets.map((use) => [use.assetId, use]));
  const usedNow = new Map<string, number>();
  for (const tile of tiles) {
    for (const assetId of new Set(tile.assetIds)) {
      usedNow.set(assetId, (usedNow.get(assetId) ?? 0) + 1);
    }
  }
  const reusedAssets = [...usedNow.keys()]
    .filter((assetId) => recentAssets.has(assetId) && assetNames.has(assetId))
    .sort((a, b) => recentAssets.get(b)!.count - recentAssets.get(a)!.count);
  for (const assetId of reusedAssets.slice(0, 4)) {
    const use = recentAssets.get(assetId)!;
    report.reused.push({
      label: assetNames.get(assetId)!,
      detail: `Approved before in ${use.count} ${use.count === 1 ? "post" : "posts"}`,
    });
  }
  const freshAssets = [...usedNow.keys()].filter(
    (assetId) => !recentAssets.has(assetId) && assetNames.has(assetId),
  );
  if (freshAssets.length > 0) {
    report.avoided.push({
      label: "Products in rotation",
      detail: `${freshAssets.length} ${freshAssets.length === 1 ? "asset" : "assets"} not used in recent grids: ${freshAssets
        .slice(0, 3)
        .map((assetId) => assetNames.get(assetId))
        .join(", ")}`,
    });
  }

  // Tag values: kept where recent grids used them comfortably, cut back where they were overused.
  for (const kind of TILE_TAG_KINDS) {
    const tagged = current.filter((tags) => tags[kind]).length;
    if (tagged === 0) continue;
    for (const entry of recent.tags.filter((tag) => tag.kind === kind)) {
      const count = current.filter((tags) => tags[kind] === entry.value).length;
      const share = count / tagged;
      if (entry.overused) {
        if (share < entry.share) {
          report.avoided.push({
            label: tagLabel(kind, entry.value),
            detail:
              count === 0
                ? `Not used, after ${percent(entry.share)} of recent posts`
                : `${count} of ${tagged} posts, down from ${percent(entry.share)}`,
          });
        } else {
          report.repeated.push({
            label: tagLabel(kind, entry.value),
            detail: `${count} of ${tagged} posts, as often as recent grids (${percent(entry.share)})`,
          });
        }
      } else if (count > 0 && (kind === "composition" || kind === "layout")) {
        report.reused.push({
          label: tagLabel(kind, entry.value),
          detail: `${count} of ${tagged} posts, as in recent grids`,
        });
      }
    }
  }

  // Headlines used word for word in recent approved grids.
  const recentHeadlines = new Set(recent.headlines.map(headlineKey));
  const repeats = [
    ...new Set(
      tiles
        .map((tile) => tile.headline?.trim())
        .filter((headline): headline is string => !!headline)
        .filter((headline) => recentHeadlines.has(headlineKey(headline))),
    ),
  ];
  for (const headline of repeats.slice(0, 3)) {
    report.repeated.push({ label: `"${headline}"`, detail: "Headline used in a recent grid" });
  }
  if (repeats.length === 0 && recent.headlines.length > 0) {
    report.avoided.push({
      label: "Repeated headlines",
      detail: `None of the ${recent.headlines.length} recent headlines are used again`,
    });
  }

  return report;
}

/**
 * Rule suggestions from an approved grid when AI is off: its most-used composition, layout and
 * background, if the brand doesn't already have a rule that says so.
 */
export function suggestRulesFromTiles(
  tiles: MemoryTile[],
  rules: MemoryRules,
): { group: MemoryRuleGroup; text: string }[] {
  const tagged = tiles.map((tile) => normaliseTags(tile.visualTags));
  const top = (kind: TileTagKind) => {
    const counts = new Map<string, number>();
    for (const tags of tagged) {
      const value = tags[kind];
      if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
    }
    const [best] = [...counts.entries()].sort((a, b) => b[1] - a[1]);
    return best && best[1] / Math.max(1, tiles.length) >= 0.3 ? best[0] : undefined;
  };

  const suggestions: { group: MemoryRuleGroup; text: string }[] = [];
  const composition = top("composition");
  const layout = top("layout");
  if (composition || layout) {
    const parts = [
      composition &&
        `${(TILE_TAG_VALUE_LABELS[composition] ?? composition).toLowerCase()} compositions`,
      layout && `${(TILE_TAG_VALUE_LABELS[layout] ?? layout).toLowerCase()} layouts`,
    ].filter(Boolean);
    suggestions.push({ group: "preferredLayouts", text: `Lean on ${parts.join(" and ")}.` });
  }
  const background = top("background");
  if (background) {
    suggestions.push({
      group: "paletteUsage",
      text: `${TILE_TAG_VALUE_LABELS[background] ?? background} backgrounds work well for this brand.`,
    });
  }
  const existing = new Set(
    MEMORY_RULE_GROUPS.flatMap((group) => rules[group].map((rule) => rule.toLowerCase())),
  );
  return suggestions.filter((item) => !existing.has(item.text.toLowerCase()));
}

// ── API shapes ──────────────────────────────────────────────────────────────────

export type ApprovedGridItem = {
  id: string;
  brandId: string;
  brandName: string;
  title: string;
  periodStart: string;
  versionName: string;
  directionName: string | null;
  postCount: number;
  approvedAt: string;
  approvedByName: string | null;
};

export type FeedbackHistoryItem = {
  id: string;
  gridProjectId: string;
  gridTitle: string;
  periodStart: string;
  reasons: string[];
  note: string | null;
  authorName: string | null;
  createdAt: string;
};

export type BrandMemoryView = {
  brandId: string;
  rules: MemoryRules;
  suggestions: RuleSuggestionItem[];
  recent: RecentUse;
  /** Names of the assets that recent grids used, by ID. Deleted assets are left out. */
  assetNames: Record<string, string>;
  approvedGrids: ApprovedGridItem[];
  feedback: FeedbackHistoryItem[];
};

// ── Input ───────────────────────────────────────────────────────────────────────

const ruleListSchema = z
  .array(
    z
      .string()
      .trim()
      .max(MEMORY_RULE_MAX_LENGTH, `Keep each rule under ${MEMORY_RULE_MAX_LENGTH} characters.`),
  )
  .max(MEMORY_RULE_MAX_PER_GROUP, `Keep it to ${MEMORY_RULE_MAX_PER_GROUP} rules per group.`)
  .transform((rules) => rules.filter(Boolean));

/** Every group is sent, so a group left empty clears its rules. */
export const memoryRulesSchema = z.object({
  rules: z.object(
    Object.fromEntries(MEMORY_RULE_GROUPS.map((group) => [group, ruleListSchema])) as Record<
      MemoryRuleGroup,
      typeof ruleListSchema
    >,
  ),
});

export const suggestionActionSchema = z.object({ action: z.enum(["accept", "dismiss"]) });
