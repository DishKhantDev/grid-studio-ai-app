import { authed, ok } from "@/server/api/handler";

export const GET = authed(async ({ user }) => ok(user));
