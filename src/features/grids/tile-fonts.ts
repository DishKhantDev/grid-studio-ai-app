import { Noto_Sans_Devanagari, Noto_Sans_Gujarati } from "next/font/google";

import type { ContentLanguage } from "@/domain/constants";

// Headlines on tiles can be in Gujarati or Hindi. The files are only downloaded
// when a tile actually shows those scripts.
const gujarati = Noto_Sans_Gujarati({
  subsets: ["gujarati"],
  weight: ["500", "700"],
  preload: false,
});
const devanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["500", "700"],
  preload: false,
});

/** Font class for text on a tile, by the post's language. English uses the app's sans. */
export function tileFontClass(language: ContentLanguage): string {
  if (language === "gu") return gujarati.className;
  if (language === "hi") return devanagari.className;
  return "font-sans";
}
