"use client";

import { FileText, Type } from "lucide-react";
import { Button as AriaButton } from "react-aria-components";

import { Badge } from "@/components/ui/badge";
import { focusRing } from "@/components/ui/utils";
import type { BrandAssetItem } from "@/domain/assets";
import {
  ASSET_KIND_LABELS,
  ASSET_STATUS_LABELS,
  type AssetStatus,
  type LogoVariant,
} from "@/domain/constants";
import { cn } from "@/lib/cn";

/** Short labels for the card badge; the full labels are in the edit dialog. */
const LOGO_VARIANT_BADGES: Record<LogoVariant, string> = {
  primary: "Primary logo",
  reversed: "Reversed logo",
  icon: "Icon logo",
  horizontal: "Horizontal logo",
  stacked: "Stacked logo",
};

const STATUS_TONE: Record<AssetStatus, "success" | "neutral" | "warning" | "danger"> = {
  preferred: "success",
  active: "neutral",
  outdated: "warning",
  do_not_use: "danger",
};

/** Checkerboard so transparent logos and cut-outs are visible against the card. */
export const transparencyGrid =
  "bg-[conic-gradient(var(--color-surface-muted)_25%,var(--color-surface)_0_50%,var(--color-surface-muted)_0_75%,var(--color-surface)_0)] bg-size-[16px_16px]";

export function AssetPreview({ asset, className }: { asset: BrandAssetItem; className?: string }) {
  if (asset.thumbnailUrl) {
    return (
      <div
        className={cn(
          "flex items-center justify-center overflow-hidden",
          transparencyGrid,
          className,
        )}
      >
        {/* Thumbnails are signed links to private storage, so next/image can't optimise them. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={asset.thumbnailUrl}
          alt=""
          loading="lazy"
          decoding="async"
          className="max-h-full max-w-full object-contain"
        />
      </div>
    );
  }
  const Icon = asset.kind === "font" ? Type : FileText;
  return (
    <div
      className={cn("flex items-center justify-center bg-surface-muted text-ink-subtle", className)}
    >
      <Icon className="size-8" aria-hidden />
    </div>
  );
}

export function AssetStatusBadge({ status }: { status: AssetStatus }) {
  return <Badge tone={STATUS_TONE[status]}>{ASSET_STATUS_LABELS[status]}</Badge>;
}

export function AssetCard({ asset, onOpen }: { asset: BrandAssetItem; onOpen: () => void }) {
  const dimmed = asset.status === "do_not_use" || asset.status === "outdated";
  const details = [
    asset.kind === "product" && asset.productName
      ? asset.productName
      : ASSET_KIND_LABELS[asset.kind],
    asset.width && asset.height
      ? `${asset.width}×${asset.height}`
      : asset.mimeType.split("/")[1]?.toUpperCase(),
  ].filter(Boolean);

  return (
    <AriaButton
      onPress={onOpen}
      // The name comes from the visible text, so people using voice control can say what they see.
      className={cn(
        "group flex w-full flex-col overflow-hidden rounded-lg border border-line bg-surface text-left transition-[border-color,box-shadow]",
        "data-hovered:border-line-strong data-hovered:shadow-raised",
        focusRing,
      )}
    >
      <AssetPreview
        asset={asset}
        className={cn("aspect-square w-full p-3", dimmed && "opacity-50")}
      />
      <div className="flex flex-col gap-1.5 border-t border-line p-3">
        <span className="truncate text-base font-medium text-ink" title={asset.name}>
          {asset.name}
        </span>
        <span className="truncate text-sm text-ink-subtle">{details.join(" · ")}</span>
        <div className="flex flex-wrap gap-1">
          {asset.status !== "active" ? (
            <AssetStatusBadge status={asset.status} />
          ) : (
            <span className="sr-only">{ASSET_STATUS_LABELS.active}</span>
          )}
          {asset.kind === "logo" && asset.logoVariant && (
            <Badge tone="brand">{LOGO_VARIANT_BADGES[asset.logoVariant]}</Badge>
          )}
        </div>
      </div>
    </AriaButton>
  );
}
