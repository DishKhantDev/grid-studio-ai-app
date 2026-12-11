import { z } from "zod";

import { USER_ROLES, type UserRole } from "./constants";

/** An email on the approved list. */
export type AllowedEmailItem = {
  email: string;
  role: UserRole;
  /** The person's name once they have signed in at least once. */
  name: string | null;
  hasSignedIn: boolean;
  /** ISO timestamp */
  addedAt: string;
};

export const allowedEmailInputSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: "Enter a valid email address." }).max(254, "This email is too long.")),
  role: z.enum(USER_ROLES).default("designer"),
});
export type AllowedEmailInput = z.input<typeof allowedEmailInputSchema>;

export const roleInputSchema = z.object({ role: z.enum(USER_ROLES) });
