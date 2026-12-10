---
title: "1. Introduction and goals"
type: "architecture-concept"
status: "draft"
tags: ["arc42", "goals", "vergabeguard"]
created: "2026-12-10"
---

# 1. Introduction and goals

VergabeGuard helps a clerk in a Bavarian municipal procurement office check construction bids before award. It reads a GAEB tender and its bids, builds the price comparison, flags speculative unit prices, points out hazardous materials the tender does not cover, and drafts a request for explanation under § 15 VOB/A from the flags the clerk confirmed. Details: [PRD](../prd/vergabeguard-mvp.md).

## Requirements overview

- Read GAEB DA XML tenders (`.X83`, `.D83`, `.P83`), bids and an optional cost estimate (`.X84`, `.D84`, `.P84`).
- Compute totals, ranking, gaps, medians and price flags against the other bids and the cost estimate.
- Find hazardous-material risks in the tender text, with quotes.
- Explain flags and word the letter in German.
- Show each bidder's project history and record project outcomes.
- Let a person confirm each flag and send each letter.
- UI in German and English.

## Quality goals

The top five, in priority order. Details and checks: [§10](10_quality_requirements.md).

| Priority | Goal | Meaning |
|---|---|---|
| 1 | Deterministic numbers | Code computes every number, date and rule. Same input, same result. |
| 2 | Receipts | Every AI claim links to its source; no invented citation. |
| 3 | Privacy | No personal data to the API; no real data in the repo. |
| 4 | Human in control | The tool drafts; a person confirms and sends. |
| 5 | Demo never fails | Works without an API key, on localhost. |

## Stakeholders

| Who | Expects |
|---|---|
| Procurement clerk | Fast, traceable check; a letter ready to review |
| Team 3 (developers) | Clear module boundaries, checks that pass |
| Hackathon jury | A 2-minute demo that works and shows verification over generation |
