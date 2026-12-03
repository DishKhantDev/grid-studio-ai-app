"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { BrandAssetItem } from "@/domain/assets";
import { CONTENT_LANGUAGE_LABELS, POST_TYPE_LABELS, type LogoPlacement } from "@/domain/constants";
import type { GridTile } from "@/domain/grids";

import { TileMock, type TileLogos } from "./tile-mock";

type TileInspectorProps = {
  tile: GridTile;
  total: number;
  assets: Map<string, BrandAssetItem>;
  logos: TileLogos;
  placement: LogoPlacement;
  onPrevious: (() => void) | null;
  onNext: (() => void) | null;
  onClose: () => void;
};

/** Read-only details of one planned post. Editing comes with the grid editor. */
export function TileInspector({
  tile,
  total,
  assets,
  logos,
  placement,
  onPrevious,
  onNext,
  onClose,
}: TileInspectorProps) {
  const brief = tile.visualBrief;
  const used = tile.assetIds
    .map((id) => assets.get(id))
    .filter((asset): asset is BrandAssetItem => !!asset);
  const tags = Object.values(tile.visualTags).filter(Boolean);

  return (
    <Card className="flex flex-col" aria-labelledby="tile-inspector-title" role="region">
      <div className="flex items-center gap-2 border-b border-line px-4 py-3">
        <h2
          id="tile-inspector-title"
          tabIndex={-1}
          className="min-w-0 flex-1 truncate text-md font-semibold text-ink outline-none"
        >
          Post {tile.sequence} of {total}
        </h2>
        <Button
          size="sm"
          variant="ghost"
          iconOnly
          aria-label="Previous post"
          isDisabled={!onPrevious}
          onPress={() => onPrevious?.()}
        >
          <ChevronLeft aria-hidden />
        </Button>
        <Button
          size="sm"
          variant="ghost"
          iconOnly
          aria-label="Next post"
          isDisabled={!onNext}
          onPress={() => onNext?.()}
        >
          <ChevronRight aria-hidden />
        </Button>
        <Button
          size="sm"
          variant="ghost"
          iconOnly
          aria-label="Close post details"
          onPress={onClose}
        >
          <X aria-hidden />
        </Button>
      </div>

      <div className="flex flex-col gap-5 p-4">
        <div className="flex flex-wrap gap-1.5">
          <Badge tone="concept">Concept</Badge>
          <Badge>{POST_TYPE_LABELS[tile.postType]}</Badge>
          {tile.isPinned && <Badge tone="brand">Pinned</Badge>}
          <Badge>{CONTENT_LANGUAGE_LABELS[tile.language]}</Badge>
        </div>

        <div className="mx-auto w-full max-w-64">
          <TileMock
            tile={tile}
            assets={assets}
            logos={logos}
            placement={placement}
            className="rounded-sm"
          />
        </div>

        <dl className="flex flex-col gap-3 text-base">
          <Detail term="Topic">{tile.topic}</Detail>
          <Detail term="Pillar">{tile.contentPillar}</Detail>
          <Detail term="Objective">{tile.objective}</Detail>
          <Detail term="Key message">{tile.keyMessage}</Detail>
          <Detail term="Headline">
            {brief?.headline && <span lang={tile.language}>{brief.headline}</span>}
          </Detail>
          <Detail term="Supporting text">
            {brief?.supportingText && <span lang={tile.language}>{brief.supportingText}</span>}
          </Detail>
          <Detail term="Visual">{brief?.summary}</Detail>
          <Detail term="Background">
            {brief?.backgroundHex && (
              <span className="flex flex-wrap items-center gap-2">
                <span
                  className="size-4 shrink-0 rounded-xs border border-line"
                  style={{ backgroundColor: brief.backgroundHex }}
                  aria-hidden
                />
                <span className="font-mono text-sm">{brief.backgroundHex}</span>
                {brief.backgroundTreatment && (
                  <span className="text-ink-muted">· {brief.backgroundTreatment}</span>
                )}
              </span>
            )}
          </Detail>
          <Detail term="Design notes">{brief?.designNotes}</Detail>
          <Detail term="Assets">
            {used.length > 0 && (
              <ul className="flex flex-col gap-1">
                {used.map((asset) => (
                  <li key={asset.id} className="truncate">
                    {asset.productName || asset.name}
                  </li>
                ))}
              </ul>
            )}
          </Detail>
          <Detail term="Tags">{tags.length > 0 && tags.join(", ")}</Detail>
        </dl>
        <p className="text-sm text-ink-subtle">
          Post {tile.sequence} is published {ordinal(tile.sequence)} this month. Editing posts comes
          in the grid editor.
        </p>
      </div>
    </Card>
  );
}

function Detail({ term, children }: { term: string; children: ReactNode }) {
  if (!children) return null;
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-sm text-ink-subtle">{term}</dt>
      <dd className="break-words text-ink">{children}</dd>
    </div>
  );
}

function ordinal(value: number): string {
  const rules = new Intl.PluralRules("en", { type: "ordinal" });
  const suffix = { one: "st", two: "nd", few: "rd", other: "th", zero: "th", many: "th" }[
    rules.select(value)
  ];
  return `${value}${suffix}`;
}
