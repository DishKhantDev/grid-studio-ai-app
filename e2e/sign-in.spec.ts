import { expect, test } from "@playwright/test";

import { adminCredentials, signIn } from "./support";

// These start signed out.
test.use({ storageState: { cookies: [], origins: [] } });

test("a signed-out visitor is sent to sign in, then back to the page they wanted", async ({
  page,
}) => {
  await page.goto("/brands");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fbrands$/);

  const { email, password } = adminCredentials();
  await signIn(page, email, password);
  await expect(page).toHaveURL("/brands");
  await expect(page.getByRole("heading", { level: 1, name: "Brands" })).toBeVisible();
});

test("a wrong password shows an error and stays on sign-in", async ({ page }) => {
  const { email } = adminCredentials();
  await page.goto("/sign-in");
  await signIn(page, email, "not-the-right-password");
  await expect(
    page.getByRole("alert").filter({ hasText: /invalid email or password/i }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/sign-in/);
});
