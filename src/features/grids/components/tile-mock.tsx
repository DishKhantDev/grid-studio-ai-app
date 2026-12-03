"use client";

import { Clapperboard, GalleryHorizontal, Pin } from "lucide-react";

import type { BrandAssetItem } from "@/domain/assets";
import type { LogoPlacement } from "@/domain/constants";
import type { GridTile } from "@/domain/grids";
import { cn } from "@/lib/cn";

import { isDarkBackground, logoBand, logoPositionClasses } from "../layout";
import { tileFontClass } from "../tile-fonts";

export type TileLogos = { onLight: BrandAssetItem | null; onDark: BrandAssetItem | null };

type TileMockProps = {
  tile: GridTile;
  assets: Map<string, BrandAssetItem>;
  logos: TileLogos;
  placement: LogoPlacement;
  /** Small tiles in the side-by-side comparison skip text, which would be unreadable. */
  compact?: boolean;
  className?: string;
};

/**
 * A layout mock of one post at the profile grid's 3:4 crop: background colour, the real
 * product image placed as uploaded (never cropped or stretched), headline and logo.
 * It's a concept for designers, not final artwork.
 */
export function TileMock({
  tile,
  assets,
  logos,
  placement,
  compact = false,
  className,
}: TileMockProps) {
  const brief = tile.visualBrief;
  const background = brief?.backgroundHex ?? "#FFFFFF";
  const dark = isDarkBackground(background);
  // Only product images are placed on the tile. The logo has its own fixed spot, and other
  // attached assets (references, prior posts) are listed in the inspector, not drawn.
  const product = tile.assetIds
    .map((id) => assets.get(id))
    .find((asset) => asset?.kind === "product" && asset.thumbnailUrl);
  const logo = dark ? (logos.onDark ?? logos.onLight) : logos.onLight;
  const headline = brief?.headline;
  const textAtBottom = logoBand(placement.position) === "top";
  const textLed = !product;

  return (
    <div
      className={cn("@container relative aspect-[3/4] w-full overflow-hidden", className)}
      style={{ backgroundColor: background }}
    >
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
              loading="lazy"
              decoding="async"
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
          loading="lazy"
          decoding="async"
          className={cn("absolute h-auto object-contain", logoPositionClasses(placement.position))}
          style={{ width: `${placement.sizePercent}%` }}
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
