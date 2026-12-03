import { describe, expect, it } from "vitest";

import { checkUpload, UPLOAD_RULES } from "./uploads";

const MB = 1024 * 1024;

describe("checkUpload", () => {
  it("accepts an allowed type within the size limit", () => {
    expect(checkUpload("product", { type: "image/png", size: 2 * MB })).toEqual({ ok: true });
    expect(checkUpload("guideline", { type: "application/pdf", size: 49 * MB })).toEqual({
      ok: true,
    });
  });

  it("allows SVG only for logos", () => {
    expect(checkUpload("logo", { type: "image/svg+xml", size: 1000 }).ok).toBe(true);
    expect(checkUpload("product", { type: "image/svg+xml", size: 1000 }).ok).toBe(false);
  });

  it("rejects an unsupported type with a plain message", () => {
    expect(checkUpload("font", { type: "application/zip", size: 1000 })).toEqual({
      ok: false,
      reason: "This file type isn't supported here.",
    });
  });

  it("rejects files over the limit and names the limit", () => {
    const result = checkUpload("product", {
      type: "image/jpeg",
      size: UPLOAD_RULES.product.maxBytes + 1,
    });
    expect(result).toEqual({ ok: false, reason: "Files must be 20 MB or smaller." });
  });

  it("accepts a file exactly at the limit", () => {
    expect(checkUpload("font", { type: "font/woff2", size: UPLOAD_RULES.font.maxBytes }).ok).toBe(
      true,
    );
  });
});
