---
title: "1. Introduction and goals"
type: "architecture-concept"
status: "draft"
tags: ["arc42", "goals", "vergabeguard"]
created: "2026-12-10"
---

# 1. Introduction and goals

Vergabekompass helps a clerk in a Bavarian town's procurement office check construction bids before the contract is awarded. It compares all bids line by line, marks prices that look far too low or far too high, points out hazardous materials the tender forgot, and drafts a letter asking the bidder to explain its prices. The problem in plain language: [README](../../README.md#the-problem). What it does in detail: [PRD](../prd/vergabeguard-mvp.md).

## Quality goals

The top five, in priority order. How each is checked: [§10](10_quality_requirements.md).

| Priority | Goal | Meaning |
|---|---|---|
| 1 | Repeatable numbers | Code computes every number, date and rule. The same files always give the same result. |
| 2 | Sources for every claim | Every claim Claude makes links to its source; no invented law references. |
| 3 | Privacy | No personal data goes to the API; no real data in the repo. |
| 4 | A person decides | The tool drafts; a person confirms and sends. |
| 5 | The demo never fails | Works without an API key, on localhost. |

## Stakeholders

| Who | Expects |
|---|---|
| Procurement clerk | A fast check they can follow step by step, and a letter ready to review |
| Team 3 (developers) | Clear module boundaries and checks that pass |
| Hackathon jury | A 2-minute demo that works and shows Claude's output being checked, not just generated |
