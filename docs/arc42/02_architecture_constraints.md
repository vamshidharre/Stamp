---
title: "2. Architecture constraints"
type: "architecture-concept"
status: "draft"
tags: ["arc42", "constraints", "vergabeguard"]
created: "2026-12-10"
---

# 2. Architecture constraints

## Legal and domain

| Constraint | Effect |
|---|---|
| VOB/A Abschnitt 1 (§ 15, § 16d), the national rulebook for public construction contracts, plus the Bavarian rules for towns | Letter wording and citations; excerpts in `backend/data/law/sources.json` with source URL, version and check date |
| GAEB DA XML, the German file format for construction tenders (tender `.X83`/`.D83`/`.P83`; bids and cost estimate `.X84`/`.D84`/`.P84`) | Only input format |
| DSGVO (the German name of the GDPR) | No personal data to the API; bidders are sent as IDs |
| Languages | UI in German and English (`frontend/src/i18n/locales/`, `de.ts` is the source); letter, law and tender texts stay German |

## Organisational

| Constraint | Effect |
|---|---|
| Hackathon MVP, built in one day | Small scope, no database, no login |
| Public repository | No keys, no real tender, company or personal data; demo data synthetic |
| Local only | No hosting, no CI deployment |

## Technical

Tools, code rules and the Git workflow are set in the root [AGENTS.md](../../AGENTS.md) and apply to every change. In short: `uv` and `ruff` for Python, `pnpm` and `oxlint` for the frontend, no comments in source, files under 900 lines, and a branch and pull request for every change.
