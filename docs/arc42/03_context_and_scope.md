---
title: "3. Context and scope"
type: "architecture-concept"
status: "draft"
tags: ["arc42", "context", "vergabeguard"]
created: "2026-12-10"
---

# 3. Context and scope

## Business context

```mermaid
flowchart LR
  clerk["Procurement clerk"] -->|"GAEB files, flag decisions"| vg["Vergabekompass"]
  vg -->|"Preisspiegel, flags, risks, draft letter"| clerk
  ava["AVA software / e-procurement portal"] -.->|"exports .X83 / .X84 (by hand)"| clerk
  vg -->|"item texts, unit prices, bidder IDs"| claude["Anthropic Claude API (optional)"]
  claude -->|"structured text"| vg
  clerk -.->|"sends reviewed letter (by hand)"| bidder["Bidder"]
```

| Neighbour | Input to Vergabekompass | Output from Vergabekompass |
|---|---|---|
| Procurement clerk | Tender and bid files, confirm or reject per flag | Price comparison, flags, risks, draft letter |
| AVA software or e-procurement portal | None directly; the clerk exports the files | None |
| Anthropic Claude API | Structured text (risks, explanations, letter wording, trade groups, chat answers) | Item texts, unit prices and medians, bidder IDs; for the chat also review rules, project history summaries and the case's work log; never bidder names |
| Bidder | None | None directly; a person sends the letter |

## Technical context

| Channel | Protocol |
|---|---|
| Browser to frontend | HTTP, `localhost:3000` |
| Browser to backend | HTTP JSON and multipart upload, `localhost:8000`, CORS limited to port 3000 |
| Backend to Claude | HTTPS through the Anthropic Python SDK, only when `ANTHROPIC_API_KEY` is set |

## Out of scope

Login, storage, portal or AVA integration, automatic sending, PDF tenders. See the [PRD](../prd/vergabeguard-mvp.md).
