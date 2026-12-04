import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  // Server-only packages with native or DOM code; load them from node_modules at runtime.
  // wawoff2 is Emscripten output that sets itself up on load, so it stays a plain require.
  serverExternalPackages: [
    "sharp",
    "isomorphic-dompurify",
    "jsdom",
    "@react-pdf/renderer",
    "wawoff2",
  ],
  // Export fonts are read from node_modules at runtime, so they must ship with the route.
  outputFileTracingIncludes: {
    "/api/v1/grids/*/exports": [
      "./node_modules/@fontsource/instrument-sans/files/*-latin-{400,700}-normal.woff",
      "./node_modules/@fontsource/noto-sans-gujarati/files/*-gujarati-{400,700}-normal.woff",
      "./node_modules/@fontsource/noto-sans-devanagari/files/*-devanagari-{400,700}-normal.woff",
    ],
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
