import { env } from "@/env";
import { getStorage } from "@/server/storage";
import { readLocalFile, verifyLocalSignature } from "@/server/storage/local";

/** Development-only file server for STORAGE_DRIVER=local. Requests must carry a valid signature. */
function available() {
  return env.STORAGE_DRIVER === "local" && env.NODE_ENV !== "production";
}

const MIME_BY_EXTENSION: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  // Thumbnails are stored as <key>.thumb.webp
  svg: "image/svg+xml",
  pdf: "application/pdf",
  zip: "application/zip",
  ttf: "font/ttf",
  otf: "font/otf",
  woff2: "font/woff2",
};

function mimeFor(key: string): string {
  const extension = key.split(".").pop()?.toLowerCase() ?? "";
  return MIME_BY_EXTENSION[extension] ?? "application/octet-stream";
}

function parse(request: Request) {
  const params = new URL(request.url).searchParams;
  return {
    key: params.get("key") ?? "",
    download: params.get("download"),
    expires: Number(params.get("expires")),
    signature: params.get("signature") ?? "",
  };
}

export async function GET(request: Request) {
  if (!available()) return new Response(null, { status: 404 });
  const { key, expires, signature, download } = parse(request);
  if (!verifyLocalSignature(env.BETTER_AUTH_SECRET, "GET", key, expires, signature)) {
    return new Response(null, { status: 403 });
  }
  try {
    const file = await readLocalFile(key);
    return new Response(new Uint8Array(file), {
      headers: {
        "Content-Type": mimeFor(key),
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
        // Export downloads save under their file name; the name was made safe when signed.
        ...(download && /^[\w.-]+$/.test(download)
          ? { "Content-Disposition": `attachment; filename="${download}"` }
          : {}),
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}

export async function PUT(request: Request) {
  if (!available()) return new Response(null, { status: 404 });
  const { key, expires, signature } = parse(request);
  if (!verifyLocalSignature(env.BETTER_AUTH_SECRET, "PUT", key, expires, signature)) {
    return new Response(null, { status: 403 });
  }
  const body = new Uint8Array(await request.arrayBuffer());
  await getStorage().put({
    key,
    body,
    contentType: request.headers.get("Content-Type") ?? "application/octet-stream",
  });
  return new Response(null, { status: 204 });
}
