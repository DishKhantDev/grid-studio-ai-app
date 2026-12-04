import { Noto_Sans_Devanagari, Noto_Sans_Gujarati } from "next/font/google";

import type { ContentLanguage } from "@/domain/constants";

// Headlines on tiles can be in Gujarati or Hindi. The files are only downloaded
// when a tile actually shows those scripts.
const gujarati = Noto_Sans_Gujarati({
  subsets: ["gujarati"],
  weight: ["500", "700"],
  preload: false,
  variable: "--font-tile-gujarati",
});
const devanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["500", "700"],
  preload: false,
  variable: "--font-tile-devanagari",
});

/** Font class for text on a tile, by the post's language. English uses the app's sans. */
export function tileFontClass(language: ContentLanguage): string {
  if (language === "gu") return gujarati.className;
  if (language === "hi") return devanagari.className;
  return "font-sans";
}

/** Defines the script fonts' CSS variables, for use with brandHeadlineFamily. */
export const tileFontVariables = `${gujarati.variable} ${devanagari.variable}`;

/**
 * CSS font-family for a headline in the brand's own font. Letters the font doesn't have
 * (such as Gujarati or Hindi) fall back to the same fonts as exports use.
 */
export function brandHeadlineFamily(family: string, language: ContentLanguage): string {
  const script =
    language === "gu"
      ? "var(--font-tile-gujarati), "
      : language === "hi"
        ? "var(--font-tile-devanagari), "
        : "";
  return `"${family}", ${script}var(--font-sans)`;
}
