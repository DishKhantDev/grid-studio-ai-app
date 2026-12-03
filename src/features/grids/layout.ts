/** Pure helpers for drawing grid previews. */

import type { LogoPosition } from "@/domain/constants";
import type { GridTile } from "@/domain/grids";

/**
 * Profile order: pinned posts first, then the newest post at the top left.
 * Publishing sequence 1 is the oldest, so it ends up last.
 */
export function displayOrder<T extends Pick<GridTile, "sequence" | "isPinned">>(tiles: T[]): T[] {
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

const ROW: Record<string, string> = {
  top: "top-[5%]",
  middle: "top-1/2 -translate-y-1/2",
  bottom: "bottom-[5%]",
};
const COLUMN: Record<string, string> = {
  left: "left-[5%]",
  center: "left-1/2 -translate-x-1/2",
  right: "right-[5%]",
};

/** Absolute-position classes for the brand's logo spot. "center" is the middle of the post. */
export function logoPositionClasses(position: LogoPosition): string {
  if (position === "center") return `${ROW.middle} ${COLUMN.center}`;
  const [row, column] = position.split("-") as [string, string];
  return `${ROW[row]} ${COLUMN[column]}`;
}

/** Whether the logo sits in the top or bottom band, so text can avoid it. */
export function logoBand(position: LogoPosition): "top" | "middle" | "bottom" {
  return position.startsWith("top") ? "top" : position.startsWith("bottom") ? "bottom" : "middle";
}
