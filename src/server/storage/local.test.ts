import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { createLocalStorage, localPath, verifyLocalSignature } from "./local";

const SECRET = "test-secret-that-is-long-enough-for-hmac";

function paramsOf(url: string) {
  const params = new URL(url, "http://localhost").searchParams;
  return {
    key: params.get("key") ?? "",
    expires: Number(params.get("expires")),
    signature: params.get("signature") ?? "",
  };
}

describe("localPath", () => {
  it("resolves keys inside the uploads folder", () => {
    expect(localPath("brands/b/logo/x.png")).toBe(
      resolve(".data", "uploads", "brands", "b", "logo", "x.png"),
    );
  });

  it.each(["../secret.txt", "brands/../../.env.local", "/etc/passwd"])("refuses %j", (key) => {
    expect(() => localPath(key)).toThrow("Invalid storage key");
  });
});

describe("signed local URLs", () => {
  const storage = createLocalStorage(SECRET);

  it("verifies a read URL it created", async () => {
    const { key, expires, signature } = paramsOf(await storage.getReadUrl("brands/b/logo/x.png"));
    expect(verifyLocalSignature(SECRET, "GET", key, expires, signature)).toBe(true);
  });

  it("does not let a read URL be used for uploads", async () => {
    const { key, expires, signature } = paramsOf(await storage.getReadUrl("brands/b/logo/x.png"));
    expect(verifyLocalSignature(SECRET, "PUT", key, expires, signature)).toBe(false);
  });

  it("rejects a changed key, a wrong secret or an expired link", async () => {
    const target = await storage.createUploadTarget({
      key: "brands/b/logo/x.png",
      contentType: "image/png",
    });
    const { key, expires, signature } = paramsOf(target.url);

    expect(verifyLocalSignature(SECRET, "PUT", key, expires, signature)).toBe(true);
    expect(verifyLocalSignature(SECRET, "PUT", "brands/other.png", expires, signature)).toBe(false);
    expect(verifyLocalSignature("another-secret", "PUT", key, expires, signature)).toBe(false);
    expect(verifyLocalSignature(SECRET, "PUT", key, Date.now() - 1, signature)).toBe(false);
    expect(verifyLocalSignature(SECRET, "PUT", key, expires, "short")).toBe(false);
  });
});
