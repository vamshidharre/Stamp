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

1. The clerk adds at least one flag of a bidder to the letter on the *Issue-Tracker* page and clicks "Entwurf erstellen" on the *Brief an Bieter* page. For a bidder with no confirmed flag, the frontend shows an empty letter to write freely and calls no endpoint.
2. `POST /api/cases/{id}/letter` with the bidder ID and confirmed flag IDs.
3. Claude writes the opening, request and closing; the number guard checks it.
4. Code adds the subject, price list, reply deadline (today + 7 days) and legal citations.
5. The frontend shows the letter marked ENTWURF, with subject and body editable. Changing a decision removes the letter.

## Trade grouping

1. After a case loads, the frontend calls `GET /api/cases/{id}/groups`. Claude assigns items to construction trades; code checks that every item number is in exactly one group, else the keyword/prefix rule is used. The result is cached per case.
2. The grouping toggle switches chart and price table together.
3. A clerk correction goes to `POST /api/cases/{id}/groups/feedback` and replaces the cached grouping.

## Case chat

1. The clerk opens the *Prüfassistent* from the stamp button on any page, picks a suggested question or types one; the frontend sends `POST /api/cases/{id}/chat` with the question and earlier turns.
2. Suggested questions are answered by code. Free questions go to Claude with the computed facts, review rules, project history and a work log of this case, bidders as IDs only.
3. An answer with a number not in the facts, or a source that does not exist, is withheld. Without a key, free questions are answered with a note.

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
