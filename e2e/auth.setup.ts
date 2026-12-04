import { expect, test as setup } from "@playwright/test";

import { adminCredentials, signIn } from "./support";

const storageState = "e2e/.auth/admin.json";

setup("sign in as the admin", async ({ page }) => {
  const { email, password } = adminCredentials();
  await page.goto("/sign-in");
  await signIn(page, email, password);
  await expect(page).toHaveURL("/");
  await page.context().storageState({ path: storageState });
});
