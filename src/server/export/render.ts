import "server-only";

import sharp, { type OverlayOptions, type Sharp } from "sharp";

import type { ContentLanguage, LogoPlacement, LogoVariant, PostType } from "@/domain/constants";
import {
  displayOrder,
  isDarkBackground,
  logoBand,
  logoFor,
  TILE_LAYOUT as L,
} from "@/domain/tile-layout";
import {
  GRID_CELL,
  GRID_GAP,
  gridExportSize,
  postExportSize,
  type ImageFormat,
  type Size,
} from "@/domain/exports";
import { GRID_COLUMNS } from "@/domain/constants";

import { fontFamilies, loadImageFonts, type HeadlineFont } from "./fonts";
import { markerSvg, type Marker } from "./markers";

/** Ink colours of the design system, the same ones the on-screen mock uses. */
const INK = "#141815";
const INK_INVERSE = "#FFFFFF";

/** One post as the exporter needs it, taken from a version snapshot. */
export type ExportTile = {
  id: string;
  sequence: number;
  postType: PostType;
  isPinned: boolean;
  language: ContentLanguage;
  headline: string | null;
  backgroundHex: string | null;
  aiImageKey: string | null;
  /** Storage key of the first product image on the post, if any. */
  productKey: string | null;
  logoPlacement: LogoPlacement;
};

export type StoredImage = { storageKey: string; mimeType: string };

/** Reads a stored file; null when it is missing, so one broken file doesn't stop an export. */
export type ImageLoader = (key: string) => Promise<Uint8Array | null>;

type RenderContext = {
  logos: Partial<Record<LogoVariant, StoredImage>>;
  load: ImageLoader;
  /** The brand's own headline font; null means the default (Instrument Sans). */
  headlineFont: HeadlineFont | null;
};

const escapeMarkup = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

type TextImage = { data: Buffer; width: number; height: number };

