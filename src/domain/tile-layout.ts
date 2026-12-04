/**
 * Layout rules for drawing a post, shared by the on-screen mock and the server export,
 * so an exported file matches what the designer approved on screen.
 */
import type { AssetStatus, LogoPosition, LogoVariant } from "./constants";

/**
 * Profile order: pinned posts first, then the newest post at the top left.
 * Publishing sequence 1 is the oldest, so it ends up last.
 */
export function displayOrder<T extends { sequence: number; isPinned: boolean }>(tiles: T[]): T[] {
  const newestFirst = [...tiles].sort((a, b) => b.sequence - a.sequence);
  return [
    ...newestFirst.filter((tile) => tile.isPinned),
    ...newestFirst.filter((tile) => !tile.isPinned),
  ];
}

/** Relative luminance (WCAG) of a #RRGGBB colour, from 0 (black) to 1 (white). */
export function luminance(hex: string): number {
  const channel = (start: number) => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** Whether text on this background should be light. Picks the side with more contrast. */
export function isDarkBackground(hex: string | undefined): boolean {
  if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return false;
  const l = luminance(hex);
  // Contrast with white (1.05 / (l + 0.05)) beats contrast with black ((l + 0.05) / 0.05).
  return 1.05 / (l + 0.05) > (l + 0.05) / 0.05;
}

/** Whether the logo sits in the top or bottom band, so text can avoid it. */
export function logoBand(position: LogoPosition): "top" | "middle" | "bottom" {
  return position.startsWith("top") ? "top" : position.startsWith("bottom") ? "bottom" : "middle";
}

type LogoAsset = {
  kind: string;
  status: AssetStatus;
  logoVariant: LogoVariant | null;
};

/** The preferred (or else any usable) logo for each version the brand has uploaded. */
export function pickLogos<T extends LogoAsset>(assets: T[]): Partial<Record<LogoVariant, T>> {
  const logos: Partial<Record<LogoVariant, T>> = {};
  const usable = assets
    .filter((asset) => asset.kind === "logo" && isUsableAsset(asset))
    .sort((a, b) => Number(b.status === "preferred") - Number(a.status === "preferred"));
  for (const asset of usable) {
    if (asset.logoVariant && !logos[asset.logoVariant]) logos[asset.logoVariant] = asset;
  }
  return logos;
}

/** Assets that may appear on new posts. Outdated and "do not use" files are left out. */
export function isUsableAsset(asset: { status: AssetStatus }): boolean {
  return asset.status === "preferred" || asset.status === "active";
}

/**
 * The brand's chosen headline font, if it is still a usable font asset. Otherwise posts use
 * the default font, so marking a font "do not use" takes it off posts straight away.
 */
export function headlineFontAsset<T extends { id: string; kind: string; status: AssetStatus }>(
  assets: T[],
  headlineFontId: string | null,
): T | null {
  if (!headlineFontId) return null;
  return (
    assets.find(
      (asset) => asset.id === headlineFontId && asset.kind === "font" && isUsableAsset(asset),
    ) ?? null
  );
}

/**
 * The logo file for a post. The chosen version is used as is, except that the primary logo
 * switches to the reversed one on dark backgrounds when the brand has it.
 */
export function logoFor<T>(
  logos: Partial<Record<LogoVariant, T>>,
  variant: LogoVariant,
  dark: boolean,
): T | null {
  const chosen = logos[variant] ?? logos.primary ?? null;
  if (dark && (variant === "primary" || !logos[variant])) return logos.reversed ?? chosen;
  return chosen;
}

/** Where things sit on a post, as fractions of its width (x) or height (y). */
export const TILE_LAYOUT = {
  /** Content box inset on every side. */
  inset: 0.08,
  /** Space between headline and product, as a share of the width. */
  gap: 0.04,
  /** Headline size as a share of the width: larger when there is no product. */
  headline: { textLed: 0.1, withProduct: 0.07 },
  headlineLines: 3,
  lineHeight: 1.25,
  /** Logo distance from the edges. */
  logoInset: 0.05,
  /** Post-type markers in the top right corner (grid preview only). */
  marker: { inset: 0.04, size: 0.09, gap: 0.02 },
} as const;
