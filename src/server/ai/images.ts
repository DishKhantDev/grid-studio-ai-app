import "server-only";

import { createGoogleGenerativeAI, type GoogleImageModelOptions } from "@ai-sdk/google";
import { generateImage } from "ai";
import sharp from "sharp";

import { assertWithinBudget, recordUsage } from "./budget";
import { aiFailure, type Caller } from "./gemini";
import { AI_MODELS, costMicroUsd } from "./pricing";

const IMAGE_TIMEOUT_MS = 90_000;
/** Stored images are cut down to Instagram's width; the mock never shows more. */
const STORED_WIDTH = 1080;

type TileImageRequest = {
  apiKey: string;
  caller: Caller;
  prompt: string;
  /** The post's own frame: 4:5 for posts and carousels, 9:16 for reels. */
  aspectRatio: "4:5" | "9:16";
};

/** One background image at 1K, recorded against the monthly budget. Returns WebP bytes. */
export async function generateTileImage({
  apiKey,
  caller,
  prompt,
  aspectRatio,
}: TileImageRequest): Promise<Uint8Array> {
  const google = createGoogleGenerativeAI({ apiKey });
  const model = AI_MODELS.image;
  await assertWithinBudget(costMicroUsd(model, { inputTokens: 1_000, images: 1 }, new Date()));
  try {
    const result = await generateImage({
      model: google.image(model),
      prompt,
      aspectRatio,
      n: 1,
      maxRetries: 1,
      abortSignal: AbortSignal.timeout(IMAGE_TIMEOUT_MS),
      providerOptions: {
        google: { imageConfig: { imageSize: "1K" } } satisfies GoogleImageModelOptions,
      },
    });
    await recordUsage({
      ...caller,
      feature: "tile_image",
      model,
      usage: { inputTokens: result.usage.inputTokens, images: result.images.length },
    });
    const webp = await sharp(result.image.uint8Array)
      .resize({ width: STORED_WIDTH, withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer();
    return new Uint8Array(webp);
  } catch (caught) {
    throw aiFailure(caught, "tile_image");
  }
}
