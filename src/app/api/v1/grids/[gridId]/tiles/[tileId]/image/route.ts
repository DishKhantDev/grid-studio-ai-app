import { authed, ok } from "@/server/api/handler";
import { createTileImage, removeTileImage } from "@/server/services/grid-editor";

type Params = { gridId: string; tileId: string };

/** A picture with the most thinking can take a few minutes. */
export const maxDuration = 300;

/** Make or replace the post's AI background image. */
export const POST = authed<Params>(async ({ params, user }) =>
  ok(await createTileImage(params.gridId, params.tileId, user)),
);

export const DELETE = authed<Params>(async ({ params }) =>
  ok(await removeTileImage(params.gridId, params.tileId)),
);
