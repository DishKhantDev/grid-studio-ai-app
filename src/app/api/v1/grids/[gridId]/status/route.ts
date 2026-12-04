import { after } from "next/server";

import { gridStatusActionSchema } from "@/domain/grid-editor";
import { authed, ok, readJson } from "@/server/api/handler";
import { changeGridStatus } from "@/server/services/grid-editor";
import { suggestRulesForApprovedGrid } from "@/server/services/memory";

type Params = { gridId: string };

/** Rule suggestions run after the response and may call the AI. */
export const maxDuration = 60;

/** Send for review, approve, send back, or reopen an approved grid. */
export const POST = authed<Params>(async ({ request, params, user }) => {
  const action = await readJson(request, gridStatusActionSchema);
  const grid = await changeGridStatus(params.gridId, user, action);
  // An approved grid becomes brand memory: suggest rules from it, without making the
  // designer wait (Phase 3).
  if (action.action === "approve") after(() => suggestRulesForApprovedGrid(params.gridId, user));
  return ok(grid);
});
