/**
 * Works out a file's real type from its first bytes. The browser's claimed type is only a
 * hint, so uploads are checked against what the file actually contains.
 */
export function sniffMimeType(bytes: Uint8Array): string | null {
  const at = (offset: number, ...values: number[]) =>
    values.every((value, index) => bytes[offset + index] === value);
  const ascii = (offset: number, text: string) =>
    at(offset, ...Array.from(text, (char) => char.charCodeAt(0)));

  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (at(0, 0xff, 0xd8, 0xff)) return "image/jpeg";
  if (ascii(0, "RIFF") && ascii(8, "WEBP")) return "image/webp";
  if (ascii(0, "%PDF-")) return "application/pdf";
  if (ascii(0, "wOF2")) return "font/woff2";
  if (ascii(0, "OTTO")) return "font/otf";
  if (at(0, 0x00, 0x01, 0x00, 0x00) || ascii(0, "true")) return "font/ttf";
  if (looksLikeSvg(bytes)) return "image/svg+xml";
  return null;
}

function looksLikeSvg(bytes: Uint8Array): boolean {
  const head = new TextDecoder("utf-8", { fatal: false })
    .decode(bytes.subarray(0, 4096))
    .replace(/^﻿/, "")
    .trimStart()
    .toLowerCase();
  if (!head.startsWith("<")) return false;
  return /<svg[\s>]/.test(head);
}
