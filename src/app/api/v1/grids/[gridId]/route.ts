import { authed, ok } from "@/server/api/handler";
import { getGridDetail } from "@/server/services/grids";

type Params = { gridId: string };

export const GET = authed<Params>(async ({ params }) => ok(await getGridDetail(params.gridId)));
