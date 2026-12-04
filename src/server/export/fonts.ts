import "server-only";

import { createHash } from "node:crypto";
import { access, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { inflateSync } from "node:zlib";
import sharp from "sharp";

import type { ContentLanguage } from "@/domain/constants";

/**
 * Fonts for exports, from the @fontsource packages (open licences). Text in exported images
 * is drawn by sharp (Pango and HarfBuzz), which shapes Gujarati and Hindi correctly, unlike
 * Satori: see docs/decisions/0001-export-rendering.md. English uses the app's Instrument Sans.
 */
const FONTSOURCE = join(process.cwd(), "node_modules", "@fontsource");

type FontFile = { family: string; weight: 400 | 700; path: string };

const file = (pkg: string, subset: string, weight: 400 | 700) =>
  join(FONTSOURCE, pkg, "files", `${pkg}-${subset}-${weight}-normal.woff`);

export const FONT_FILES: FontFile[] = [
  { family: "Instrument Sans", weight: 400, path: file("instrument-sans", "latin", 400) },
  { family: "Instrument Sans", weight: 700, path: file("instrument-sans", "latin", 700) },
  { family: "Noto Sans Gujarati", weight: 400, path: file("noto-sans-gujarati", "gujarati", 400) },
  { family: "Noto Sans Gujarati", weight: 700, path: file("noto-sans-gujarati", "gujarati", 700) },
  {
    family: "Noto Sans Devanagari",
    weight: 400,
    path: file("noto-sans-devanagari", "devanagari", 400),
  },
  {
    family: "Noto Sans Devanagari",
    weight: 700,
    path: file("noto-sans-devanagari", "devanagari", 700),
  },
];

/**
 * Pango font families for a post's language. English comes first so Latin letters and
 * numbers in any headline use Instrument Sans; the script font covers the rest.
 */
export function fontFamilies(language: ContentLanguage): string {
  if (language === "gu") return "Instrument Sans, Noto Sans Gujarati";
  if (language === "hi") return "Instrument Sans, Noto Sans Devanagari";
  return "Instrument Sans, Noto Sans Gujarati, Noto Sans Devanagari";
}

/**
 * WOFF 1.0 to a plain TrueType/OpenType file: each table is inflated and the table directory
 * rebuilt. The font loader inside sharp skips WOFF files, but reads TTF.
 */
export function woffToSfnt(woff: Uint8Array): Buffer {
  const data = Buffer.from(woff);
  if (data.readUInt32BE(0) !== 0x774f4646) throw new Error("Not a WOFF 1.0 file");
  const flavor = data.readUInt32BE(4);
  const numTables = data.readUInt16BE(12);
  const tables: { tag: number; checksum: number; body: Buffer }[] = [];
  for (let index = 0; index < numTables; index++) {
    const entry = 44 + index * 20;
    const offset = data.readUInt32BE(entry + 4);
    const compressed = data.readUInt32BE(entry + 8);
    const original = data.readUInt32BE(entry + 12);
    const raw = data.subarray(offset, offset + compressed);
    tables.push({
      tag: data.readUInt32BE(entry),
      checksum: data.readUInt32BE(entry + 16),
      body: compressed < original ? inflateSync(raw) : Buffer.from(raw),
    });
  }

  let searchRange = 1;
  let entrySelector = 0;
  while (searchRange * 2 <= numTables) {
    searchRange *= 2;
    entrySelector++;
  }
  const header = Buffer.alloc(12 + numTables * 16);
  header.writeUInt32BE(flavor, 0);
  header.writeUInt16BE(numTables, 4);
  header.writeUInt16BE(searchRange * 16, 6);
  header.writeUInt16BE(entrySelector, 8);
  header.writeUInt16BE(numTables * 16 - searchRange * 16, 10);

  let offset = header.length;
  const bodies: Buffer[] = [];
  tables.forEach((table, index) => {
    const entry = 12 + index * 16;
    header.writeUInt32BE(table.tag, entry);
    header.writeUInt32BE(table.checksum, entry + 4);
    header.writeUInt32BE(offset, entry + 8);
    header.writeUInt32BE(table.body.length, entry + 12);
    const padding = (4 - (table.body.length % 4)) % 4;
    bodies.push(table.body, Buffer.alloc(padding));
    offset += table.body.length + padding;
  });
  return Buffer.concat([header, ...bodies]);
}

/**
 * Where the TTF copies go. The font loader inside sharp silently skips a file whose path has
 * a space (seen on Windows, for example under C:\Users\First Last), so a folder without one
 * is chosen: the temp folder (the only writable place on Vercel), else the project's .data.
 */
export function fontFolder(candidates = [tmpdir(), join(process.cwd(), ".data")]): string {
  const base = candidates.find((folder) => !/\s/.test(folder)) ?? candidates[0]!;
  return join(base, "grid-studio-fonts");
}

/**
 * Writes a font file once. The name carries a hash of the contents, so a file is never
 * rewritten while sharp has it open (a hot reload in development would otherwise try, and
 * Windows refuses), and a new font version gets a new file. Writing to a temporary name
 * and renaming means sharp never sees a half-written file.
 */
async function writeOnce(folder: string, font: FontFile): Promise<string> {
  const ttf = woffToSfnt(await readFile(font.path));
  const hash = createHash("sha256").update(ttf).digest("hex").slice(0, 12);
  const target = join(folder, `${font.family.replaceAll(" ", "-")}-${font.weight}-${hash}.ttf`);
  try {
    await access(target);
  } catch {
    const partial = `${target}.${process.pid}.part`;
    await writeFile(partial, ttf);
    await rename(partial, target).catch(async (error: unknown) => {
      await rm(partial, { force: true });
      // Another process may have written the same file first; that one is just as good.
      await access(target).catch(() => {
        throw error;
      });
    });
  }
  return target;
}

/**
 * A fingerprint of a word drawn in a font, to check the font is really used. Widths alone
 * can match by chance, so the pixels are compared. libvips caches identical calls, so the
 * caller passes text that differs in markup only, to get a fresh drawing each time.
 */
async function textPrint(font: string, text: string): Promise<string> {
  const { data, info } = await sharp({ text: { text, font, dpi: 72 } })
    .raw()
    .toBuffer({ resolveWithObject: true });
  return `${info.width}x${info.height}:${createHash("sha256").update(data).digest("hex")}`;
}

// Kept on globalThis so hot reloads in development reuse the fonts sharp already has.
const globalForFonts = globalThis as unknown as { exportFonts?: Promise<void> };

/**
 * Loads the export fonts into sharp once per server process: each TTF is written to
 * fontFolder() and registered by drawing one letter with it. If "Instrument Sans" draws the
 * same before and after, a warning is logged: exports would fall back to a system font.
 */
export function loadImageFonts(): Promise<void> {
  globalForFonts.exportFonts ??= (async () => {
    const folder = fontFolder();
    await mkdir(folder, { recursive: true });
    // Before loading, the family resolves to a system font. Comparing with a family that
    // doesn't exist won't do: once our fonts are added, that falls back to one of them.
    const before = await textPrint("Instrument Sans Bold 40", "Recipes Rag");
    for (const font of FONT_FILES) {
      const fontfile = await writeOnce(folder, font);
      await sharp({ text: { text: "a", fontfile, font: `${font.family} 8` } })
        .png()
        .toBuffer();
    }
    const after = await textPrint("Instrument Sans Bold 40", "<span>Recipes Rag</span>");
    if (before === after) {
      console.warn(
        `[export] Instrument Sans didn't load from ${folder}, unless it's installed on this machine. Text may use a system font.`,
      );
    }
  })().catch((error: unknown) => {
    globalForFonts.exportFonts = undefined;
    throw error;
  });
  return globalForFonts.exportFonts;
}
