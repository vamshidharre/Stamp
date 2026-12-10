---
title: "Vergabekompass MVP: product requirements"
type: "prd"
status: "draft"
tags: ["vergabeguard", "prd", "vob-a", "gaeb", "mvp"]
created: "2026-12-10"
---

# Vergabekompass MVP: product requirements

What the product does and why. How it is built: [Arc42](../arc42/index.md). Why technical choices were made: [ADRs](../adrs/). German terms: [glossary](../arc42/12_glossary.md).

## 1. Problem

A German town that orders construction work must give the contract to the most economical bid, and it must look closely at prices that seem far too low. The rulebook for this is the VOB/A (§ 15 and § 16d).

Some bidders exploit the price list. A *Spekulationsangebot* (speculative bid) charges almost nothing for some jobs and far too much for others, preferably jobs whose amounts tend to grow during the work. The bid wins on its total, and the bidder recovers the money when the amounts grow and through extra orders after the award (*Nachträge*).

Clerks check bids by hand, under deadline pressure. In addition, tenders for old buildings often leave out jobs for removing hazardous materials, such as safe asbestos removal under the technical rule TRGS 519. Those jobs then also come back as costly extra orders.

## 2. Users and scope

- **User:** a clerk in a Bavarian town's procurement office (*Vergabestelle*) or building department (*Hochbauamt*).
- **Scope:** Bavarian towns, construction contracts below the EU threshold (about 5,4 million euros), which follow the national part of the VOB/A (*Abschnitt 1*). Larger contracts follow the EU part (§ 16d EU VOB/A) and are out of scope for now; that law excerpt stays in the law store for reference.
- **Stage:** hackathon MVP (Claude Impact Lab Munich, 2026-12-10), runs on localhost only.

## 3. What the user can do

1. Open the sample case, or upload one tender and at least two bids as GAEB files, and optionally the town's own cost estimate (*Kostenschätzung*) as a priced bid file.
2. See the bids ranked, how far the cheapest is below the second-cheapest and below the middle bid (median), how far each bid is from the cost estimate, and an alert (green, amber, red).
3. See the price table (*Preisspiegel*) and a chart that breaks each bid down, with too-low and too-high unit prices marked, and a possible cost shift between them.
4. See hazardous materials named in the tender that have no matching removal job, each with a word-for-word quote from the tender.
5. Read a plain German explanation for each marked price, add it to the letter or mark it as no problem with a short reason, and filter the marks by status.
6. See each bidder's past projects with the town and record the outcome of a finished project.
7. Create a draft letter asking the selected bidder to explain its prices (*Aufklärungsschreiben*), from the confirmed marks only, with the price list, a reply deadline and legal sources; or write a free letter to any bidder. A person edits, copies and sends it.
8. Ask the review assistant (*Prüfassistent*) questions about the open case, from any page.

## 4. Functional requirements (built)

A "flag" is a unit price the tool marks as suspicious. The thresholds below are our own review triggers, not legal limits, and the screen says so.

