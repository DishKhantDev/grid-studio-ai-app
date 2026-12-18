"use client";

import { ChevronDown } from "lucide-react";
import { useId, type ReactNode } from "react";
import { Button as AriaButton, Disclosure, DisclosurePanel, Heading } from "react-aria-components";

import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { focusRing } from "@/components/ui/utils";
import { GRID_LAYOUT_LABELS } from "@/domain/post-looks";
import type { BrandAssetItem } from "@/domain/assets";
import type { BrandDetail } from "@/domain/brands";
import type { GridDirection } from "@/domain/grids";
import { cn } from "@/lib/cn";

import { SourceBadge } from "./source-badge";
import { GridPreview } from "./grid-preview";
import type { TileLogos } from "./tile-mock";

/** The big idea is the rationale's first sentence; the rest says why it fits. */
function splitRationale(rationale: string): { idea: string; why: string } {
  const match = /^(.+?[.!?])\s+(.*)$/s.exec(rationale.trim());
  return match ? { idea: match[1]!, why: match[2]! } : { idea: rationale, why: "" };
}

/** One idea to pick from: its sketch first, then the thinking, with the craft notes folded away. */
export function IdeaCard({
  direction,
  assets,
  logos,
  placement,
  selected,
  action,
}: {
  direction: GridDirection;
  assets: Map<string, BrandAssetItem>;
  logos: TileLogos;
  placement: BrandDetail["logoPlacement"];
  selected: boolean;
  action: ReactNode;
}) {
  const headingId = useId();
  const { idea, why } = splitRationale(direction.rationale);
  const notes = [
    ["Layout", GRID_LAYOUT_LABELS[direction.gridLayout]],
    ["Type", direction.typographyNotes],
    ["Photography", direction.photographyNotes],
    ["Signature", direction.graphicElements],
    ["Rhythm", direction.compositionRules],
    ["Variety", direction.variationNotes],
  ].filter((entry): entry is [string, string] => Boolean(entry[1]));

  return (
    <Card className={cn("flex h-full flex-col", selected && "border-brand ring-1 ring-brand")}>
      <article aria-labelledby={headingId} className="flex h-full flex-col">
        <div className="flex flex-col gap-3 p-4">
          <GridPreview
            tiles={direction.tiles}
            assets={assets}
            logos={logos}
            placement={placement}
            // Not compact: headlines on the posts are a big part of judging an idea.
            label={`${direction.name} grid sketch`}
          />
          <div className="flex h-2 overflow-hidden rounded-full" aria-hidden>
            {direction.palette.map((item) => (
              <span
                key={item.hex}
                style={{ backgroundColor: item.hex, flexGrow: Math.max(item.share, 1) }}
              />
            ))}
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-2 px-5 pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <h3 id={headingId} className="font-display text-lg text-ink">
              {direction.name}
            </h3>
            <SourceBadge source={direction.source} />
            {selected && <Badge tone="brand">Picked</Badge>}
          </div>
          <p className="text-md font-medium text-ink">{idea}</p>
          {why && <p className="text-base text-ink-muted">{why}</p>}
          {direction.moodboard.keywords.length > 0 && (
            <ul className="mt-1 flex flex-wrap gap-1.5" aria-label="Mood">
              {direction.moodboard.keywords.slice(0, 6).map((keyword) => (
                <li key={keyword}>
                  <Badge>{keyword}</Badge>
                </li>
              ))}
            </ul>
          )}
        </div>

        {notes.length > 0 && (
          <Disclosure className="group border-t border-line">
            <Heading className="m-0">
              <AriaButton
                slot="trigger"
                className={cn(
                  "flex w-full items-center justify-between gap-2 px-5 py-3 text-left text-sm font-medium text-ink-muted transition-colors data-hovered:text-ink",
                  focusRing,
                )}
              >
                How it&rsquo;s built
                <ChevronDown
                  aria-hidden
                  className="size-4 transition-transform group-data-expanded:rotate-180"
                />
              </AriaButton>
            </Heading>
            <DisclosurePanel>
              <dl className="flex flex-col gap-3 px-5 pb-4 text-base">
                {notes.map(([term, text]) => (
                  <div key={term} className="flex flex-col gap-0.5">
                    <dt className="text-sm text-ink-subtle">{term}</dt>
                    <dd className="text-ink">{text}</dd>
                  </div>
                ))}
              </dl>
            </DisclosurePanel>
          </Disclosure>
        )}

        <div className="border-t border-line px-5 py-4">{action}</div>
      </article>
    </Card>
  );
}
