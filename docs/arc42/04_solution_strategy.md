---
title: "4. Solution strategy"
type: "architecture-concept"
status: "draft"
tags: ["arc42", "strategy", "vergabeguard"]
created: "2026-12-10"
---

# 4. Solution strategy

**Code computes, Claude writes text with sources, a person decides.** The rules behind this are listed once in the [PRD](../prd/vergabeguard-mvp.md#5-product-rules); this section says how the system keeps them.

| Goal | Approach |
|---|---|
| Repeatable numbers | All arithmetic in Python `Decimal` (`scoring.py`). Money crosses the API as strings. The frontend only formats. |
| Sources for every claim | Claude must quote the tender word for word; code checks the quote. Law citations come from a curated store, never from Claude. |
| No invented numbers | A number guard drops any Claude text that contains a number the code did not send. |
| Demo never fails | Every Claude call has a deterministic fallback (fixed text blocks, keyword rule). |
| A person decides | Flags start open; only confirmed flags reach the letter; the letter is a draft and is copied by hand. |
| Privacy | Bidders go to Claude as IDs. |

## Technology

| Part | Choice |
|---|---|
| Backend | Python 3.13, FastAPI, Pydantic, pyGAEB |
| Frontend | Next.js 16, React 19, TypeScript, plain CSS, `motion` for animations (respects `prefers-reduced-motion`), `lucide-react` icons, Geist fonts |
| LLM | Claude through the Anthropic SDK, structured outputs; see [ADR 0001](../adrs/0001-claude-as-only-llm.md) |
| Storage | In memory |
