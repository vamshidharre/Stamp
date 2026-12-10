import { expect, test } from "@playwright/test";

test("interactive bidder history, outcome recording and EN switch", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Rückbau Grundschule Musterstadt/ }).click();
  await expect(page.getByText("Erfahrungsregister (§ 16b VOB/A) · Bieter D")).toBeVisible();
  await expect(page.getByText("? Tiefere Prüfung empfohlen")).toBeVisible();

  await page.getByRole("button", { name: /Muster-Abbruch Solide GmbH/ }).click();
  await expect(page.getByText("Erfahrungsregister (§ 16b VOB/A) · Bieter A")).toBeVisible();
  await expect(page.getByText("Bisher unauffällig")).toBeVisible();

  await page.getByRole("button", { name: "Projektabschluss erfassen" }).click();
  await page.getByLabel("Projektbezeichnung").fill("Neubau Sporthalle Süd (fiktiv)");
  await page.getByLabel("Auftragssumme (€)").fill("200000");
  await page.getByLabel("Schlussrechnung (€)").fill("250000");
  await page.getByLabel("Verzug (Tage)").fill("40");
  await page.getByRole("button", { name: "Abschluss speichern" }).click();
  await expect(page.getByText("Neubau Sporthalle Süd (fiktiv)")).toBeVisible();
  await expect(page.getByText("Neu erfasst")).toBeVisible();

  await page.getByRole("button", { name: "EN", exact: true }).click();
  await expect(page.getByText("Municipal project history (§ 16b VOB/A) · Bidder A")).toBeVisible();
});
