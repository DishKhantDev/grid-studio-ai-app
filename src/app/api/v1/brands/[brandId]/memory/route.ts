import { authed, ok } from "@/server/api/handler";
import { getBrandMemory } from "@/server/services/memory";

type Params = { brandId: string };

/** The brand's rules, suggestions, recent use, approved grids and feedback history. */
export const GET = authed<Params>(async ({ params }) => ok(await getBrandMemory(params.brandId)));
