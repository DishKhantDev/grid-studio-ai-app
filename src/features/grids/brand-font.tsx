"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type TileBrandFont = { family: string; weight: number };

/**
 * The brand's headline font for tile mocks (Q21). Set once around a grid's workspace, so
 * every mock of a post (grid, inspector, versions, drag preview) uses it without passing it
 * down by hand. Null, the default, means the app's own font.
 */
const BrandFontContext = createContext<TileBrandFont | null>(null);

export function BrandFontProvider({
  family,
  children,
}: {
  family: TileBrandFont | null;
  children: ReactNode;
}) {
  return <BrandFontContext value={family}>{children}</BrandFontContext>;
}

/** The brand's headline font (CSS family and the file's weight), once it has loaded. */
export function useBrandFont(): TileBrandFont | null {
  return useContext(BrandFontContext);
}

// One load per font for the whole page; signed links change, the font doesn't.
const loads = new Map<string, Promise<string>>();

function loadFont(id: string, url: string): Promise<string> {
  let pending = loads.get(id);
  if (!pending) {
    const family = `brand-font-${id}`;
    // Any weight the page asks for uses the file as uploaded, so the browser never fakes
    // bold. Headlines also ask for the file's own weight, as exports do, so letters from
    // the fallback fonts (Gujarati, Hindi) get the same weight on screen and in files.
    const face = new FontFace(family, `url(${JSON.stringify(url)})`, { weight: "1 1000" });
    pending = face.load().then(() => {
      document.fonts.add(face);
      return family;
    });
    pending.catch(() => loads.delete(id));
    loads.set(id, pending);
  }
  return pending;
}

/**
 * Loads an uploaded font file into the page and returns its CSS family once it's ready.
 * Until then, and if the file can't be loaded, mocks keep the default font.
 */
export function useLoadBrandFont(
  font: { id: string; fileUrl: string; weight: number } | null,
): TileBrandFont | null {
  const [loaded, setLoaded] = useState<{ id: string; family: string } | null>(null);
  const id = font?.id ?? null;
  const url = font?.fileUrl ?? null;
  const weight = font?.weight ?? 400;

  useEffect(() => {
    if (!id || !url) return;
    let active = true;
    loadFont(id, url).then(
      (family) => {
        if (active) setLoaded({ id, family });
      },
      (error: unknown) => console.warn("The brand font couldn't be loaded", error),
    );
    return () => {
      active = false;
    };
  }, [id, url]);

  const family = loaded && loaded.id === id ? loaded.family : null;
  // A stable value, so tiles only redraw when the font itself changes.
  return useMemo(() => (family ? { family, weight } : null), [family, weight]);
}
