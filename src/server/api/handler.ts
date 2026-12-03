import "server-only";

import { unstable_rethrow } from "next/navigation";
import { z } from "zod";

import type { ApiErrorBody, ApiSuccessBody } from "@/domain/api";
import { auth } from "@/server/auth/auth";
import type { CurrentUser } from "@/server/auth/session";

import { ApiError } from "./errors";

type RouteContext<P> = { params: Promise<P> };

type HandlerArgs<P> = {
  request: Request;
  params: P;
  user: CurrentUser;
};

type Options = { adminOnly?: boolean };

export function ok<T>(data: T, init?: ResponseInit): Response {
  return Response.json({ data } satisfies ApiSuccessBody<T>, init);
}

function errorResponse(error: unknown): Response {
  if (error instanceof ApiError) {
    const body: ApiErrorBody = {
      error: { code: error.code, message: error.message, fields: error.fields },
    };
    return Response.json(body, { status: error.status });
  }
  if (error instanceof z.ZodError) {
    const body: ApiErrorBody = {
      error: {
        code: "invalid_request",
        message: "Some fields need attention.",
        fields: z.flattenError(error).fieldErrors as Record<string, string[]>,
      },
    };
    return Response.json(body, { status: 400 });
  }
  console.error("[api] Unexpected error", error);
  const body: ApiErrorBody = {
    error: { code: "internal_error", message: "Something went wrong. Please try again." },
  };
  return Response.json(body, { status: 500 });
}

async function userFromRequest(request: Request): Promise<CurrentUser | null> {
  const result = await auth.api.getSession({ headers: request.headers });
  if (!result) return null;
  const { user } = result;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    image: user.image ?? null,
    role: user.role === "admin" ? "admin" : "designer",
  };
}

/**
 * Wraps an API route: checks the session (and admin role if asked), then turns thrown
 * errors into consistent JSON responses.
 */
export function authed<P = Record<string, never>>(
  handler: (args: HandlerArgs<P>) => Promise<Response>,
  options: Options = {},
) {
  return async (request: Request, context: RouteContext<P>): Promise<Response> => {
    try {
      const user = await userFromRequest(request);
      if (!user) throw new ApiError("unauthorized", "Please sign in to continue.");
      if (options.adminOnly && user.role !== "admin") {
        throw new ApiError("forbidden", "Only the admin can do this.");
      }
      return await handler({ request, params: await context.params, user });
    } catch (error) {
      // Let Next.js handle its own control-flow errors (prerender bail-out, redirect, notFound).
      unstable_rethrow(error);
      return errorResponse(error);
    }
  };
}

/** Parses a JSON body against a schema. Invalid input becomes a 400 response. */
export async function readJson<S extends z.ZodType>(
  request: Request,
  schema: S,
): Promise<z.infer<S>> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new ApiError("invalid_request", "The request body must be valid JSON.");
  }
  return schema.parse(raw);
}
