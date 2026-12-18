// @vitest-environment node
import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { renderTile, type ExportTile } from "./render";

describe("a product on an AI image", () => {
  it("casts a soft shadow in its own shape, not a box", { timeout: 30_000 }, async () => {
    const photo = await sharp({
      create: { width: 400, height: 500, channels: 3, background: "#ffffff" },
    })
      .png()
      .toBuffer();
    // A red circle on a clear square, standing in for a cut-out product.
    const product = await sharp(
      Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><circle cx="100" cy="100" r="100" fill="#ff0000"/></svg>',
      ),
    )
      .png()
      .toBuffer();
    const files: Record<string, Uint8Array> = { photo, product };
    const tile: ExportTile = {
      id: "t1",
      sequence: 1,
      postType: "static",
      isPinned: false,
      language: "en",
      headline: null,
      backgroundHex: "#FFFFFF",
      aiImageKey: "photo",
      productKey: "product",
      logoPlacement: { position: "bottom-right", sizePercent: 18, variant: "primary" },
    };

    const png = await renderTile(
      tile,
      { width: 400, height: 500 },
      { logos: {}, load: async (key) => files[key] ?? null, headlineFont: null },
    );
    const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({
      resolveWithObject: true,
    });
    const red = (x: number, y: number) => data[(y * info.width + x) * info.channels]!;
    const green = (x: number, y: number) => data[(y * info.width + x) * info.channels + 1]!;

    // The product is 220px wide with its foot at 80% of the height.
    expect([red(200, 290), green(200, 290)]).toEqual([255, 0]);
    // The corner of its square is clear: the photo shows through, barely shaded.
    expect(green(95, 185)).toBeGreaterThan(235);
    // Just under its foot there is shadow.
    expect(green(200, 406)).toBeLessThan(220);
  });

  it("isn't placed again on a finished picture, and neither is the headline", async () => {
    const photo = await sharp({
      create: { width: 400, height: 500, channels: 3, background: "#ffffff" },
    })
      .png()
      .toBuffer();
    const read: string[] = [];
    const png = await renderTile(
      {
        id: "t2",
        sequence: 2,
        postType: "static",
        isPinned: false,
        language: "en",
        headline: "Already in the picture",
        backgroundHex: "#000000",
        aiImageKey: "photo",
        aiImageComplete: true,
        productKey: "product",
        logoPlacement: { position: "bottom-right", sizePercent: 18, variant: "primary" },
      },
      { width: 400, height: 500 },
      {
        logos: {},
        load: async (key) => {
          read.push(key);
          return key === "photo" ? photo : null;
        },
        headlineFont: null,
      },
    );
    const { channels } = await sharp(png).stats();
    // The picture comes through untouched: no words, no product, no fade.
    expect(channels.slice(0, 3).map((channel) => channel.min)).toEqual([255, 255, 255]);
    expect(read).toEqual(["photo"]);
  });

  it("writes Gujarati words onto a finished picture that has none", async () => {
    const photo = await sharp({
      create: { width: 400, height: 533, channels: 3, background: "#ffffff" },
    })
      .png()
      .toBuffer();
    const png = await renderTile(
      {
        id: "t3",
        sequence: 3,
        postType: "static",
        isPinned: false,
        language: "gu",
        headline: "ઠંડીમાં સુગંધ",
        supportingText: "આજે જ",
        backgroundHex: "#FFFFFF",
        aiImageKey: "photo",
        aiImageComplete: true,
        aiImageNeedsText: true,
        productKey: "product",
        logoPlacement: { position: "bottom-right", sizePercent: 18, variant: "primary" },
      },
      { width: 400, height: 533 },
      { logos: {}, load: async (key) => (key === "photo" ? photo : null), headlineFont: null },
    );
    const top = await sharp(png).extract({ left: 0, top: 0, width: 400, height: 200 }).toBuffer();
    const { channels } = await sharp(top).stats();
    // A fade darkens the top and light words sit on it.
    expect(channels[0]!.min).toBeLessThan(150);
    expect(channels[0]!.max).toBe(255);
  });
});
