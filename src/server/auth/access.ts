import { eq } from "drizzle-orm";

import type { UserRole } from "@/domain/constants";
import { env } from "@/env";
import { db } from "@/server/db/client";
import { allowedEmail } from "@/server/db/schema";

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function roleForEmail(email: string): UserRole {
  return normalizeEmail(email) === env.ADMIN_EMAIL ? "admin" : "designer";
}

/** The admin can always sign in; designers must be on the approved list (R5, R10). */
export async function isEmailAllowed(email: string): Promise<boolean> {
  const normalized = normalizeEmail(email);
  if (normalized === env.ADMIN_EMAIL) return true;

  const match = await db
    .select({ email: allowedEmail.email })
    .from(allowedEmail)
    .where(eq(allowedEmail.email, normalized))
    .get();
  return match !== undefined;
}
