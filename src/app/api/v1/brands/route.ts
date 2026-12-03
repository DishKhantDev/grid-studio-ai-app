import { z } from "zod";

import { BRAND_STATUSES } from "@/domain/constants";
import { brandInputSchema } from "@/domain/brands";
import { authed, ok, readJson } from "@/server/api/handler";
import { createBrand, listBrands } from "@/server/services/brands";

const listQuery = z.object({ status: z.enum(BRAND_STATUSES).default("active") });

export const GET = authed(async ({ request }) => {
  const { status } = listQuery.parse(Object.fromEntries(new URL(request.url).searchParams));
  return ok(await listBrands(status));
});

export const POST = authed(async ({ request, user }) => {
  const values = await readJson(request, brandInputSchema);
  return ok(await createBrand(values, user), { status: 201 });
});
