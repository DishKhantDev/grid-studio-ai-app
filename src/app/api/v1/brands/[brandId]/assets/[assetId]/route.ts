import { assetUpdateSchema } from "@/domain/assets";
import { authed, ok, readJson } from "@/server/api/handler";
import { deleteAsset, updateAsset } from "@/server/services/assets";

type Params = { brandId: string; assetId: string };

export const PATCH = authed<Params>(async ({ request, params }) => {
  const update = await readJson(request, assetUpdateSchema);
  return ok(await updateAsset(params.brandId, params.assetId, update));
});

/** Permanent delete. Only the admin can do this; designers mark assets "Do not use". */
export const DELETE = authed<Params>(
  async ({ params }) => {
    await deleteAsset(params.brandId, params.assetId);
    return ok({ deleted: true });
  },
  { adminOnly: true },
);
