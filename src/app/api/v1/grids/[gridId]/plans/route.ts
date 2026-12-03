import { z } from "zod";

import { authed, ok, readJson } from "@/server/api/handler";
import { generatePlans } from "@/server/services/grids";

type Params = { gridId: string };

/** One full grid plan per direction, made in parallel. */
export const maxDuration = 300;

const body = z.object({
  useTemplates: z.boolean().optional(),
  directionIds: z.array(z.string().min(1)).max(10).optional(),
});

export const POST = authed<Params>(async ({ request, params, user }) => {
  const options = await readJson(request, body);
  return ok(await generatePlans(params.gridId, user, options));
});
