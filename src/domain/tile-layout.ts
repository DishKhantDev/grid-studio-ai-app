/**
 * Layout rules for drawing a post, shared by the on-screen mock and the server export,
 * so an exported file matches what the designer approved on screen.
 */
import type { AssetStatus, ContentLanguage, LogoPosition, LogoVariant } from "./constants";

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

/**
 * Gujarati is written by the app in a real font, not drawn by the image model, which gets
 * its letters and marks wrong too often.
 */
export function appWritesText(language: ContentLanguage): boolean {
  return language === "gu";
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

/**
 * A fade behind words or a logo on a photo. `height` is a share of the post's height; each
 * stop is [distance from the edge as a share of that height, opacity].
 */
export type Scrim = {
  tone: "dark" | "light";
  height: number;
  stops: readonly (readonly [number, number])[];
};

const TEXT_SCRIM: Scrim = {
  tone: "dark",
  height: 0.5,
  stops: [
    [0, 0.65],
    [0.55, 0.45],
    [1, 0],
  ],
};

/**
 * The fades a photo post needs so its headline and logo can be read. The headline is always
 * light on a dark fade, at the edge away from the logo. The logo gets a dark fade when it is
 * the reversed (light) version, and a light one otherwise.
 */
export function photoScrims(post: {
  hasHeadline: boolean;
  logo: { position: LogoPosition; reversed: boolean } | null;
}): { top: Scrim | null; bottom: Scrim | null } {
  const band = post.logo ? logoBand(post.logo.position) : null;
  const scrims: { top: Scrim | null; bottom: Scrim | null } = { top: null, bottom: null };
  if (post.logo && (band === "top" || band === "bottom")) {
    const tone = post.logo.reversed ? "dark" : "light";
    const opacity = post.logo.reversed ? 0.55 : 0.85;
    scrims[band] = {
      tone,
      height: 0.22,
      stops: [
        [0, opacity],
        [0.5, opacity * 0.75],
        [1, 0],
      ],
    };
  }
  if (post.hasHeadline) scrims[band === "top" ? "bottom" : "top"] = TEXT_SCRIM;
  return scrims;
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
  /** The second line under the headline; sizes are shares of the width. */
  support: { size: 0.04, lines: 2, gap: 0.02 },
  /** Logo distance from the edges. */
  logoInset: 0.05,
  /** Post-type markers in the top right corner (grid preview only). */
  marker: { inset: 0.04, size: 0.09, gap: 0.02 },
  /**
   * On a photo the product is smaller and stands on the scene: its foot is at `foot` of the
   * height, or higher when the headline is at the bottom. Shadows are shares of the width.
   */
  photo: {
    product: { width: 0.56, height: 0.44, foot: 0.8, footAboveText: 0.66 },
    shadows: [
      { y: 0.012, blur: 0.012, opacity: 0.5 },
      { y: 0.035, blur: 0.06, opacity: 0.35 },
    ],
  },
} as const;
