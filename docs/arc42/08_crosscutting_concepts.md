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
- Formatting only at the edges: `fmt.py` (backend, German, for the letter), `lib/format.ts` through `fmt` from `useI18n()` (frontend, per language).

## Law sources

`backend/data/law/sources.json` holds short excerpts with citation, version, URL and a `checked` date. Re-check against official sources and update the date on every change.

## Privacy and data

- Bidder names never go to Claude.
- Demo data is synthetic; names end in "(fiktiv)".
- No persistent storage: cases and project history in memory, flag decisions and language choice in the browser.
- The project history matches bidders by name on the backend; names never go to Claude.
- `.env` is never read by agents or committed.

## Errors

Backend errors return `detail` as `{"code", "message", "params"}` (`errors.py`) with 404, 413 or 422. The frontend maps `code` to text in `de.ts` and `en.ts` (`i18n/errorText.ts`) and shows it in a red box; `message` is the German fallback. A new error needs a new code and both translations.

## Testing

| Level | Tool | Covers |
|---|---|---|
| Backend unit and API | `pytest` (no key needed; count in [CHECKING.md](../../CHECKING.md)) | Demo result, planted flags, price rules, cost estimate and cost shift, project history, trade grouping and feedback, case chat, endpoints, upload checks, number guard, formatting, law store |
| Frontend end-to-end | Playwright (`frontend/e2e/`, `corepack pnpm e2e`), seven tests | Demo with screenshots, four-page case review with dismissal reason, free-text letter and stamp assistant on desktop and mobile, GAEB upload, bidder history and outcome form, EN switch, chart reference labels, plain item numbers and units, failed evidence in both languages, denied clipboard access |
| Static checks | `ruff`, `ty`, `vulture`, `oxlint`, `knip` | Lint, types, dead code |
| Manual | [CHECKING.md](../../CHECKING.md) | Full click-through |
