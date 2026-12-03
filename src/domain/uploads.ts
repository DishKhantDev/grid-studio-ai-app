import type { AssetKind } from "./constants";

const MB = 1024 * 1024;

/** Allowed upload types and size limits (Q20, R9). */
export const UPLOAD_RULES: Record<AssetKind, { mimeTypes: readonly string[]; maxBytes: number }> = {
  logo: {
    mimeTypes: ["image/png", "image/jpeg", "image/webp", "image/svg+xml"],
    maxBytes: 20 * MB,
  },
  product: { mimeTypes: ["image/png", "image/jpeg", "image/webp"], maxBytes: 20 * MB },
  prior_post: { mimeTypes: ["image/png", "image/jpeg", "image/webp"], maxBytes: 20 * MB },
  grid_screenshot: { mimeTypes: ["image/png", "image/jpeg", "image/webp"], maxBytes: 20 * MB },
  reference: { mimeTypes: ["image/png", "image/jpeg", "image/webp"], maxBytes: 20 * MB },
  guideline: { mimeTypes: ["application/pdf"], maxBytes: 50 * MB },
  font: { mimeTypes: ["font/ttf", "font/otf", "font/woff2"], maxBytes: 10 * MB },
};

export function checkUpload(
  kind: AssetKind,
  file: { type: string; size: number },
): { ok: true } | { ok: false; reason: string } {
  const rule = UPLOAD_RULES[kind];
  if (!rule.mimeTypes.includes(file.type)) {
    return { ok: false, reason: "This file type isn't supported here." };
  }
  if (file.size > rule.maxBytes) {
    return { ok: false, reason: `Files must be ${Math.round(rule.maxBytes / MB)} MB or smaller.` };
  }
  return { ok: true };
}
