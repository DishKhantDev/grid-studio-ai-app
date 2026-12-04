"use client";

import { CircleAlert, CircleCheck, RotateCcw, Upload, X } from "lucide-react";
import { useState } from "react";
import { DropZone, FileTrigger, Text } from "react-aria-components";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Select, SelectItem } from "@/components/ui/select";
import { toast } from "@/components/ui/toast";
import { formatBytes } from "@/domain/assets";
import {
  ASSET_KIND_LABELS,
  ASSET_KINDS,
  LOGO_VARIANT_LABELS,
  LOGO_VARIANTS,
  type AssetKind,
  type LogoVariant,
} from "@/domain/constants";
import { UPLOAD_RULES } from "@/domain/uploads";
import { cn } from "@/lib/cn";

import { useAssetUploads, type UploadItem } from "../api";

const ACCEPT_HINT: Record<AssetKind, string> = {
  logo: "PNG, JPG, WebP or SVG, up to 20 MB. Transparent PNG or SVG works best.",
  product: "PNG, JPG or WebP, up to 20 MB. Use transparent PNGs for cut-outs.",
  prior_post: "PNG, JPG or WebP, up to 20 MB.",
  grid_screenshot: "PNG, JPG or WebP, up to 20 MB.",
  reference: "PNG, JPG or WebP, up to 20 MB.",
  guideline: "PDF, up to 50 MB.",
  font: "TTF, OTF or WOFF2, up to 10 MB.",
};

