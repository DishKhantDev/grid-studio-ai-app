import { z } from "zod";

import {
  ASSET_KINDS,
  ASSET_STATUSES,
  LOGO_VARIANTS,
  type AssetKind,
  type AssetStatus,
  type LogoVariant,
} from "./constants";
import { UPLOAD_RULES } from "./uploads";

export type BrandAssetItem = {
  id: string;
  brandId: string;
  kind: AssetKind;
  name: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  status: AssetStatus;
  logoVariant: LogoVariant | null;
  productName: string | null;
  productCategory: string | null;
  productVariant: string | null;
  notes: string | null;
  tags: string[];
  /** Signed link to a small WebP preview; null for PDFs and fonts. */
  thumbnailUrl: string | null;
  /** Signed link to the original file. */
  fileUrl: string;
  createdAt: string;
};

/** Step 1 of an upload: ask for a place to send the file. */
export const uploadRequestSchema = z
  .object({
    kind: z.enum(ASSET_KINDS),
    fileName: z.string().trim().min(1).max(200),
    contentType: z.string().min(1).max(100),
    size: z.number().int().positive(),
  })
  .superRefine((value, ctx) => {
    const rule = UPLOAD_RULES[value.kind];
    if (!rule.mimeTypes.includes(value.contentType)) {
      ctx.addIssue({
        code: "custom",
        path: ["contentType"],
        message: "This file type isn't supported here.",
      });
    }
    if (value.size > rule.maxBytes) {
      ctx.addIssue({ code: "custom", path: ["size"], message: "This file is too large." });
    }
  });
export type UploadRequest = z.infer<typeof uploadRequestSchema>;

export type UploadTicket = { key: string; url: string; headers: Record<string, string> };

/** Step 3: the file is in storage; the server checks it and saves the asset. */
export const completeUploadSchema = z.object({
  key: z.string().min(1).max(400),
  kind: z.enum(ASSET_KINDS),
  fileName: z.string().trim().min(1).max(200),
  logoVariant: z.enum(LOGO_VARIANTS).nullable().optional(),
  /** Fonts only: the designer confirms the brand may use this font (R9). */
  fontRightsConfirmed: z.boolean().optional(),
});
export type CompleteUpload = z.infer<typeof completeUploadSchema>;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters.`)
    .transform((value) => (value === "" ? null : value))
    .nullable();

export const assetUpdateSchema = z
  .object({
    name: z.string().trim().min(1, "Enter a name.").max(120),
    status: z.enum(ASSET_STATUSES),
    logoVariant: z.enum(LOGO_VARIANTS).nullable(),
    productName: optionalText(120),
    productCategory: optionalText(80),
    productVariant: optionalText(80),
    notes: optionalText(600),
    tags: z
      .array(z.string().trim().min(1).max(40))
      .max(20, "Use 20 tags or fewer.")
      .transform((tags) => [...new Set(tags.map((tag) => tag.toLowerCase()))]),
  })
  .partial();
export type AssetUpdate = z.input<typeof assetUpdateSchema>;

/** "saanvi-turmeric_jar FINAL.png" → "Saanvi turmeric jar final" */
export function assetNameFromFile(fileName: string): string {
  const base = fileName
    .replace(/\.[^.]+$/, "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!base) return "Untitled";
  const lower = base.toLowerCase();
  return (lower.charAt(0).toUpperCase() + lower.slice(1)).slice(0, 120);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
