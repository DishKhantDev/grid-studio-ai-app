import { inflateSync } from "node:zlib";
import decompressWoff2 from "wawoff2/decompress";

/**
 * Reading and rewriting font files for exports. sharp draws text with fonts from files, but
 * only TrueType and OpenType ("sfnt") files: WOFF and WOFF2 are unpacked here first.
 */

const WOFF = 0x774f4646;
const WOFF2 = 0x774f4632;
const SFNT_FLAVORS = new Set([0x00010000, 0x4f54544f /* OTTO */, 0x74727565 /* true */]);

/** A font file that can't be used. The message is safe to show to a designer. */
export class FontFileError extends Error {}

type Table = { tag: string; checksum: number; body: Buffer };
type Sfnt = { flavor: number; tables: Table[] };

/** Builds a font file from its tables. Tables are padded to 4 bytes, as the format requires. */
function writeSfnt({ flavor, tables }: Sfnt): Buffer {
  const numTables = tables.length;
  let searchRange = 1;
  let entrySelector = 0;
  while (searchRange * 2 <= numTables) {
    searchRange *= 2;
    entrySelector++;
  }
  const header = Buffer.alloc(12 + numTables * 16);
  header.writeUInt32BE(flavor, 0);
  header.writeUInt16BE(numTables, 4);
  header.writeUInt16BE(searchRange * 16, 6);
  header.writeUInt16BE(entrySelector, 8);
  header.writeUInt16BE(numTables * 16 - searchRange * 16, 10);

  let offset = header.length;
  const bodies: Buffer[] = [];
  tables.forEach((table, index) => {
    const entry = 12 + index * 16;
    header.write(table.tag, entry, 4, "latin1");
    header.writeUInt32BE(table.checksum, entry + 4);
    header.writeUInt32BE(offset, entry + 8);
    header.writeUInt32BE(table.body.length, entry + 12);
    const padding = (4 - (table.body.length % 4)) % 4;
    bodies.push(table.body, Buffer.alloc(padding));
    offset += table.body.length + padding;
  });
  return Buffer.concat([header, ...bodies]);
}

/** WOFF 1.0 to TrueType/OpenType: each table is inflated and the table directory rebuilt. */
export function woffToSfnt(woff: Uint8Array): Buffer {
  const data = Buffer.from(woff);
  if (data.length < 44 || data.readUInt32BE(0) !== WOFF) {
    throw new FontFileError("Not a WOFF 1.0 file");
  }
  const numTables = data.readUInt16BE(12);
  const tables: Table[] = [];
  for (let index = 0; index < numTables; index++) {
    const entry = 44 + index * 20;
    const offset = data.readUInt32BE(entry + 4);
    const compressed = data.readUInt32BE(entry + 8);
    const original = data.readUInt32BE(entry + 12);
    const raw = data.subarray(offset, offset + compressed);
    tables.push({
      tag: data.toString("latin1", entry, entry + 4),
      checksum: data.readUInt32BE(entry + 16),
      body: compressed < original ? inflateSync(raw) : Buffer.from(raw),
    });
  }
  return writeSfnt({ flavor: data.readUInt32BE(4), tables });
}

/** Splits a TrueType/OpenType file into its tables, checking it has what drawing text needs. */
export function readSfnt(bytes: Uint8Array): Sfnt {
  const data = Buffer.from(bytes);
  const unreadable = new FontFileError("This font couldn't be read. It may be damaged.");
  if (data.length < 12 || !SFNT_FLAVORS.has(data.readUInt32BE(0))) throw unreadable;
  const numTables = data.readUInt16BE(4);
  if (12 + numTables * 16 > data.length) throw unreadable;

  const tables: Table[] = [];
  for (let index = 0; index < numTables; index++) {
    const entry = 12 + index * 16;
    const offset = data.readUInt32BE(entry + 8);
    const length = data.readUInt32BE(entry + 12);
    if (offset + length > data.length) throw unreadable;
    tables.push({
      tag: data.toString("latin1", entry, entry + 4),
      checksum: data.readUInt32BE(entry + 4),
      body: data.subarray(offset, offset + length),
    });
  }

  const has = (tag: string) => tables.some((table) => table.tag === tag);
  const outlines = (has("glyf") && has("loca")) || has("CFF ") || has("CFF2");
  if (!outlines || !["cmap", "head", "hhea", "hmtx", "maxp", "name"].every(has)) {
    throw unreadable;
  }
  return { flavor: data.readUInt32BE(0), tables };
}

