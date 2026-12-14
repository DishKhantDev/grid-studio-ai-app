import type { NextConfig } from "next";

const DRAWN_TEXT_FONTS = [
  "./node_modules/@fontsource/instrument-sans/files/*-latin-{400,700}-normal.woff",
  "./node_modules/@fontsource/noto-sans-gujarati/files/*-gujarati-{400,700}-normal.woff",
  "./node_modules/@fontsource/noto-sans-devanagari/files/*-devanagari-{400,700}-normal.woff",
];

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  // Server-only packages with native or DOM code; load them from node_modules at runtime.
  // wawoff2 is Emscripten output that sets itself up on load, so it stays a plain require.
  serverExternalPackages: ["sharp", "jsdom-legacy", "@react-pdf/renderer", "wawoff2"],
  // Export fonts are read from node_modules at runtime, so they must ship with each route that
  // draws text: exports, and AI images (which show the model the headline in the brand's font).
  outputFileTracingIncludes: {
    "/api/v1/grids/*/exports": DRAWN_TEXT_FONTS,
    "/api/v1/grids/*/tiles/*/image": DRAWN_TEXT_FONTS,
  },
  partialPrefetching: true,
  reactCompiler: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
