import { expect, test } from "@playwright/test";

import { brandIdFrom, deleteBrand, logoPng, testName } from "./support";

/**
 * The designer's main path from the brief: brand → assets → grid → direction → review →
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
    await test.step("create a brand with AI off", async () => {
      await page.goto("/brands/new");
      await page.getByLabel("Brand name").fill(brandName);
      await page.getByLabel("Industry or category").fill("Testing");
      await page.getByLabel("Short description").fill("Made by an automated test. Safe to delete.");
      const hex = page.getByLabel("Hex");
      await hex.nth(0).fill("#1E4A38");
      await hex.nth(1).fill("#C9A227");
      const ai = page.getByRole("switch", { name: "Use AI for this brand" });
      // By keyboard: the sticky save bar can cover the switch at the end of the form.
      await ai.focus();
      await page.keyboard.press("Space");
      await expect(ai).not.toBeChecked();
      await page.getByRole("button", { name: "Create brand" }).click();
      await expect(page).toHaveURL(/\/brands\/[^/]+\/assets$/);
      brandId = brandIdFrom(page.url());
    });

    await test.step("upload a primary logo", async () => {
      await page.locator('input[type="file"]').setInputFiles({
        name: "e2e-logo.png",
        mimeType: "image/png",
        buffer: await logoPng(),
      });
      await expect(page.getByText("Added", { exact: true })).toBeVisible({ timeout: 60_000 });
    });

    await test.step("start a grid", async () => {
      await page.goto(`/grids/new?brand=${brandId}`);
      const create = page.getByRole("button", { name: "Create grid" });
      await expect(create).toBeEnabled();
      await create.click();
      await expect(page).toHaveURL(/\/grids\/[^/]+$/);
    });

    await test.step("make directions from templates and choose one", async () => {
      await page.getByRole("button", { name: "Create directions" }).click();
      await expect(page.getByRole("heading", { name: "Directions" })).toBeVisible({
        timeout: 60_000,
      });
      await page.getByRole("button", { name: "Plan all grids" }).click();
      const choose = page.getByRole("button", { name: /^Choose / }).first();
      await expect(choose).toBeEnabled({ timeout: 60_000 });
      await choose.click();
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
