// wawoff2 ships no types. Only the decoder is used: WOFF2 in, TrueType/OpenType out.
declare module "wawoff2/decompress" {
  export default function decompress(woff2: Uint8Array): Promise<Uint8Array>;
}
