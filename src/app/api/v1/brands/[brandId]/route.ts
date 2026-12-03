import { brandInputSchema } from "@/domain/brands";
import { authed, ok, readJson } from "@/server/api/handler";
import { deleteBrand, getBrandDetail, updateBrand } from "@/server/services/brands";

type Params = { brandId: string };

export const GET = authed<Params>(async ({ params }) => ok(await getBrandDetail(params.brandId)));

export const PUT = authed<Params>(async ({ request, params }) => {
  const values = await readJson(request, brandInputSchema);
  await updateBrand(params.brandId, values);
  return ok(await getBrandDetail(params.brandId));
});

/** Permanent delete. Only the admin can do this (Q26); everyone else archives. */
export const DELETE = authed<Params>(
  async ({ params }) => {
    await deleteBrand(params.brandId);
    return ok({ deleted: true });
  },
  { adminOnly: true },
);
