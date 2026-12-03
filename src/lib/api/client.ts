import type { ApiErrorBody, ApiErrorCode, ApiSuccessBody } from "@/domain/api";

/** A failed API call, with a message that is safe to show to the user. */
export class ApiClientError extends Error {
  constructor(
    readonly status: number,
    readonly code: ApiErrorCode,
    message: string,
    readonly fields?: Record<string, string[]>,
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

const OFFLINE_MESSAGE = "Can't reach the server. Check your connection and try again.";

/** Calls our versioned API (/api/v1) and returns `data`, or throws ApiClientError. */
export async function apiFetch<T>(path: `/${string}`, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, {
      ...init,
      headers: {
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new ApiClientError(0, "internal_error", OFFLINE_MESSAGE);
  }

  const body = (await response.json().catch(() => null)) as ApiSuccessBody<T> | ApiErrorBody | null;

  if (!response.ok || !body || "error" in body) {
    const error = body && "error" in body ? body.error : undefined;
    throw new ApiClientError(
      response.status,
      error?.code ?? "internal_error",
      error?.message ?? "Something went wrong. Please try again.",
      error?.fields,
    );
  }
  return body.data;
}
