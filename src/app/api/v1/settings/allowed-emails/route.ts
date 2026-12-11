import { allowedEmailInputSchema } from "@/domain/settings";
import { authed, ok, readJson } from "@/server/api/handler";
import { addAllowedEmail, listAllowedEmails } from "@/server/services/allowed-emails";

export const GET = authed(async () => ok(await listAllowedEmails()), { adminOnly: true });

export const POST = authed(
  async ({ request, user }) => {
    const { email, role } = await readJson(request, allowedEmailInputSchema);
    await addAllowedEmail(email, role, user);
    return ok(await listAllowedEmails(), { status: 201 });
  },
  { adminOnly: true },
);
