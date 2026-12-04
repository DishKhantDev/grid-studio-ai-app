/**
 * The contract between the grid workflow and whichever generator runs it (Gemini or templates).
 * Pure types and helpers: no server-only imports, so the template generator can be unit tested.
 */

import type { BrandDetail } from "@/domain/brands";
import type {
  AssetKind,
  AssetStatus,
  ContentLanguage,
  LogoVariant,
  PlanningMode,
  PostType,
  TileAttribute,
} from "@/domain/constants";
import type {
  BrandAnalysis,
  ContentPlan,
  DirectionMoodboard,
  DirectionPalette,
  TileVisualBrief,
  TileVisualTags,
} from "@/server/db/schema/grids";

/** An asset the generator may use. Outdated and do-not-use assets are never included. */
export type ContextAsset = {
  id: string;
  kind: AssetKind;
  name: string;
  status: Extract<AssetStatus, "preferred" | "active">;
  logoVariant: LogoVariant | null;
  productName: string | null;
  productCategory: string | null;
  productVariant: string | null;
  tags: string[];
  notes: string | null;
};

/** A small preview sent to the AI so it can see the products and the current feed. */
export type ContextImage = { assetId: string; bytes: Uint8Array; mediaType: string };

export type GridBrief = {
  title: string;
  periodStart: string;
  periodEnd: string;
  campaignName: string | null;
  campaignDate: string | null;
  campaignContext: string | null;
  planningMode: PlanningMode;
  pinnedCount: number;
  contentPlan: ContentPlan;
};

export type GenerationContext = {
  brand: Pick<
    BrandDetail,
    | "id"
    | "name"
    | "industry"
    | "description"
    | "productsAndServices"
    | "audience"
    | "personality"
    | "tone"
    | "typographyNotes"
    | "campaignNotes"
    | "contentLanguages"
    | "colors"
  >;
  assets: ContextAsset[];
  images: ContextImage[];
  grid: GridBrief;
};

export type AnalysisDraft = Omit<BrandAnalysis, "source">;

export type DirectionDraft = {
  name: string;
  rationale: string;
  palette: DirectionPalette;
  typographyNotes: string;
  photographyNotes: string;
  graphicElements: string;
  compositionRules: string;
  variationNotes: string;
  moodboard: DirectionMoodboard;
};

/** One tile, in publishing order (sequence 1 is published first). */
export type TileDraft = {
  sequence: number;
  postType: PostType;
  isPinned: boolean;
  language: ContentLanguage;
  topic: string;
  objective: string;
  keyMessage: string;
  contentPillar: string | null;
  visualBrief: TileVisualBrief;
  visualTags: TileVisualTags;
  assetIds: string[];
};

/** One post to plan again, with what to keep and the posts around it for variety. */
export type RegenerateRequest = {
  tile: TileDraft;
  /** Parts that must stay as they are (chosen by the designer, plus any locked parts). */
  keep: TileAttribute[];
  note: string | null;
  /** The posts either side in the profile grid, so the new one doesn't repeat them. */
  neighbours: TileDraft[];
};

/** Something that can run the planning steps. */
export type PlanningGenerator = {
  analyseBrand(ctx: GenerationContext): Promise<AnalysisDraft>;
  proposeDirections(
    ctx: GenerationContext,
    analysis: AnalysisDraft,
    count: number,
  ): Promise<DirectionDraft[]>;
  planGrid(
    ctx: GenerationContext,
    analysis: AnalysisDraft,
    direction: DirectionDraft,
  ): Promise<TileDraft[]>;
  regenerateTile(
    ctx: GenerationContext,
    analysis: AnalysisDraft,
    direction: DirectionDraft,
    request: RegenerateRequest,
  ): Promise<TileDraft>;
};
