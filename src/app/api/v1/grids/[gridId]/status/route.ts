import { gridStatusActionSchema } from "@/domain/grid-editor";
import { authed, ok, readJson } from "@/server/api/handler";
import { changeGridStatus } from "@/server/services/grid-editor";

type Params = { gridId: string };

/** Send for review, approve, send back, or reopen an approved grid. */
export const POST = authed<Params>(async ({ request, params, user }) => {
  const action = await readJson(request, gridStatusActionSchema);
  return ok(await changeGridStatus(params.gridId, user, action));
});
