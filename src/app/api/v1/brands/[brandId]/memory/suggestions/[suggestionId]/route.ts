import { suggestionActionSchema } from "@/domain/memory";
import { authed, ok, readJson } from "@/server/api/handler";
import { actOnSuggestion } from "@/server/services/memory";

type Params = { brandId: string; suggestionId: string };

/** Accept a suggested rule (it joins the brand's rules) or dismiss it. */
export const POST = authed<Params>(async ({ request, params }) => {
  const { action } = await readJson(request, suggestionActionSchema);
  return ok(await actOnSuggestion(params.brandId, params.suggestionId, action));
});