async function drawText(
  text: string,
  options: {
    fontSize: number;
    width: number;
    color: string;
    centred: boolean;
    language: ContentLanguage;
    headlineFont: HeadlineFont | null;
  },
): Promise<TextImage> {
  const lineHeight = Math.round(options.fontSize * L.lineHeight * 1024);
  // A brand font is drawn at its own weight, as uploaded. Letters it doesn't have (such as
  // Gujarati or Hindi) come from the default fonts that follow it, at the nearest weight.
  const brand = options.headlineFont;
  const families = brand
    ? `${brand.family}, ${fontFamilies(options.language)}`
    : fontFamilies(options.language);
  const weight = brand?.weight ?? 700;
  const { data, info } = await sharp({
    text: {
      text: `<span foreground="${options.color}" line_height="${lineHeight}" font_weight="${weight}">${escapeMarkup(text)}</span>`,
      font: `${families} ${options.fontSize}`,
      width: options.width,
      align: options.centred ? "centre" : "left",
      wrap: "word-char",
      rgba: true,
      dpi: 72,
    },
  })
    .png()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

/**
 * The headline in at most three lines, like the on-screen clamp: longer text loses words
 * from the end and gets an ellipsis.
 */
async function drawHeadline(
  headline: string,
  options: Parameters<typeof drawText>[1],
): Promise<TextImage> {
  const maxHeight = Math.ceil(options.fontSize * L.lineHeight * (L.headlineLines + 0.5));
  const full = await drawText(headline, options);
  if (full.height <= maxHeight) return full;

  const words = headline.split(/\s+/);
  let low = 1;
  let high = words.length - 1;
  let best: TextImage | null = null;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    const attempt = await drawText(`${words.slice(0, middle).join(" ")}…`, options);
    if (attempt.height <= maxHeight) {
      best = attempt;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  return best ?? (await drawText(`${words[0]}…`, options));
}

/** Fits a stored image inside a box, keeping its proportions (never cropped or stretched). */
async function fitImage(
  bytes: Uint8Array,
  box: { width: number; height: number },
): Promise<TextImage | null> {
  try {
    // A high density makes SVG logos sharp at export size.
    const { data, info } = await sharp(bytes, { density: 300 })
      .resize({ width: Math.round(box.width), height: Math.round(box.height), fit: "inside" })
      .png()
      .toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height };
  } catch (error) {
    console.error("[export] an image couldn't be read", error);
    return null;
  }
}

/**
 * Draws one post at the given size, following the same layout as the on-screen mock:
 * background colour or AI image, headline, product, logo. Markers for pinned posts, reels and
 * carousels are only drawn on grid previews.
 */
export async function renderTile(
  tile: ExportTile,
  size: Size,
  context: RenderContext,
  { markers = false }: { markers?: boolean } = {},
): Promise<Buffer> {
  await loadImageFonts();
  const { width: W, height: H } = size;
  const background =
    tile.backgroundHex && /^#[0-9a-f]{6}$/i.test(tile.backgroundHex)
      ? tile.backgroundHex
      : "#FFFFFF";
  const dark = isDarkBackground(background);
  const ink = dark ? INK_INVERSE : INK;
  const layers: OverlayOptions[] = [];

  if (tile.aiImageKey) {
    const bytes = await context.load(tile.aiImageKey);
    if (bytes) {
      try {
        layers.push({
          input: await sharp(bytes).resize({ width: W, height: H, fit: "cover" }).png().toBuffer(),
          left: 0,
          top: 0,
        });
      } catch (error) {
        console.error("[export] an AI image couldn't be read", error);
      }
    }
  }

  // Content box: inset on every side; the gap is a share of the width, as in CSS cqw.
  const box = {
    left: W * L.inset,
    top: H * L.inset,
    width: W * (1 - 2 * L.inset),
    height: H * (1 - 2 * L.inset),
  };
  const gap = W * L.gap;
  const product = tile.productKey ? await context.load(tile.productKey) : null;
  const textLed = !tile.productKey;
  const textAtBottom = logoBand(tile.logoPlacement.position) === "top";

  const text = tile.headline?.trim()
    ? await drawHeadline(tile.headline.trim(), {
        fontSize: Math.round(W * (textLed ? L.headline.textLed : L.headline.withProduct)),
        width: Math.round(box.width),
        color: ink,
        centred: textLed,
        language: tile.language,
        headlineFont: context.headlineFont,
      })
    : null;
  const textHeight = text ? Math.min(text.height, box.height) : 0;

  if (text) {
    const top = textLed
      ? box.top + (box.height - textHeight) / 2
      : textAtBottom
        ? box.top + box.height - textHeight
        : box.top;
    const left = textLed ? box.left + (box.width - text.width) / 2 : box.left;
    layers.push({ input: text.data, left: Math.round(left), top: Math.round(top) });
  }

  if (product) {
    const areaHeight = box.height - (text ? textHeight + gap : 0);
    if (areaHeight > 0) {
      const fitted = await fitImage(product, { width: box.width, height: areaHeight });
      if (fitted) {
        const areaTop = text && !textAtBottom ? box.top + textHeight + gap : box.top;
        layers.push({
          input: fitted.data,
          left: Math.round(box.left + (box.width - fitted.width) / 2),
          top: Math.round(areaTop + (areaHeight - fitted.height) / 2),
        });
      }
    }
  }

  const logo = logoFor(context.logos, tile.logoPlacement.variant, dark);
  const logoBytes = logo ? await context.load(logo.storageKey) : null;
  if (logoBytes) {
    const logoWidth = (W * tile.logoPlacement.sizePercent) / 100;
    const fitted = await fitImage(logoBytes, { width: logoWidth, height: H });
    if (fitted) {
      const position = tile.logoPlacement.position;
      const [row, column] =
        position === "center" ? ["middle", "center"] : (position.split("-") as [string, string]);
      const top =
        row === "top"
          ? H * L.logoInset
          : row === "bottom"
            ? H - H * L.logoInset - fitted.height
            : (H - fitted.height) / 2;
      const left =
        column === "left"
          ? W * L.logoInset
          : column === "right"
            ? W - W * L.logoInset - fitted.width
            : (W - fitted.width) / 2;
      layers.push({ input: fitted.data, left: Math.round(left), top: Math.round(top) });
    }
  }

  if (markers) {
    const icons = [
      tile.isPinned && "pin",
      tile.postType === "reel" && "reel",
      tile.postType === "carousel" && "carousel",
    ].filter((marker): marker is Marker => Boolean(marker));
    const iconSize = Math.round(W * L.marker.size);
    let right = W - W * L.marker.inset;
    for (const icon of icons.reverse()) {
      right -= iconSize;
      layers.push({
        input: markerSvg(icon, iconSize, ink),
        left: Math.round(right),
        top: Math.round(H * L.marker.inset),
      });
      right -= W * L.marker.gap;
    }
  }

  return sharp({ create: { width: W, height: H, channels: 4, background } })
    .composite(layers.map((layer) => clampLayer(layer, W, H)))
    .png()
    .toBuffer();
}

/** sharp refuses overlays that start outside the canvas; rounding can push one a pixel out. */
function clampLayer(layer: OverlayOptions, width: number, height: number): OverlayOptions {
  return {
    ...layer,
    left: Math.max(0, Math.min(layer.left ?? 0, width - 1)),
    top: Math.max(0, Math.min(layer.top ?? 0, height - 1)),
  };
}

/** Writes an image in the chosen format. JPG gets a white background. */
function encode(image: Sharp, format: ImageFormat): Promise<Buffer> {
  return format === "jpg"
    ? image.flatten({ background: "#FFFFFF" }).jpeg({ quality: 90, mozjpeg: true }).toBuffer()
    : image.png({ compressionLevel: 8 }).toBuffer();
}

/** One post at its own target size (4:5, or 9:16 for reels), not cut from the grid. */
export async function renderPost(
  tile: ExportTile,
  context: RenderContext,
  format: ImageFormat,
): Promise<{ data: Buffer } & Size> {
  const size = postExportSize(tile.postType);
  return { data: await encode(sharp(await renderTile(tile, size, context)), format), ...size };
}

/** The whole profile grid in display order, each cell at the profile's 3:4 crop. */
export async function renderGrid(
  tiles: ExportTile[],
  context: RenderContext,
  format: ImageFormat,
): Promise<{ data: Buffer } & Size> {
  const size = gridExportSize(tiles.length);
  const ordered = displayOrder(tiles);
  const cells: OverlayOptions[] = [];
  // One at a time: drawing is CPU-bound, and this keeps memory flat for large grids.
  for (const [index, tile] of ordered.entries()) {
    const column = index % GRID_COLUMNS;
    const row = Math.floor(index / GRID_COLUMNS);
    cells.push({
      input: await renderTile(tile, GRID_CELL, context, { markers: true }),
      left: column * (GRID_CELL.width + GRID_GAP),
      top: row * (GRID_CELL.height + GRID_GAP),
    });
  }
  const grid = sharp({ create: { ...size, channels: 4, background: "#FFFFFF" } }).composite(cells);
  return { data: await encode(grid, format), ...size };
}
