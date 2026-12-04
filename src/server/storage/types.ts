export type UploadTarget = {
  /** The browser sends the file here with an HTTP PUT. */
  url: string;
  headers: Record<string, string>;
  key: string;
  expiresAt: Date;
};

/**
 * Where uploaded files live. Files go straight from the browser to storage with a
 * short-lived signed URL, so large files never pass through our server functions.
 */
export interface StorageService {
  createUploadTarget(input: { key: string; contentType: string }): Promise<UploadTarget>;
  /** Short-lived URL for reading a private file. Stays the same within a time window. */
  getReadUrl(key: string): Promise<string>;
  /** Short-lived URL that downloads a private file under the given file name. */
  getDownloadUrl(key: string, fileName: string): Promise<string>;
  /** Reads a stored file, for example to check its contents or make a thumbnail. */
  read(key: string): Promise<Uint8Array>;
  put(input: { key: string; body: Uint8Array; contentType: string }): Promise<void>;
  delete(key: string): Promise<void>;
}

export const UPLOAD_URL_TTL_SECONDS = 10 * 60;
/** Download links are made when asked for, so they only need to last a short while. */
export const DOWNLOAD_URL_TTL_SECONDS = 15 * 60;

/** A file name that is safe in a Content-Disposition header. */
export function safeFileName(fileName: string): string {
  return fileName.replace(/[^\w.-]+/g, "-").slice(0, 120) || "download";
}

/**
 * Read links are signed for whole time windows, so the same file gets the same URL for a
 * while and browsers can cache images instead of downloading them again on every refetch.
 * A link is always valid for at least two windows (one hour).
 */
export const READ_URL_WINDOW_SECONDS = 30 * 60;

export function readWindow(now = Date.now()) {
  const windowMs = READ_URL_WINDOW_SECONDS * 1000;
  const start = Math.floor(now / windowMs) * windowMs;
  return { signedAt: new Date(start), expiresAt: start + 3 * windowMs };
}
