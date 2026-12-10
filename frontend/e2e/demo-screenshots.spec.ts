import { expect, test } from "@playwright/test";

const screenshotDir = process.env.VERGABEGUARD_SCREENSHOT_DIR ?? "e2e/screenshots";
const hideDevOverlay = "nextjs-portal { display: none !important; }";

test("demo case loads and is captured", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Beispielfall öffnen" }).click();

  await expect(page.getByRole("heading", { name: "Preisspiegel" })).toBeVisible();
  await expect(page.getByText("Claude liest das Leistungsverzeichnis")).toBeHidden();
  await expect(page.getByText("OZ 02.0010:")).toBeVisible();
  await page.waitForLoadState("networkidle");

  await page.screenshot({ path: `${screenshotDir}/demo-loaded.png`, style: hideDevOverlay });
  await page.screenshot({ path: `${screenshotDir}/demo-loaded-full.png`, fullPage: true, style: hideDevOverlay });
});
