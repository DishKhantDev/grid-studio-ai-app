import "server-only";

import { createGoogleGenerativeAI, type GoogleImageModelOptions } from "@ai-sdk/google";
import { generateImage } from "ai";
import sharp from "sharp";

import { assertWithinBudget, recordUsage } from "./budget";
import { aiFailure, type Caller } from "./gemini";
import { AI_MODELS, costMicroUsd } from "./pricing";

const IMAGE_TIMEOUT_MS = 110_000;
/** The output tokens Google counts for one 2K picture; anything above them is thinking. */
const IMAGE_TOKENS = 1_680;
/** Stored images are cut down to Instagram's width; the mock never shows more. */
const STORED_WIDTH = 1080;
/** Longest side of a picture sent to the model: enough to read a product's label. */
const REFERENCE_SIZE = 1536;

/** A stored picture made ready to send to the image model, keeping any transparency. */
export async function referenceImage(bytes: Uint8Array): Promise<Uint8Array> {
  const png = await sharp(bytes)
    .rotate()
    .resize({
      width: REFERENCE_SIZE,
      height: REFERENCE_SIZE,
      fit: "inside",
      withoutEnlargement: true,
    })
    .png()
    .toBuffer();
  return new Uint8Array(png);
}

type TileImageRequest = {
  apiKey: string;
  caller: Caller;
  prompt: string;
  /** Products, the brand's own pictures and a lettering sample, as the prompt describes them. */
  images: Uint8Array[];
  /** The post's own frame: 4:5 for posts and carousels, 9:16 for reels. */
  aspectRatio: "4:5" | "9:16";
};

/** One post image at 2K, recorded against the monthly budget. Returns WebP bytes. */
export async function generateTileImage({
  apiKey,
  caller,
  prompt,
  images,
  aspectRatio,
}: TileImageRequest): Promise<Uint8Array> {
  const google = createGoogleGenerativeAI({ apiKey });
  const model = AI_MODELS.image;
  const estimate = { inputTokens: 8_000, outputTokens: 2_000, images: 1 };
  await assertWithinBudget(costMicroUsd(model, estimate, new Date()));
  try {
    const result = await generateImage({
      model: google.image(model),
      prompt: images.length > 0 ? { text: prompt, images } : prompt,
      aspectRatio,
      n: 1,
      maxRetries: 1,
      abortSignal: AbortSignal.timeout(IMAGE_TIMEOUT_MS),
      providerOptions: {
        google: { imageConfig: { imageSize: "2K" } } satisfies GoogleImageModelOptions,
      },
    });
    await recordUsage({
      ...caller,
      feature: "tile_image",
      model,
      usage: {
        inputTokens: result.usage.inputTokens,
        outputTokens: Math.max(
          0,
          (result.usage.outputTokens ?? 0) - IMAGE_TOKENS * result.images.length,
        ),
        images: result.images.length,
      },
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
