import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

/**
 * Typed, validated environment variables. Import `env` instead of reading `process.env`.
 * Set SKIP_ENV_VALIDATION=1 only for tooling that does not need real values (for example lint in CI).
 */
export const env = createEnv({
  server: {
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

    // Database: a local SQLite file in development, a Turso URL (libsql://…) in production.
    DATABASE_URL: z.string().min(1).default("file:.data/grid-studio.db"),
    DATABASE_AUTH_TOKEN: z.string().min(1).optional(),

    // Sign-in
    BETTER_AUTH_SECRET: z.string().min(32, "Use at least 32 random characters"),
    BETTER_AUTH_URL: z.url().optional(),
    GOOGLE_CLIENT_ID: z.string().min(1).optional(),
    GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
    ADMIN_EMAIL: z.email().transform((value) => value.toLowerCase()),
    /** Email + password sign-in for local development only. Ignored in production builds. */
    AUTH_DEV_LOGIN: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),

    // File storage
    STORAGE_DRIVER: z.enum(["local", "r2"]).default("local"),
    R2_ACCOUNT_ID: z.string().min(1).optional(),
    R2_ACCESS_KEY_ID: z.string().min(1).optional(),
    R2_SECRET_ACCESS_KEY: z.string().min(1).optional(),
    R2_BUCKET: z.string().min(1).optional(),

    // AI: Google Gemini. Without a key, every brand uses the built-in templates (labelled "Template").
    GOOGLE_GENERATIVE_AI_API_KEY: z.string().min(1).optional(),
  },
  client: {},
  experimental__runtimeEnv: {},
  emptyStringAsUndefined: true,
  skipValidation: Boolean(process.env.SKIP_ENV_VALIDATION),
});
