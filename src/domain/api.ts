/** Shapes shared by the API and its client. Every response is { data } or { error }. */

export type ApiErrorCode =
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "invalid_request"
  | "conflict"
  /** The monthly AI spending cap is reached; an admin can raise it in Settings. */
  | "ai_budget_reached"
  /** The AI provider failed or returned something unusable; trying again usually works. */
  | "ai_unavailable"
  | "internal_error";

export type ApiErrorBody = {
  error: {
    code: ApiErrorCode;
    message: string;
    /** Field-level problems, keyed by dotted path, for invalid_request. */
    fields?: Record<string, string[]>;
  };
};

export type ApiSuccessBody<T> = { data: T };
