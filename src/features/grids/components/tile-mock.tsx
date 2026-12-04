"use client";

import { Clapperboard, GalleryHorizontal, Pin } from "lucide-react";

import type { BrandAssetItem } from "@/domain/assets";
import type { LogoPlacement, LogoVariant } from "@/domain/constants";
import type { GridTile } from "@/domain/grids";
import { cn } from "@/lib/cn";

import { isDarkBackground, logoBand, logoPositionClasses } from "../layout";
import { tileFontClass } from "../tile-fonts";

/** The brand's usable logo for each version it has uploaded. */
export type TileLogos = Partial<Record<LogoVariant, BrandAssetItem>>;

/** Frames a post is seen in (Q11): the profile grid's 3:4 crop, the 4:5 post, the 9:16 reel. */
export type TileFrame = "grid" | "post" | "reel";
const FRAME_CLASSES: Record<TileFrame, string> = {
  grid: "aspect-[3/4]",
  post: "aspect-[4/5]",
  reel: "aspect-[9/16]",
};

/**
 * The logo file for a post. The chosen version is used as is, except that the primary logo
 * switches to the reversed one on dark backgrounds when the brand has it.
 */
export function logoFor(
  logos: TileLogos,
  variant: LogoVariant,
  dark: boolean,
): BrandAssetItem | null {
  const chosen = logos[variant] ?? logos.primary ?? null;
  if (dark && (variant === "primary" || !logos[variant])) return logos.reversed ?? chosen;
  return chosen;
}

type TileMockProps = {
  tile: GridTile;
  assets: Map<string, BrandAssetItem>;
  logos: TileLogos;
  /** The brand's default logo placement; a post's own placement wins. */
  placement: LogoPlacement;
  /** Small tiles in the side-by-side comparison skip text, which would be unreadable. */
  compact?: boolean;
  frame?: TileFrame;
  className?: string;
  /** Load images at once, for copies drawn off screen (such as a drag preview). */
  eager?: boolean;
};

/**
 * A layout mock of one post, at the profile grid's 3:4 crop unless another frame is asked
 * for: background colour or AI image, the real product image placed as uploaded (never
 * cropped or stretched), headline and logo. It's a concept for designers, not final artwork.
 */
export function TileMock({
  tile,
  assets,
  logos,
  placement,
  compact = false,
  frame = "grid",
  className,
  eager = false,
}: TileMockProps) {
  // Images never start a drag of their own: dragging a post moves the whole post.
  const image = { loading: eager ? "eager" : "lazy", decoding: "async", draggable: false } as const;
  const brief = tile.visualBrief;
  const logoPlacement = tile.logoPlacement ?? placement;
  const background = brief?.backgroundHex ?? "#FFFFFF";
  const dark = isDarkBackground(background);
  // Only product images are placed on the tile. The logo has its own fixed spot, and other
  // attached assets (references, prior posts) are listed in the inspector, not drawn.
  const product = tile.assetIds
    .map((id) => assets.get(id))
    .find((asset) => asset?.kind === "product" && asset.thumbnailUrl);
  const logo = logoFor(logos, logoPlacement.variant, dark);
  const headline = brief?.headline;
  const textAtBottom = logoBand(logoPlacement.position) === "top";
  const textLed = !product;

  return (
    <div
      className={cn("@container relative w-full overflow-hidden", FRAME_CLASSES[frame], className)}
      style={{ backgroundColor: background }}
    >
      {tile.aiImageUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- signed private-storage links
        <img
          src={tile.aiImageUrl}
          alt=""
          {...image}
          className="absolute inset-0 size-full object-cover"
        />
      )}
      <div
        className={cn(
          "absolute inset-[8%] flex flex-col gap-[4cqw]",
          textAtBottom ? "flex-col-reverse" : "flex-col",
          textLed && "justify-center",
        )}
      >
        {!compact && headline && (
          <p
            lang={tile.language}
            className={cn(
              tileFontClass(tile.language),
              "line-clamp-3 leading-tight font-bold text-balance",
              textLed ? "text-center text-[10cqw]" : "text-[7cqw]",
              dark ? "text-ink-inverse" : "text-ink",
            )}
          >
            {headline}
          </p>
        )}
        {product && (
          <div className="flex min-h-0 flex-1 items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element -- signed private-storage links */}
            <img
              src={product.thumbnailUrl!}
              alt=""
              {...image}
              className="max-h-full max-w-full object-contain"
            />
          </div>
        )}
      </div>

      {logo?.thumbnailUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- signed private-storage links
        <img
          src={logo.thumbnailUrl}
          alt=""
          {...image}
          className={cn(
            "absolute h-auto object-contain",
            logoPositionClasses(logoPlacement.position),
          )}
          style={{ width: `${logoPlacement.sizePercent}%` }}
        />
      )}

      <div className="absolute top-[4%] right-[4%] flex gap-[2cqw]" aria-hidden>
        {tile.isPinned && <TileIcon icon={Pin} dark={dark} />}
        {tile.postType === "reel" && <TileIcon icon={Clapperboard} dark={dark} />}
        {tile.postType === "carousel" && <TileIcon icon={GalleryHorizontal} dark={dark} />}
      </div>
    </div>
  );
}

/** Post type and pinned markers, in whichever of light or dark ink reads on the background. */
function TileIcon({ icon: Icon, dark }: { icon: typeof Pin; dark: boolean }) {
  return (
    <Icon
      className={cn("size-[9cqw] min-w-3", dark ? "text-ink-inverse" : "text-ink")}
      strokeWidth={2.25}
    />
  );
}
