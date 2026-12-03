import { gridCreateSchema } from "@/domain/grids";
import { authed, ok, readJson } from "@/server/api/handler";
import { createGrid, listGrids } from "@/server/services/grids";

export const GET = authed(async ({ request }) => {
  const url = new URL(request.url);
  const limit = Number(url.searchParams.get("limit"));
  return ok(
    await listGrids({
      brandId: url.searchParams.get("brandId") ?? undefined,
      limit: Number.isInteger(limit) && limit > 0 ? Math.min(limit, 100) : undefined,
    }),
  );
});

export const POST = authed(async ({ request, user }) => {
  const values = await readJson(request, gridCreateSchema);
  return ok(await createGrid(values, user), { status: 201 });
});
