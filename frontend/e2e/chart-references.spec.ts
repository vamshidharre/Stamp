import { expect, test } from "@playwright/test";

test("the bid chart labels its reference lines in German and English", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Beispielfall öffnen" }).click();
  await page.getByRole("button", { name: "Weiter: Preisspiegel" }).click();
  const chart = page.locator("#breakdown");
  const graph = chart.getByRole("img", { name: "Angebote nach Leistungsbereichen" });
  await expect(graph).toHaveAccessibleDescription(/Kostenschätzung/);
  const mean = graph.locator('g[data-reference="mean"]');
  await expect(mean.locator("text")).toBeVisible();
  await expect(graph.locator("g[data-reference] text")).toHaveCount(3);
  await expect(chart.locator(".breakdown-stats")).toHaveCount(0);

  await page.getByRole("button", { name: "EN", exact: true }).click();
  const englishGraph = chart.getByRole("img", { name: "Bids by category" });
  await expect(englishGraph).toHaveAccessibleDescription(/Average bid/);
  await expect(englishGraph.locator('g[data-reference="mean"] text')).toContainText("Average bid");
  await expect(englishGraph.locator('g[data-reference="median"] text')).toContainText("Middle bid");
  await expect(englishGraph.locator('g[data-reference="estimate"] text')).toContainText("Cost estimate");

  const filter = chart.locator(".breakdown-groups button").first();
  await filter.click();
  await expect(page.locator("#prices").getByRole("button", { name: "Show all items" })).toBeVisible();
});
