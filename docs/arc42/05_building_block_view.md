---
title: "5. Building block view"
type: "architecture-concept"
status: "draft"
tags: ["arc42", "building-blocks", "vergabeguard"]
created: "2026-12-10"
---

# 5. Building block view

## Level 1

```mermaid
flowchart LR
  fe["Frontend (Next.js)\nfrontend/src"] -->|"REST /api/*"| be["Backend (FastAPI)\nbackend/src/vergabeguard"]
  be --> data["Data files\nbackend/data"]
  be -.-> claude["Claude API"]
```

| Block | Responsibility | Owns |
|---|---|---|
| Frontend | Display, upload, flag decisions, letter view, language | Flag decisions and language choice (browser state) |
| Backend | Parsing, all computation, Claude calls and guards, letter assembly | Cases and project history (memory), law store, demo data |
| Data files | Synthetic demo GAEB files, law excerpts | `backend/data/demo/`, `backend/data/law/sources.json` |

## Level 2: backend (`backend/src/vergabeguard/`)

| Module | Responsibility |
|---|---|
| `api.py` | Endpoints, upload checks (type, size 5 MB, duplicates), case store (max 50), history endpoints, CORS, demo warm-up |
| `gaeb_io.py` | Reads `.X83` and `.X84` with pyGAEB |
| `scoring.py` | Totals, ranking, gaps, medians, alert level, price flags (`Decimal`) |
| `grouping.py` | Construction-trade item grouping (Claude + deterministic fallback), exact OZ partition guard, clerk feedback |
| `review.py` | Tender risks, flag explanations, letter draft; fallbacks and quote check |
| `chat.py` | Case chat: suggested questions answered by code, free questions to Claude with facts, rules, history and work log; number and source guard |
| `reference.py` | Loads the mocked sources of the demo cost estimate (`data/reference/estimate_basis.json`) |
| `claude_ai.py` | The single Claude call (`ask`), model setting, number guard |
| `history.py` | Project history store (*Erfahrungsregister*): synthetic seed outcomes, per-bidder summary with review reasons, new outcomes with optional credit-standing note (memory) |
| `errors.py` | `InputError` with a code, message and parameters for the frontend to translate |
| `law.py` | Loads the law store |
| `fmt.py` | German number and date formatting for the letter |
| `demo_data.py`, `scenario.py` | Builds and loads the synthetic demo case |

## Level 2: frontend (`frontend/src/`)

Grouped by area; every file is listed in [frontend/README.md](../../frontend/README.md).

| Area | Parts | Responsibility |
|---|---|---|
| Screen | `app/page.tsx`, `app/*.css`, `SideNav`, `GoToTop` | Side menu with three screens (tenders, bid review, project history), loading, letter button, Go to top; plain CSS |
| Intake | `TenderBoard`, `NewProjectTile`, `UploadDock`, `ChangeFilesMenu` | Sample case tile, `New project` tile, drag-and-drop GAEB upload, and the change-files panel inside a case |
| Overview | `Summary`, `CaseStepper` | Alert with the bid gap and next-action button; *Bieterübersicht* with the ranked bidder list, the estimate as a reference line, and the selected bidder's details and hazardous-material risks; four-page bar (*Bieterübersicht*, *Preisspiegel*, *Issue-Tracker*, *Brief an Bieter*) |
| Prices | `PriceTable`, `BidBreakdownChart` | Synced trade-grouped/flat Preisspiegel with subtotals, grouping feedback form, and stacked bid chart with estimate and median lines |
| Review | `FlagList`, `RiskList`, `HistoryView`, `HistoryForm` | Flag cards with "add to letter", "no problem" (with a required reason) and status filter; hazardous-material risks with quotes; project history as review questions (earlier projects, on time, delays, credit standing, cost) and outcome form |
| Letter | `LetterView` | Editable draft letter for any bidder (free text when nothing is confirmed), reading dialog, copy button, sources |
| Chat | `FloatingAssistant`, `ChatPanel` | *Prüfassistent*: a floating stamp button (*Amtsstempel*) on every page opens suggested and free questions about the case |
| Language | `i18n/`, `LanguageSwitcher` | DE/EN dictionaries (`de.ts` is the source, `en.ts` typed from it), error-code texts, switch |
| Shared | `lib/api.ts`, `lib/format.ts` | Backend calls and response types; number and money formatting per language |
