---
title: "8. Cross-cutting concepts"
type: "architecture-concept"
status: "draft"
tags: ["arc42", "crosscutting", "testing", "vergabeguard"]
created: "2026-12-10"
---

# 8. Cross-cutting concepts

## Claude guards

All calls go through `claude_ai.ask`: structured output (a Pydantic model), low effort, 90 s timeout, 1 retry, server-side refusal fallback. Every caller handles a missing result.

| Guard | Rule |
|---|---|
| Quote check | A risk is kept only if its quote appears word for word in the cited tender item |
| Number guard | Every number in Claude's text must be one the code sent; otherwise fixed text |
| No arithmetic | Claude never writes prices, totals, percentages or dates into the letter; code inserts them |
| Source label | Every text shows whether Claude or a fixed text block wrote it |

## Numbers and money

- `Decimal` for all arithmetic; totals rounded to the cent.
- Money crosses the API as strings (`"456546.40"`).
- German formatting only at the edges: `fmt.py` (backend), `lib/format.ts` (frontend).

## Law sources

`backend/data/law/sources.json` holds short excerpts with citation, version, URL and a `checked` date. Re-check against official sources and update the date on every change.

## Privacy and data

- Bidder names never go to Claude.
- Demo data is synthetic; names end in "(fiktiv)".
- No storage: cases in memory, decisions in the browser.
- `.env` is never read by agents or committed.

## Errors

Backend errors return `{"detail": "..."}` in German with 404, 413 or 422. The frontend shows `detail` in a red box.

## Testing

| Level | Tool | Covers |
|---|---|---|
| Backend unit and API | `pytest` (28 tests, no key needed) | Demo result, planted flags, price rules, endpoints, upload checks, number guard, formatting, law store |
| Frontend end-to-end | Playwright (`frontend/e2e/`, `corepack pnpm e2e`) | Demo loads; two screenshots |
| Static checks | `ruff`, `ty`, `vulture`, `oxlint`, `knip` | Lint, types, dead code |
| Manual | [CHECKING.md](../../CHECKING.md) | Full click-through |
