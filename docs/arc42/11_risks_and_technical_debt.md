---
title: "11. Risks and technical debt"
type: "architecture-concept"
status: "draft"
tags: ["arc42", "risks", "security", "vergabeguard"]
created: "2026-12-10"
---

# 11. Risks and technical debt

## R1: Real tender data sent to the Claude API (open, not decided)

Bidder names stay local, but tender item texts and unit prices go to the Anthropic API. This is not acceptable for real tenders until the team decides how to handle it. Options to discuss:

| Option | What it means | Trade-off |
|---|---|---|
| A. Send less | Strip project name, place and any names from tender text before each call; send only item texts and the numbers needed, bidders as IDs. Add a view of what went to the API. | Cheap and visible, but tender text still leaves the machine |
| B. Contract and hosting | Data processing agreement (AVV, Art. 28 DSGVO), no-retention terms, Claude through an EU-region provider | Needs legal and procurement checks; EU-region availability to be verified |
| C. Claude off for real data | A setting that uses only the deterministic rules and fixed text blocks | Safest; loses Claude's risk finding and explanations |
| D. Municipal hosting | Backend on the municipality's or its IT provider's servers, combined with A, B or C | Operating effort; out of scope while local only |

Suggestion for discussion: A and C now, check B before any pilot. Once chosen, record it as an ADR.

## Other risks

| ID | Risk | Mitigation |
|---|---|---|
| R2 | Law excerpts go out of date | `checked` date in the law store; re-check before use |
| R3 | Thresholds read as legal limits | Screen and docs say they are internal review triggers |
| R4 | Only tested on synthetic data | Run on one real, anonymised tender (see PRD open questions) |

## Technical debt

| ID | Debt |
|---|---|
| D1 | Cases and recorded project outcomes in memory only; lost on restart, max 50 cases. A pilot needs persistent history storage (open: where and how) |
| D2 | No golden dataset for Claude outputs in CI, as `docs/AGENTS.md` asks once the product calls an LLM |
| D3 | Resolved: frontend e2e now has seven tests over the main flows (was: demo load only) |
| D4 | No CI pipeline; checks run by hand |
| D5 | PRD items not built: benchmark band, project metadata, claim exposure, PDF or DOCX export |
