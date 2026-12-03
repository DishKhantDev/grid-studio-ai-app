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
  /** Short-lived URL for reading a private file. */
  getReadUrl(key: string): Promise<string>;
  put(input: { key: string; body: Uint8Array; contentType: string }): Promise<void>;
  delete(key: string): Promise<void>;
}

export const UPLOAD_URL_TTL_SECONDS = 10 * 60;
export const READ_URL_TTL_SECONDS = 60 * 60;
