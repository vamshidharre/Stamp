import { expect, test } from "@playwright/test";

test("the case summary shows the next review step in German and English", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Prüfschwelle überschritten")).toBeVisible();
  await page.getByRole("button", { name: "Beispielfall öffnen" }).click();

  const nextButton = page.locator(".alert-next-step");
  await expect(nextButton).toHaveText("9 Hinweise prüfen");

  await page.getByRole("button", { name: "EN", exact: true }).click();
  await expect(nextButton).toHaveText("Review 9 flags");

  await page.getByRole("button", { name: /Muster-Abbruch Solide GmbH/ }).click();
  await expect(nextButton).toHaveText("Review flags for another bidder");
  await page.getByRole("button", { name: "DE", exact: true }).click();
  await expect(nextButton).toHaveText("Hinweise bei einem anderen Bieter prüfen");

  await nextButton.click();
  const firstFlag = page.locator("#findings > .flags-wrap .flag.is-selected");
  await expect(firstFlag).toBeFocused();
  await expect(nextButton).toHaveText("9 Hinweise prüfen");

  await firstFlag.getByRole("button", { name: "Ins Schreiben aufnehmen", exact: true }).click();
  await expect(nextButton).toHaveText("8 Hinweise prüfen");

  for (let i = 0; i < 8; i++) {
    await nextButton.click();
    const selected = page.locator("#findings > .flags-wrap .flag.is-selected");
    await expect(selected).toBeFocused();
    await selected.getByRole("button", { name: "Kein Problem", exact: true }).click();
  }

  await expect(nextButton).toHaveText("Zum Aufklärungsschreiben");
  await page.getByRole("button", { name: "EN", exact: true }).click();
  await expect(nextButton).toHaveText("Go to clarification letter");
  await nextButton.click();
  await expect(page.locator("#letter h2")).toBeFocused();

  await page.getByRole("button", { name: "Create draft", exact: true }).click();
  await expect(page.locator("#letter article")).toBeVisible();
  await expect(nextButton).toHaveCount(0);
});
