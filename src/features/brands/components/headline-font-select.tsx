"use client";

import { Select, SelectItem } from "@/components/ui/select";
import { isUsableAsset } from "@/domain/tile-layout";
import { useAssets } from "@/features/assets/api";

const DEFAULT_KEY = "default";

/**
 * Picks the font for headlines on posts: the app's default, or one of the brand's uploaded
 * fonts that can still be used (not outdated or "do not use").
 */
export function HeadlineFontSelect({
  brandId,
  value,
  onChange,
  errorMessage,
}: {
  brandId: string;
  value: string | null;
  onChange: (fontId: string | null) => void;
  errorMessage?: string;
}) {
  const assets = useAssets(brandId);
  const fonts = (assets.data ?? []).filter(
    (asset) => asset.kind === "font" && isUsableAsset(asset),
  );
  const selected = value && fonts.some((font) => font.id === value) ? value : DEFAULT_KEY;

  const description = assets.isPending
    ? "Loading the brand's fonts…"
    : assets.isError
      ? "The brand's fonts couldn't load. Other changes can still be saved."
      : fonts.length === 0
        ? "Upload a TTF, OTF or WOFF2 font on the Assets tab to use it here."
        : undefined;

  return (
    <Select
      label="Headline font"
      selectedKey={assets.isPending ? null : selected}
      placeholder="Loading…"
      onSelectionChange={(key) =>
        onChange(key === null || key === DEFAULT_KEY ? null : String(key))
      }
      isDisabled={assets.isPending || assets.isError}
      description={description}
      errorMessage={errorMessage}
      isInvalid={Boolean(errorMessage)}
      className="w-full max-w-sm"
    >
      <SelectItem id={DEFAULT_KEY} textValue="Instrument Sans (default)">
        Instrument Sans (default)
      </SelectItem>
      {fonts.map((font) => (
        <SelectItem key={font.id} id={font.id} textValue={font.name}>
          <span className="truncate">{font.name}</span>
        </SelectItem>
      ))}
    </Select>
  );
}
