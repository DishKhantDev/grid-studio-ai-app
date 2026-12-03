import "server-only";

import { desc, eq } from "drizzle-orm";

import type { AllowedEmailItem } from "@/domain/settings";
import { env } from "@/env";
import { ApiError, notFound } from "@/server/api/errors";
import { normalizeEmail } from "@/server/auth/access";
import type { CurrentUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { allowedEmail, session, user } from "@/server/db/schema";

export async function listAllowedEmails(): Promise<AllowedEmailItem[]> {
  const rows = await db
    .select({ email: allowedEmail.email, createdAt: allowedEmail.createdAt, name: user.name })
    .from(allowedEmail)
    .leftJoin(user, eq(user.email, allowedEmail.email))
    .orderBy(desc(allowedEmail.createdAt));
  return rows.map((row) => ({
    email: row.email,
    name: row.name,
    hasSignedIn: row.name !== null,
    addedAt: row.createdAt.toISOString(),
  }));
}

export async function addAllowedEmail(email: string, addedBy: CurrentUser): Promise<void> {
  const normalized = normalizeEmail(email);
  if (normalized === env.ADMIN_EMAIL) {
    throw new ApiError("conflict", "That's the admin email. The admin can always sign in.", {
      email: ["The admin can always sign in."],
    });
  }
  const inserted = await db
    .insert(allowedEmail)
    .values({ email: normalized, addedById: addedBy.id })
    .onConflictDoNothing()
    .returning({ email: allowedEmail.email });
  if (inserted.length === 0) {
    throw new ApiError("conflict", "This email is already on the list.", {
      email: ["This email is already on the list."],
    });
  }
}

/** Removes the email and ends the person's sessions. Their past work keeps their name. */
export async function removeAllowedEmail(email: string): Promise<void> {
  const normalized = normalizeEmail(email);
  await db.transaction(async (tx) => {
    const removed = await tx
      .delete(allowedEmail)
      .where(eq(allowedEmail.email, normalized))
      .returning({ email: allowedEmail.email });
    if (removed.length === 0) throw notFound("This email");

    const account = await tx.query.user.findFirst({
      where: eq(user.email, normalized),
      columns: { id: true },
    });
    if (account) await tx.delete(session).where(eq(session.userId, account.id));
  });
}
