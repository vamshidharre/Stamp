---
title: "ADR 0002: RCF scope — whole offer now, trade groups for diagnosis"
type: "adr"
status: "active"
tags: ["adr", "rcf", "history", "pricing", "vergabeguard"]
created: "2026-12-10"
---

# ADR 0002: RCF scope — whole offer now, trade groups for diagnosis

- **Status:** accepted
- **Date:** 2026-12-10
- **Addresses:** Issue #25

## Context

VergabeGuard compares bids against past municipal outcomes (*Erfahrungsregister*, § 16b VOB/A) and against the authority's cost estimate (*Kostenschätzung*). The team needed a clear scope boundary on whether Reference Class Forecasting (RCF) should be attempted at:
1. the single-item level (*Ordnungszahl*, OZ),
2. the trade-group level (*Leistungsbereiche* / *Gewerke*), or
3. the whole-offer / contract level.

## Options

1. **Item-level historical RCF:** Forecast expected overrun per single OZ item. Rejected for now: unit quantities, site access, and project-specific specs vary too widely across municipal contracts, and municipal archives rarely record final settled quantities per single OZ in structured form without licensed BKI/sirAdos datasets.
2. **Whole-offer historical RCF + trade-group cost comparison (chosen):** Keep historical overrun and schedule-delay RCF (`Erfahrungsregister`: `awarded_total` vs `final_total`, `delay_days`) at the whole-contract level, while computing price structure and cost-estimate deviations at the trade-group level (`grouping.py`, `BidBreakdownChart`, and grouped `PriceTable`).
3. **Trade-group historical RCF:** Deferred until municipalities record final settlement costs broken down by DIN 276 / trade groups across completed projects.

## Decision

For now, historical RCF operates at the **whole-offer level** (`history.py`), while **item groups** (`grouping.py`) provide the intermediate structural comparison against the authority's cost estimate and the bid median in both the chart and the price table. Single-item historical RCF is explicitly out of scope.

## Consequences

- Matches what towns actually have at project close-out (contract sum vs final invoice and delay days).
- Keeps single-item analysis focused on deterministic relative-price triggers (median, cost estimate, 1,00 € floor) rather than noisy per-item forecasts.
- If a municipality later adopts DIN 276 close-out tracking or licenses BKI/sirAdos unit-price benchmarks, trade-group or item benchmarks can be uploaded via `.X84` estimates or plugged into `history.py`.
