import { authed, ok } from "@/server/api/handler";
import { restoreVersion } from "@/server/services/grid-editor";

type Params = { gridId: string; versionId: string };

export const POST = authed<Params>(async ({ params }) =>
  ok(await restoreVersion(params.gridId, params.versionId)),
);
