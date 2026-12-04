import "server-only";

import type { DOMPurify } from "dompurify";

let purifier: Promise<DOMPurify> | undefined;

/**
 * DOMPurify needs a DOM, which on the server comes from jsdom. It is loaded on the first SVG
 * upload rather than with the assets service, so listing assets and other uploads never depend on it.
 */
function getPurifier() {
  purifier ??= Promise.all([import("dompurify"), import("jsdom-legacy")])
    .then(([{ default: createDOMPurify }, { JSDOM }]) => createDOMPurify(new JSDOM("").window))
    .catch((error: unknown) => {
      // Try again on the next upload rather than keeping the failure.
      purifier = undefined;
      throw error;
    });
  return purifier;
}

/**
 * Removes scripts, event handlers and foreign content; shapes, gradients and filters stay.
 * Returns null when nothing usable is left.
 */
export async function sanitizeSvg(bytes: Uint8Array): Promise<Uint8Array | null> {
  const purify = await getPurifier();
  const clean = purify.sanitize(new TextDecoder().decode(bytes), {
    USE_PROFILES: { svg: true, svgFilters: true },
  });
  return /<svg[\s>]/i.test(clean) ? new TextEncoder().encode(clean) : null;
}
