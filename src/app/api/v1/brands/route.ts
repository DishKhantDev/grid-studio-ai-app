import { authed, ok } from "@/server/api/handler";
import { listBrands } from "@/server/services/brands";

export const GET = authed(async () => ok(await listBrands()));
