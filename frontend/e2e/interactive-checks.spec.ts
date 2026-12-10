import { randomUUID } from "node:crypto";
import { resolve } from "node:path";

import { expect, test } from "@playwright/test";

const demoDir = resolve("..", "backend", "data", "demo");

test("interactive bidder history, outcome recording, EN switch, and GAEB upload", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Ausschreibungen" })).toBeVisible();
  await expect(page.getByText("Prüfschwelle überschritten")).toBeVisible();
  await page.getByRole("button", { name: "Beispielfall öffnen" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await expect(page.locator(".alert-value")).toHaveText("23,0 %");
  const menu = page.getByRole("navigation", { name: "Hauptmenü" });
  await expect(menu.getByRole("button", { name: "Angebotsprüfung" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("button", { name: "9 Hinweise prüfen" })).toBeVisible();

  await page.mouse.wheel(0, 3000);
  await page.getByRole("button", { name: "Nach oben" }).click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);

  await page.getByRole("button", { name: "Weiter: Preisspiegel" }).click();
  const priceTable = page.locator("#prices");
  await expect(priceTable.locator(".group-row-toggle").first()).toBeVisible();
  const groupLabelEdges = await priceTable.locator(".group-row-toggle").evaluateAll((labels) =>
    labels.map((label) => Math.round(label.getBoundingClientRect().left)),
  );
  expect(groupLabelEdges.length).toBeGreaterThan(1);
  expect(new Set(groupLabelEdges).size).toBe(1);
  await expect(priceTable.getByRole("columnheader", { name: "Schnellabriss Muster GmbH (fiktiv)" })).toBeVisible();
  await expect(priceTable.getByRole("columnheader", { name: "Bieter D", exact: true })).toHaveCount(0);
  const flaggedPrice = page.getByRole("button", { name: /Bieter D, Position 01\.0010/ });
  await flaggedPrice.focus();
  await page.keyboard.press("Enter");
  const finding = page.locator(".flag.is-selected");
  await expect(finding).toBeFocused();
  await finding.getByRole("button", { name: "Ins Schreiben aufnehmen" }).click();
  await page.getByRole("button", { name: "Zum Schreiben (1)", exact: true }).click();
  await page.getByRole("button", { name: "Entwurf erstellen" }).click();
  const fullView = page.getByRole("button", { name: "Vollansicht" });
  await fullView.waitFor({ timeout: 25_000 });
  await fullView.click();
  const dialog = page.getByRole("dialog", { name: "Brief an Bieter" });
  await expect(dialog.getByRole("button", { name: "Schließen" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(fullView).toBeFocused();

  await menu.getByRole("button", { name: "Projekthistorie" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Erfahrungsregister (§ 16b VOB/A) · Bieter D" })).toBeFocused();
  await expect(page.getByText("? Tiefere Prüfung empfohlen")).toBeVisible();
  const answers = page.getByRole("definition");
  await expect(answers.filter({ hasText: "Ja, 3 Projekte (2023–2025)" })).toBeVisible();
  await expect(answers.filter({ hasText: "Ja, bei 2 von 3" })).toContainText("Längster Verzug 45 Tage");
  await expect(answers.filter({ hasText: "Ja, 1 Eintrag" })).toBeVisible();
  await expect(page.getByText(/^Bonität: Nachunternehmer meldeten offene Rechnungen/)).toBeVisible();

  await page.getByRole("button", { name: /Muster-Abbruch Solide GmbH/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Erfahrungsregister (§ 16b VOB/A) · Bieter A" })).toBeVisible();
  await expect(page.locator(".history-list")).toBeVisible();

  await page.getByRole("button", { name: "Projektabschluss erfassen" }).click();
  const projectTitle = `Sporthalle ${randomUUID()} (fiktiv)`;
  await page.getByLabel("Projektbezeichnung").fill(projectTitle);
  await page.getByLabel("Auftragssumme (€)").fill("200000");
  await page.getByLabel("Schlussrechnung (€)").fill("250000");
  await page.getByLabel("Verzug (Tage)").fill("40");
  await page.getByLabel("Bonitätsauffälligkeit (optional)").fill("Bürgschaft verspätet gestellt.");
  await page.getByRole("button", { name: "Abschluss speichern" }).click();
  const record = page.getByRole("listitem").filter({ hasText: projectTitle });
  await expect(record.getByText("Neu erfasst")).toBeVisible();
  await expect(record.getByText("Bonität: Bürgschaft verspätet gestellt.")).toBeVisible();

  await page.getByRole("button", { name: "EN", exact: true }).click();
  await expect(page.getByText("Municipal project history (§ 16b VOB/A) · Bidder A")).toBeVisible();
  const menuEn = page.getByRole("navigation", { name: "Main menu" });
  await menuEn.getByRole("button", { name: "Issue tracker" }).click();
  await page.getByText(/^More flags on other bidders/).click();
  const explanation = page.locator(".others .flag-details").first();
  await explanation.getByText("Explanation and rule", { exact: true }).click();
  await expect(explanation.locator(":scope > .flag-text")).toBeVisible();
  await expect(explanation.locator(":scope > .flag-text")).toContainText("per lump sum");
  await explanation.getByText(/^German original/).click();
  await expect(explanation.locator(".flag-original .flag-text")).toBeVisible();
  await expect(explanation.locator(".flag-original .flag-text")).toContainText(/EUR|angeboten/);

  await menuEn.getByRole("button", { name: "Project history" }).click();
  await page.getByRole("button", { name: "Record project outcome" }).click();
  await page.getByLabel("Project title").fill("Probeprojekt (fiktiv)");
  await page.getByLabel("Awarded sum (€)").fill("0");
  await page.getByLabel("Final invoice (€)").fill("100");
  await page.getByRole("button", { name: "Save outcome" }).click();
  await expect(page.locator(".history-form").getByRole("alert")).toHaveText("Enter an awarded amount greater than zero.");
  await page.getByRole("button", { name: "DE", exact: true }).click();
  await expect(page.locator(".history-form").getByRole("alert")).toHaveText("Die Auftragssumme muss größer als 0 sein.");
  await page.getByRole("button", { name: "EN", exact: true }).click();

  await menuEn.getByRole("button", { name: "Bid review" }).click();
  await page.getByText("Change files", { exact: true }).click();
  const tenderInput = page.locator('input[accept*=".X83"]');
  const bidInputs = page.locator('input[accept*=".X84"]');
  await tenderInput.setInputFiles(resolve(demoDir, "ausschreibung_schule_1972.X83"));
  await bidInputs.nth(0).setInputFiles([
    resolve(demoDir, "bieter_A_solide.X84"),
    resolve(demoDir, "bieter_B_mittelstand.X84"),
    resolve(demoDir, "bieter_C_premium.X84"),
    resolve(demoDir, "bieter_D_schnellabriss.X84"),
  ]);
  await bidInputs.nth(1).setInputFiles(resolve(demoDir, "kostenschaetzung_hochbauamt.X84"));
  const groupsLoaded = page.waitForResponse(
    (res) => /\/api\/cases\/[^/]+\/groups$/.test(res.url()) && res.ok(),
    { timeout: 30_000 },
  );
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(page.getByText("Tender case", { exact: true })).toBeVisible();
  await expect(page.locator(".alert-value")).toHaveText("23.0%");
  await groupsLoaded;
  await menuEn.getByRole("button", { name: "Tenders" }).click();
  await expect(page.getByRole("heading", { name: "Tenders", exact: true })).toBeFocused();
  await page.getByRole("button", { name: "New project" }).click();
  await expect(page.getByRole("heading", { name: "Review GAEB files" })).toBeVisible();
  await page.getByRole("button", { name: "Resume review" }).click();
  await expect(page.locator(".alert-value")).toHaveText("23.0%");

  await menuEn.getByRole("button", { name: "Price table" }).click();
  const pricesGroupingBtn = page.locator("#prices").getByRole("button", { name: "Grouping: On" });
  await pricesGroupingBtn.click();
  await expect(page.locator("#breakdown").getByRole("button", { name: "Grouping: Off" })).toBeVisible();
  await page.locator("#breakdown").getByRole("button", { name: "Grouping: Off" }).click();
  await expect(page.locator("#prices").getByRole("button", { name: "Grouping: On" })).toBeVisible();

  await page.locator("#prices").getByRole("button", { name: "Adjust grouping" }).click();
  await page.locator("#prices select").nth(0).selectOption("02.0060");
  const targetGroupSelect = page.locator("#prices select").nth(1);
  const currentGroup = await targetGroupSelect.inputValue();
  const groupValues = await targetGroupSelect.locator("option").evaluateAll((opts) =>
    opts.map((opt) => (opt as HTMLOptionElement).value),
  );
  const nextGroup = groupValues.find((val) => val !== "__new__" && val !== currentGroup);
  expect(nextGroup).toBeTruthy();
  await targetGroupSelect.selectOption(nextGroup!);
  await page.locator("#prices").getByRole("button", { name: "Apply" }).click();
  await expect(page.locator("#breakdown").getByText("Adjusted by clerk")).toBeVisible({ timeout: 25_000 });
  await page.locator("#prices").getByRole("button", { name: "Reset" }).click();
});
