"use client";

import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import type { BrandAssetItem } from "@/domain/assets";
import type { GridDirection } from "@/domain/grids";
import { MemoryReportList, memorySummary } from "@/features/memory/components/memory-report";
import { cn } from "@/lib/cn";

/** Shows where a direction or plan came from, so templates are never mistaken for AI work. */
export function SourceBadge({ source }: { source: "ai" | "mock" }) {
  return source === "ai" ? <Badge tone="concept">AI concept</Badge> : <Badge>Template</Badge>;
}

/** Palette as one bar, each colour as wide as its share of the grid. */
export function PaletteBar({ palette }: { palette: GridDirection["palette"] }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex h-8 overflow-hidden rounded-sm border border-line" aria-hidden>
        {palette.map((item) => (
          <span
            key={item.hex}
            style={{ backgroundColor: item.hex, flexGrow: Math.max(item.share, 1) }}
          />
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-ink-muted" aria-label="Palette">
        {palette.map((item) => (
          <li key={item.hex} className="flex items-center gap-1.5">
            <span
              className="size-2.5 rounded-full border border-line"
              style={{ backgroundColor: item.hex }}
              aria-hidden
            />
            <span>
              {item.role} <span className="font-mono">{item.hex}</span> · {item.share}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

type DirectionCardProps = {
  direction: GridDirection;
  assets: Map<string, BrandAssetItem>;
  /** Extra content at the bottom, such as the comparison grid and the choose button. */
  footer?: ReactNode;
  selected?: boolean;
};

export function DirectionCard({ direction, assets, footer, selected = false }: DirectionCardProps) {
  const moodAssets = direction.moodboard.assetIds
    .map((id) => assets.get(id))
    .filter((asset): asset is BrandAssetItem => !!asset?.thumbnailUrl);
  const headingId = `direction-${direction.id}`;

  return (
    <Card className={cn("flex h-full flex-col", selected && "border-brand ring-1 ring-brand")}>
      <article aria-labelledby={headingId} className="flex h-full flex-col">
        <div className="flex flex-col gap-2 border-b border-line px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <h3 id={headingId} className="font-display text-xl text-ink">
              {direction.name}
            </h3>
            <SourceBadge source={direction.source} />
            {selected && <Badge tone="brand">Chosen</Badge>}
          </div>
          <p className="text-base text-ink-muted">{direction.rationale}</p>
        </div>

        <div className="flex flex-1 flex-col gap-5 px-5 py-4">
          <PaletteBar palette={direction.palette} />

          {(direction.moodboard.keywords.length > 0 || moodAssets.length > 0) && (
            <div className="flex flex-col gap-2">
              <h4 className="text-sm font-medium text-ink">Moodboard</h4>
              {moodAssets.length > 0 && (
                <ul className="grid grid-cols-3 gap-1.5" aria-label="Moodboard assets">
                  {moodAssets.slice(0, 6).map((asset) => (
                    <li
                      key={asset.id}
                      className="aspect-square overflow-hidden rounded-sm bg-surface-muted"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- signed private-storage links */}
                      <img
                        src={asset.thumbnailUrl!}
                        alt={asset.productName || asset.name}
                        loading="lazy"
                        className="size-full object-contain p-1"
                      />
                    </li>
                  ))}
                </ul>
              )}
              {direction.moodboard.keywords.length > 0 && (
                <ul className="flex flex-wrap gap-1.5" aria-label="Mood keywords">
                  {direction.moodboard.keywords.map((keyword) => (
                    <li key={keyword}>
                      <Badge>{keyword}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <dl className="flex flex-col gap-3 text-base">
            <Note term="Typography">{direction.typographyNotes}</Note>
            <Note term="Photography">{direction.photographyNotes}</Note>
            <Note term="Graphic elements">{direction.graphicElements}</Note>
            <Note term="Layout">{direction.compositionRules}</Note>
            <Note term="Variation">{direction.variationNotes}</Note>
          </dl>

          {direction.memory && direction.memory.gridCount > 0 && (
            <div className="flex flex-col gap-2 border-t border-line pt-4">
              <h4 className="text-sm font-medium text-ink">Brand memory</h4>
              <p className="text-sm text-ink-muted">{memorySummary(direction.memory)}</p>
              <MemoryReportList report={direction.memory} headingLevel="h5" />
            </div>
          )}
        </div>

        {footer && (
          <div className="flex flex-col gap-3 border-t border-line px-5 py-4">{footer}</div>
        )}
      </article>
    </Card>
  );
}

function Note({ term, children }: { term: string; children: string | null }) {
  if (!children) return null;
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-sm text-ink-subtle">{term}</dt>
      <dd className="text-ink">{children}</dd>
    </div>
  );
}
