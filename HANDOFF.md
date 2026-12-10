# HANDOFF.md: shared state for every AI tool and teammate

Read this first, whether you are Claude Code, Codex, Cursor, Antigravity or a person. It says what exists, why, and what is still open. Rules live in [AGENTS.md](AGENTS.md); this file is the project memory.

**Keep it current.** Whoever finishes a piece of work updates "Current state" and "Open items" in the same pull request, and adds one line to "Change log". Keep it short; details belong in the READMEs.

Last updated: 2026-12-10 by Codex.

## 1. What this is

VergabeGuard: a check tool for German municipal construction tenders. It catches speculative low bids, where a bidder prices some items at almost nothing and others far too high, so it wins the tender and recovers the money later through quantity changes (*Spekulationsangebot*).

- Built for the Claude Impact Lab Munich hackathon, Team 3, Thu 10 Dec 2026.
- Repo is due **16:45**. Live demo at **17:00**, 2 minutes.
- The repo is **public**: no keys, no real company or customer data, synthetic data only.
- Product spec: [docs/prd/vergabeguard-mvp.md](docs/prd/vergabeguard-mvp.md). Architecture: [docs/arc42/index.md](docs/arc42/index.md). Decisions: [docs/adrs/](docs/adrs/). Demo script: [README.md](README.md). Test guide: [CHECKING.md](CHECKING.md).

## 2. How it works

1. Read a tender (`.X83`) and the bids (`.X84`) in GAEB format.
2. Code computes totals, ranking, gaps and medians, and flags unit prices that are too low or too high, against the other bids (inside) and against the authority's own cost estimate (outside). It links too-low and too-high items of one bidder as a possible cost shift. All arithmetic is `Decimal` in Python.
3. Claude (`claude-opus-5-5`) does three things only: it finds hazardous-material risks in the tender text, explains each flag in plain German, and words the letter to the bidder.
4. A clerk confirms or rejects each flag.
5. The app drafts a request for explanation under VOB/A from the confirmed flags only. It is always a draft (ENTWURF); a person sends it.

## 3. Decisions already made (don't reopen without asking the team)

| Decision | Why |
|---|---|
| Code computes every number; Claude never does arithmetic | Day 1 rule; trust and auditability |
| Every Claude claim carries a source (tender item quote, law excerpt with URL) | Day 1 rule |
| Claude's output is checked in code: quotes must appear word for word in the tender, and every number in Claude's text must be one the code sent | Stops invented facts; on failure a fixed text block is used |
| Works without an API key (fixed text blocks) | The demo must never fail |
| Bidder names are never sent to Claude; bidders go as IDs | Privacy rule |
| UI in **German and English**; letter, law and tender texts always **German** | Users are Bavarian clerks and the letter must be sendable; English for judges and teammates. AGENTS.md: every UI change ships both languages |
| § 16d Abs. 1 Nr. 2 VOB/A is cited only when a confirmed flag is a too-low price | That rule is about abnormally low prices |
| The letter names only the bidder's own prices: no median, no other bids, no cost estimate | Bids are secret (§ 14 Abs. 8 VOB/A); raised by Friedrich |
| Median, not average, for the inside reference; plus the cost estimate as outside reference | One wild bid skews an average; if most bids are off, only an outside reference catches it |
| A cost shift is a question to the bidder, never a finding | Different calculations can all be legitimate; the clerk decides |
| Law excerpts stored in `backend/data/law/sources.json`, checked 2026-12-10 against official sources | Laws must be current; update the `checked` date when you re-check |
| Thresholds (10 %, 20 %, 1,00 €, 25 %, 200 %) are internal review triggers, not legal limits | The screen says so too |
| Python: uv, ruff, ty, vulture, pytest. Frontend: Next.js 16 with `corepack pnpm`, oxlint, knip | AGENTS.md |

## 4. Current state

| PR | Content |
|---|---|
| #1 | Agent instructions, docs layout, skills |
| #2 | The app: backend, Claude review, frontend, README, CHECKING.md |
| #3 | Backend and frontend READMEs; broken uploads rejected |
| #4 | Review fixes: missing prices rejected, correct law citations, upload checks, frontend state bugs |
| #7 | Playwright demo screenshots. The tests now write to `frontend/test-results/` by default. |
| #8 | UI translated DE/EN with a typed dictionary and language switch |
| #9 | Stricter checks on Claude's answers: risk texts number-checked, number words rejected, per-flag check, 3 risks in both modes |
| #10 | Outside reference (cost estimate), cost-shift reasoning, confidential letter (§ 14 Abs. 8 VOB/A) |
| #11 | EN/DE consistency: flag rule text and backend errors translated (errors carry a `code`), € and % per language |
| #12 | Stacked bid breakdown bar chart (estimate & median lines, `?` flag badges, category inspector), clickable bidder cards, table category filter, summary card overflow fix |
| #13 | PRD moved to `docs/prd/` and updated to the built MVP; Arc42 sections 1–12; ADR 0001 (Claude as only LLM) |
| #14 | Municipal project history (`Erfahrungsregister`, § 16b VOB/A) + outcome recording loop, and real-GAEB upload hardening (`qty=0` items, `.D83`/`.P83`/`.X83`, dynamic tender title in risks) |
| #15 | Live audit pipeline strip, Geist typography, drag-and-drop GAEB upload dock, animated number tickers, shared-element `layoutId` transitions, flag triage filters, copy feedback & slide-over letter drawer (`motion` + `lucide-react`, full `prefers-reduced-motion`) |
| #17 | Documentation aligned with the build after #15 |

Branch `feat/combined-review-workspace` uses #27's tender card and bid-gap ruler with #16's price table, findings, GAEB upload and keyboard-accessible letter dialog. The board keeps a way back to the current review. Outcome validation uses localized API error codes.

