import { authed, ok } from "@/server/api/handler";
import { getVersion } from "@/server/services/grid-editor";

type Params = { gridId: string; versionId: string };

export const GET = authed<Params>(async ({ params }) =>
  ok(await getVersion(params.gridId, params.versionId)),
);
