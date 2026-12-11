import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { eq } from "drizzle-orm";

import { env } from "@/env";
import { db } from "@/server/db/client";
import { account, session, user, verification } from "@/server/db/schema";

import { isEmailAllowed, normalizeEmail, roleForEmail } from "./access";

const googleConfigured = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

/** Email + password exists only for local development with seeded test accounts. */
export const devLoginEnabled = env.AUTH_DEV_LOGIN && env.NODE_ENV !== "production";

export const auth = betterAuth({
  appName: "Grid Studio AI",
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  // In development the dev server may move to another port when 3000 is busy.
  trustedOrigins: env.NODE_ENV === "production" ? [] : ["http://localhost:*"],
  database: drizzleAdapter(db, {
    provider: "sqlite",
    schema: { user, session, account, verification },
  }),
  user: {
    additionalFields: {
      role: { type: "string", required: false, defaultValue: "designer", input: false },
    },
  },
  socialProviders: googleConfigured
    ? {
        google: {
          clientId: env.GOOGLE_CLIENT_ID!,
          clientSecret: env.GOOGLE_CLIENT_SECRET!,
          prompt: "select_account",
        },
      }
    : {},
  emailAndPassword: { enabled: devLoginEnabled, disableSignUp: true },
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days
    updateAge: 60 * 60 * 24, // refresh once a day
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },
  databaseHooks: {
    user: {
      create: {
        // Only approved emails can create an account. Returning false stops sign-up.
        before: async (data) => {
          if (!(await isEmailAllowed(data.email))) return false;
          return {
            data: {
              ...data,
              email: normalizeEmail(data.email),
              role: await roleForEmail(data.email),
            },
          };
        },
      },
    },
    session: {
      create: {
        // Someone removed from the approved list can no longer start a session.
        before: async (data) => {
          const owner = await db
            .select({ email: user.email })
            .from(user)
            .where(eq(user.id, data.userId))
            .get();
          if (!owner || !(await isEmailAllowed(owner.email))) return false;
          return { data };
        },
      },
    },
  },
  plugins: [nextCookies()],
});

export type AuthSession = typeof auth.$Infer.Session;
