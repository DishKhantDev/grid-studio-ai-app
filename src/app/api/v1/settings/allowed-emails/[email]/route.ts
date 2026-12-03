import { authed, ok } from "@/server/api/handler";
import { listAllowedEmails, removeAllowedEmail } from "@/server/services/allowed-emails";

type Params = { email: string };

export const DELETE = authed<Params>(
  async ({ params }) => {
    await removeAllowedEmail(decodeURIComponent(params.email));
    return ok(await listAllowedEmails());
  },
  { adminOnly: true },
);
