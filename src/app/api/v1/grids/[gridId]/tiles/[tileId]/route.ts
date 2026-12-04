import { tileUpdateSchema } from "@/domain/grid-editor";
import { authed, ok, readJson } from "@/server/api/handler";
import { updateTile } from "@/server/services/grid-editor";

type Params = { gridId: string; tileId: string };

/** Edit a post: text, colour, product image, logo, or its locks. */
export const PATCH = authed<Params>(async ({ request, params }) => {
  const values = await readJson(request, tileUpdateSchema);
  return ok(await updateTile(params.gridId, params.tileId, values));
});
