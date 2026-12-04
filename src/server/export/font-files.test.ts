// @vitest-environment node
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { familyNames, FontFileError, fontWeight, readSfnt, renameFont, toSfnt } from "./font-files";
import { fontFolder } from "./fonts";

const files = join(process.cwd(), "node_modules", "@fontsource", "instrument-sans", "files");
const instrument = (weight: 400 | 700, format: "woff" | "woff2") =>
  readFile(join(files, `instrument-sans-latin-${weight}-normal.${format}`));

async function print(font: string, text: string) {
  const { data } = await sharp({ text: { text, font, dpi: 72 } })
    .raw()
    .toBuffer({ resolveWithObject: true });
  return createHash("sha256").update(data).digest("hex");
}

describe("font files", () => {
  it("unpacks WOFF2 and WOFF uploads into the same TrueType font", async () => {
    const fromWoff2 = await toSfnt(await instrument(700, "woff2"));
    const fromWoff = await toSfnt(await instrument(700, "woff"));
    for (const sfnt of [fromWoff2, fromWoff]) {
      expect(familyNames(sfnt)).toContain("Instrument Sans");
      expect(fontWeight(sfnt)).toBe(700);
    }
    expect(fontWeight(await toSfnt(await instrument(400, "woff2")))).toBe(400);
  });

  it("turns away files that aren't fonts, or are cut short", async () => {
    await expect(toSfnt(new Uint8Array(64))).rejects.toBeInstanceOf(FontFileError);
    await expect(toSfnt(new TextEncoder().encode("<svg></svg>"))).rejects.toThrow(
      "This font couldn't be read. It may be damaged.",
    );
    const sfnt = await toSfnt(await instrument(700, "woff2"));
    await expect(toSfnt(sfnt.subarray(0, sfnt.length / 2))).rejects.toBeInstanceOf(FontFileError);
  });

  it("renames a font and keeps every other table as it was", async () => {
    const sfnt = await toSfnt(await instrument(700, "woff2"));
    const renamed = renameFont(sfnt, "GridStudioBrandTest");
    expect(familyNames(renamed)).toEqual(["GridStudioBrandTest"]);
    expect(fontWeight(renamed)).toBe(700);
    const tags = (font: Uint8Array) => readSfnt(font).tables.map((table) => table.tag);
    expect(tags(renamed)).toEqual(tags(sfnt));
    expect(() => renameFont(sfnt, "Has spaces")).toThrow();
  });

  it("draws text in a renamed font once sharp has it", async () => {
    const family = `GridStudioBrandTest${Date.now()}`;
    const folder = fontFolder();
    await mkdir(folder, { recursive: true });
    const fontfile = join(folder, `${family}.ttf`);
    await writeFile(fontfile, renameFont(await toSfnt(await instrument(700, "woff2")), family));

    const before = await print(`${family} 40`, "Recipes Rag");
    await sharp({ text: { text: "a", fontfile, font: `${family} 8` } })
      .png()
      .toBuffer();
    const after = await print(`${family} 40`, "<span>Recipes Rag</span>");
    expect(after).not.toBe(before);
  });
});
