import type { ApiErrorCode } from "@/domain/api";

const STATUS: Record<ApiErrorCode, number> = {
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  invalid_request: 400,
  conflict: 409,
  ai_budget_reached: 429,
  ai_unavailable: 502,
  internal_error: 500,
};

/** An expected failure with a message that is safe to show to the user. */
export class ApiError extends Error {
  readonly status: number;

  constructor(
    readonly code: ApiErrorCode,
    message: string,
    readonly fields?: Record<string, string[]>,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = STATUS[code];
  }
}

export const notFound = (what = "This item") => new ApiError("not_found", `${what} wasn't found.`);
