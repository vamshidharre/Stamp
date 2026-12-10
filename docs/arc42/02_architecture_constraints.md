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
| VOB/A Abschnitt 1 (§ 15, § 16d), Bavarian municipal procurement rules | Letter wording and citations; excerpts in `backend/data/law/sources.json` with source URL, version and check date |
| GAEB DA XML (`.X83`, `.X84`) | Only input format |
| DSGVO | No personal data to the API; bidders are sent as IDs |
| German language | UI, letter and law texts in German |

## Organisational

| Constraint | Effect |
|---|---|
| Hackathon MVP, built in one day | Small scope, no database, no login |
| Public repository | No keys, no real tender, company or personal data; demo data synthetic |
| Local only | No hosting, no CI deployment |

## Technical (from `AGENTS.md`)

| Area | Rule |
|---|---|
| Python | `uv`, `ruff` (with `ANN` rules), `ty`, `vulture`, `pytest` |
| Frontend | `pnpm` through corepack, TypeScript `strict`, `oxlint` type-aware, `knip` |
| Code | No comments in source, files under 900 counted lines, no disabled lint rules |
| Git | Branch and pull request for every change; never commit `.env` |
