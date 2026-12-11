import "server-only";

import { desc, eq } from "drizzle-orm";

import type { UserRole } from "@/domain/constants";
import type { AllowedEmailItem } from "@/domain/settings";
import { ApiError, notFound } from "@/server/api/errors";
import { isMainAdmin, normalizeEmail } from "@/server/auth/access";
import type { CurrentUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { allowedEmail, session, user } from "@/server/db/schema";

export async function listAllowedEmails(): Promise<AllowedEmailItem[]> {
  const rows = await db
    .select({
      email: allowedEmail.email,
      role: allowedEmail.role,
      createdAt: allowedEmail.createdAt,
      name: user.name,
    })
    .from(allowedEmail)
    .leftJoin(user, eq(user.email, allowedEmail.email))
    .orderBy(desc(allowedEmail.createdAt));
  return rows.map((row) => ({
    email: row.email,
    role: row.role,
    name: row.name,
    hasSignedIn: row.name !== null,
    addedAt: row.createdAt.toISOString(),
  }));
}

function requireMainAdmin(actor: CurrentUser) {
  if (!isMainAdmin(actor.email)) {
    throw new ApiError("forbidden", "Only the main admin can give or remove admin access.");
  }
}

export async function addAllowedEmail(
  email: string,
  role: UserRole,
  addedBy: CurrentUser,
): Promise<void> {
  if (role === "admin") requireMainAdmin(addedBy);
  const normalized = normalizeEmail(email);
  if (isMainAdmin(normalized)) {
    throw new ApiError("conflict", "That's the main admin, who can always sign in.", {
      email: ["The main admin can always sign in."],
    });
  }
  await db.transaction(async (tx) => {
    const inserted = await tx
      .insert(allowedEmail)
      .values({ email: normalized, role, addedById: addedBy.id })
      .onConflictDoNothing()
      .returning({ email: allowedEmail.email });
    if (inserted.length === 0) {
      throw new ApiError("conflict", "This email is already on the list.", {
        email: ["This email is already on the list."],
      });
    }
    // Someone who signed in before may still have an account with an older role.
    await tx.update(user).set({ role }).where(eq(user.email, normalized));
  });
}

/** Main admin only. Applies to the person's account too, if they've signed in before. */
export async function setAllowedEmailRole(
  email: string,
  role: UserRole,
  actor: CurrentUser,
): Promise<void> {
  requireMainAdmin(actor);
  const normalized = normalizeEmail(email);
  await db.transaction(async (tx) => {
    const updated = await tx
      .update(allowedEmail)
      .set({ role })
      .where(eq(allowedEmail.email, normalized))
      .returning({ email: allowedEmail.email });
    if (updated.length === 0) throw notFound("This email");
    await tx.update(user).set({ role }).where(eq(user.email, normalized));
  });
}

/** Removes the email and ends the person's sessions. Their past work keeps their name. */
export async function removeAllowedEmail(email: string, actor: CurrentUser): Promise<void> {
  const normalized = normalizeEmail(email);
  await db.transaction(async (tx) => {
    const [removed] = await tx
      .delete(allowedEmail)
      .where(eq(allowedEmail.email, normalized))
      .returning({ role: allowedEmail.role });
    if (!removed) throw notFound("This email");
    // Throwing here rolls the delete back.
    if (removed.role === "admin") requireMainAdmin(actor);

    const account = await tx.query.user.findFirst({
      where: eq(user.email, normalized),
      columns: { id: true },
    });
    if (!account) return;
    await tx.update(user).set({ role: "designer" }).where(eq(user.id, account.id));
    await tx.delete(session).where(eq(session.userId, account.id));
  });
}
