import type { ColorRole, ContentLanguage } from "./constants";

export type BrandListItem = {
  id: string;
  name: string;
  industry: string;
  instagramHandle: string | null;
  contentLanguages: ContentLanguage[];
  isSample: boolean;
  colors: { hex: string; role: ColorRole; name: string | null }[];
  gridCount: number;
  /** ISO timestamp */
  updatedAt: string;
};
