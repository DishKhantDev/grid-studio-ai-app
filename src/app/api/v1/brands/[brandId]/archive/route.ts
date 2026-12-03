import { z } from "zod";

import { authed, ok, readJson } from "@/server/api/handler";
import { getBrandDetail, setBrandArchived } from "@/server/services/brands";

type Params = { brandId: string };

const body = z.object({ archived: z.boolean() });

export const POST = authed<Params>(async ({ request, params }) => {
  const { archived } = await readJson(request, body);
  await setBrandArchived(params.brandId, archived);
  return ok(await getBrandDetail(params.brandId));
});
