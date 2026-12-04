import { authed, ok } from "@/server/api/handler";
import { listApprovedGrids } from "@/server/services/memory";

/** Approved grids for every brand, newest month first. `?brandId=` narrows to one brand. */
export const GET = authed(async ({ request }) => {
  const brandId = new URL(request.url).searchParams.get("brandId") || undefined;
  return ok(await listApprovedGrids(brandId));
});
