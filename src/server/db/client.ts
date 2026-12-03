import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

import { env } from "@/env";

import * as schema from "./schema";

function createDatabase() {
  const url = env.DATABASE_URL;

  // A local SQLite file needs its folder to exist before the first connection.
  if (url.startsWith("file:")) {
    mkdirSync(dirname(url.slice("file:".length)), { recursive: true });
  }

  const client = createClient({ url, authToken: env.DATABASE_AUTH_TOKEN });
  return drizzle(client, { schema, casing: "snake_case" });
}

// Reuse one connection across hot reloads in development.
const globalForDb = globalThis as unknown as { db?: ReturnType<typeof createDatabase> };

export const db = globalForDb.db ?? createDatabase();

if (env.NODE_ENV !== "production") {
  globalForDb.db = db;
}

export type Database = typeof db;
