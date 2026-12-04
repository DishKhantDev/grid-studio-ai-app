"use client";

import { Button as AriaButton } from "react-aria-components";

import { focusRing } from "@/components/ui/utils";
import type { BrandAssetItem } from "@/domain/assets";
import { POST_TYPE_LABELS, type LogoPlacement } from "@/domain/constants";
import type { GridTile } from "@/domain/grids";
import { cn } from "@/lib/cn";

import { displayOrder } from "../layout";
import { TileMock, type TileLogos } from "./tile-mock";

type GridPreviewProps = {
  tiles: GridTile[];
  assets: Map<string, BrandAssetItem>;
  logos: TileLogos;
  placement: LogoPlacement;
  /** Small comparison grids: no captions or text on tiles. */
  compact?: boolean;
  showLabels?: boolean;
  selectedId?: string | null;
  onSelect?: (tileId: string) => void;
  label: string;
};

export function tileDescription(tile: GridTile): string {
  return [
    `Post ${tile.sequence}`,
    POST_TYPE_LABELS[tile.postType],
    tile.isPinned ? "pinned" : null,
    tile.isLocked ? "locked" : null,
    tile.aiImageUrl ? "AI image" : null,
    tile.visualBrief?.label || tile.topic,
  ]
    .filter(Boolean)
    .join(", ");
}

/** A profile grid in display order: pinned first, then newest at the top left. */
export function GridPreview({
  tiles,
  assets,
  logos,
  placement,
  compact = false,
  showLabels = false,
  selectedId,
  onSelect,
  label,
}: GridPreviewProps) {
  return (
    <ol
      aria-label={label}
      className={cn(
        "grid grid-cols-3",
        compact ? "gap-0.5" : showLabels ? "gap-x-2 gap-y-3" : "gap-1",
      )}
    >
      {displayOrder(tiles).map((tile) => {
        // The headline drawn on the post is part of the name, so voice control users can say it.
        const headline = !compact ? tile.visualBrief?.headline?.trim() : undefined;
        const name = headline ? `${tileDescription(tile)}, “${headline}”` : tileDescription(tile);
        const mock = (
          <TileMock
            tile={tile}
            assets={assets}
            logos={logos}
            placement={placement}
            compact={compact}
          />
        );
        return (
          <li key={tile.id} className="flex min-w-0 flex-col gap-1.5">
            {onSelect ? (
              <AriaButton
                onPress={() => onSelect(tile.id)}
                aria-label={name}
                aria-pressed={selectedId === tile.id}
                className={cn(
                  "block w-full outline-offset-2 transition-shadow",
                  selectedId === tile.id && "ring-2 ring-brand ring-offset-2 ring-offset-canvas",
                  focusRing,
                )}
              >
                {mock}
              </AriaButton>
            ) : (
              <div role="img" aria-label={name}>
                {mock}
              </div>
            )}
            {showLabels && !compact && (
              <p className="flex min-w-0 items-baseline gap-1.5 text-sm" aria-hidden>
                <span className="shrink-0 font-medium text-ink tabular-nums">{tile.sequence}</span>
                <span className="truncate text-ink-muted">
                  {tile.visualBrief?.label || tile.topic}
                </span>
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}
