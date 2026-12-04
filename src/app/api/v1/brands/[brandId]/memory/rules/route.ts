import { memoryRulesSchema } from "@/domain/memory";
import { authed, ok, readJson } from "@/server/api/handler";
import { updateRules } from "@/server/services/memory";

type Params = { brandId: string };

/** Replaces the brand's approved visual rules. Every group is sent. */
export const PUT = authed<Params>(async ({ request, params }) => {
  const { rules } = await readJson(request, memoryRulesSchema);
  return ok(await updateRules(params.brandId, rules));
});
