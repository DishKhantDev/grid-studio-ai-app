import "server-only";

import sharp, { type OverlayOptions, type Sharp } from "sharp";

import type { ContentLanguage, LogoPlacement, LogoVariant, PostType } from "@/domain/constants";
import {
  displayOrder,
  isDarkBackground,
  logoBand,
  logoFor,
  photoScrims,
  TILE_LAYOUT as L,
  type Scrim,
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
  supportingText?: string | null;
  backgroundHex: string | null;
  aiImageKey: string | null;
  /** The AI image already shows the product and words, so only the logo goes on top. */
  aiImageComplete?: boolean;
  /** The AI image has the product but no words, so they are written here (Gujarati). */
  aiImageNeedsText?: boolean;
  /** Mostly one solid colour, so words go straight on it without a fade. */
  colourBlock?: boolean;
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
    /** Overrides the headline weight, for the second line. */
    weight?: number;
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
  const weight = brand?.weight ?? options.weight ?? 700;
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
 * Text in at most `lines` lines, like the on-screen clamp: longer text loses words from the
 * end and gets an ellipsis.
 */
async function drawHeadline(
  headline: string,
  options: Parameters<typeof drawText>[1],
  lines: number = L.headlineLines,
): Promise<TextImage> {
  const maxHeight = Math.ceil(options.fontSize * L.lineHeight * (lines + 0.5));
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

/**
 * The headline in the brand's typeface on white, shown to the image model so the lettering it
 * draws matches the brand.
 */
export async function letteringSample(
  headline: string,
  language: ContentLanguage,
  headlineFont: HeadlineFont,
): Promise<Uint8Array> {
  await loadImageFonts();
  const text = await drawText(headline, {
    fontSize: 96,
    width: 1_000,
    color: INK,
    centred: true,
    language,
    headlineFont,
  });
  const png = await sharp(text.data)
    .flatten({ background: "#FFFFFF" })
    .extend({ top: 64, bottom: 64, left: 64, right: 64, background: "#FFFFFF" })
    .png()
    .toBuffer();
  return new Uint8Array(png);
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

/** A scrim as a picture: a gradient across the post, running away from its edge. */
function scrimLayer(scrim: Scrim, edge: "top" | "bottom", W: number, H: number): OverlayOptions {
  const height = Math.round(H * scrim.height);
  const colour = scrim.tone === "dark" ? "#000000" : "#FFFFFF";
  const stops = scrim.stops
    .map(
      ([at, opacity]) => `<stop offset="${at}" stop-color="${colour}" stop-opacity="${opacity}"/>`,
    )
    .join("");
  const [from, to] = edge === "top" ? [0, 1] : [1, 0];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${height}"><linearGradient id="g" x1="0" x2="0" y1="${from}" y2="${to}">${stops}</linearGradient><rect width="${W}" height="${height}" fill="url(#g)"/></svg>`;
  return { input: Buffer.from(svg), left: 0, top: edge === "top" ? 0 : H - height };
}

/** The product's shadows, made from its own cut-out shape, placed to sit under it. */
async function shadowLayers(
  image: TextImage,
  at: { left: number; top: number },
  W: number,
): Promise<OverlayOptions[]> {
  return Promise.all(
    L.photo.shadows.map(async ({ y, blur, opacity }) => {
      // CSS blur radius is about two standard deviations; sharp takes the deviation.
      const sigma = Math.max(0.3, (W * blur) / 2);
      const pad = Math.ceil(sigma * 3);
      const clear = { r: 0, g: 0, b: 0, alpha: 0 };
      const { data, info } = await sharp(image.data)
        .ensureAlpha()
        .extend({ top: pad, bottom: pad, left: pad, right: pad, background: clear })
        .raw()
        .toBuffer({ resolveWithObject: true });
      // Black in the product's own shape, as see-through as the shadow should be.
      for (let i = 0; i < data.length; i += 4) {
        data.fill(0, i, i + 3);
        data[i + 3] = Math.round(data[i + 3]! * opacity);
      }
      const input = await sharp(data, {
        raw: { width: info.width, height: info.height, channels: 4 },
      })
        .blur(sigma)
        .png()
        .toBuffer();
      return { input, left: at.left - pad, top: Math.round(at.top - pad + W * y) };
    }),
  );
}

/**
 * Draws one post at the given size, following the same layout as the on-screen mock:
 * background colour or AI image, headline, product, logo. A finished AI image already holds the
 * headline and product, so only the logo goes on it. On an older background-only AI image the
 * product stands on the scene and fades keep the words and logo readable. Markers for pinned posts, reels and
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
  const layers: OverlayOptions[] = [];
  let photo = false;

  if (tile.aiImageKey) {
    const bytes = await context.load(tile.aiImageKey);
    if (bytes) {
      try {
        layers.push({
          input: await sharp(bytes).resize({ width: W, height: H, fit: "cover" }).png().toBuffer(),
          left: 0,
          top: 0,
        });
        photo = true;
      } catch (error) {
        console.error("[export] an AI image couldn't be read", error);
      }
    }
  }

  const complete = photo && Boolean(tile.aiImageComplete);
  const wordsInPicture = complete && !tile.aiImageNeedsText;
  const flat = complete && !wordsInPicture && Boolean(tile.colourBlock);
  const headline = wordsInPicture ? "" : (tile.headline?.trim() ?? "");
  const second = wordsInPicture ? "" : (tile.supportingText?.trim() ?? "");

  // Words and logo on a photo sit on fades, so they are light whatever the post's colour is.
  const dark = photo || isDarkBackground(background);
  const ink = dark ? INK_INVERSE : INK;
  const wordsInk = flat ? (isDarkBackground(background) ? INK_INVERSE : INK) : ink;
  const logo = logoFor(context.logos, tile.logoPlacement.variant, dark);
  const logoBytes = logo ? await context.load(logo.storageKey) : null;
  const scrims = photo
    ? photoScrims({
        hasHeadline: !flat && Boolean(headline || second),
        logo: logoBytes
          ? { position: tile.logoPlacement.position, reversed: logo === context.logos.reversed }
          : null,
      })
    : null;
  for (const edge of ["top", "bottom"] as const) {
    const scrim = scrims?.[edge];
    if (scrim) layers.push(scrimLayer(scrim, edge, W, H));
  }

  // Content box: inset on every side; the gap is a share of the width, as in CSS cqw.
  const box = {
    left: W * L.inset,
    top: H * L.inset,
    width: W * (1 - 2 * L.inset),
    height: H * (1 - 2 * L.inset),
  };
  const gap = W * L.gap;
  const product = tile.productKey && !complete ? await context.load(tile.productKey) : null;
  const textLed = complete ? flat : !tile.productKey;
  const centred = textLed && (!photo || flat);
  const textAtBottom = logoBand(tile.logoPlacement.position) === "top";

  const textOptions = {
    width: Math.round(box.width),
    color: wordsInk,
    centred,
    language: tile.language,
    headlineFont: context.headlineFont,
  };
  const lines: TextImage[] = [];
  if (headline) {
    const size = textLed ? L.headline.textLed : L.headline.withProduct;
    lines.push(await drawHeadline(headline, { ...textOptions, fontSize: Math.round(W * size) }));
  }
  if (second) {
    const fontSize = Math.round(W * L.support.size);
    lines.push(
      await drawHeadline(second, { ...textOptions, fontSize, weight: 400 }, L.support.lines),
    );
  }
  const between = W * L.support.gap;
  const blockHeight =
    lines.reduce((sum, line) => sum + line.height, 0) + between * Math.max(0, lines.length - 1);
  const textHeight = Math.min(blockHeight, box.height);

  // Words sit in the middle only when there is nothing else; on a picture they keep to an edge.
  let lineTop =
    textLed && !photo
      ? box.top + (box.height - textHeight) / 2
      : textAtBottom
        ? box.top + box.height - textHeight
        : box.top;
  for (const line of lines) {
    const left = centred ? box.left + (box.width - line.width) / 2 : box.left;
    layers.push({ input: line.data, left: Math.round(left), top: Math.round(lineTop) });
    lineTop += line.height + between;
  }

  if (product && photo) {
    const spot = L.photo.product;
    const fitted = await fitImage(product, { width: W * spot.width, height: H * spot.height });
    if (fitted) {
      const foot = H * (textAtBottom ? spot.footAboveText : spot.foot);
      const at = {
        left: Math.round((W - fitted.width) / 2),
        top: Math.round(foot - fitted.height),
      };
      layers.push(...(await shadowLayers(fitted, at, W)), { input: fitted.data, ...at });
    }
  } else if (product) {
    const areaHeight = box.height - (lines.length > 0 ? textHeight + gap : 0);
    if (areaHeight > 0) {
      const fitted = await fitImage(product, { width: box.width, height: areaHeight });
      if (fitted) {
        const areaTop = lines.length > 0 && !textAtBottom ? box.top + textHeight + gap : box.top;
        layers.push({
          input: fitted.data,
          left: Math.round(box.left + (box.width - fitted.width) / 2),
          top: Math.round(areaTop + (areaHeight - fitted.height) / 2),
        });
      }
    }
  }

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
      const input = markerSvg(icon, iconSize, scrims?.top?.tone === "light" ? INK : ink);
      const at = { left: Math.round(right), top: Math.round(H * L.marker.inset) };
      // A finished picture has no fade at the top, so its markers carry a shadow instead.
      if (complete) {
        const image = { data: input, width: iconSize, height: iconSize };
        layers.push(...(await shadowLayers(image, at, W)));
      }
      layers.push({ input, ...at });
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

/** One post at its own target size (3:4, or 9:16 for reels), not cut from the grid. */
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
