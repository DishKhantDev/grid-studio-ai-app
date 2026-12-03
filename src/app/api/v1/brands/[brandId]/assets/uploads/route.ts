import { uploadRequestSchema } from "@/domain/assets";
import { authed, ok, readJson } from "@/server/api/handler";
import { createUploadTicket } from "@/server/services/assets";

type Params = { brandId: string };

/** Returns a short-lived link the browser sends the file to directly. */
export const POST = authed<Params>(async ({ request, params }) => {
  const input = await readJson(request, uploadRequestSchema);
  return ok(await createUploadTicket(params.brandId, input));
});
