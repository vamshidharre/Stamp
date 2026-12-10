import { expect, test } from "@playwright/test";

test("guided three-step case review works in German and English on desktop and mobile", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Prüfschwelle überschritten")).toBeVisible();
  await page.getByRole("button", { name: "Beispielfall öffnen" }).click();

  const stepper = page.getByRole("navigation", { name: "Prüfschritte" });
  await expect(stepper.getByRole("button", { name: /Vergleichen/ })).toHaveAttribute("aria-current", "step");
  await expect(page.locator("#prices")).toBeVisible();
  await expect(page.locator("#breakdown")).toBeVisible();
  await expect(page.locator("#findings")).toHaveCount(0);
  await expect(page.locator("#risks")).toHaveCount(0);
  await expect(page.locator("#letter")).toHaveCount(0);

  await page.getByRole("button", { name: "9 Hinweise prüfen" }).click();
  await expect(stepper.getByRole("button", { name: /Hinweise prüfen/ })).toHaveAttribute("aria-current", "step");
  await expect(page.locator("#findings")).toBeVisible();
  await expect(page.locator("#risks")).toBeVisible();
  await expect(page.locator("#prices")).toHaveCount(0);
  await expect(page.locator("#letter")).toHaveCount(0);

  const addButtons = page.locator("#findings").getByRole("button", { name: "Ins Schreiben aufnehmen", exact: true });
  await addButtons.nth(0).click();
  await addButtons.nth(1).click();
  await expect(page.getByRole("button", { name: "Zum Schreiben (2)", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Zum Schreiben (2)", exact: true }).click();
  await expect(stepper.getByRole("button", { name: /Schreiben senden/ })).toHaveAttribute("aria-current", "step");
  await expect(page.locator("#letter")).toBeVisible();
  await expect(page.locator("#letter .letter-flag-chips li")).toHaveCount(2);
  await expect(page.locator("#prices")).toHaveCount(0);
  await expect(page.locator("#findings")).toHaveCount(0);

  await page.getByRole("button", { name: "EN", exact: true }).click();
  const enStepper = page.getByRole("navigation", { name: "Review steps" });
  await expect(enStepper.getByRole("button", { name: /Send letter/ })).toHaveAttribute("aria-current", "step");
  await expect(page.getByRole("button", { name: "Create draft" })).toBeVisible();
  await page.getByRole("button", { name: "Back to warnings" }).click();
  await expect(enStepper.getByRole("button", { name: /Check warnings/ })).toHaveAttribute("aria-current", "step");
  await page.getByRole("button", { name: "Back to compare" }).click();
  await expect(enStepper.getByRole("button", { name: /Compare/ })).toHaveAttribute("aria-current", "step");
  await expect(page.getByRole("button", { name: "Check 9 warnings" })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole("button", { name: "Check 9 warnings" }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole("button", { name: "Draft letter (2)" }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
