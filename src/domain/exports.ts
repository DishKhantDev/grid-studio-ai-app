import { z } from "zod";

import { GRID_COLUMNS, type PostType, type VersionStatus } from "./constants";

/**
 * Exports (Phase 4, brief section 8). Every export is made from a saved version, so the file
 * always matches something a designer can open again. Files are saved to storage and
 * downloaded through a signed link.
 */
export const EXPORT_KINDS = ["grid", "posts", "post", "pdf"] as const;
export type ExportKind = (typeof EXPORT_KINDS)[number];

export const IMAGE_FORMATS = ["png", "jpg"] as const;
export type ImageFormat = (typeof IMAGE_FORMATS)[number];
export const EXPORT_FORMATS = ["png", "jpg", "zip", "pdf"] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

export const EXPORT_KIND_LABELS: Record<ExportKind, string> = {
  grid: "Grid preview",
  posts: "All posts",
  post: "One post",
  pdf: "PDF brief",
};

export const IMAGE_FORMAT_LABELS: Record<ImageFormat, string> = { png: "PNG", jpg: "JPG" };

/** Instagram's upload width. Posts and reels are drawn at their own sizes, never cropped. */
export const EXPORT_WIDTH = 1080;
const POST_HEIGHT = 1440; // 3:4, shown whole in the profile grid
const REEL_HEIGHT = 1920; // 9:16
/** A profile-grid cell is the 3:4 crop Instagram shows on the profile (Q11). */
export const GRID_CELL = { width: EXPORT_WIDTH, height: 1440 };
/** White gap between grid cells, as on the profile. */
export const GRID_GAP = 12;

export type Size = { width: number; height: number };

/** Each post at its own target size: reels 9:16, posts and carousel covers 3:4. */
export function postExportSize(postType: PostType): Size {
  return { width: EXPORT_WIDTH, height: postType === "reel" ? REEL_HEIGHT : POST_HEIGHT };
}

export function gridExportSize(postCount: number, columns = GRID_COLUMNS): Size {
  const rows = Math.max(1, Math.ceil(postCount / columns));
  return {
    width: columns * GRID_CELL.width + (columns - 1) * GRID_GAP,
    height: rows * GRID_CELL.height + (rows - 1) * GRID_GAP,
  };
}

export function exportFormatOf(kind: ExportKind, format: ImageFormat): ExportFormat {
  if (kind === "pdf") return "pdf";
  if (kind === "posts") return "zip";
  return format;
}

/** "Saanvi Organics" → "saanvi-organics". Only safe file-name characters remain. */
export function fileSlug(name: string): string {
  const slug = name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/, "");
  return slug || "brand";
}

const pad = (value: number) => String(value).padStart(2, "0");

/** The part of a file name after "_v". Only the approved version is unmarked. */
export function versionTag(versionNumber: number, status: VersionStatus): string {
  return `v${pad(versionNumber)}${status === "approved" ? "" : "-draft"}`;
}

/**
 * Predictable names, as in the brief: brandname_2026-12_grid_v01.png. Drafts end in
 * "-draft"; single posts carry their publishing number.
 */
export function exportFileName(input: {
  brandName: string;
  /** YYYY-MM-DD */
  periodStart: string;
  kind: ExportKind;
  format: ImageFormat;
  versionNumber: number;
  status: VersionStatus;
  /** Publishing order of the post, for kind "post". */
  sequence?: number;
}): string {
  const part =
    input.kind === "grid"
      ? "grid"
      : input.kind === "posts"
        ? "posts"
        : input.kind === "post"
          ? `post${pad(input.sequence ?? 1)}`
          : "brief";
  const extension = exportFormatOf(input.kind, input.format);
  return `${fileSlug(input.brandName)}_${input.periodStart.slice(0, 7)}_${part}_${versionTag(
    input.versionNumber,
    input.status,
  )}.${extension}`;
}

const number = new Intl.NumberFormat("en-GB");
export const formatSize = (size: Size) =>
  `${number.format(size.width)} × ${number.format(size.height)} px`;

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** What the export dialog promises before anything is made: size and format. */
export function exportSummary(
  kind: ExportKind,
  format: ImageFormat,
  posts: { postType: PostType }[],
): string {
  const label = IMAGE_FORMAT_LABELS[format];
  if (kind === "pdf") return "A4 PDF: direction, grid preview and notes for each post";
  if (kind === "grid") return `${formatSize(gridExportSize(posts.length))}, ${label}`;
  if (kind === "post") {
    const post = posts[0];
    return post ? `${formatSize(postExportSize(post.postType))}, ${label}` : label;
  }
  const reels = posts.filter((post) => post.postType === "reel").length;
  const others = posts.length - reels;
  const sizes = [
    others > 0 && `${formatSize(postExportSize("static"))} for posts and carousel covers`,
    reels > 0 && `${formatSize(postExportSize("reel"))} for reels`,
  ].filter(Boolean);
  return `${posts.length} ${label} ${posts.length === 1 ? "file" : "files"} in a ZIP: ${sizes.join(", ")}`;
}

export const exportCreateSchema = z
  .object({
    versionId: z.string().min(1),
    kind: z.enum(EXPORT_KINDS),
    format: z.enum(IMAGE_FORMATS).default("png"),
    tileId: z.string().min(1).optional(),
  })
  .refine((value) => value.kind !== "post" || value.tileId, {
    message: "Choose a post to export.",
    path: ["tileId"],
  });
export type ExportCreateInput = z.input<typeof exportCreateSchema>;
export type ExportCreateValues = z.output<typeof exportCreateSchema>;

export type ExportItem = {
  id: string;
  versionId: string | null;
  versionNumber: number | null;
  versionName: string | null;
  kind: ExportKind;
  format: ExportFormat;
  fileName: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  createdByName: string | null;
  /** ISO timestamp */
  createdAt: string;
  /** Signed link that downloads the file under its file name. */
  downloadUrl: string;
};
