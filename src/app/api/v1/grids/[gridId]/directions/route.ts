import { z } from "zod";

import { authed, ok, readJson } from "@/server/api/handler";
import { generateDirections } from "@/server/services/grids";

type Params = { gridId: string };

/** Brand analysis plus directions can take a minute or two with AI. */
export const maxDuration = 300;

const body = z.object({ useTemplates: z.boolean().optional() });

export const POST = authed<Params>(async ({ request, params, user }) => {
  const { useTemplates } = await readJson(request, body);
  return ok(await generateDirections(params.gridId, user, { useTemplates }));
});
