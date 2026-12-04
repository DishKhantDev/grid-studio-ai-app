import { createClient, type Client } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

import { env } from "@/env";

import * as schema from "./schema";

function createConnection() {
  const url = env.DATABASE_URL;

  // A local SQLite file needs its folder to exist before the first connection.
  if (url.startsWith("file:")) {
    mkdirSync(dirname(url.slice("file:".length)), { recursive: true });
  }

  return createClient({ url, authToken: env.DATABASE_AUTH_TOKEN });
}

// Reuse one connection across hot reloads in development. Only the connection is kept:
// the Drizzle wrapper is rebuilt each reload, so schema changes show up without a restart.
const globalForDb = globalThis as unknown as { dbClient?: Client };

const client = globalForDb.dbClient ?? createConnection();

if (env.NODE_ENV !== "production") {
  globalForDb.dbClient = client;
}

export const db = drizzle(client, { schema, casing: "snake_case" });

export type Database = typeof db;
