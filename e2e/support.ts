import { expect, type APIRequestContext, type Page } from "@playwright/test";
import sharp from "sharp";

/** The seeded admin account. The password comes from the environment and is never logged. */
export function adminCredentials() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.DEV_SEED_PASSWORD;
  if (!email || !password) {
    throw new Error(
      "Set ADMIN_EMAIL and DEV_SEED_PASSWORD (and AUTH_DEV_LOGIN=true), then run `bun run db:seed`.",
    );
  }
  return { email, password };
}

export async function signIn(page: Page, email: string, password: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

/** A unique name, so test data never clashes with real brands or an earlier run. */
export function testName(prefix: string) {
  return `E2E ${prefix} ${Date.now().toString(36)}`;
}

/** A small logo on a transparent background, made fresh for each run. */
export async function logoPng(): Promise<Buffer> {
  const mark = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="160">
      <rect x="10" y="30" width="100" height="100" rx="20" fill="#1E4A38"/>
      <rect x="140" y="60" width="320" height="40" rx="8" fill="#1E4A38"/>
    </svg>`,
  );
  return sharp(mark).png().toBuffer();
}

/** Admin-only permanent delete, used to clean up after a test. Missing brands are fine. */
export async function deleteBrand(request: APIRequestContext, brandId: string) {
  const response = await request.delete(`/api/v1/brands/${brandId}`);
  expect([200, 404]).toContain(response.status());
}

/** The brand id from a URL like /brands/<id>/assets. */
export function brandIdFrom(url: string) {
  const match = /\/brands\/([^/?#]+)/.exec(url);
  if (!match?.[1]) throw new Error(`No brand id in ${url}`);
  return match[1];
}
