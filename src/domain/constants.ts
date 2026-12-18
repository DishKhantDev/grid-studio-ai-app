/**
 * Shared domain vocabulary. Used by the database schema, API validation and the UI,
 * so the same terms mean the same thing everywhere.
 */

export const USER_ROLES = ["admin", "designer"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const CONTENT_LANGUAGES = ["en", "gu", "hi"] as const;
export type ContentLanguage = (typeof CONTENT_LANGUAGES)[number];
export const CONTENT_LANGUAGE_LABELS: Record<ContentLanguage, string> = {
  en: "English",
  gu: "Gujarati",
  hi: "Hindi",
};

export const BRAND_STATUSES = ["active", "archived"] as const;
export type BrandStatus = (typeof BRAND_STATUSES)[number];

export const COLOR_ROLES = ["primary", "secondary", "accent", "neutral", "avoid"] as const;
export type ColorRole = (typeof COLOR_ROLES)[number];
export const COLOR_ROLE_LABELS: Record<ColorRole, string> = {
  primary: "Primary",
  secondary: "Secondary",
  accent: "Accent",
  neutral: "Neutral",
  avoid: "Do not use",
};

export const ASSET_KINDS = [
  "logo",
  "product",
  "prior_post",
  "grid_screenshot",
  "guideline",
  "reference",
  "font",
] as const;
export type AssetKind = (typeof ASSET_KINDS)[number];

export const ASSET_KIND_LABELS: Record<AssetKind, string> = {
  logo: "Logo",
  product: "Product",
  prior_post: "Prior post",
  grid_screenshot: "Grid screenshot",
  guideline: "Guideline",
  reference: "Reference",
  font: "Font",
};

export const ASSET_STATUSES = ["preferred", "active", "outdated", "do_not_use"] as const;
export type AssetStatus = (typeof ASSET_STATUSES)[number];
export const ASSET_STATUS_LABELS: Record<AssetStatus, string> = {
  preferred: "Preferred",
  active: "Active",
  outdated: "Outdated",
  do_not_use: "Do not use",
};

export const LOGO_VARIANTS = ["primary", "reversed", "icon", "horizontal", "stacked"] as const;
export type LogoVariant = (typeof LOGO_VARIANTS)[number];
export const LOGO_VARIANT_LABELS: Record<LogoVariant, string> = {
  primary: "Primary",
  reversed: "Reversed (for dark backgrounds)",
  icon: "Icon only",
  horizontal: "Horizontal",
  stacked: "Stacked",
};

/** Nine placement spots on a post, read left to right, top to bottom. */
export const LOGO_POSITIONS = [
  "top-left",
  "top-center",
  "top-right",
  "middle-left",
  "center",
  "middle-right",
  "bottom-left",
  "bottom-center",
  "bottom-right",
] as const;
export type LogoPosition = (typeof LOGO_POSITIONS)[number];

export type LogoPlacement = {
  /** Logo width as a percentage of the post width. */
  sizePercent: number;
  position: LogoPosition;
  variant: LogoVariant;
};

export const DEFAULT_LOGO_PLACEMENT: LogoPlacement = {
  sizePercent: 18,
  position: "bottom-right",
  variant: "primary",
};

export const POST_TYPES = ["static", "carousel", "reel"] as const;
export type PostType = (typeof POST_TYPES)[number];
export const POST_TYPE_LABELS: Record<PostType, string> = {
  static: "Static post",
  carousel: "Carousel",
  reel: "Reel",
};

export const GRID_STATUSES = ["draft", "in_review", "approved"] as const;
export type GridStatus = (typeof GRID_STATUSES)[number];
export const GRID_STATUS_LABELS: Record<GridStatus, string> = {
  draft: "Draft",
  in_review: "In review",
  approved: "Approved",
};

export const VERSION_STATUSES = ["draft", "in_review", "approved", "superseded"] as const;
export type VersionStatus = (typeof VERSION_STATUSES)[number];
export const VERSION_STATUS_LABELS: Record<VersionStatus, string> = {
  draft: "Saved",
  in_review: "In review",
  approved: "Approved",
  superseded: "Replaced",
};

/** Optional reasons when a grid in review is sent back (Q18). */
export const SEND_BACK_REASONS = [
  "off_brand",
  "repetitive",
  "wrong_products",
  "text",
  "balance",
  "colours",
] as const;
export type SendBackReason = (typeof SEND_BACK_REASONS)[number];
export const SEND_BACK_REASON_LABELS: Record<SendBackReason, string> = {
  off_brand: "Off brand",
  repetitive: "Too repetitive",
  wrong_products: "Wrong products",
  text: "Text needs work",
  balance: "Grid feels unbalanced",
  colours: "Colours",
};

/** How a new month relates to the brand's history (Q16). */
export const PLANNING_MODES = ["continue", "explore"] as const;
export type PlanningMode = (typeof PLANNING_MODES)[number];

export const DIRECTION_STATUSES = ["proposed", "selected", "rejected"] as const;
export type DirectionStatus = (typeof DIRECTION_STATUSES)[number];

/** Attributes a designer can keep when regenerating a tile (Q17). */
export const TILE_ATTRIBUTES = ["content", "asset", "composition", "background", "colour"] as const;
export type TileAttribute = (typeof TILE_ATTRIBUTES)[number];
export const TILE_ATTRIBUTE_LABELS: Record<TileAttribute, string> = {
  content: "Content and text",
  asset: "Product image",
  composition: "Composition",
  background: "Background",
  colour: "Colour",
};

/**
 * The fixed tag list on every post, so repeats can be counted across months (brief p.6).
 * AI plans pick from these values; older free-text tags are mapped onto them.
 */
export const TILE_TAG_VALUES = {
  composition: ["centred", "split", "close-up", "text-led", "full-bleed"],
  background: ["solid", "gradient", "texture", "photo", "ai-image"],
  layout: ["single-image", "split", "collage", "typographic"],
  density: ["light", "medium", "busy"],
  visualRole: ["hero", "support", "breather"],
} as const;
export type TileTagKind = keyof typeof TILE_TAG_VALUES;
export const TILE_TAG_KINDS = Object.keys(TILE_TAG_VALUES) as TileTagKind[];
export const TILE_TAG_KIND_LABELS: Record<TileTagKind, string> = {
  composition: "Composition",
  background: "Background",
  layout: "Layout",
  density: "Density",
  visualRole: "Role in the grid",
};
export const TILE_TAG_VALUE_LABELS: Record<string, string> = {
  centred: "Centred",
  split: "Split",
  "close-up": "Close-up",
  "text-led": "Text-led",
  "full-bleed": "Full bleed",
  solid: "Solid colour",
  gradient: "Gradient",
  texture: "Texture",
  photo: "Photo",
  "ai-image": "AI image",
  "single-image": "Single image",
  collage: "Collage",
  typographic: "Typographic",
  light: "Light",
  medium: "Medium",
  busy: "Busy",
  hero: "Hero",
  support: "Support",
  breather: "Breather",
};

/** How many recent approved grids brand memory looks at (brief p.6: "last 2–3"). */
export const MEMORY_GRID_COUNT = 3;

/** Groups of approved visual rules a brand keeps (Phase 3). */
export const MEMORY_RULE_GROUPS = [
  "preferredLayouts",
  "photographyStyle",
  "graphicElements",
  "typographyHierarchy",
  "paletteUsage",
  "avoid",
] as const;
export type MemoryRuleGroup = (typeof MEMORY_RULE_GROUPS)[number];
export const MEMORY_RULE_GROUP_LABELS: Record<MemoryRuleGroup, string> = {
  preferredLayouts: "Preferred layouts",
  photographyStyle: "Photography style",
  graphicElements: "Graphic elements",
  typographyHierarchy: "Type hierarchy",
  paletteUsage: "Palette use",
  avoid: "Avoid",
};
export const MEMORY_RULE_MAX_PER_GROUP = 12;
export const MEMORY_RULE_MAX_LENGTH = 160;

export const FEEDBACK_DECISIONS = ["approved", "rejected", "note"] as const;
export type FeedbackDecision = (typeof FEEDBACK_DECISIONS)[number];

/** Where content was produced: a real AI call, or the demo/mock service. */
export const GENERATION_SOURCES = ["ai", "mock"] as const;
export type GenerationSource = (typeof GENERATION_SOURCES)[number];

/** Instagram frame ratios (width / height). The profile grid crops to 3:4 (Q11). */
export const FRAME_RATIOS = {
  grid: 3 / 4,
  post: 4 / 5,
  reel: 9 / 16,
} as const;

export const GRID_COLUMNS = 3;
export const MAX_PINNED_POSTS = 3;