| ID | Requirement |
|---|---|
| FR-1 | Read GAEB tenders (`.X83`, `.D83`, `.P83`) and priced bids and cost estimates (`.X84`, `.D84`, `.P84`); match jobs by item number (*Ordnungszahl*, OZ). Jobs with amount 0 are read but not price-checked. Reject broken, empty or incomplete files with an error code; the screen shows the message in the chosen language. |
| FR-2 | Compute totals, ranking, and the gap from the cheapest bid to the second-cheapest and to the median. Alert amber at a gap of 10 % or more, red above 20 %. With a cost estimate, also show each bid's distance from it and mark totals more than 20 % below or above it. |
| FR-3 | Flag a unit price as too low if it is 1,00 € or less, or below 25 % of a reference price; as too high if it is above 200 % of a reference price. Two reference prices: the median of all bids for that job (needs at least 3 prices) and the cost estimate's price for that job (when uploaded). Each flag says which reference triggered it. |
| FR-4 | Find hazardous-material risks in the tender text (asbestos and similar), only when the tender has no TRGS 519 or hazardous-material removal job. Each finding quotes the tender job word for word. Findings are shown on the bidder overview as *Fehlende Leistungen im LV: Schadstoffe*, with the selected bidder's own price on each item (#44, #71). |
| FR-5 | Explain each flag in two plain German sentences. |
| FR-6 | Draft the letter from confirmed flags only. Always cite § 15 Abs. 1 Nr. 1 and § 15 Abs. 2 VOB/A; cite § 16d Abs. 1 Nr. 2 VOB/A only when a confirmed flag is a too-low price. Reply deadline: today plus 7 days. The letter is marked ENTWURF (draft). Subject and body stay editable; a bidder with no confirmed flag gets an empty letter to write freely (#71). |
| FR-7 | Work fully without an API key: fixed text blocks and a keyword rule replace Claude, and the screen says which source wrote each text. |
| FR-8 | When one bidder has both too-low and too-high prices, treat them as a possible cost shift (*Mischkalkulation*): each flag's explanation names the opposite items, and the letter asks about them. It is a question, never an accusation. No separate summary box on screen (#37). |
| FR-9 | Show a stacked chart per bidder with the cost estimate and median as lines, markers for flagged jobs, and a trade-group filter shared with the price table. |
| FR-10 | Filter flags by status: all, open, in the letter, no problem. "Kein Problem" (no problem) needs a short written reason (#71). |
| FR-11 | Show each bidder's project history with the town (*Erfahrungsregister*, § 16b VOB/A): number of projects, projects finished on time, delayed projects and the longest delay, recorded credit-standing issues (*Bonität*), average cost overrun. Mark the bidder for review at an average overrun of 15 % or more, 2 or more delayed projects, an average delay of 30 days or more, or any recorded credit-standing issue; the screen shows which rule fired. The clerk can record a finished project's outcome (awarded and final sum, days of delay, note, optional credit-standing note). History lives in memory with made-up starting data. |
| FR-12 | Screen in German and English, switchable at the top right, choice remembered in the browser. In English, flag explanations are English text blocks built from the computed numbers; the German original stays one click away (#41). |
| FR-13 | Show the cost estimate as a reference line below the ranked bidder list, not mixed in with the bids (#35, #71). Show where the estimate comes from: its sources (past town contracts, price database, price list), the year, the items used, the price-index adjustment and a short reasoning. **Mocked for the MVP** with made-up sources (#23). |
| FR-14 | Group tender items by construction trade via Claude (with deterministic keyword/prefix fallback and 1-to-1 OZ coverage check), toggle grouping on/off consistently across the chart and price table (with subtotals), and let clerks correct item assignments via feedback (#22). |
| FR-15 | Entry board shows a dedicated `New project` tile next to the sample tile to open the GAEB upload dock (#31). |
| FR-16 | Review assistant *Prüfassistent* (#21), opened from a floating stamp button (*Amtsstempel*) on every page (#71): suggested questions are answered by code and work without a key; free questions go to Claude with the computed facts, review rules, project history and work log of this case (bidders as IDs). Answers with a number not in the facts, or an unknown source, are withheld. |
| FR-17 | Left side menu with three screens: tenders, bid review (with links to its four pages) and project history; icons only on narrow screens; a floating "Nach oben" button (#52). |
| FR-18 | Item numbers and units are shown in plain words on screen (#45, #58); the letter keeps the tender units. |
| FR-19 | The case review is split into four pages: *Bieterübersicht* (bidder overview), *Preisspiegel*, *Issue-Tracker* (warnings) and *Brief an Bieter* (letter). The case summary shows the next action (for example "9 Hinweise prüfen" or "Zum Schreiben (n)") (#38, #39, #71). |

## 5. Product rules

This is the one full list of rules; other documents link here.

- **Code computes every number and date.** Claude only writes text, and code rejects Claude's text if it contains a number the code did not send.
- **Every claim shows its source:** a quote from the tender or a law excerpt with a link.
- **A person decides.** A person confirms every flag and sends every letter. Nothing is sent automatically.
- **No names go to Claude.** Bidders are sent as IDs. Demo data is made up, and every company name ends in "(fiktiv)".
- **The letter stays confidential.** It names only the bidder's own prices: no median, no other bids, no cost estimate (§ 14 Abs. 8 VOB/A).
- **A cost shift is a question to the bidder, never an accusation.**
- **Two languages.** The screen is in German and English. The letter, law excerpts and tender texts stay German in both; the English screen says so.

## 6. Acceptance criteria (success measure)

Success for the MVP is the demo (exact values in [CHECKING.md](../../CHECKING.md#6-click-through-the-demo)):

- [x] "Beispielfall öffnen" fills every view without manual uploads.
- [x] Uploading valid `.X83` and `.X84` files recalculates everything without crashing.
- [x] The tender check finds the missing asbestos removal for the 1972 school demolition, with quotes.
- [x] The cheapest bid (Bieter D) is 23,0 % below the next bid, alert red, with at least 3 flagged jobs (9 in the demo).
- [x] The letter lists the exact flagged item numbers and is readable when copied.

## 7. Out of scope

- Login, user roles, several organisations, saved cases or saved history (both live in memory).
- Older GAEB formats (GAEB 90, GAEB 2000) and PDF tenders.
- Links to e-procurement portals or tendering software (*AVA*).
- Sending anything to bidders automatically.
- Contracts above the EU threshold and states other than Bavaria.
- Hosting beyond localhost.

## 8. Not built from the first draft

The first draft of this PRD asked for these; they are not in the MVP:

- A typical price range per job type (10th percentile, median, 90th percentile from DIN 276 or BKI price data) and the four project description fields.
- An estimate of how much extra orders might add (for example "+35 % to +60 %").
- PDF or Word export of the letter (the MVP has a copy button).
- A typical price range in the bid chart. The built chart (FR-9) shows the cost estimate and the median instead.

## 9. Open questions

- **Success beyond the demo.** No measure is agreed yet. A candidate from the hackathon brief: run the tool on one finished, anonymised tender and let the clerks record what it caught, missed and wrongly flagged, and the time saved.
- **Security of real tender data.** Bidder names stay local, but tender text and unit prices go to the Claude API. Not acceptable for real tenders until the team decides. Options are listed in [Arc42 §11](../arc42/11_risks_and_technical_debt.md).
