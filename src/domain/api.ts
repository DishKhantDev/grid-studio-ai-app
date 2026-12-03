/** Shapes shared by the API and its client. Every response is { data } or { error }. */

export type ApiErrorCode =
  "unauthorized" | "forbidden" | "not_found" | "invalid_request" | "conflict" | "internal_error";

export type ApiErrorBody = {
  error: {
    code: ApiErrorCode;
    message: string;
    /** Field-level problems, keyed by dotted path, for invalid_request. */
    fields?: Record<string, string[]>;
  };
};

export type ApiSuccessBody<T> = { data: T };
