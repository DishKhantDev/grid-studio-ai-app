import "server-only";

import { env } from "@/env";

import { createLocalStorage } from "./local";
import { createR2Storage } from "./r2";
import type { StorageService } from "./types";

function createStorage(): StorageService {
  if (env.STORAGE_DRIVER === "local") {
    if (env.NODE_ENV === "production") {
      throw new Error("STORAGE_DRIVER=local is for development only. Configure R2.");
    }
    return createLocalStorage(env.BETTER_AUTH_SECRET);
  }

  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET } = env;
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET) {
    throw new Error(
      "STORAGE_DRIVER=r2 needs R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY and R2_BUCKET.",
    );
  }
  return createR2Storage({
    accountId: R2_ACCOUNT_ID,
    accessKeyId: R2_ACCESS_KEY_ID,
    secretAccessKey: R2_SECRET_ACCESS_KEY,
    bucket: R2_BUCKET,
  });
}

let instance: StorageService | undefined;

export function getStorage(): StorageService {
  instance ??= createStorage();
  return instance;
}

export { buildAssetKey } from "./keys";
export type { StorageService, UploadTarget } from "./types";
