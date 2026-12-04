import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/** Checks a page against WCAG 2.2 A and AA rules and lists anything that fails. */
async function expectNoViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  const summary = results.violations.map(
    (violation) =>
      `${violation.id} (${violation.impact}): ${violation.help}\n  ${violation.nodes
        .slice(0, 5)
        .map((node) => node.target.join(" "))
        .join("\n  ")}`,
  );
  expect(summary, summary.join("\n\n")).toEqual([]);
}

/** Waits until the page has finished loading its data (no skeletons or spinners left). */
async function settle(page: Page) {
  await page.waitForLoadState("networkidle");
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
}

/** The first link on the page whose path matches, such as a brand or grid page. */
async function firstLink(page: Page, pattern: RegExp): Promise<string | undefined> {
  const hrefs = await page
    .locator("a[href]")
    .evaluateAll((links) => links.map((link) => link.getAttribute("href") ?? ""));
  return hrefs.find((href) => pattern.test(href));
}

test("sign-in page", async ({ browser }) => {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  await page.goto("/sign-in");
  await settle(page);
  await expectNoViolations(page);
  await context.close();
});

for (const [name, path] of [
  ["dashboard", "/"],
  ["brands", "/brands"],
  ["new brand", "/brands/new"],
  ["new grid", "/grids/new"],
  ["history", "/history"],
  ["settings", "/settings"],
] as const) {
  test(`${name} page`, async ({ page }) => {
    await page.goto(path);
    await settle(page);
    await expectNoViolations(page);
  });
}

test("brand pages and the grid editor", async ({ page }) => {
  // The seeded brands have grids, so these pages have real content to check.
  await page.goto("/brands");
  await settle(page);
  const brandPath = await firstLink(page, /^\/brands\/(?!new$|archived$)[^/?#]+$/);
  test.skip(!brandPath, "No brand to check");

  for (const path of [brandPath!, `${brandPath}/assets`, `${brandPath}/memory`]) {
    await test.step(path.replace(/[0-9a-f-]{36}/, "<id>"), async () => {
      await page.goto(path);
      await settle(page);
      await expectNoViolations(page);
    });
  }

  await page.goto(brandPath!);
  await settle(page);
  const gridPath = await firstLink(page, /^\/grids\/(?!new$)[^/?#]+$/);
  if (gridPath) {
    await test.step("grid editor", async () => {
      await page.goto(gridPath);
      await settle(page);
      await expectNoViolations(page);
    });
  }
});
