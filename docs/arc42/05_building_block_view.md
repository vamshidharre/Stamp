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
| Frontend | Display, upload, flag decisions, letter view | Flag decisions (browser state) |
| Backend | Parsing, all computation, Claude calls and guards, letter assembly | Cases (memory), law store, demo data |
| Data files | Synthetic demo GAEB files, law excerpts | `backend/data/demo/`, `backend/data/law/sources.json` |

## Level 2: backend (`backend/src/vergabeguard/`)

| Module | Responsibility |
|---|---|
| `api.py` | Endpoints, upload checks (type, size 5 MB, duplicates), case store (max 50), CORS, demo warm-up |
| `gaeb_io.py` | Reads `.X83` and `.X84` with pyGAEB |
| `scoring.py` | Totals, ranking, gaps, medians, alert level, price flags (`Decimal`) |
| `review.py` | Tender risks, flag explanations, letter draft; fallbacks and quote check |
| `claude_ai.py` | The single Claude call (`ask`), model setting, number guard |
| `law.py` | Loads the law store |
| `fmt.py` | German number and date formatting |
| `demo_data.py`, `scenario.py` | Builds and loads the synthetic demo case |

## Level 2: frontend (`frontend/src/`)

| Part | Responsibility |
|---|---|
| `app/page.tsx` | Screen state, loading, upload, letter button |
| `components/Summary.tsx` | Alert box and bid cards |
| `components/PriceTable.tsx` | Preisspiegel with marked cells |
| `components/FlagList.tsx` | Flag cards with confirm and false alarm |
| `components/RiskList.tsx` | Hazardous-material risks with quotes |
| `components/LetterView.tsx` | Draft letter, copy button, sources |
| `lib/api.ts` | Backend calls and response types |
| `lib/format.ts` | German display formatting |
