import { resolve } from "node:path";

import { expect, test } from "@playwright/test";

const screenshotDir = process.env.VERGABEGUARD_SCREENSHOT_DIR;
const hideDevOverlay = "nextjs-portal { display: none !important; }";

test("demo case loads and is captured", async ({ page }, testInfo) => {
  await page.goto("/");
  await expect(page.getByText("Prüfschwelle überschritten")).toBeVisible();
  await page.getByRole("button", { name: "Beispielfall öffnen" }).click();

  await expect(page.getByRole("heading", { name: "Bieterübersicht (Miniliste)" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Fehlende Leistungen im LV: Schadstoffe" })).toBeVisible();
  await expect(page.getByText("Position 02.0010:")).toBeVisible();
  const outputPath = (filename: string) => screenshotDir ? resolve(screenshotDir, filename) : testInfo.outputPath(filename);

  await page.screenshot({ path: outputPath("demo-loaded.png"), style: hideDevOverlay });
  await page.screenshot({ path: outputPath("demo-loaded-full.png"), fullPage: true, style: hideDevOverlay });

  await page.getByRole("button", { name: "Weiter: Preisspiegel" }).click();
  await expect(page.getByRole("heading", { name: "Preisspiegel" })).toBeVisible();
});
