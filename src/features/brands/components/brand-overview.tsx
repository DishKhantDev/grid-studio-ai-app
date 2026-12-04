"use client";

import { CircleAlert, ExternalLink, Upload } from "lucide-react";
import type { ReactNode } from "react";

import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import type { BrandDetail } from "@/domain/brands";
import { GridList } from "@/features/grids/components/grid-list";
import {
  COLOR_ROLE_LABELS,
  CONTENT_LANGUAGE_LABELS,
  LOGO_VARIANT_LABELS,
} from "@/domain/constants";

import { logoPositionLabel } from "./logo-position-picker";

/** Everything the brand profile holds, read-only. Editing happens on the edit page. */
export function BrandOverview({ brand }: { brand: BrandDetail }) {
  const details: [string, ReactNode][] = [
    ["Products and services", brand.productsAndServices],
    ["Target audience", brand.audience],
    ["Personality", brand.personality],
    ["Tone", brand.tone],
    ["Typography preferences", brand.typographyNotes],
    ["Previous campaign notes", brand.campaignNotes],
  ];

  return (
    <div className="flex flex-col gap-6">
      {!brand.hasPrimaryLogo && brand.status === "active" && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface px-4 py-3"
        >
          <p className="flex items-start gap-2.5 text-base text-ink">
            <CircleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            Upload a primary logo before planning a grid. Tiles place it exactly as uploaded.
          </p>
          <ButtonLink href={`/brands/${brand.id}/assets`} size="sm">
            <Upload aria-hidden />
            Upload logo
          </ButtonLink>
        </div>
      )}

      <section aria-labelledby="brand-grids" className="flex flex-col gap-3">
        <h2 id="brand-grids" className="text-lg font-semibold text-ink">
          Grids
        </h2>
        <GridList brandId={brand.id} limit={6} newGridHref={`/grids/new?brand=${brand.id}`} />
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Card>
          <CardHeader>
            <CardTitle>Identity</CardTitle>
          </CardHeader>
          <CardBody className="flex flex-col gap-5">
            <p className="text-md text-pretty text-ink">{brand.description}</p>
            <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
              {details.map(([label, value]) => (
                <div key={label} className="flex min-w-0 flex-col gap-1">
                  <dt className="text-sm font-medium text-ink-subtle">{label}</dt>
                  <dd className="text-base break-words whitespace-pre-line text-ink">
                    {value || <span className="text-ink-subtle">Not set</span>}
                  </dd>
                </div>
              ))}
              <div className="flex min-w-0 flex-col gap-1">
                <dt className="text-sm font-medium text-ink-subtle">Website</dt>
                <dd className="text-base text-ink">
                  {brand.website ? (
                    <a
                      href={brand.website}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex max-w-full items-center gap-1 rounded-xs break-all text-brand underline-offset-2 outline-none hover:underline focus-visible:focus-ring"
                    >
                      {brand.website.replace(/^https?:\/\//, "")}
                      <ExternalLink className="size-3.5 shrink-0" aria-hidden />
                      <span className="sr-only">(opens in a new tab)</span>
                    </a>
                  ) : (
                    <span className="text-ink-subtle">Not set</span>
                  )}
                </dd>
              </div>
              <div className="flex min-w-0 flex-col gap-1">
                <dt className="text-sm font-medium text-ink-subtle">Content languages</dt>
                <dd className="text-base text-ink">
                  {brand.contentLanguages.map((code) => CONTENT_LANGUAGE_LABELS[code]).join(", ")}
                </dd>
              </div>
            </dl>
            {brand.inspirationLinks && (
              <div className="flex flex-col gap-1">
                <h3 className="text-sm font-medium text-ink-subtle">Competitors and inspiration</h3>
                <p className="text-base break-words whitespace-pre-line text-ink">
                  {brand.inspirationLinks}
                </p>
              </div>
            )}
          </CardBody>
        </Card>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Colours</CardTitle>
            </CardHeader>
            <CardBody>
              <ul className="flex flex-col gap-3">
                {brand.colors.map((color) => (
                  <li key={color.id} className="flex items-center gap-3">
                    <span
                      aria-hidden
                      className="size-9 shrink-0 rounded-md border border-line"
                      style={{ backgroundColor: color.hex }}
                    />
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate text-base font-medium text-ink">
                        {color.name ?? COLOR_ROLE_LABELS[color.role]}
                      </span>
                      <span className="text-sm text-ink-subtle">
                        {COLOR_ROLE_LABELS[color.role]} ·{" "}
                        <span className="font-mono">{color.hex}</span>
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Logo on posts</CardTitle>
            </CardHeader>
            <CardBody>
              <dl className="flex flex-col gap-2 text-base">
                <Row label="Position" value={logoPositionLabel(brand.logoPlacement.position)} />
                <Row label="Size" value={`${brand.logoPlacement.sizePercent}% of post width`} />
                <Row label="Version" value={LOGO_VARIANT_LABELS[brand.logoPlacement.variant]} />
                <Row
                  label="Headline font"
                  value={brand.headlineFont?.name ?? "Instrument Sans (default)"}
                />
                <Row label="AI" value={brand.aiEnabled ? "On" : "Off for this brand"} />
              </dl>
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-ink-subtle">{label}</dt>
      <dd className="min-w-0 text-right break-words text-ink">{value}</dd>
    </div>
  );
}
