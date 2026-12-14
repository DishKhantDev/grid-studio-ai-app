/** Pure helpers for drawing grid previews. The layout rules live in the domain, shared with export. */

import type { LogoPosition } from "@/domain/constants";
import { TILE_LAYOUT, type Scrim } from "@/domain/tile-layout";

export {
  displayOrder,
  isDarkBackground,
  logoBand,
  luminance,
  photoScrims,
} from "@/domain/tile-layout";

/** A scrim as a CSS gradient running away from its edge. */
export function scrimGradient(scrim: Scrim, edge: "top" | "bottom"): string {
  const rgb = scrim.tone === "dark" ? "0 0 0" : "255 255 255";
  const stops = scrim.stops.map(([at, opacity]) => `rgb(${rgb} / ${opacity}) ${at * 100}%`);
  return `linear-gradient(to ${edge === "top" ? "bottom" : "top"}, ${stops.join(", ")})`;
}

/** The product's shadows on a photo, following its cut-out shape. Sized against the post. */
export const PRODUCT_SHADOW = TILE_LAYOUT.photo.shadows
  .map(
    ({ y, blur, opacity }) =>
      `drop-shadow(0 ${y * 100}cqw ${blur * 100}cqw rgb(0 0 0 / ${opacity}))`,
  )
  .join(" ");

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
