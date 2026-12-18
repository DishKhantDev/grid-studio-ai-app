"use client";

import type { BrandAssetItem } from "@/domain/assets";
import type { LogoPlacement } from "@/domain/constants";
import type { GridTile } from "@/domain/grids";

import { TileMock, type TileLogos } from "./tile-mock";

type FramePreviewProps = {
  tile: GridTile;
  assets: Map<string, BrandAssetItem>;
  logos: TileLogos;
  placement: LogoPlacement;
};

/**
 * The post as it shows in the profile grid (3:4) and in full: a 4:5 post, or a 9:16 reel.
 * The full frame shades what the grid crops away (Q11).
 */
export function FramePreview({ tile, assets, logos, placement }: FramePreviewProps) {
  const reel = tile.postType === "reel";
  return (
    <div className="grid grid-cols-2 items-end gap-3">
      <figure className="flex flex-col gap-1.5">
        <TileMock
          tile={tile}
          assets={assets}
          logos={logos}
          placement={placement}
          className="rounded-sm"
        />
        <figcaption className="text-sm text-ink-subtle">In the grid · 3:4</figcaption>
      </figure>
      <figure className="flex flex-col gap-1.5">
        <div className="relative overflow-hidden rounded-sm">
          <TileMock
            tile={tile}
            assets={assets}
            logos={logos}
            placement={placement}
            frame={reel ? "reel" : "post"}
          />
          {/* What the grid's 3:4 crop hides: the sides of a 4:5 post, top and bottom of a reel. */}
          {reel ? (
            <>
              <span className="absolute inset-x-0 top-0 h-[12.5%] bg-ink/30" aria-hidden />
              <span className="absolute inset-x-0 bottom-0 h-[12.5%] bg-ink/30" aria-hidden />
            </>
          ) : (
            <>
              <span className="absolute inset-y-0 left-0 w-[3.125%] bg-ink/30" aria-hidden />
              <span className="absolute inset-y-0 right-0 w-[3.125%] bg-ink/30" aria-hidden />
            </>
          )}
        </div>
        <figcaption className="text-sm text-ink-subtle">
          {reel ? "Full reel · 9:16" : "Full post · 4:5"}
        </figcaption>
      </figure>
      <p className="col-span-2 text-sm text-ink-subtle">
        Shaded edges are cut off in the profile grid.
      </p>
    </div>
  );
}
