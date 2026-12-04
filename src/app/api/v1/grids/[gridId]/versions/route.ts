import { versionCreateSchema } from "@/domain/grid-editor";
import { authed, ok, readJson } from "@/server/api/handler";
import { createVersion } from "@/server/services/grid-editor";

type Params = { gridId: string };

export const POST = authed<Params>(async ({ request, params, user }) => {
  const { name } = await readJson(request, versionCreateSchema);
  return ok(await createVersion(params.gridId, user, name), { status: 201 });
});
