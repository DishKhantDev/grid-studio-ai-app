import { aiSettingsUpdateSchema } from "@/domain/ai";
import { getAiSettings, setMonthlyCapUsd } from "@/server/ai/budget";
import { authed, ok, readJson } from "@/server/api/handler";

/** Everyone can see this month's AI spend; only the admin changes the cap. */
export const GET = authed(async () => ok(await getAiSettings()));

export const PUT = authed(
  async ({ request }) => {
    const { monthlyCapUsd } = await readJson(request, aiSettingsUpdateSchema);
    await setMonthlyCapUsd(monthlyCapUsd);
    return ok(await getAiSettings());
  },
  { adminOnly: true },
);
