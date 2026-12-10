import { expect, test } from "@playwright/test";

test("four-page case restructure, dynamic details, dismissal reason, free-text letter, and stamp assistant work", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Prüfschwelle überschritten")).toBeVisible();

  const stampBtn = page.getByRole("button", { name: "Prüfassistent öffnen (Amtsstempel)" });
  await expect(stampBtn).toBeVisible();

  await page.getByRole("button", { name: "Beispielfall öffnen" }).click();

  const stepper = page.getByRole("navigation", { name: "Prüfschritte" });
  await expect(stepper.getByRole("button", { name: /Bieterübersicht/ })).toHaveAttribute("aria-current", "step");
  await expect(page.locator(".bid-mini-list")).toBeVisible();
  await expect(page.locator(".estimate-informal")).toContainText("607.947,00 €");
  await expect(page.locator(".bidder-details")).toContainText("Schnellabriss Muster GmbH");
  await expect(page.locator("#risks")).toContainText("Angebot Bieter D");

  await page.locator(".bid-mini-list").getByRole("button", { name: /Muster-Abbruch Solide GmbH/ }).click();
  await expect(page.locator(".bidder-details")).toContainText("Muster-Abbruch Solide GmbH");
  await expect(page.locator("#risks")).toContainText("Angebot Bieter A");
  await page.locator(".bid-mini-list").getByRole("button", { name: /Schnellabriss Muster GmbH/ }).click();

  await page.getByRole("button", { name: "Weiter: Preisspiegel" }).click();
  await expect(stepper.getByRole("button", { name: /Preisspiegel/ })).toHaveAttribute("aria-current", "step");
  await expect(page.locator("#breakdown")).toBeVisible();
  await expect(page.locator("#prices")).toBeVisible();

  await page.getByRole("button", { name: "Weiter: Issue-Tracker" }).click();
  await expect(stepper.getByRole("button", { name: /Issue-Tracker/ })).toHaveAttribute("aria-current", "step");
  await expect(page.locator("#findings")).toBeVisible();

  const firstCard = page.locator("#findings .flag").first();
  await firstCard.getByRole("button", { name: "Ins Schreiben aufnehmen", exact: true }).click();
  const secondCard = page.locator("#findings .flag").nth(1);
  await secondCard.getByRole("button", { name: "Kein Problem", exact: true }).click();
  const reasonInput = secondCard.getByLabel("Begründung (warum kein Problem)");
  await expect(reasonInput).toBeFocused();
  await expect(secondCard.getByText("Begründung erforderlich")).toBeVisible();
  await reasonInput.fill("Baustellenzufahrt separat geprüft.");
  await expect(secondCard.getByText("Begründung erfasst")).toBeVisible();

  await page.getByRole("button", { name: "Zum Schreiben (1)", exact: true }).click();
  await expect(stepper.getByRole("button", { name: /Brief an Bieter/ })).toHaveAttribute("aria-current", "step");
  await page.getByRole("button", { name: "Entwurf erstellen" }).click();
  await expect(page.locator("#letter textarea")).not.toHaveValue("", { timeout: 25_000 });

  await page.locator(".letter-bidders").getByRole("button", { name: /Muster-Abbruch Solide GmbH/ }).click();
  await expect(page.getByText(/aktuell keine Issues aufgenommen/)).toBeVisible();
  const freeBody = page.locator("#letter textarea");
  await expect(freeBody).toHaveValue("");
  await freeBody.fill("Bitte bestätigen Sie die Ausführungsfrist.");
  await expect(freeBody).toHaveValue("Bitte bestätigen Sie die Ausführungsfrist.");

  await stampBtn.click();
  const dialog = page.getByRole("dialog", { name: "Prüfassistent" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Warum diese Warnstufe?" }).click();
  await expect(dialog.locator(".chat-assistant")).toContainText("23,0 %");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  await page.getByRole("button", { name: "EN", exact: true }).click();
  const enStepper = page.getByRole("navigation", { name: "Review steps" });
  await expect(enStepper.getByRole("button", { name: /Letter to bidder/ })).toHaveAttribute("aria-current", "step");
  await page.getByRole("button", { name: "Back to issue tracker" }).click();
  await expect(enStepper.getByRole("button", { name: /Issue tracker/ })).toHaveAttribute("aria-current", "step");
  await page.getByRole("button", { name: "Back to price table" }).click();
  await expect(enStepper.getByRole("button", { name: /Price table/ })).toHaveAttribute("aria-current", "step");
  await page.getByRole("button", { name: "Back to bidder overview" }).click();
  await expect(enStepper.getByRole("button", { name: /Bidder overview/ })).toHaveAttribute("aria-current", "step");

  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole("button", { name: "Next: Price table" }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole("button", { name: "Next: Issue tracker" }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole("button", { name: /^Next: Letter to bidder/ }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