The [team checklist](CHECKING.md#split-the-work) assigns the five verification tracks from #6. It is included on this branch.

Branch `fix/workspace-review-reliability` builds on the combined workspace. It rejects duplicate item codes and prices for items outside the tender, clarifies the finding actions, and shows a compact bid-gap warning. Case evidence failures and denied clipboard access now show localized messages in context.

Verified on 2026-12-10 on `fix/workspace-review-reliability`:

- Backend: Ruff lint and formatting, ty, Vulture, and **52 pytest cases** pass.
- Frontend: Oxlint, Knip, and the production build pass. **Four Chromium end-to-end tests** cover the demo, upload, bidder history, keyboard review, draft dialog, failed evidence requests, denied clipboard access, and a 390 px layout.
- Earlier live Claude run on `main` (before #11). Current browser checks use the built-in fallback. Bieter D is 23,0 % below the next bid, with nine price findings and three tender risks supported by quotes.

## 5. Run and check

```bash
cp .env.example .env        # then put ANTHROPIC_API_KEY=... in it (optional)
cd backend && uv sync && uv run uvicorn vergabeguard.api:app --port 8000 --env-file ../.env
cd frontend && corepack pnpm install && corepack pnpm dev   # http://localhost:3000
```

All checks and the full click-through: [CHECKING.md](CHECKING.md). Code map: [backend/README.md](backend/README.md), [frontend/README.md](frontend/README.md).

## 6. Open items

- [x] UI available in German and English (DE/EN switch top right, choice remembered in the browser). Letter, law quotes and tender texts stay German. Add a language: new file in `frontend/src/i18n/locales/`, register it in `frontend/src/i18n/config.ts`.
- [ ] Real reference data: the demo cost estimate is synthetic. A real outside reference (BKI, sirAdos, past tenders of the town) is licensed data and must not go into this public repo; it can be uploaded as a priced `.X84` per case.
- [ ] Repeat the live Claude check on the combined workspace when a key is available.
- [ ] Complete the five verification tracks in [CHECKING.md](CHECKING.md#split-the-work) and report findings to the team.
- [ ] Rehearse the 2-minute demo; start the backend one minute early so Claude's results are ready.
- [ ] Optional: deploy for a public demo link (now it runs only on localhost).
- [ ] Decide how real tender data is protected before any pilot (options A–D in `docs/arc42/11_risks_and_technical_debt.md`, R1).
- [ ] Not built: PDF tenders, saving cases (cases live in memory, max 50), login. The current review can be resumed from the tender board within the same page session.

## 7. Never do

- Commit to `main` directly. Branch, pull request, merge, delete the branch.
- Read, print or commit `.env`, or paste a key anywhere.
- Add real tender, company or personal data. Demo data stays synthetic, every name ends in "(fiktiv)".
- Put the per-table Day 1 answers from the hackathon in the repo.
- Let Claude compute prices, totals, percentages or dates.
- Send anything to a bidder automatically.

## 8. Change log

- 2026-12-10: App built and merged (#2). READMEs (#3). Review fixes (#4). This handoff file added.
- 2026-12-10: Playwright e2e with demo screenshots (`corepack pnpm e2e` in `frontend/`).
- 2026-12-10: PRD moved to `docs/prd/`, Arc42 and ADR 0001 added.
- 2026-12-10: Friedrich's review: letter no longer reveals the median or other bids (§ 14 Abs. 8 VOB/A); outside reference via the authority's cost estimate (item and total); cost-shift box and letter question; "Median" explained as "mittleres Angebot".
- 2026-12-10: UI translated DE/EN with a typed dictionary per language and a language switch (branch `feat/i18n-de-en`).
- 2026-12-10: Stricter checks on Claude's answers (Part D): risk texts number-checked, number words rejected, each explanation checked against its own flag; keyword rule finds Mineralfaser so both modes show the same 3 risks.
- 2026-12-10: Added stacked bid breakdown bar chart with estimate/median lines and `?` flag markers, interactive bidder/category selection, and fixed summary card text overflow (`feat/bid-breakdown-chart`).
- 2026-12-10: AGENTS.md rule: every UI change ships German and English in the same commit.
- 2026-12-10: EN/DE consistency: flag rule text and backend errors translated (errors carry a `code`), € and % placed per language, signed deviations on flag cards, EN note now covers hazardous-material findings. Bid chart uses the shared formatters and says "middle bid (median)" like the rest of the UI.
- 2026-12-10: Added municipal project history (`Erfahrungsregister`, § 16b VOB/A) with outcome recording form, plus real-GAEB upload fixes (`feat/past-history-and-real-upload`).
- 2026-12-10: Upgraded frontend into a kinetic audit workspace (`feat/kinetic-audit-ui`): Geist/Geist Mono typography, live 5-step audit pipeline, drag-and-drop GAEB upload dock, animated number tickers, spring `layoutId` switcher/cards/filters, flag triage tabs, slide-over letter drawer with copy feedback, and full `prefers-reduced-motion` support.
- 2026-12-10: Docs synced with `main` after #15 (`docs/sync-main-consistency`): PRD FR-8 to FR-12 (cost shift, bid chart, flag filter, project history, DE/EN), file types `.D83`/`.P83`, UI language rule, arc42 building blocks, history runtime, error codes, test counts, 3 demo risks.
- 2026-12-10: Reconciled the five-part team checklist from #6 with the current handoff after #17.
- 2026-12-10: Combined the #16 and #27 workspace designs, updated the click-through docs, and localized outcome validation from the #17 follow-up.
- 2026-12-10: Validated GAEB item codes, clarified finding decisions, reduced the bid-gap warning, and added coverage for failed evidence and clipboard access.
