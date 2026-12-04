import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

import { FONT_FILES, fontFamilies, fontFolder, woffToSfnt } from "./fonts";

describe("export fonts", () => {
  it("turns every bundled WOFF into a TrueType file with the same tables", async () => {
    for (const font of FONT_FILES) {
      const woff = await readFile(font.path);
      const sfnt = woffToSfnt(woff);
      expect(sfnt.readUInt32BE(0)).toBe(woff.readUInt32BE(4));
      expect(sfnt.readUInt16BE(4)).toBe(woff.readUInt16BE(12));
      // The uncompressed size recorded in the WOFF header is the TTF's size.
      expect(sfnt.length).toBe(woff.readUInt32BE(16));
    }
  });

  it("refuses files that aren't WOFF", () => {
    expect(() => woffToSfnt(new Uint8Array(64))).toThrow("Not a WOFF 1.0 file");
  });

  it("puts English first, then the post's script", () => {
    expect(fontFamilies("gu")).toBe("Instrument Sans, Noto Sans Gujarati");
    expect(fontFamilies("hi")).toBe("Instrument Sans, Noto Sans Devanagari");
  });

  it("keeps font copies out of folders with spaces, which sharp skips", () => {
    expect(fontFolder(["/tmp", "/app/.data"])).toMatch(/tmp[\\/]grid-studio-fonts$/);
    const chosen = fontFolder(["C:/Users/First Last/Temp", "F:/app/.data"]);
    expect(chosen).toMatch(/app[\\/]\.data[\\/]grid-studio-fonts$/);
    expect(chosen).not.toMatch(/\s/);
  });
});
