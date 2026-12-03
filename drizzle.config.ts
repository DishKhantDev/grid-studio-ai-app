import { defineConfig } from "drizzle-kit";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

const url = process.env.DATABASE_URL ?? "file:.data/grid-studio.db";

// A local SQLite file needs its folder to exist before drizzle-kit connects.
if (url.startsWith("file:")) {
  mkdirSync(dirname(url.slice("file:".length)), { recursive: true });
}

// The "turso" dialect uses libSQL, which also reads local `file:` databases in development.
export default defineConfig({
  schema: "./src/server/db/schema/index.ts",
  out: "./drizzle",
  dialect: "turso",
  casing: "snake_case",
  dbCredentials: { url, authToken: process.env.DATABASE_AUTH_TOKEN },
  strict: true,
  verbose: true,
});
