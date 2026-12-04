/** Pure helpers for drawing grid previews. The layout rules live in the domain, shared with export. */

import type { LogoPosition } from "@/domain/constants";

export { displayOrder, isDarkBackground, logoBand, luminance } from "@/domain/tile-layout";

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
