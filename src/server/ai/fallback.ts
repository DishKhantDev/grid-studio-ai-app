/**
 * Model fallback: when the main model is overloaded, the same request goes to a lighter model.
 * Pure code (no server-only imports) so it can be unit tested.
 */

import { APICallError, RetryError } from "ai";

/** The error the provider actually returned, unwrapped from the SDK's retry wrapper. */
export function providerError(error: unknown): unknown {
  return RetryError.isInstance(error) ? error.lastError : error;
}

/**
 * True when the provider turned the request away for lack of capacity or quota
 * (503 "high demand", 429 "too many requests"). Another model may still have room.
 */
export function isOverloaded(error: unknown): boolean {
  const cause = providerError(error);
  return APICallError.isInstance(cause) && (cause.statusCode === 503 || cause.statusCode === 429);
}

/**
 * True when the key's plan has no quota at all for the model ("limit: 0"), as on Gemini's
 * free tier for image models. Waiting won't help; only a key with billing will.
 */
export function hasNoQuota(error: unknown): boolean {
  const cause = providerError(error);
  return (
    APICallError.isInstance(cause) && cause.statusCode === 429 && /limit: 0\b/.test(cause.message)
  );
}

/**
 * Runs `attempt` with each model in turn. Moves on only when a model is overloaded;
 * any other error (a bad reply, a timeout, the budget cap) stops at once.
 */
export async function withFallback<M, T>(
  models: readonly M[],
  attempt: (model: M, isLast: boolean) => Promise<T>,
  onFallback?: (from: M, to: M) => void,
): Promise<T> {
  for (const [index, model] of models.entries()) {
    const next = models[index + 1];
    try {
      return await attempt(model, next === undefined);
    } catch (error) {
      if (next === undefined || !isOverloaded(error)) throw error;
      onFallback?.(model, next);
    }
  }
  throw new Error("withFallback needs at least one model.");
}
