import { eq } from "drizzle-orm";

import type { UserRole } from "@/domain/constants";
import { env } from "@/env";
import { db } from "@/server/db/client";
import { allowedEmail } from "@/server/db/schema";

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** The one admin from ADMIN_EMAIL. Only they can give or take away admin access. */
export function isMainAdmin(email: string): boolean {
  return normalizeEmail(email) === env.ADMIN_EMAIL;
}

function findApproved(email: string) {
  return db
    .select({ role: allowedEmail.role })
    .from(allowedEmail)
    .where(eq(allowedEmail.email, normalizeEmail(email)))
    .get();
}

/** The main admin, or the role the person was approved with. */
export async function roleForEmail(email: string): Promise<UserRole> {
  if (isMainAdmin(email)) return "admin";
  return (await findApproved(email))?.role ?? "designer";
}

/** The main admin can always sign in; everyone else must be on the approved list (R5, R10). */
export async function isEmailAllowed(email: string): Promise<boolean> {
  return isMainAdmin(email) || (await findApproved(email)) !== undefined;
}
