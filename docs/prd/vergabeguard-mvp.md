---
title: "VergabeGuard MVP: product requirements"
type: "prd"
status: "draft"
tags: ["vergabeguard", "prd", "vob-a", "gaeb", "mvp"]
created: "2026-12-10"
---

# VergabeGuard MVP: product requirements

Architecture: [Arc42](../arc42/index.md). Decisions: [ADRs](../adrs/).

## 1. Problem

German municipalities must award construction contracts to the most economical bid and must check prices that look abnormally low (§ 15, § 16d VOB/A). A speculative bid (*Spekulationsangebot*) prices some items at almost nothing and others far too high. It wins on the total and recovers the money later through quantity changes and change orders (*Nachträge*). Clerks check bids by hand, under deadline pressure, and tenders (*Leistungsverzeichnisse*, LV) for old buildings often miss hazardous-material items such as asbestos removal under TRGS 519.

## 2. Users and scope

- **User:** a clerk in a Bavarian municipal procurement office (*Vergabestelle*, *Hochbauamt*).
- **Scope:** Bavarian municipalities, construction tenders below the EU works threshold, under VOB/A Abschnitt 1. Above-threshold tenders (§ 16d EU VOB/A) are out of scope for now; the law excerpt stays in the law store for reference.
- **Stage:** hackathon MVP (Claude Impact Lab Munich, 2026-12-10), runs on localhost only.

## 3. What the user can do

1. Load the demo case, or upload one tender (`.X83`) and at least two bids (`.X84`) in GAEB DA XML.
2. See the bids ranked, the gap from the lowest to the second-lowest bid and to the median, and an alert (green, amber, red).
3. See the price comparison (*Preisspiegel*) with suspiciously low and suspiciously high unit prices marked.
4. See hazardous materials named in the tender that have no matching removal item, each with a word-for-word quote from the tender.
5. Read a plain German explanation for each flag, and mark each flag as confirmed or false alarm.
6. Create a draft request for explanation (*Aufklärungsschreiben*) to the lowest bidder from the confirmed flags only, with the price list, reply deadline and legal sources. A person copies and sends it.

## 4. Functional requirements (built)

| ID | Requirement |
|---|---|
| FR-1 | Read GAEB DA XML tenders (`.X83`) and bids (`.X84`); match items by item number (*Ordnungszahl*, OZ). Reject broken, empty or incomplete files with a clear German message. |
| FR-2 | Compute totals, ranking, gap to the second-lowest bid and to the median. Amber at a gap of 10 % or more, red above 20 %. These are internal review triggers, not legal limits, and the screen says so. |
| FR-3 | Flag a unit price as suspiciously low if it is 1,00 EUR or less, or below 25 % of the median of all bidders; as suspiciously high if it is above 200 % of that median. Item flags need at least 3 prices for the item. |
| FR-4 | Find hazardous-material risks in the tender text (asbestos and similar), only when the tender has no TRGS 519 or hazardous-material removal item. Each finding quotes the tender item word for word. |
| FR-5 | Explain each flag in two plain German sentences. |
| FR-6 | Draft the letter from confirmed flags only. Always cite § 15 Abs. 1 Nr. 1 and § 15 Abs. 2 VOB/A; cite § 16d Abs. 1 Nr. 2 VOB/A only when a confirmed flag is a too-low price. Reply deadline: today plus 7 days. The letter is marked ENTWURF. |
| FR-7 | Work fully without an API key: fixed text blocks and a keyword rule replace Claude, and the screen says which source wrote each text. |

## 5. Product rules

- Code computes every number and date; Claude only writes text.
- Every claim shows its source: a tender quote or a law excerpt with a link.
- A person confirms every flag and sends every letter. Nothing is sent automatically.
- Bidder names never go to Claude. Demo data is synthetic, every company name ends in "(fiktiv)".
- UI, letter and law texts are in German.

## 6. Acceptance criteria (success measure)

Success for the MVP is the demo:

- [x] "Demo laden" fills every view without manual uploads.
- [x] Uploading valid `.X83` and `.X84` files recalculates everything without crashing.
- [x] The tender check flags the missing asbestos removal for the 1972 school demolition, with quotes.
- [x] The lowest bid (Bieter D) is 23,0 % below the next bid, alert red, with at least 3 flagged items (9 in the demo).
- [x] The letter lists the exact flagged item numbers and is readable when copied.

## 7. Out of scope

- Login, user roles, multi-tenancy, saved cases (cases live in memory).
- GAEB 90 and GAEB 2000 formats, PDF tenders.
- Links to e-procurement portals or AVA software.
- Sending anything to bidders automatically.
- Tenders above the EU threshold and states other than Bavaria.
- Hosting beyond localhost.

## 8. Not built from the first draft

The first draft of this PRD asked for these; they are not in the MVP:

- Reference-class benchmark band (P10, median, P90 from DIN 276 or BKI ranges) and the four project metadata fields.
- An estimated change-order exposure (for example "+35 % to +60 %").
- PDF or DOCX export of the letter (the MVP has a copy button).
- A chart of all bids against a benchmark corridor, and a "show anomalies only" filter.

## 9. Open questions

- **Success beyond the demo.** No measure is agreed yet. A candidate from the hackathon brief: run the tool on one completed, anonymised tender and let the clerks record what it caught, missed and wrongly flagged, and the time saved.
- **Security of real tender data.** Bidder names stay local, but tender text and unit prices go to the Claude API. Not acceptable for real tenders until the team decides. Options are listed in [Arc42 §11](../arc42/11_risks_and_technical_debt.md).
- **UI language.** Whether UI labels switch to English for judges; letter and law texts stay German.
