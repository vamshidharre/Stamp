import { expect, test } from "@playwright/test";

test("failed case evidence is shown in context in both languages", async ({ page }) => {
  await page.route(/\/api\/cases\/demo\/(risks|explanations|history)$/, (route) =>
    route.fulfill({ status: 503, json: { detail: "Unavailable" } }),
  );

  await page.goto("/");
  await expect(page.getByRole("status").filter({ hasText: /Claude (ohne|aktiv)/ })).toBeVisible();
  await page.getByRole("button", { name: "Beispielfall öffnen" }).click();
  await expect(page.locator("#risks").getByRole("alert")).toHaveText("Schadstoffprüfung konnte nicht geladen werden.");

  await page.getByRole("navigation", { name: "Hauptmenü" }).getByRole("button", { name: "Issue-Tracker" }).click();
  await expect(page.locator("#findings").getByRole("alert")).toHaveText("Erklärungen konnten nicht geladen werden.");
  await expect(page.getByText("Erklärung wird geladen …").first()).toHaveCount(0);

  await page.getByRole("navigation", { name: "Hauptmenü" }).getByRole("button", { name: "Projekthistorie" }).click();
  await expect(page.locator(".history-sheet").getByRole("alert")).toHaveText("Erfahrungsregister konnte nicht geladen werden.");
  await expect(page.getByText("Keine bisherigen Projekte erfasst")).toHaveCount(0);

  await page.getByRole("button", { name: "EN", exact: true }).click();
  await expect(page.locator(".history-sheet").getByRole("alert")).toHaveText("Project history could not be loaded.");
  await page.getByRole("navigation", { name: "Main menu" }).getByRole("button", { name: "Bidder overview" }).click();
  await expect(page.locator("#risks").getByRole("alert")).toHaveText("Hazardous-material review could not be loaded.");
  await page.getByRole("navigation", { name: "Main menu" }).getByRole("button", { name: "Issue tracker" }).click();
  await expect(page.locator("#findings").getByRole("alert")).toHaveText("Explanations could not be loaded.");
  const finding = page.locator("#findings .flag").first();
  await finding.getByText("Explanation and rule", { exact: true }).click();
  await expect(finding.getByText(/^Rule: unit price/)).toBeVisible();
  await expect(finding.getByRole("button", { name: "Add to letter", exact: true })).toBeEnabled();
});

test("a draft stays available when clipboard access fails", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async () => { throw new DOMException("Clipboard denied", "NotAllowedError"); },
      },
    });
  });
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));

  await page.goto("/");
  await expect(page.getByRole("status").filter({ hasText: /Claude (ohne|aktiv)/ })).toBeVisible();
  await page.getByRole("button", { name: "Beispielfall öffnen" }).click();
  await page.getByRole("navigation", { name: "Hauptmenü" }).getByRole("button", { name: "Issue-Tracker" }).click();
  await page.locator("#findings").getByRole("button", { name: "Ins Schreiben aufnehmen", exact: true }).first().click();
  await page.getByRole("navigation", { name: "Hauptmenü" }).getByRole("button", { name: "Brief an Bieter" }).click();
  await page.getByRole("button", { name: "Entwurf erstellen" }).click();
  const draft = page.locator("#letter > article");
  await expect(draft).toBeFocused({ timeout: 25_000 });
  await expect(draft).toBeInViewport();
  await draft.getByRole("button", { name: "Text kopieren" }).click();

  await expect(draft.getByRole("alert")).toHaveText("Kopieren fehlgeschlagen. Markieren und kopieren Sie den Entwurf manuell.");
  await expect(draft.locator("textarea")).toHaveValue(/ENTWURF/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(errors).toEqual([]);

  await page.getByRole("button", { name: "EN", exact: true }).click();
  await expect(draft.getByRole("alert")).toHaveText("Copy failed. Select and copy the draft text manually.");
});