/** Any supported upload (TTF, OTF, WOFF, WOFF2) as a TrueType/OpenType file. */
export async function toSfnt(bytes: Uint8Array): Promise<Buffer> {
  const magic = bytes.length >= 4 ? Buffer.from(bytes).readUInt32BE(0) : 0;
  let sfnt: Buffer;
  try {
    if (magic === WOFF2) sfnt = Buffer.from(await decompressWoff2(bytes));
    else if (magic === WOFF) sfnt = woffToSfnt(bytes);
    else sfnt = Buffer.from(bytes);
  } catch {
    throw new FontFileError("This font couldn't be read. It may be damaged.");
  }
  readSfnt(sfnt);
  return sfnt;
}

/** The font's weight from its OS/2 table (100 thin to 900 black); 400 when it doesn't say. */
export function fontWeight(sfnt: Uint8Array): number {
  const os2 = readSfnt(sfnt).tables.find((table) => table.tag === "OS/2");
  if (!os2 || os2.body.length < 6) return 400;
  let weight = os2.body.readUInt16BE(4);
  // A few old fonts use 1 to 9 instead of 100 to 900.
  if (weight >= 1 && weight <= 9) weight *= 100;
  return weight >= 1 && weight <= 1000 ? weight : 400;
}

function checksum(body: Buffer): number {
  const padded = Buffer.concat([body, Buffer.alloc((4 - (body.length % 4)) % 4)]);
  let sum = 0;
  for (let offset = 0; offset < padded.length; offset += 4) {
    sum = (sum + padded.readUInt32BE(offset)) >>> 0;
  }
  return sum;
}

/** A minimal 'name' table (Windows, US English) with the given names, by name ID. */
function nameTable(names: [id: number, text: string][]): Buffer {
  const strings = names.map(([, text]) => Buffer.from(text, "utf16le").swap16());
  const header = Buffer.alloc(6 + names.length * 12);
  header.writeUInt16BE(0, 0);
  header.writeUInt16BE(names.length, 2);
  header.writeUInt16BE(header.length, 4);
  let offset = 0;
  names.forEach(([id], index) => {
    const entry = 6 + index * 12;
    const length = strings[index]!.length;
    header.writeUInt16BE(3, entry); // Windows
    header.writeUInt16BE(1, entry + 2); // Unicode
    header.writeUInt16BE(0x409, entry + 4); // English (US)
    header.writeUInt16BE(id, entry + 6);
    header.writeUInt16BE(length, entry + 8);
    header.writeUInt16BE(offset, entry + 10);
    offset += length;
  });
  return Buffer.concat([header, ...strings]);
}

/**
 * The same font under a new family name. Each brand font gets its own name, so it can't be
 * mixed up with a system font or another brand's font that has the same name.
 */
export function renameFont(sfnt: Uint8Array, family: string): Buffer {
  if (!/^[A-Za-z0-9]{1,48}$/.test(family)) throw new Error("Family names are letters and digits");
  const font = readSfnt(sfnt);
  const body = nameTable([
    [1, family],
    [2, "Regular"],
    [3, family],
    [4, family],
    [6, family],
  ]);
  return writeSfnt({
    flavor: font.flavor,
    tables: font.tables.map((table) =>
      table.tag === "name" ? { tag: "name", checksum: checksum(body), body } : table,
    ),
  });
}

/** Family names a font file declares (name IDs 1 and 16), for tests and checks. */
export function familyNames(sfnt: Uint8Array): string[] {
  const name = readSfnt(sfnt).tables.find((table) => table.tag === "name")!.body;
  const count = name.readUInt16BE(2);
  const stringStart = name.readUInt16BE(4);
  const families = new Set<string>();
  for (let index = 0; index < count; index++) {
    const entry = 6 + index * 12;
    const platform = name.readUInt16BE(entry);
    const id = name.readUInt16BE(entry + 6);
    if (platform !== 3 || (id !== 1 && id !== 16)) continue;
    const length = name.readUInt16BE(entry + 8);
    const offset = stringStart + name.readUInt16BE(entry + 10);
    families.add(
      Buffer.from(name.subarray(offset, offset + length))
        .swap16()
        .toString("utf16le"),
    );
  }
  return [...families];
}
