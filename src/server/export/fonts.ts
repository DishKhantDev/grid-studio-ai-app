import "server-only";

import { createHash } from "node:crypto";
import { access, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";

import type { ContentLanguage } from "@/domain/constants";

import { fontWeight, renameFont, toSfnt, woffToSfnt } from "./font-files";

/**
 * Fonts for exports, from the @fontsource packages (open licences). Text in exported images
 * is drawn by sharp (Pango and HarfBuzz), which shapes Gujarati and Hindi correctly, unlike
 * Satori: see docs/decisions/0001-export-rendering.md. English uses the app's Instrument Sans.
 */
const FONTSOURCE = join(process.cwd(), "node_modules", "@fontsource");

/** A bundled font: `pkg` and `name` locate it under node_modules/@fontsource. */
type FontFile = { family: string; weight: 400 | 700; pkg: string; name: string; path: string };

const file = (pkg: string, subset: string, weight: 400 | 700) => {
  const name = `${pkg}-${subset}-${weight}-normal.woff`;
  return { pkg, name, path: join(FONTSOURCE, pkg, "files", name) };
};

export const FONT_FILES: FontFile[] = [
  { family: "Instrument Sans", weight: 400, ...file("instrument-sans", "latin", 400) },
  { family: "Instrument Sans", weight: 700, ...file("instrument-sans", "latin", 700) },
  { family: "Noto Sans Gujarati", weight: 400, ...file("noto-sans-gujarati", "gujarati", 400) },
  { family: "Noto Sans Gujarati", weight: 700, ...file("noto-sans-gujarati", "gujarati", 700) },
  {
    family: "Noto Sans Devanagari",
    weight: 400,
    ...file("noto-sans-devanagari", "devanagari", 400),
  },
  {
    family: "Noto Sans Devanagari",
    weight: 700,
    ...file("noto-sans-devanagari", "devanagari", 700),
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

/** A brand's headline font as sharp knows it: its own family name and the file's weight. */
export type HeadlineFont = { family: string; weight: number };

/** Family name for a brand font: unique per uploaded file, letters and digits only. */
export function brandFontFamily(assetId: string): string {
  return `GridStudioBrand${assetId.replace(/[^A-Za-z0-9]/g, "").slice(0, 33)}`;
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
async function writeOnce(folder: string, name: string, ttf: Buffer): Promise<string> {
  const hash = createHash("sha256").update(ttf).digest("hex").slice(0, 12);
  const target = join(folder, `${name}-${hash}.ttf`);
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

/** Makes a font file known to sharp by drawing one letter with it. */
async function register(fontfile: string, family: string): Promise<void> {
  await sharp({ text: { text: "a", fontfile, font: `${family} 8` } })
    .png()
    .toBuffer();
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

/** Registers a font and reports whether drawing with its family changed as a result. */
async function registerAndCheck(fontfile: string, family: string): Promise<boolean> {
  const before = await textPrint(`${family} 40`, "Recipes Rag");
  await register(fontfile, family);
  const after = await textPrint(`${family} 40`, "<span>Recipes Rag</span>");
  return before !== after;
}

// Kept on globalThis so hot reloads in development reuse the fonts sharp already has.
const globalForFonts = globalThis as unknown as {
  exportFonts?: Promise<void>;
  brandFonts?: Map<string, Promise<HeadlineFont | null>>;
};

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
      // Spelled out in full, so the build sees the read stays inside @fontsource; a path
      // from a variable would make it copy the whole project into the server bundle.
      const ttf = woffToSfnt(
        await readFile(
          join(process.cwd(), "node_modules", "@fontsource", font.pkg, "files", font.name),
        ),
      );
      await register(
        await writeOnce(folder, `${font.family.replaceAll(" ", "-")}-${font.weight}`, ttf),
        font.family,
      );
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

/**
 * Loads a brand's uploaded font for headlines, once per server process. The file is unpacked
 * to TrueType if needed and renamed to a family of its own. Returns null when the font can't
 * be used, so the export still works in the default font; the reason is logged.
 */
export function loadBrandFont(
  asset: { id: string; storageKey: string },
  read: (key: string) => Promise<Uint8Array | null>,
): Promise<HeadlineFont | null> {
  const fonts = (globalForFonts.brandFonts ??= new Map<string, Promise<HeadlineFont | null>>());
  let pending = fonts.get(asset.id);
  if (!pending) {
    pending = (async () => {
      await loadImageFonts();
      const bytes = await read(asset.storageKey);
      if (!bytes) return null;
      const family = brandFontFamily(asset.id);
      const sfnt = await toSfnt(bytes);
      const fontfile = await writeOnce(fontFolder(), family, renameFont(sfnt, family));
      if (!(await registerAndCheck(fontfile, family))) {
        console.warn(`[export] the brand font ${asset.id} didn't load; headlines use the default.`);
      }
      return { family, weight: fontWeight(sfnt) };
    })().catch((error: unknown) => {
      console.error(`[export] the brand font ${asset.id} couldn't be used`, error);
      return null;
    });
    // A failed read may be temporary, so only fonts that loaded are kept.
    void pending.then((font) => {
      if (!font) fonts.delete(asset.id);
    });
    fonts.set(asset.id, pending);
  }
  return pending;
}
