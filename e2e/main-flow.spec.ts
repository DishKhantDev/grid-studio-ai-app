import { expect, test } from "@playwright/test";

import { deleteBrand, logoPng, testName } from "./support";

/**
 * The designer's main path: a brand with its logo → a brief → pick an idea → review →
 * approval → export. AI is off for the test brand, so it uses templates and costs nothing.
 */
test("a designer takes a brand from setup to an approved, exported grid", async ({
  page,
  request,
}) => {
  test.setTimeout(300_000);
  const brandName = testName("flow");
  let brandId: string | undefined;

  try {
    await test.step("create a brand with its logo and AI off", async () => {
      await page.goto("/brands/new");
      await page.getByLabel("Brand name").fill(brandName);
      await page
        .getByLabel("What does the brand do?")
        .fill("Made by an automated test. Safe to delete.");
      await page.getByRole("textbox", { name: "Primary colour", exact: true }).fill("#1E4A38");
      await page.getByRole("textbox", { name: "Secondary colour", exact: true }).fill("#C9A227");
      await page.locator('input[type="file"]').setInputFiles({
        name: "e2e-logo.png",
        mimeType: "image/png",
        buffer: await logoPng(),
      });

      await page.getByRole("button", { name: /More details/ }).click();
      const ai = page.getByRole("switch", { name: "Use AI for this brand" });
      // By keyboard: the sticky save bar can cover the switch at the end of the form.
      await ai.focus();
      await page.keyboard.press("Space");
      await expect(ai).not.toBeChecked();

      await page.getByRole("button", { name: "Create brand" }).click();
      // With a logo, the next stop is the brief for the first grid.
      await expect(page).toHaveURL(/\/grids\/new\?brand=/, { timeout: 60_000 });
      brandId = new URL(page.url()).searchParams.get("brand") ?? undefined;
      expect(brandId).toBeTruthy();
    });

    await test.step("write a brief and get ideas", async () => {
      await page
        .getByLabel("What's this grid about?")
        .fill("Launch of the test range. Calm and confident.");
      const start = page.getByRole("button", { name: "Create from templates" });
      await expect(start).toBeEnabled();
      await start.click();
      await expect(page).toHaveURL(/\/grids\/[^/?]+$/, { timeout: 60_000 });
    });

    await test.step("pick an idea", async () => {
      await expect(page.getByRole("heading", { name: "Pick an idea" })).toBeVisible({
        timeout: 90_000,
      });
      const use = page.getByRole("button", { name: "Use this idea" }).first();
      await expect(use).toBeEnabled();
      await use.click();
      await expect(page.getByRole("button", { name: "Send for review" })).toBeVisible({
        timeout: 60_000,
      });
    });

    await test.step("send for review and approve", async () => {
      await page.getByRole("button", { name: "Send for review" }).click();
      const send = page.getByRole("dialog");
      await expect(send.getByLabel("Version name")).not.toHaveValue("");
      await send.getByRole("button", { name: "Send for review" }).click();
      await expect(send).toBeHidden();

      await page.getByRole("button", { name: "Approve", exact: true }).click();
      const approve = page.getByRole("alertdialog").or(page.getByRole("dialog"));
      await approve.getByRole("button", { name: "Approve", exact: true }).click();
      await expect(page.getByText(/^Approved/).first()).toBeVisible();
    });

    await test.step("export the approved grid as a PNG", async () => {
      await page.getByRole("button", { name: "Export", exact: true }).first().click();
      const dialog = page.getByRole("dialog");
      const exportButton = dialog.getByRole("button", { name: "Export", exact: true });
      await expect(exportButton).toBeEnabled();
      const download = page.waitForEvent("download", { timeout: 90_000 });
      await exportButton.click();
      const file = (await download).suggestedFilename();
      expect(file).toMatch(/_\d{4}-\d{2}_grid_v\d+\.png$/);
      expect(file).not.toContain("draft");
      await expect(page.getByRole("button", { name: `Download ${file}` })).toBeVisible();
    });
  } finally {
    if (brandId) await deleteBrand(request, brandId);
  }
});
