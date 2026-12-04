import { exportCreateSchema } from "@/domain/exports";
import { authed, ok, readJson } from "@/server/api/handler";
import { createExport, listExports } from "@/server/services/exports";

type Params = { gridId: string };

/** Drawing a full grid and PDF takes a few seconds; this leaves room for large grids. */
export const maxDuration = 60;

export const GET = authed<Params>(async ({ params }) => ok(await listExports(params.gridId)));

export const POST = authed<Params>(async ({ request, params, user }) => {
  const input = await readJson(request, exportCreateSchema);
  return ok(await createExport(params.gridId, input, user), { status: 201 });
});
