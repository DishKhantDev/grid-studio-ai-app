"use client";

import { Download } from "lucide-react";
import { useMemo, useRef, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import type { BrandAssetItem } from "@/domain/assets";
import { GRID_STATUS_LABELS, type LogoPlacement } from "@/domain/constants";
import { moveWithinGroup } from "@/domain/grid-editor";
import { formatDay, formatMonth, type GridDetail, type GridDirection } from "@/domain/grids";

import { ExportDialog } from "@/features/exports/components/export-dialog";
import { GridExports } from "@/features/exports/components/grid-exports";
import { MemoryReportCard } from "@/features/memory/components/memory-report";

import { useReorderTiles } from "../api";
import { displayOrder } from "../layout";
import { SourceBadge } from "./direction-card";
import { GridPreview } from "./grid-preview";
import { GridReview, SendForReviewButton } from "./grid-review";
import { GridVersions } from "./grid-versions";
import { SortableGrid } from "./sortable-grid";
import { TileInspector } from "./tile-inspector";
import type { TileLogos } from "./tile-mock";

type GridEditorProps = {
  grid: GridDetail;
  /** For export file names. */
  brandName: string;
  direction: GridDirection;
  assets: Map<string, BrandAssetItem>;
  logos: TileLogos;
  placement: LogoPlacement;
  onCompare: () => void;
};

const STATUS_TONES = { draft: "neutral", in_review: "info", approved: "success" } as const;

/**
 * Step 5: the chosen grid, editable while it's a draft (Phase 2). Posts can be reordered,
 * edited, locked and regenerated; the grid is saved as versions and goes through review.
 */
export function GridEditor({
  grid,
  brandName,
  direction,
  assets,
  logos,
  placement,
  onCompare,
}: GridEditorProps) {
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const [showLabels, setShowLabels] = useState(true);
  const [exporting, setExporting] = useState(false);
  const detailsRef = useRef<HTMLDivElement>(null);
  const reorder = useReorderTiles(grid.id);
  const ordered = useMemo(() => displayOrder(direction.tiles), [direction.tiles]);
  const index = ordered.findIndex((tile) => tile.id === selectedTileId);
  const tile = index >= 0 ? ordered[index]! : null;

  const editable = grid.status === "draft";
  const readOnlyReason =
    grid.status === "in_review"
      ? "The grid is in review, so posts can't be changed."
      : grid.status === "approved"
        ? "The grid is approved. Choose Edit grid to change it."
        : null;

  function select(id: string | null) {
    setSelectedTileId(id);
    // Below the large breakpoint the details sit under the grid, out of sight: bring them into
    // view and move focus there so keyboard and screen-reader users land on them too.
    if (id && !window.matchMedia("(min-width: 64rem)").matches) {
      requestAnimationFrame(() => {
        const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        detailsRef.current?.scrollIntoView({
          block: "start",
          behavior: smooth ? "smooth" : "auto",
        });
        detailsRef.current?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
      });
    }
  }

  function saveOrder(tileIds: string[]) {
    reorder.mutate(tileIds, {
      onError: (error) => toast.error("The new order couldn't be saved", error.message),
    });
  }

  function moveSelected(offset: -1 | 1) {
    if (!tile) return null;
    const next = moveWithinGroup(ordered, tile.id, offset);
    return next ? () => saveOrder(next.map((item) => item.id)) : null;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold text-ink">{direction.name}</h2>
            <Badge tone={STATUS_TONES[grid.status]}>{GRID_STATUS_LABELS[grid.status]}</Badge>
            <SourceBadge source={direction.source} />
            <Badge tone="concept">Concept</Badge>
          </div>
          <p className="max-w-2xl text-base text-ink-muted">
            A layout mock built from the brand&rsquo;s real logo, products and colours. It shows the
            plan, not final artwork.
            {editable && " Select a post to edit it, or drag posts to reorder them."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {editable && (
            <Button variant="secondary" onPress={onCompare}>
              Compare directions
            </Button>
          )}
          <Button variant="secondary" onPress={() => setExporting(true)}>
            <Download aria-hidden />
            Export
          </Button>
          {editable && <SendForReviewButton grid={grid} />}
        </div>
      </div>

      <GridReview grid={grid} />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,36rem)_minmax(0,1fr)]">
        <div className="flex flex-col gap-3">
          <Switch isSelected={showLabels} onChange={setShowLabels}>
            Show post numbers and labels
          </Switch>
          {editable ? (
            <SortableGrid
              tiles={ordered}
              assets={assets}
              logos={logos}
              placement={placement}
              showLabels={showLabels}
              selectedId={selectedTileId}
              onSelect={select}
              onReorder={saveOrder}
              label={`${grid.title}, ${direction.name}: posts in profile order, newest first`}
            />
          ) : (
            <GridPreview
              tiles={direction.tiles}
              assets={assets}
              logos={logos}
              placement={placement}
              showLabels={showLabels}
              selectedId={selectedTileId}
              onSelect={(id) => select(selectedTileId === id ? null : id)}
              label={`${grid.title}, ${direction.name}: posts in profile order, newest first`}
            />
          )}
          <p className="text-sm text-ink-subtle">
            Pinned posts come first, then the newest post at the top left. Numbers show publishing
            order.
            {editable &&
              " To move a post with the keyboard, focus its move button, press Enter, choose a post with the arrow keys and press Enter again."}
          </p>
        </div>

        <div ref={detailsRef} className="scroll-mt-18 lg:sticky lg:top-6">
          {tile ? (
            <TileInspector
              key={tile.id}
              gridId={grid.id}
              tile={tile}
              total={ordered.length}
              direction={direction}
              assets={assets}
              logos={logos}
              placement={placement}
              readOnlyReason={readOnlyReason}
              aiImagesAvailable={grid.aiImagesAvailable}
              onPrevious={index > 0 ? () => setSelectedTileId(ordered[index - 1]!.id) : null}
              onNext={
                index < ordered.length - 1 ? () => setSelectedTileId(ordered[index + 1]!.id) : null
              }
              onMoveBack={moveSelected(-1)}
              onMoveForward={moveSelected(1)}
              onClose={() => setSelectedTileId(null)}
            />
          ) : (
            <Card>
              <CardBody className="py-6 text-base text-ink-muted">
                {editable
                  ? "Select a post to see its details, edit it, lock it or regenerate it."
                  : "Select a post in the grid to see its topic, message, headline and design notes."}
              </CardBody>
            </Card>
          )}
        </div>
      </div>

      <MemoryReportCard report={direction.memory} brandId={grid.brandId} />

      <GridVersions
        grid={grid}
        currentTiles={direction.tiles}
        assets={assets}
        logos={logos}
        placement={placement}
      />

      <GridExports gridId={grid.id} onExport={() => setExporting(true)} />
      {exporting && (
        <ExportDialog grid={grid} brandName={brandName} isOpen onOpenChange={setExporting} />
      )}

      {grid.previousApproved && (
        <section aria-labelledby="previous-grid-heading" className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <h2 id="previous-grid-heading" className="text-lg font-semibold text-ink">
              Last approved grid
            </h2>
            <p className="text-base text-ink-muted">
              {grid.previousApproved.title} ·{" "}
              {formatMonth(grid.previousApproved.periodStart.slice(0, 7))} · approved on{" "}
              {formatDay(grid.previousApproved.approvedAt)}. Shown in grey for reference, so the new
              month doesn&rsquo;t repeat it.
            </p>
          </div>
          <div className="max-w-xl opacity-70 grayscale">
            <GridPreview
              tiles={grid.previousApproved.tiles}
              assets={assets}
              logos={logos}
              placement={placement}
              label={`Last approved grid, ${grid.previousApproved.title}: posts in profile order`}
            />
          </div>
        </section>
      )}
    </div>
  );
}
