import { z } from "zod";

/** A designer email on the approved list. */
export type AllowedEmailItem = {
  email: string;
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
});
export type AllowedEmailInput = z.input<typeof allowedEmailInputSchema>;
