---
title: "ADR 0003: Validated LLM skills and freestyle offer ingestion roadmap"
type: "adr"
status: "active"
tags: ["adr", "llm", "skills", "ingestion", "vergabeguard"]
created: "2026-12-10"
---

# ADR 0003: Validated LLM skills and freestyle offer ingestion roadmap

- **Status:** accepted
- **Date:** 2026-12-10
- **Addresses:** Issues #20, #26

## Context

Public tenders in practice are not always uniform GAEB DA XML files (Issue #26: freestyle PDF/spreadsheet bids, differing item wording or missing identifiers), and deeper domain reasoning (Issue #20: external reference-class lookup, cross-offer semantic alignment) goes beyond deterministic `Decimal` arithmetic. At the same time, German public procurement law (VOB/A) requires every audit step to be repeatable, verifiable, and explainable to a clerk without invented numbers.

## Decision

1. **MVP scope (implemented now):**
   - Keep ingestion strictly typed on validated GAEB XML (`.X83`/`.P83`/`.D83` and `.X84`/`.P84`/`.D84`) with explicit `422` validation errors for missing, duplicate, or unmatched OZ codes (`gaeb_io.py`, `scoring.py`).
   - Run four bounded Claude skills through `claude_ai.ask`, each guarded by deterministic Python checks and offline fallbacks:
     - `review.tender_risks` (verbatim tender-quote check + number guard),
     - `review.explain_flags` (per-flag number guard + no number words),
     - `review.draft_letter` (number guard + § 14 Abs. 8 VOB/A confidentiality filter),
     - `grouping.group_items` and `grouping.apply_group_feedback` (exact 1-to-1 OZ partition validator + clerk correction loop).
2. **Deferred roadmap (#20, #26):**
   - **Freestyle offer ingestion (#26):** Do not silently coerce unaligned PDF/Excel offers with a single LLM call. When implemented post-MVP, use multi-pass consensus (e.g. 3 independent extraction runs agreeing on canonical OZ mappings and prices) and route any disagreement or unmatched line item to an explicit human misalignment-resolution screen before `scoring.analyse` runs.
   - **External reference-class lookup (#20):** Do not fabricate market benchmarks from model weights. Connect verified external price databases (BKI / sirAdos) or historical municipal archives as explicit structured inputs with source citations.

## Consequences

- Zero silent data corruption on non-standard offers: unsupported formats fail closed at upload rather than guessing unit prices.
- Every LLM output currently shown in the UI is backed by a deterministic code check and works without an API key.
- Multi-agent ingestion consensus and external reference-class tools have a clear integration seam before `gaeb_io` / `scoring`.
