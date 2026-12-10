---
title: "ADR 0001: Claude as the only LLM"
type: "adr"
status: "active"
tags: ["adr", "llm", "claude", "vergabeguard"]
created: "2026-12-10"
---

# ADR 0001: Claude as the only LLM

- **Status:** accepted (for now)
- **Date:** 2026-12-10

## Context

VergabeGuard needs language work in three places: finding hazardous-material risks in tender text, explaining price flags in plain German, and wording the letter. The first PRD draft named Gemini or OpenAI as possible providers and asked for deterministic fallbacks so the demo never fails. The team built on the Claude Impact Lab and decided to use one provider.

## Options

1. Claude (Anthropic API) only.
2. Gemini or OpenAI, as named in the first PRD draft.
3. Several providers behind an abstraction.

The team did not record a detailed comparison.

## Decision

Claude is the only LLM, for now. Model `claude-opus-5-5` by default, configurable with `VERGABEGUARD_MODEL`. All calls go through `claude_ai.ask` with structured outputs. Every feature keeps a deterministic fallback, so the product also works with no LLM at all.

## Consequences

- One SDK, one call path, one set of guards (quote check, number guard).
- Data that goes to an LLM goes to Anthropic; the security question for real tenders is open ([Arc42 §11, R1](../arc42/11_risks_and_technical_debt.md)).
- Switching or adding a provider needs a new ADR that supersedes this one.
- Because fallbacks exist, a "no LLM" mode for sensitive data is possible without a new provider.
