import { z } from "zod";

import { authed, ok, readJson } from "@/server/api/handler";
import { selectDirection } from "@/server/services/grids";

type Params = { gridId: string };

const body = z.object({ directionId: z.string().min(1) });

export const POST = authed<Params>(async ({ request, params }) => {
  const { directionId } = await readJson(request, body);
  return ok(await selectDirection(params.gridId, directionId));
});
