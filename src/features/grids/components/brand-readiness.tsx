"use client";

import { CircleAlert, CircleCheck, Info, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { ButtonLink } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { BrandAssetItem } from "@/domain/assets";
import type { BrandDetail } from "@/domain/brands";
import { cn } from "@/lib/cn";

type Tone = "ok" | "warning" | "blocked" | "info";

const ICONS: Record<Tone, { icon: LucideIcon; className: string; label: string }> = {
  ok: { icon: CircleCheck, className: "text-success", label: "Ready" },
  warning: { icon: CircleAlert, className: "text-warning", label: "Check" },
  blocked: { icon: CircleAlert, className: "text-danger", label: "Needed" },
  info: { icon: Info, className: "text-ink-subtle", label: "Note" },
};

function Row({
  tone,
  title,
  detail,
  action,
}: {
  tone: Tone;
  title: string;
  detail?: string;
  action?: ReactNode;
}) {
  const { icon: Icon, className, label } = ICONS[tone];
  return (
    <li className="flex flex-wrap items-start gap-3 py-3">
      <Icon className={cn("mt-0.5 size-4 shrink-0", className)} aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-base text-ink">
          <span className="sr-only">{label}: </span>
          {title}
        </span>
        {detail && <span className="text-sm text-ink-subtle">{detail}</span>}
      </div>
      {action}
    </li>
  );
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** What the brand has, and whether it's enough to plan a grid. Only a primary logo is required. */
export function BrandReadiness({
  brand,
  assets,
  providerConfigured,
}: {
  brand: BrandDetail;
  assets: BrandAssetItem[] | undefined;
  providerConfigured: boolean | undefined;
}) {
  if (!assets) {
    return (
      <div
        className="flex flex-col gap-3 py-3"
        role="status"
        aria-label="Checking the brand's assets"
      >
        <Skeleton className="h-5 w-2/3" />
        <Skeleton className="h-5 w-1/2" />
      </div>
    );
  }

  const usable = assets.filter(
    (asset) => asset.status === "preferred" || asset.status === "active",
  );
  const products = usable.filter((asset) => asset.kind === "product").length;
  const history = usable.filter(
    (asset) => asset.kind === "prior_post" || asset.kind === "grid_screenshot",
  ).length;
  const assetsHref = `/brands/${brand.id}/assets`;

  return (
    <ul className="flex flex-col divide-y divide-line" aria-label="Brand readiness">
      {brand.hasPrimaryLogo ? (
        <Row tone="ok" title="Primary logo uploaded" />
      ) : (
        <Row
          tone="blocked"
          title="No primary logo"
          detail="Every tile shows the logo, so upload it before planning."
          action={
            <ButtonLink href={assetsHref} size="sm" variant="secondary">
              Upload logo
            </ButtonLink>
          }
        />
      )}
      {products > 0 ? (
        <Row tone="ok" title={plural(products, "product image", "product images")} />
      ) : (
        <Row
          tone="warning"
          title="No product images"
          detail="Tiles will be led by text and colour until products are added."
          action={
            <ButtonLink href={assetsHref} size="sm" variant="ghost">
              Add products
            </ButtonLink>
          }
        />
      )}
      <Row
        tone={history > 0 ? "ok" : "info"}
        title={
          history > 0
            ? plural(history, "prior post or grid", "prior posts and grids")
            : "No prior posts"
        }
        detail={
          history > 0 ? undefined : "Optional. They help the plan avoid repeating recent posts."
        }
      />
      {!brand.aiEnabled ? (
        <Row
          tone="info"
          title="AI is off for this brand"
          detail="Directions and plans come from templates."
        />
      ) : providerConfigured === false ? (
        <Row
          tone="info"
          title="AI isn't set up"
          detail="Directions and plans come from templates."
        />
      ) : null}
    </ul>
  );
}
