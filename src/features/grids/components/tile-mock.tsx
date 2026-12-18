"use client";

import { Clapperboard, GalleryHorizontal, Pin } from "lucide-react";

import type { BrandAssetItem } from "@/domain/assets";
import type { LogoPlacement, LogoVariant } from "@/domain/constants";
import type { GridTile } from "@/domain/grids";
import { isColourLook } from "@/domain/post-looks";
import { logoFor, TILE_LAYOUT } from "@/domain/tile-layout";
import { cn } from "@/lib/cn";

import { useBrandFont } from "../brand-font";
import {
  isDarkBackground,
  logoBand,
  logoPositionClasses,
  photoScrims,
  PRODUCT_SHADOW,
  scrimGradient,
} from "../layout";
import { brandHeadlineFamily, tileFontClass, tileFontVariables } from "../tile-fonts";

/** The brand's usable logo for each version it has uploaded. */
export type TileLogos = Partial<Record<LogoVariant, BrandAssetItem>>;

/** Frames a post is seen in (Q11): the profile grid's 3:4 crop, the 3:4 post, the 9:16 reel. */
export type TileFrame = "grid" | "post" | "reel";
const FRAME_CLASSES: Record<TileFrame, string> = {
  grid: "aspect-[3/4]",
  post: "aspect-[3/4]",
  reel: "aspect-[9/16]",
};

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
 * cropped or stretched), headline and logo. A finished AI image already holds the product and
 * headline, so only the logo goes on it. On an older background-only image the product stands
 * on the scene and fades keep the words and logo readable. It's a concept for designers.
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
  // Words and logo on a photo sit on fades, so they are light whatever the post's colour is.
  const photo = Boolean(tile.aiImageUrl);
  const dark = photo || isDarkBackground(background);
  const complete = photo && tile.aiImageComplete;
  // The words are in the picture itself, unless the app writes them (Gujarati).
  const wordsInPicture = complete && !tile.aiImageNeedsText;
  // On a block of colour the words go straight on it, with no fade.
  const flat = complete && !wordsInPicture && isColourLook(tile.visualTags);
  // Only product images are placed on the tile. The logo has its own fixed spot, and other
  // attached assets (references, prior posts) are listed in the inspector, not drawn.
  const product = complete
    ? undefined
    : tile.assetIds
        .map((id) => assets.get(id))
        .find((asset) => asset?.kind === "product" && asset.thumbnailUrl);
  const logo = logoFor(logos, logoPlacement.variant, dark);
  const headline = brief?.headline;
  const second = brief?.supportingText;
  const words = !wordsInPicture && !compact && Boolean(headline || second);
  const textAtBottom = logoBand(logoPlacement.position) === "top";
  const textLed = complete ? flat : !product;
  const brandFont = useBrandFont();
  const scrims = photo
    ? photoScrims({
        hasHeadline: words && !flat,
        logo: logo?.thumbnailUrl
          ? { position: logoPlacement.position, reversed: logo === logos.reversed }
          : null,
      })
    : null;
  const { product: spot } = TILE_LAYOUT.photo;
  const productImage = product && (
    // eslint-disable-next-line @next/next/no-img-element -- signed private-storage links
    <img
      src={product.thumbnailUrl!}
      alt=""
      {...image}
      className="max-h-full max-w-full object-contain"
      style={photo ? { filter: PRODUCT_SHADOW } : undefined}
    />
  );

  const darkTop = scrims?.top ? scrims.top.tone === "dark" : dark;
  const lightWords = flat ? isDarkBackground(background) : dark;
  const centred = textLed && (!photo || flat);
  const textFont = brandFont ? tileFontVariables : tileFontClass(tile.language);
  const textStyle = brandFont
    ? {
        fontFamily: brandHeadlineFamily(brandFont.family, tile.language),
        fontWeight: brandFont.weight,
      }
    : undefined;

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
      {/* The words are part of the picture, so say them for screen readers. */}
      {wordsInPicture && !compact && (headline || second) && (
        <span className="sr-only" lang={tile.language}>
          {[headline, second].filter(Boolean).join(". ")}
        </span>
      )}
      {(["top", "bottom"] as const).map((edge) => {
        const scrim = scrims?.[edge];
        if (!scrim) return null;
        return (
          <div
            key={edge}
            aria-hidden
            className={cn("absolute inset-x-0", edge === "top" ? "top-0" : "bottom-0")}
            style={{ height: `${scrim.height * 100}%`, background: scrimGradient(scrim, edge) }}
          />
        );
      })}
      {photo && productImage && (
        <div
          className="absolute flex items-end justify-center"
          style={{
            left: `${((1 - spot.width) / 2) * 100}%`,
            width: `${spot.width * 100}%`,
            height: `${spot.height * 100}%`,
            bottom: `${(1 - (textAtBottom ? spot.footAboveText : spot.foot)) * 100}%`,
          }}
        >
          {productImage}
        </div>
      )}
      <div
        className={cn(
          "absolute inset-[8%] flex flex-col gap-[4cqw]",
          textAtBottom ? "flex-col-reverse" : "flex-col",
          textLed && !photo && "justify-center",
        )}
      >
        {words && (
          <div className={cn("flex flex-col gap-[2cqw]", centred && "text-center")}>
            {headline && (
              <p
                lang={tile.language}
                className={cn(
                  textFont,
                  "line-clamp-3 leading-tight font-bold text-balance",
                  textLed ? "text-[10cqw]" : "text-[7cqw]",
                  lightWords ? "text-ink-inverse" : "text-ink",
                )}
                style={textStyle}
              >
                {headline}
              </p>
            )}
            {second && (
              <p
                lang={tile.language}
                className={cn(
                  textFont,
                  "line-clamp-2 text-[4cqw] leading-snug text-balance",
                  lightWords ? "text-ink-inverse" : "text-ink",
                )}
                style={textStyle}
              >
                {second}
              </p>
            )}
          </div>
        )}
        {!photo && productImage && (
          <div className="flex min-h-0 flex-1 items-center justify-center">{productImage}</div>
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
        {tile.isPinned && <TileIcon icon={Pin} dark={darkTop} shadow={complete} />}
        {tile.postType === "reel" && (
          <TileIcon icon={Clapperboard} dark={darkTop} shadow={complete} />
        )}
        {tile.postType === "carousel" && (
          <TileIcon icon={GalleryHorizontal} dark={darkTop} shadow={complete} />
        )}
      </div>
    </div>
  );
}

/** Post type and pinned markers, in whichever of light or dark ink reads on the background. */
function TileIcon({
  icon: Icon,
  dark,
  shadow,
}: {
  icon: typeof Pin;
  dark: boolean;
  /** A finished picture has no fade at the top, so its markers carry a shadow instead. */
  shadow: boolean;
}) {
  return (
    <Icon
      className={cn("size-[9cqw] min-w-3", dark ? "text-ink-inverse" : "text-ink")}
      strokeWidth={2.25}
      style={shadow ? { filter: PRODUCT_SHADOW } : undefined}
    />
  );
}
