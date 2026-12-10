import { expect, test } from "@playwright/test";

test("the price table and warning call out item numbers and units in plain language", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Prüfschwelle überschritten")).toBeVisible();
  await page.getByRole("button", { name: "Beispielfall öffnen" }).click();
  await page.getByRole("button", { name: "Weiter: Preisspiegel" }).click();

  const table = page.locator("#prices");
  await expect(table.getByRole("columnheader", { name: "Positionsnummer" })).toBeVisible();
  await expect(table.getByRole("cell", { name: "1 pauschal", exact: true }).first()).toBeVisible();
  await table.getByRole("button", { name: /Bieter D, Position 01\.0010/ }).click();
  const finding = page.locator(".flag.is-selected");
  await expect(finding.getByText(/Position 01\.0010/).first()).toBeVisible();

  await page.getByRole("button", { name: "EN", exact: true }).click();
  await expect(finding.getByText(/Item 01\.0010/).first()).toBeVisible();
  await page.getByRole("button", { name: "Back to price table" }).click();
  await expect(table.getByRole("columnheader", { name: "Item number" })).toBeVisible();
  await expect(table.getByRole("cell", { name: "1 lump sum", exact: true }).first()).toBeVisible();
});
