---
title: "10. Quality requirements"
type: "architecture-concept"
status: "draft"
tags: ["arc42", "quality", "vergabeguard"]
created: "2026-12-10"
---

# 10. Quality requirements

Keeping the deterministic checks strong has priority over everything else.

| ID | Requirement | How it is checked | Status |
|---|---|---|---|
| Q1 | **Repeatable numbers.** Code computes every price, total, percentage, date and rule. Same input, same result. | `pytest` on the demo result and small cases; `Decimal` only | met |
| Q2 | **Sources for every claim.** Every AI claim links to its source; no invented legal citation. | Quote check, law store, tests | met |
| Q3 | **Privacy.** No personal data to the API; no real data in the repo. | Bidder IDs only; synthetic data | partly met: tender text and prices still go to the API, see [§11](11_risks_and_technical_debt.md) |
| Q4 | **A person decides.** Draft only; a person confirms each flag and sends the letter. | Letter needs a confirmed flag; ENTWURF mark; no send function | met |
| Q5 | **Demo never fails.** Full flow without an API key, on localhost. | Tests run without a key; Playwright e2e on the demo | met |

## Scenarios

| Scenario | Expected |
|---|---|
| Demo loaded | The values in [CHECKING.md](../../CHECKING.md#6-click-through-the-demo): Bieter D cheapest, alert red, 9 flags on Bieter D (16 in all), 3 risks |
| Claude returns a number not in the facts | Fixed text block is shown, labelled "Textbaustein" |
| Claude quotes text not in the tender | The finding is not shown |
| Backend runs without a key | Every view loads; header says "Claude ohne API-Schlüssel: Textbausteine" |
