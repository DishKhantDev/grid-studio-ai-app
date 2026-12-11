import { roleInputSchema } from "@/domain/settings";
import { authed, ok, readJson } from "@/server/api/handler";
import {
  listAllowedEmails,
  removeAllowedEmail,
  setAllowedEmailRole,
} from "@/server/services/allowed-emails";

type Params = { email: string };

export const PATCH = authed<Params>(
  async ({ request, params, user }) => {
    const { role } = await readJson(request, roleInputSchema);
    await setAllowedEmailRole(decodeURIComponent(params.email), role, user);
    return ok(await listAllowedEmails());
  },
  { adminOnly: true },
);

export const DELETE = authed<Params>(
  async ({ params, user }) => {
    await removeAllowedEmail(decodeURIComponent(params.email), user);
    return ok(await listAllowedEmails());
  },
  { adminOnly: true },
);
