"use client";

import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { BrandAssetItem } from "@/domain/assets";
import type { GridDetail } from "@/domain/grids";
import { cn } from "@/lib/cn";

import { SourceBadge } from "./direction-card";

type Analysis = NonNullable<GridDetail["brandAnalysis"]>;

/** What was understood about the brand before the directions were drafted. Collapsed by default. */
export function BrandAnalysisCard({
  analysis,
  assets,
}: {
  analysis: Analysis;
  assets: Map<string, BrandAssetItem>;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const featured = analysis.featuredProducts
    .map((item) => ({ ...item, asset: assets.get(item.assetId) }))
    .filter((item) => item.asset);

  return (
    <Card>
      <div className="flex flex-wrap items-center gap-3 px-5 py-4">
        <h2 className="text-md font-semibold text-ink">Brand analysis</h2>
        <SourceBadge source={analysis.source} />
        <Button
          variant="ghost"
          size="sm"
          className="ml-auto"
          aria-expanded={open}
          aria-controls={panelId}
          onPress={() => setOpen((value) => !value)}
        >
          {open ? "Hide" : "Show"}
          <ChevronDown className={cn("transition-transform", open && "rotate-180")} aria-hidden />
        </Button>
      </div>
      {open && (
        <div id={panelId} className="grid gap-5 border-t border-line px-5 py-4 md:grid-cols-2">
          <Block title="Identity">{analysis.identitySummary}</Block>
          <Block title="Audience">{analysis.audienceSummary}</Block>
          <Block title="Visual identity">{analysis.visualIdentity}</Block>
          {featured.length > 0 && (
            <Block title="Products to feature">
              <ul className="flex flex-col gap-1">
                {featured.map((item) => (
                  <li key={item.assetId}>
                    <span className="text-ink">{item.asset!.productName || item.asset!.name}</span>
                    <span className="text-ink-muted"> · {item.reason}</span>
                  </li>
                ))}
              </ul>
            </Block>
          )}
          {analysis.recurringPatterns.length > 0 && (
            <ListBlock title="Patterns in recent posts" items={analysis.recurringPatterns} />
          )}
          {analysis.watchOuts.length > 0 && (
            <ListBlock title="Watch out for" items={analysis.watchOuts} />
          )}
        </div>
      )}
    </Card>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-1">
      <h3 className="text-sm text-ink-subtle">{title}</h3>
      <div className="text-base text-ink">{children}</div>
    </section>
  );
}

function ListBlock({ title, items }: { title: string; items: string[] }) {
  return (
    <Block title={title}>
      <ul className="list-disc space-y-1 pl-5">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </Block>
  );
}
