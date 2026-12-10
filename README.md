# VergabeGuard (Team 3, Claude Impact Lab Munich)

Built on Thursday 10 December 2026 at the Claude Impact Lab, KI-Campus Tucherpark, Munich.

**Problem:** A small town's procurement office has to check every construction bid by hand. A speculative bid hides 1-cent unit prices and inflated quantity items behind the lowest total, wins, and then costs the town more through change orders.

**What it does:** VergabeGuard reads the tender and the bids (GAEB DA XML, X83/X84), builds the price comparison (Preisspiegel), flags suspicious unit prices, and drafts the formal request for explanation under § 15 Abs. 1 Nr. 1 and § 16d Abs. 1 Nr. 2 VOB/A. A clerk confirms each flag. Only confirmed flags go into the letter, and the letter stays a draft until a person releases it.

## Demo in 2 minutes

Numbers below are quoted as the German screen shows them.

1. Click the tender **Rückbau Grundschule Musterstadt** on the start page. The lowest bid (Bieter D) is 23,0 % below the next one. The alert turns red.
2. Bieter D is also 24,9 % below the town's own cost estimate, and Bieter C 24,9 % above it: an outside reference, not just the bids compared with each other.
3. The Preisspiegel shows red cells (1-cent and 1-euro prices) and orange cells (disposal and day-work items at about three times the usual price). The cost-shift box links them: 30.489,69 € missing on site setup, 211.390,80 € extra on items whose quantities tend to grow.
4. On the right, Claude has read the tender: "Floor-Flex" tiles and "Faserzement" in a 1972 school point to asbestos, and old mineral-fibre ceilings to KMF, but the tender has no TRGS 519 item. Each finding quotes the tender line.
5. Confirm the flags, click **Entwurf erstellen**, and the draft letter appears with its legal sources. It names only Bieter D's own prices (bids are secret, § 14 Abs. 8 VOB/A) and asks whether the missing costs sit in other items.

All data is synthetic, and all bidders are fictional.

## Run it

For a full step-by-step check, see [CHECKING.md](CHECKING.md).
Details for each part: [backend/README.md](backend/README.md) and [frontend/README.md](frontend/README.md).

You need uv and Node 24 with corepack.

```bash
cp .env.example .env            # put your ANTHROPIC_API_KEY in .env
cd backend
uv sync
uv run uvicorn vergabeguard.api:app --port 8000 --env-file ../.env
```

In a second terminal:

```bash
cd frontend
corepack pnpm install
corepack pnpm dev               # http://localhost:3000
```

The app works without a key. Claude's parts then fall back to fixed text blocks, and the screen says so.

Checks:

```bash
cd backend && uv run ruff check && uv run ty check --error-on-warning && uv run pytest
cd frontend && corepack pnpm exec oxlint --type-aware --type-check && corepack pnpm exec knip && corepack pnpm build
```

## How it is built

| Part | Where | Who does it |
|---|---|---|
| Parsing GAEB X83/X84 | `backend/src/vergabeguard/gaeb_io.py` (pyGAEB) | code |
| Totals, gaps, medians, flags | `backend/src/vergabeguard/scoring.py` (Decimal) | code |
| Reading the tender for hidden risks | `review.tender_risks` | Claude |
| Explaining each flag in plain German | `review.explain_flags` | Claude |
| Wording the letter | `review.draft_letter` | Claude writes the text; code adds the price table, dates and legal citations |
| Confirm or reject each flag, release the letter | frontend | a person |

Rules we kept:

- **Claude never does arithmetic.** Every number comes from code. If Claude's text contains a number that is not in the facts we sent (or a number written as a word, like "dreimal"), it is thrown away and a fixed text block is used instead.
- **Every claim has a source.** A risk is only shown if Claude's quote appears word for word in that tender item. Every legal citation links to its source.
- **Draft only.** Nothing is sent. The letter is marked ENTWURF.
- **No personal data goes to the API.** Bidders are sent as IDs; the data is synthetic.
- Model: `claude-opus-5-5`, structured outputs, low effort for speed. You can change it with `VERGABEGUARD_MODEL`.

## Legal basis

`backend/data/law/sources.json` holds short excerpts with source links and versions, checked on 2026-12-10. To update a rule, edit that file.

- National: VOB/A Abschnitt 1 (§ 15, § 16d), as amended by BAnz AT 16.12.2025 B7.
- EU: works threshold of EUR 5,404,000 from 01.01.2026. Above it, § 16d EU VOB/A (edition 2026, BAnz AT 24.08.2026 B6) applies.
- Bavaria: municipalities apply VOB/A Abschnitt 1 (Bek. "Vergabe von Aufträgen im kommunalen Bereich", Nr. 1.1.1). Direct awards for construction are allowed up to EUR 250,000 (Nr. 1.2.1).

The 10 % and 20 % gap thresholds are internal review triggers, not legal limits.

## What's next

- Run it on real, anonymised tenders from a partner municipality.
- Add Bavarian state rules (VHB Bayern) and other states, and alert the team when a source changes.
- Add more checks: bid splitting, unusual quantities, missing hazardous-material items.

## Licence

MIT. See [LICENSE](LICENSE).
