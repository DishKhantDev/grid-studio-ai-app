import { tileRegenerateSchema } from "@/domain/grid-editor";
import { authed, ok, readJson } from "@/server/api/handler";
import { regenerateTile } from "@/server/services/grid-editor";

type Params = { gridId: string; tileId: string };

export const maxDuration = 120;

export const POST = authed<Params>(async ({ request, params, user }) => {
  const options = await readJson(request, tileRegenerateSchema);
  return ok(await regenerateTile(params.gridId, params.tileId, user, options));
});
