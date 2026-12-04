import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import {
  DOWNLOAD_URL_TTL_SECONDS,
  readWindow,
  safeFileName,
  UPLOAD_URL_TTL_SECONDS,
  type StorageService,
} from "./types";

type R2Config = {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
};

/** Cloudflare R2 through its S3-compatible API. The bucket stays private. */
export function createR2Storage(config: R2Config): StorageService {
  const client = new S3Client({
    region: "auto",
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
  });
  const Bucket = config.bucket;

  return {
    async createUploadTarget({ key, contentType }) {
      const url = await getSignedUrl(
        client,
        new PutObjectCommand({ Bucket, Key: key, ContentType: contentType }),
        { expiresIn: UPLOAD_URL_TTL_SECONDS },
      );
      return {
        url,
        key,
        headers: { "Content-Type": contentType },
        expiresAt: new Date(Date.now() + UPLOAD_URL_TTL_SECONDS * 1000),
      };
    },
    getReadUrl(key) {
      const { signedAt, expiresAt } = readWindow();
      return getSignedUrl(client, new GetObjectCommand({ Bucket, Key: key }), {
        signingDate: signedAt,
        expiresIn: Math.round((expiresAt - signedAt.getTime()) / 1000),
      });
    },
    getDownloadUrl(key, fileName) {
      return getSignedUrl(
        client,
        new GetObjectCommand({
          Bucket,
          Key: key,
          ResponseContentDisposition: `attachment; filename="${safeFileName(fileName)}"`,
        }),
        { expiresIn: DOWNLOAD_URL_TTL_SECONDS },
      );
    },
    async read(key) {
      const result = await client.send(new GetObjectCommand({ Bucket, Key: key }));
      if (!result.Body) throw new Error(`Empty object: ${key}`);
      return result.Body.transformToByteArray();
    },
    async put({ key, body, contentType }) {
      await client.send(
        new PutObjectCommand({ Bucket, Key: key, Body: body, ContentType: contentType }),
      );
    },
    async delete(key) {
      await client.send(new DeleteObjectCommand({ Bucket, Key: key }));
    },
  };
}
