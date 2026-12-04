import { tileOrderSchema } from "@/domain/grid-editor";
import { authed, ok, readJson } from "@/server/api/handler";
import { reorderTiles } from "@/server/services/grid-editor";

type Params = { gridId: string };

/** Save the profile order of the chosen direction's posts. */
export const PUT = authed<Params>(async ({ request, params }) => {
  const { tileIds } = await readJson(request, tileOrderSchema);
  return ok(await reorderTiles(params.gridId, tileIds));
});
