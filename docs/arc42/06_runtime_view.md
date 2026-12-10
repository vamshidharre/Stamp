---
title: "6. Runtime view"
type: "architecture-concept"
status: "draft"
tags: ["arc42", "runtime", "vergabeguard"]
created: "2026-12-10"
---

# 6. Runtime view

## Check a case

```mermaid
sequenceDiagram
  actor Clerk
  participant FE as Frontend
  participant BE as Backend
  participant C as Claude API
  Clerk->>FE: Open sample case or upload GAEB files
  FE->>BE: GET /api/cases/demo or POST /api/cases
  BE->>BE: parse (gaeb_io), compute (scoring)
  BE-->>FE: case_id, analysis, items
  par
    FE->>BE: GET /risks
    BE->>C: tender item texts
    C-->>BE: findings with quotes
    BE->>BE: keep only quotes found word for word
    BE-->>FE: risks
  and
    FE->>BE: GET /explanations
    BE->>C: flag facts, bidder IDs
    C-->>BE: explanations
    BE->>BE: number guard, else fixed text
    BE-->>FE: explanations
  end
  Clerk->>FE: confirm or reject each flag
```

Risks and explanations are computed once per case and cached. With a key set, the backend prepares the demo case in a background thread at start-up.

## Draft the letter

1. The clerk confirms at least one flag of the lowest bidder and clicks "Entwurf erstellen".
2. `POST /api/cases/{id}/letter` with the bidder ID and confirmed flag IDs.
3. Claude writes the opening, request and closing; the number guard checks it.
4. Code adds the subject, price list, reply deadline (today + 7 days) and legal citations.
5. The frontend shows the letter marked ENTWURF. Changing a decision removes the letter.

## Project history

1. After a case loads, the frontend calls `GET /api/cases/{id}/history`.
2. The backend matches each bidder against the history store by ID and name, on the backend only, and returns project count, average overrun, delays and a review mark.
3. The clerk records a finished project's outcome; `POST /api/history` validates it and adds it to the store.

## Failure and recovery

| Situation | Behaviour |
|---|---|
| No API key, network error, API error, refusal | `ask` returns nothing; fixed text block or keyword rule is used; the screen marks the source |
| Claude quote not in the tender, or unknown number in Claude text | Finding dropped or fixed text used |
| Wrong file type, broken or empty GAEB, missing unit price, fewer than 2 bids | 422 with an error code; the frontend shows the message in the chosen language |
| File larger than 5 MB | 413 |
| Unknown case | 404 |
| Backend restart | Uploaded cases and recorded project outcomes are lost; the demo case and the seed history are rebuilt |
| More than 50 uploaded cases | The oldest is dropped |