const EXTENSIONS: Record<string, string[]> = {
  "image/png": [".png"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/webp": [".webp"],
  "image/svg+xml": [".svg"],
  "application/pdf": [".pdf"],
  "font/ttf": [".ttf"],
  "font/otf": [".otf"],
  "font/woff2": [".woff2"],
};

export function acceptedTypes(kind: AssetKind): string[] {
  return UPLOAD_RULES[kind].mimeTypes.flatMap((type) => [type, ...(EXTENSIONS[type] ?? [])]);
}

type UploadPanelProps = { brandId: string; defaultKind: AssetKind; disabled?: boolean };

/** Drop files or pick them; choose what they are first so they're filed correctly. */
export function UploadPanel({ brandId, defaultKind, disabled }: UploadPanelProps) {
  const [kind, setKind] = useState<AssetKind>(defaultKind);
  const [logoVariant, setLogoVariant] = useState<LogoVariant>("primary");
  const [fontRights, setFontRights] = useState(false);
  const uploads = useAssetUploads(brandId);
  const needsFontRights = kind === "font" && !fontRights;

  function start(files: File[]) {
    if (files.length === 0) return;
    if (needsFontRights) {
      toast.error(
        "Confirm font rights first",
        "Tick the box to confirm the brand may use these fonts.",
      );
      return;
    }
    void uploads.upload(files, { kind, logoVariant, fontRightsConfirmed: kind === "font" });
  }

  return (
    <section
      aria-labelledby="upload-heading"
      className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-5"
    >
      <div className="flex flex-wrap items-end gap-4">
        <h2 id="upload-heading" className="sr-only">
          Upload assets
        </h2>
        <Select
          label="Upload as"
          selectedKey={kind}
          onSelectionChange={(key) => setKind(key as AssetKind)}
          className="w-52"
          isDisabled={disabled}
        >
          {ASSET_KINDS.map((value) => (
            <SelectItem key={value} id={value}>
              {ASSET_KIND_LABELS[value]}
            </SelectItem>
          ))}
        </Select>
        {kind === "logo" && (
          <Select
            label="Logo version"
            selectedKey={logoVariant}
            onSelectionChange={(key) => setLogoVariant(key as LogoVariant)}
            className="w-64"
            isDisabled={disabled}
          >
            {LOGO_VARIANTS.map((value) => (
              <SelectItem key={value} id={value}>
                {LOGO_VARIANT_LABELS[value]}
              </SelectItem>
            ))}
          </Select>
        )}
      </div>

      {kind === "font" && (
        <Checkbox isSelected={fontRights} onChange={setFontRights} isDisabled={disabled}>
          The brand has the right to use these fonts in its posts.
        </Checkbox>
      )}

      <DropZone
        isDisabled={disabled || needsFontRights}
        getDropOperation={(types) =>
          acceptedTypes(kind).some((type) => types.has(type)) ? "copy" : "cancel"
        }
        onDrop={async (event) => {
          const files = await Promise.all(
            event.items
              .filter((item) => item.kind === "file")
              .map((item) => (item as { getFile: () => Promise<File> }).getFile()),
          );
          start(files);
        }}
        className={cn(
          "flex flex-col items-center justify-center gap-3 rounded-md border border-dashed border-line-strong px-6 py-8 text-center transition-colors",
          "data-drop-target:border-brand data-drop-target:bg-brand-soft",
          "data-disabled:opacity-60 data-focus-visible:focus-ring",
        )}
      >
        <Upload className="size-5 text-ink-subtle" aria-hidden />
        <Text slot="label" className="text-base text-ink">
          Drop {ASSET_KIND_LABELS[kind].toLowerCase()} files here, or
        </Text>
        <FileTrigger
          allowsMultiple
          acceptedFileTypes={acceptedTypes(kind)}
          onSelect={(list) => start(list ? Array.from(list) : [])}
        >
          <Button size="sm" isDisabled={disabled || needsFontRights}>
            Choose files
          </Button>
        </FileTrigger>
        <p className="text-sm text-ink-subtle">{ACCEPT_HINT[kind]}</p>
      </DropZone>

      {uploads.items.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium text-ink-muted">Uploads</h3>
            {uploads.items.some((item) => item.state === "done") && (
              <Button size="sm" variant="ghost" onPress={uploads.clearFinished}>
                Clear finished
              </Button>
            )}
          </div>
          <ul
            className="flex flex-col divide-y divide-line rounded-md border border-line"
            aria-live="polite"
          >
            {uploads.items.map((item) => (
              <UploadRow
                key={item.id}
                item={item}
                onRetry={() => void uploads.retry(item.id)}
                onDismiss={() => uploads.dismiss(item.id)}
              />
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function UploadRow({
  item,
  onRetry,
  onDismiss,
}: {
  item: UploadItem;
  onRetry: () => void;
  onDismiss: () => void;
}) {
  const status =
    item.state === "uploading"
      ? `Uploading ${item.progress}%`
      : item.state === "processing"
        ? "Checking file and making a preview…"
        : item.state === "done"
          ? "Added"
          : (item.error ?? "Upload failed");

  return (
    <li className="flex items-center gap-3 px-3 py-2.5">
      <span className="shrink-0" aria-hidden>
        {item.state === "done" ? (
          <CircleCheck className="size-4 text-success" />
        ) : item.state === "error" ? (
          <CircleAlert className="size-4 text-danger" />
        ) : (
          <Upload className="size-4 text-ink-subtle" />
        )}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-baseline justify-between gap-3">
          <span className="truncate text-base text-ink" title={item.fileName}>
            {item.fileName}
          </span>
          <span className="shrink-0 text-sm text-ink-subtle">{formatBytes(item.size)}</span>
        </div>
        {item.state === "uploading" || item.state === "processing" ? (
          <ProgressBar
            aria-label={`${item.fileName}: ${status}`}
            value={item.state === "processing" ? undefined : item.progress}
            isIndeterminate={item.state === "processing"}
          />
        ) : null}
        <span className={cn("text-sm", item.state === "error" ? "text-danger" : "text-ink-subtle")}>
          {status}
        </span>
      </div>
      {item.state === "error" && (
        <Button size="sm" variant="ghost" onPress={onRetry}>
          <RotateCcw aria-hidden />
          Retry
        </Button>
      )}
      {(item.state === "error" || item.state === "done") && (
        <Button
          size="sm"
          variant="ghost"
          iconOnly
          aria-label={`Dismiss ${item.fileName}`}
          onPress={onDismiss}
        >
          <X aria-hidden />
        </Button>
      )}
    </li>
  );
}
