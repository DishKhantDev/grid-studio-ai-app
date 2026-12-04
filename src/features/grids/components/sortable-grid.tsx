"use client";

import { GripVertical, Lock } from "lucide-react";
import { useRef } from "react";
import {
  Button as AriaButton,
  GridList,
  GridListItem,
  useDragAndDrop,
  type Key,
} from "react-aria-components";

import { toast } from "@/components/ui/toast";
import { focusRing } from "@/components/ui/utils";
import type { BrandAssetItem } from "@/domain/assets";
import type { LogoPlacement } from "@/domain/constants";
import type { GridTile } from "@/domain/grids";
import { cn } from "@/lib/cn";

import { tileDescription } from "./grid-preview";
import { TileMock, type TileLogos } from "./tile-mock";

const TILE_TYPE = "application/x-grid-studio-tile";

type SortableGridProps = {
  /** Posts in profile order (pinned first, newest at the top left). */
  tiles: GridTile[];
  assets: Map<string, BrandAssetItem>;
  logos: TileLogos;
  placement: LogoPlacement;
  showLabels: boolean;
  selectedId: string | null;
  onSelect: (tileId: string | null) => void;
  /** Called with every post's ID in the new profile order. */
  onReorder: (tileIds: string[]) => void;
  label: string;
};

/**
 * The editable profile grid. Drag a post onto another to move it into that spot; keyboard
 * and screen-reader users start a move with each post's move button (Enter), choose a spot
 * with the arrow keys and drop with Enter. Pinned posts move among themselves only.
 */
export function SortableGrid({
  tiles,
  assets,
  logos,
  placement,
  showLabels,
  selectedId,
  onSelect,
  onReorder,
  label,
}: SortableGridProps) {
  const dragging = useRef<GridTile | null>(null);
  const byId = new Map(tiles.map((tile) => [tile.id, tile]));

  const { dragAndDropHooks } = useDragAndDrop({
    getItems: (keys) => [...keys].map((key) => ({ [TILE_TYPE]: String(key) })),
    getAllowedDropOperations: () => ["move"],
    acceptedDragTypes: [TILE_TYPE],
    onDragStart: (event) => {
      const [key] = [...event.keys];
      dragging.current = key === undefined ? null : (byId.get(String(key)) ?? null);
    },
    onDragEnd: () => {
      dragging.current = null;
    },
    shouldAcceptItemDrop: (target) => {
      const from = dragging.current;
      const to = byId.get(String(target.key));
      return !!from && !!to && from.id !== to.id && from.isPinned === to.isPinned;
    },
    // A small copy of the post follows the pointer, so it's clear what is being moved.
    renderDragPreview: (items) => {
      const tile = byId.get(items[0]?.[TILE_TYPE] ?? "");
      if (!tile) return <div />;
      return (
        <div className="flex w-32 flex-col gap-1.5 rounded-md border border-line bg-surface p-1.5 shadow-overlay">
          <TileMock tile={tile} assets={assets} logos={logos} placement={placement} eager />
          <p className="truncate px-0.5 text-sm text-ink">
            <span className="font-medium tabular-nums">Post {tile.sequence}</span>
            <span className="text-ink-muted"> · {tile.visualBrief?.label || tile.topic}</span>
          </p>
        </div>
      );
    },
    onItemDrop: async (event) => {
      const [item] = event.items;
      if (item?.kind !== "text") return;
      const fromId = await item.getText(TILE_TYPE);
      move(fromId, String(event.target.key));
    },
  });

  function move(fromId: string, toId: string) {
    const ids = tiles.map((tile) => tile.id);
    const from = ids.indexOf(fromId);
    const to = ids.indexOf(toId);
    if (from < 0 || to < 0 || from === to) return;
    if (byId.get(fromId)?.isPinned !== byId.get(toId)?.isPinned) {
      toast.info("Pinned posts stay first", "Move a pinned post among the other pinned posts.");
      return;
    }
    ids.splice(from, 1);
    ids.splice(to, 0, fromId);
    onReorder(ids);
  }

  return (
    <GridList
      aria-label={label}
      layout="grid"
      items={tiles}
      selectionMode="single"
      selectedKeys={selectedId ? [selectedId] : []}
      onSelectionChange={(keys) => {
        const [key] = keys === "all" ? [] : [...keys];
        onSelect(key === undefined ? null : String(key as Key));
      }}
      dragAndDropHooks={dragAndDropHooks}
      className={cn("grid grid-cols-3 outline-none", showLabels ? "gap-x-2 gap-y-3" : "gap-1")}
    >
      {(tile) => (
        <GridListItem
          id={tile.id}
          textValue={tileDescription(tile)}
          className={({ isSelected, isDragging, isDropTarget }) =>
            cn(
              "group relative flex min-w-0 flex-col gap-1.5 outline-offset-2",
              focusRing,
              isDragging && "opacity-50",
              isSelected && "[&_.tile-frame]:ring-2 [&_.tile-frame]:ring-brand",
              isDropTarget &&
                "[&_.tile-frame]:ring-2 [&_.tile-frame]:ring-brand [&_.tile-frame]:ring-offset-2",
            )
          }
        >
          <div className="tile-frame relative ring-offset-2 ring-offset-canvas">
            <TileMock tile={tile} assets={assets} logos={logos} placement={placement} />
            <AriaButton
              slot="drag"
              aria-label={`Move post ${tile.sequence}`}
              className={cn(
                "absolute top-[4%] left-[4%] flex size-6 items-center justify-center rounded-md border border-line bg-surface text-ink-muted",
                "opacity-0 transition-opacity group-data-focus-visible:opacity-100 group-data-hovered:opacity-100 data-focus-visible:opacity-100 pointer-coarse:opacity-100",
                focusRing,
              )}
            >
              <GripVertical className="size-3.5" aria-hidden />
            </AriaButton>
            {tile.isLocked && (
              <span
                className="absolute bottom-[4%] left-[4%] flex size-6 items-center justify-center rounded-md border border-line bg-surface text-ink-muted"
                aria-hidden
              >
                <Lock className="size-3.5" />
              </span>
            )}
          </div>
          {showLabels && (
            <p className="flex min-w-0 items-baseline gap-1.5 text-sm" aria-hidden>
              <span className="shrink-0 font-medium text-ink tabular-nums">{tile.sequence}</span>
              <span className="truncate text-ink-muted">
                {tile.visualBrief?.label || tile.topic}
              </span>
            </p>
          )}
        </GridListItem>
      )}
    </GridList>
  );
}
