import { completeUploadSchema } from "@/domain/assets";
import { authed, ok, readJson } from "@/server/api/handler";
import { completeUpload, listAssets } from "@/server/services/assets";

type Params = { brandId: string };

export const GET = authed<Params>(async ({ params }) => ok(await listAssets(params.brandId)));

/** Saves an asset after its file has been uploaded to storage. */
export const POST = authed<Params>(async ({ request, params, user }) => {
  const input = await readJson(request, completeUploadSchema);
  return ok(await completeUpload(params.brandId, input, user), { status: 201 });
});
