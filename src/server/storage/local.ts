import { createHmac, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, resolve, sep } from "node:path";

import {
  DOWNLOAD_URL_TTL_SECONDS,
  readWindow,
  safeFileName,
  UPLOAD_URL_TTL_SECONDS,
  type StorageService,
} from "./types";

const ROOT = resolve(".data", "uploads");
const ROUTE = "/api/v1/dev-files";

/** Resolves a storage key inside the uploads folder, refusing anything that escapes it. */
export function localPath(key: string): string {
  const full = resolve(ROOT, key);
  if (!full.startsWith(ROOT + sep)) throw new Error("Invalid storage key");
  return full;
}

function sign(secret: string, method: "GET" | "PUT", key: string, expires: number): string {
  return createHmac("sha256", secret).update(`${method}\n${key}\n${expires}`).digest("hex");
}

export function verifyLocalSignature(
  secret: string,
  method: "GET" | "PUT",
  key: string,
  expires: number,
  signature: string,
): boolean {
  if (!Number.isFinite(expires) || expires < Date.now()) return false;
  const expected = Buffer.from(sign(secret, method, key, expires));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

function signedUrl(secret: string, method: "GET" | "PUT", key: string, expires: number) {
  const params = new URLSearchParams({
    key,
    expires: String(expires),
    signature: sign(secret, method, key, expires),
  });
  return { url: `${ROUTE}?${params}`, expires };
}

/** Development only: files in .data/uploads, served by a signed dev route. */
export function createLocalStorage(secret: string): StorageService {
  return {
    async createUploadTarget({ key, contentType }) {
      const expiresAt = Date.now() + UPLOAD_URL_TTL_SECONDS * 1000;
      const { url, expires } = signedUrl(secret, "PUT", key, expiresAt);
      return { url, key, headers: { "Content-Type": contentType }, expiresAt: new Date(expires) };
    },
    async getReadUrl(key) {
      return signedUrl(secret, "GET", key, readWindow().expiresAt).url;
    },
    async getDownloadUrl(key, fileName) {
      const { url } = signedUrl(secret, "GET", key, Date.now() + DOWNLOAD_URL_TTL_SECONDS * 1000);
      return `${url}&${new URLSearchParams({ download: safeFileName(fileName) })}`;
    },
    async read(key) {
      return new Uint8Array(await readLocalFile(key));
    },
    async put({ key, body }) {
      const path = localPath(key);
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, body);
    },
    async delete(key) {
      await rm(localPath(key), { force: true });
    },
  };
}

export async function readLocalFile(key: string): Promise<Buffer> {
  return readFile(localPath(key));
}
