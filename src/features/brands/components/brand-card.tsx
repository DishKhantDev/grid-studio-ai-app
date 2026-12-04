import NextLink from "next/link";

import { Badge } from "@/components/ui/badge";
import type { BrandListItem } from "@/domain/brands";
import { CONTENT_LANGUAGE_LABELS } from "@/domain/constants";

const MAX_SWATCHES = 6;

export function BrandCard({ brand }: { brand: BrandListItem }) {
  const swatches = brand.colors.slice(0, MAX_SWATCHES);
  const hiddenSwatches = brand.colors.length - swatches.length;

  return (
    <NextLink
      href={`/brands/${brand.id}`}
      className="group flex flex-col overflow-hidden rounded-lg border border-line bg-surface transition-[border-color,box-shadow] outline-none hover:border-line-strong hover:shadow-raised focus-visible:focus-ring"
    >
      {/* Colour strip: the brand's palette at a glance. */}
      <div className="flex h-14" aria-hidden>
        {swatches.length > 0 ? (
          swatches.map((color, index) => (
            <span
              key={`${color.hex}-${index}`}
              className="flex-1"
              style={{ backgroundColor: color.hex }}
            />
          ))
        ) : (
          <span className="flex-1 bg-surface-muted" />
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <h3
              className="truncate text-md font-semibold text-ink group-hover:underline"
              title={brand.name}
            >
              {brand.name}
            </h3>
            <p className="truncate text-sm text-ink-muted">{brand.industry || brand.description}</p>
          </div>
          {brand.isSample && <Badge tone="info">Sample</Badge>}
        </div>
        <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-ink-subtle">
          <span>{brand.gridCount === 1 ? "1 grid" : `${brand.gridCount} grids`}</span>
          <span aria-hidden>·</span>
          <span>
            {brand.contentLanguages.map((code) => CONTENT_LANGUAGE_LABELS[code]).join(", ")}
          </span>
          {hiddenSwatches > 0 && (
            <span className="sr-only">{`${brand.colors.length} brand colours`}</span>
          )}
        </div>
      </div>
    </NextLink>
  );
}
