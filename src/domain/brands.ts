import { z } from "zod";

import {
  COLOR_ROLES,
  CONTENT_LANGUAGES,
  LOGO_POSITIONS,
  LOGO_VARIANTS,
  type ColorRole,
  type ContentLanguage,
  type LogoPlacement,
} from "./constants";

export type BrandListItem = {
  id: string;
  name: string;
  industry: string;
  description: string;
  instagramHandle: string | null;
  contentLanguages: ContentLanguage[];
  isSample: boolean;
  colors: { hex: string; role: ColorRole; name: string | null }[];
  gridCount: number;
  /** ISO timestamp */
  updatedAt: string;
};

export type BrandColor = { id: string; role: ColorRole; name: string | null; hex: string };

export type BrandDetail = {
  id: string;
  name: string;
  industry: string;
  description: string;
  productsAndServices: string | null;
  audience: string | null;
  personality: string | null;
  tone: string | null;
  website: string | null;
  instagramHandle: string | null;
  typographyNotes: string | null;
  inspirationLinks: string | null;
  campaignNotes: string | null;
  contentLanguages: ContentLanguage[];
  logoPlacement: LogoPlacement;
  /**
   * Uploaded font for headlines; null means the default font (Q21). Posts draw it at the
   * file's own weight.
   */
  headlineFont: { id: string; name: string; weight: number } | null;
  aiEnabled: boolean;
  isSample: boolean;
  status: "active" | "archived";
  colors: BrandColor[];
  assetCount: number;
  gridCount: number;
  /** A brand needs a primary logo before it can be used for a grid. */
  hasPrimaryLogo: boolean;
  createdAt: string;
  updatedAt: string;
};

// ── Input rules, shared by the form and the API ────────────────────────────────

const LIMITS = { short: 80, medium: 300, long: 1200 } as const;

/** Trims text; empty input becomes null so optional fields are stored as "not set". */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters.`)
    .transform((value) => (value === "" ? null : value))
    .nullable()
    .optional()
    .transform((value) => value ?? null);

const requiredText = (max: number, message: string) =>
  z.string().trim().min(1, message).max(max, `Keep this under ${max} characters.`);

export const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#?[0-9a-fA-F]{6}$/, "Use a 6-digit hex code, like #1E4A38.")
  .transform((value) => `#${value.replace("#", "").toUpperCase()}`);

export const brandColorInputSchema = z.object({
  role: z.enum(COLOR_ROLES),
  name: optionalText(40),
  hex: hexColorSchema,
});
export type BrandColorInput = z.input<typeof brandColorInputSchema>;

const websiteSchema = z
  .string()
  .trim()
  .transform((value) => {
    if (value === "") return null;
    return /^https?:\/\//i.test(value) ? value : `https://${value}`;
  })
  .pipe(z.url({ message: "Enter a full web address, like brand.com." }).nullable())
  .nullable()
  .optional()
  .transform((value) => value ?? null);

const instagramSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/^@/, ""))
  .refine((value) => value === "" || /^[A-Za-z0-9._]{1,30}$/.test(value), {
    message: "Use letters, numbers, dots and underscores (up to 30).",
  })
  .transform((value) => (value === "" ? null : `@${value}`))
  .nullable()
  .optional()
  .transform((value) => value ?? null);

export const logoPlacementSchema = z.object({
  sizePercent: z.number().int().min(5, "Use at least 5%.").max(40, "Use at most 40%."),
  position: z.enum(LOGO_POSITIONS),
  variant: z.enum(LOGO_VARIANTS),
});

export const brandInputSchema = z
  .object({
    name: requiredText(LIMITS.short, "Enter the brand name."),
    // Optional: the description usually says it. Stored as "" when not given.
    industry: z
      .string()
      .trim()
      .max(LIMITS.short, `Keep this under ${LIMITS.short} characters.`)
      .optional()
      .transform((value) => value ?? ""),
    description: requiredText(LIMITS.medium, "Add a short description."),
    productsAndServices: optionalText(LIMITS.long),
    audience: optionalText(LIMITS.long),
    personality: optionalText(LIMITS.medium),
    tone: optionalText(LIMITS.medium),
    website: websiteSchema,
    instagramHandle: instagramSchema,
    typographyNotes: optionalText(LIMITS.medium),
    inspirationLinks: optionalText(LIMITS.long),
    campaignNotes: optionalText(LIMITS.long),
    contentLanguages: z
      .array(z.enum(CONTENT_LANGUAGES))
      .min(1, "Choose at least one language.")
      .transform((list) => [...new Set(list)]),
    logoPlacement: logoPlacementSchema,
    /** An uploaded font asset of this brand, or null for the default font. */
    headlineFontId: z
      .string()
      .min(1)
      .max(64)
      .nullable()
      .optional()
      .transform((value) => value ?? null),
    aiEnabled: z.boolean(),
    colors: z.array(brandColorInputSchema).max(30, "Use 30 colours or fewer."),
  })
  .superRefine((brand, ctx) => {
    for (const role of ["primary", "secondary"] as const) {
      if (!brand.colors.some((color) => color.role === role)) {
        ctx.addIssue({
          code: "custom",
          path: ["colors"],
          message: `Add a ${role} colour.`,
        });
      }
    }
  });

export type BrandInput = z.input<typeof brandInputSchema>;
export type BrandValues = z.output<typeof brandInputSchema>;
