import { APICallError, RetryError } from "ai";
import { describe, expect, it, vi } from "vitest";

import { hasNoQuota, isOverloaded, withFallback } from "./fallback";

const apiError = (statusCode: number) =>
  new APICallError({
    message: `Provider error ${statusCode}`,
    url: "https://example.test",
    requestBodyValues: {},
    statusCode,
  });

const retried = (statusCode: number) =>
  new RetryError({
    message: "Failed after 2 attempts.",
    reason: "maxRetriesExceeded",
    errors: [apiError(statusCode), apiError(statusCode)],
  });

describe("isOverloaded", () => {
  it("is true for busy and rate-limited replies, including after retries", () => {
    expect(isOverloaded(apiError(503))).toBe(true);
    expect(isOverloaded(apiError(429))).toBe(true);
    expect(isOverloaded(retried(503))).toBe(true);
  });

  it("is false for other failures", () => {
    expect(isOverloaded(apiError(400))).toBe(false);
    expect(isOverloaded(apiError(500))).toBe(false);
    expect(isOverloaded(new Error("timeout"))).toBe(false);
  });
});

describe("hasNoQuota", () => {
  const quotaError = (limit: number) =>
    new APICallError({
      message: `Quota exceeded for metric: free_tier_requests, limit: ${limit}, model: image`,
      url: "https://example.test",
      requestBodyValues: {},
      statusCode: 429,
    });

  it("is true only when the plan has no quota for the model", () => {
    expect(hasNoQuota(quotaError(0))).toBe(true);
    expect(hasNoQuota(quotaError(10))).toBe(false);
    expect(hasNoQuota(apiError(429))).toBe(false);
    expect(hasNoQuota(apiError(503))).toBe(false);
  });
});

describe("withFallback", () => {
  it("uses the first model when it answers", async () => {
    const attempt = vi.fn(async (model: string) => `from ${model}`);
    await expect(withFallback(["main", "light"], attempt)).resolves.toBe("from main");
    expect(attempt).toHaveBeenCalledTimes(1);
    expect(attempt).toHaveBeenCalledWith("main", false);
  });

  it("moves to the next model when the first is overloaded", async () => {
    const onFallback = vi.fn();
    const attempt = vi.fn(async (model: string) => {
      if (model === "main") throw retried(503);
      return `from ${model}`;
    });
    await expect(withFallback(["main", "light"], attempt, onFallback)).resolves.toBe("from light");
    expect(attempt).toHaveBeenLastCalledWith("light", true);
    expect(onFallback).toHaveBeenCalledWith("main", "light");
  });

  it("stops at once on errors that another model wouldn't fix", async () => {
    const attempt = vi.fn(async () => {
      throw apiError(400);
    });
    await expect(withFallback(["main", "light"], attempt)).rejects.toMatchObject({
      statusCode: 400,
    });
    expect(attempt).toHaveBeenCalledTimes(1);
  });

  it("rethrows the last model's error when every model is overloaded", async () => {
    const attempt = vi.fn(async (model: string) => {
      throw model === "main" ? apiError(503) : apiError(429);
    });
    await expect(withFallback(["main", "light"], attempt)).rejects.toMatchObject({
      statusCode: 429,
    });
    expect(attempt).toHaveBeenCalledTimes(2);
  });
});
