---
title: "7. Deployment view"
type: "architecture-concept"
status: "draft"
tags: ["arc42", "deployment", "vergabeguard"]
created: "2026-12-10"
---

# 7. Deployment view

Local only. No hosting is planned for now.

```mermaid
flowchart LR
  subgraph dev["Developer or demo machine"]
    browser["Browser"] --> next["Next.js dev server\nlocalhost:3000"]
    browser --> api["uvicorn + FastAPI\nlocalhost:8000"]
  end
  api -.->|"HTTPS, optional"| anthropic["Anthropic API"]
```

| Node | Runs | Start |
|---|---|---|
| Backend | `uvicorn vergabeguard.api:app` on port 8000 | `cd backend && uv run uvicorn vergabeguard.api:app --port 8000 --env-file ../.env` |
| Frontend | Next.js on port 3000 | `cd frontend && corepack pnpm dev` |

| Setting | Where | Default |
|---|---|---|
| `ANTHROPIC_API_KEY` | `.env` in repo root (never committed) | none: fallback mode |
| `VERGABEGUARD_MODEL` | `.env` | `claude-opus-5-5` |
| `NEXT_PUBLIC_API_URL` | `frontend/.env.local` or shell | `http://localhost:8000` |

The frontend must run on port 3000, because the backend only allows that origin. Requires `uv` and Node 24 with corepack.
