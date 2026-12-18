import { describe, expect, it } from "vitest";

import {
  exportCreateSchema,
  exportFileName,
  exportSummary,
  fileSlug,
  formatBytes,
  gridExportSize,
  postExportSize,
} from "./exports";

const base = {
  brandName: "Saanvi Organics",
  periodStart: "2026-12-01",
  format: "png" as const,
  versionNumber: 1,
  status: "approved" as const,
};

describe("file names", () => {
  it("follows the brief's pattern", () => {
    expect(exportFileName({ ...base, kind: "grid" })).toBe("saanvi-organics_2026-12_grid_v01.png");
    expect(exportFileName({ ...base, kind: "posts", format: "jpg" })).toBe(
      "saanvi-organics_2026-12_posts_v01.zip",
    );
    expect(exportFileName({ ...base, kind: "post", sequence: 7, format: "jpg" })).toBe(
      "saanvi-organics_2026-12_post07_v01.jpg",
    );
    expect(exportFileName({ ...base, kind: "pdf", versionNumber: 12 })).toBe(
      "saanvi-organics_2026-12_brief_v12.pdf",
    );
  });

  it("marks versions that aren't approved", () => {
    expect(exportFileName({ ...base, kind: "grid", status: "draft" })).toBe(
      "saanvi-organics_2026-12_grid_v01-draft.png",
    );
    expect(exportFileName({ ...base, kind: "grid", status: "in_review" })).toMatch(/-draft\.png$/);
  });

  it("keeps only safe characters in the brand part", () => {
    expect(fileSlug("Café & Co. — Ahmedabad")).toBe("cafe-co-ahmedabad");
    expect(fileSlug("કાવ્યા")).toBe("brand");
    expect(fileSlug("A".repeat(60))).toHaveLength(40);
  });
});

describe("sizes", () => {
  it("draws each post at its own target size", () => {
    expect(postExportSize("static")).toEqual({ width: 1080, height: 1440 });
    expect(postExportSize("carousel")).toEqual({ width: 1080, height: 1440 });
    expect(postExportSize("reel")).toEqual({ width: 1080, height: 1920 });
  });

  it("sizes the grid by rows of three with gaps", () => {
    expect(gridExportSize(12)).toEqual({ width: 3264, height: 5796 });
    expect(gridExportSize(10)).toEqual(gridExportSize(12));
    expect(gridExportSize(3)).toEqual({ width: 3264, height: 1440 });
  });

  it("describes the export before it is made", () => {
    const posts = [{ postType: "static" as const }, { postType: "reel" as const }];
    expect(exportSummary("grid", "png", posts)).toBe("3,264 × 1,440 px, PNG");
    expect(exportSummary("post", "jpg", [posts[1]!])).toBe("1,080 × 1,920 px, JPG");
    expect(exportSummary("posts", "png", posts)).toBe(
      "2 PNG files in a ZIP: 1,080 × 1,440 px for posts and carousel covers, 1,080 × 1,920 px for reels",
    );
    expect(formatBytes(2048)).toBe("2 KB");
    expect(formatBytes(3.5 * 1024 * 1024)).toBe("3.5 MB");
  });
});

describe("export request", () => {
  it("needs a post for a single-post export", () => {
    expect(exportCreateSchema.safeParse({ versionId: "v", kind: "post" }).success).toBe(false);
    expect(
      exportCreateSchema.parse({ versionId: "v", kind: "post", tileId: "t", format: "jpg" }),
    ).toMatchObject({ kind: "post", format: "jpg" });
    expect(exportCreateSchema.parse({ versionId: "v", kind: "pdf" }).format).toBe("png");
  });
});
