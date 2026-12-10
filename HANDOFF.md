# HANDOFF.md: shared state for every AI tool and teammate

Read this first, whether you are Claude Code, Codex, Cursor, Antigravity or a person. It says what exists, what was decided and why, and what is still open. Rules for working in the repo live in [AGENTS.md](AGENTS.md).

**Keep it current.** Whoever finishes a piece of work updates "Current state" and "Open items" in the same pull request, and adds one line to "Change log". Keep it short: explanations belong in the README, details in the part READMEs.

Last updated: 2026-12-10 by Claude Code.

## 1. What this is

Vergabekompass helps a town's procurement clerk spot construction bids that game the price list: very cheap on some jobs, very expensive on others, so they win and then cost more later. The [README](README.md) explains the problem and the tool in plain language.

- Built for the Claude Impact Lab Munich hackathon, Team 3, Thu 10 Dec 2026.
- Repo is due **16:45**. Live demo at **17:00**, 2 minutes.
- The repo is **public**: no keys, no real company or customer data, made-up data only.

Where to find what:

| Question | Document |
|---|---|
| What is the problem, how do I run it? | [README.md](README.md) |
| How do I test it, and what should I see? | [CHECKING.md](CHECKING.md) |
| What exactly does the product do, and what not? | [PRD](docs/prd/vergabeguard-mvp.md) |
| How is it built? | [Arc42](docs/arc42/index.md), [backend/README.md](backend/README.md), [frontend/README.md](frontend/README.md) |
| Why was a technical choice made? | [ADRs](docs/adrs/) |
| What does a German term mean? | [Glossary](docs/arc42/12_glossary.md) |

## 2. Decisions already made (don't reopen without asking the team)

| Decision | Why |
|---|---|
| Code computes every number; Claude never calculates | Results must be repeatable and checkable |
| Every Claude claim shows its source: a quote from the tender or a law excerpt with a link | Clerks must be able to check each claim |
| Code checks Claude's answers: quotes must appear word for word in the tender, and every number must be one the code sent | Stops invented facts; if a check fails, a fixed text block is used |
| The app works without an API key, using fixed text blocks | The demo must never fail |
| Bidder names never go to Claude; bidders are sent as IDs | Privacy |
| Screen in **German and English**; the letter, law texts and tender texts always stay **German** | Users are Bavarian clerks and the letter must be ready to send; English is for judges and teammates |
| The letter cites § 16d Abs. 1 Nr. 2 VOB/A only when a confirmed flag is a too-low price | That rule is about prices that look too low |
| The letter names only the bidder's own prices: no median, no other bids, no cost estimate | Bids are confidential (§ 14 Abs. 8 VOB/A); raised by Friedrich |
| Prices are compared with the middle bid (median), not the average, and with the town's cost estimate | One wild bid pulls an average off; if most bids are off, only the town's own estimate catches it |
| A possible cost shift is a question to the bidder, never an accusation | Different ways of calculating can all be legitimate; the clerk decides |
| Law excerpts live in `backend/data/law/sources.json`, checked 2026-12-10 against official sources | Laws change; update the `checked` date when you re-check |
| All percentage and euro triggers are our own review triggers, not legal limits | The screen says so too |

## 3. Current state

All merged on `main`:

| PR | Content |
|---|---|
| #1 | Agent instructions, docs layout, skills |
| #2 | The app: backend, Claude review, frontend, README, CHECKING.md |
| #3 | Backend and frontend READMEs; broken uploads rejected |
| #4 | Review fixes: missing prices rejected, correct law citations, upload checks, frontend state bugs |
| #7 | Playwright demo screenshots. The tests now write to `frontend/test-results/` by default. |
| #8 | Screen translated into German and English, with a language switch |
| #9 | Stricter checks on Claude's answers: numbers checked in risk texts, number words rejected, each explanation checked against its own flag |
| #10 | Town's cost estimate as a second reference, cost-shift box, confidential letter (§ 14 Abs. 8 VOB/A) |
| #11 | German/English consistency: flag rules and backend errors translated (errors carry a `code`), € and % per language |
| #12 | Stacked bid chart, clickable bidder cards, category filter for the price table |
| #13 | PRD moved to `docs/prd/`; Arc42 sections 1–12; ADR 0001 (Claude as the only LLM) |
| #14 | Bidder project history (`Erfahrungsregister`, § 16b VOB/A) with outcome form; more GAEB file types accepted |
| #15 | Animated audit workspace, drag-and-drop upload, flag filters, letter drawer |
| #17 | Docs aligned with the build after #15 |
| #29 | Checks for duplicate and unmatched GAEB item codes, clearer finding actions, recovery messages for failed evidence loading and denied clipboard access |
| #30 | Tender board start screen and bid-gap ruler combined with the review workspace; keyboard-accessible letter dialog; five-part team checklist in CHECKING.md |
| #32 | Docs rewritten for readers new to procurement |
| #47, #48, #49, #50 | Bid-gap ruler removed (headline box kept), company names on bid cards, yellow cost-shift box removed, flag cards lead with the deviation |
| #51, #54, #55, #56 | "Dateien wechseln" panel closes on outside click/Escape, "Neues Projekt" tile, jump to the letter draft, "Ins Schreiben aufnehmen" / "Kein Problem" buttons |
| #58, #64 | Plain words for units and item numbers |
| #59, #65 | Case chat "Fragen an den Prüfassistenten"; suggested questions answered offline; review rules, history and work log in Claude's facts |
| #60 | Ten demo bids, cost estimate as reference card, mocked estimate sources |
| #61 | English flag explanations in the English UI |
| #62 | Bid chart labels its reference lines in place |
| #63 | Missing tender work in its own section above the Preisspiegel |
| #66 | Left side menu, Go to top button, project history screen |
| #68 | Flag cards in a two-column grid with a severity stripe and three key-number boxes (#42) |
| #69 | Trade grouping of items (Claude with fallback) with clerk feedback, synced chart and price table; ADR 0002 and 0003 |
| #70 | Case review in guided steps with a next-action button in the summary (#38, #39); now four pages, see #82 |
| #72 | Docs synced with `main` after #70 |
| #77 | Preisspiegel column headers show company names (#74) |
| #78 | Bid chart full width and taller (#76) |
| #80 | README pitch for investors and judges |
| #82 | Case view in four pages (`Bieterübersicht`, `Preisspiegel`, `Issue-Tracker`, `Brief an Bieter`), required reason for "Kein Problem", free-text letter for any bidder, floating `Amtsstempel` review assistant (#71) |
| #83 | Preisspiegel group rows aligned left (#75) |
| #84 | Renamed to Vergabekompass with the stamp logo (#73) |
| #88 | "Trades: Rule" label removed from bids by category (#86) |
| #89 | README redesign for hackathon judges |

Last verified on 2026-12-10:

- Backend: Ruff lint and formatting, ty, Vulture, and **72 pytest cases** pass.
- Frontend: Oxlint, Knip, and the production build pass. **Seven Chromium end-to-end tests** cover the demo, four-page case review, GAEB upload, bidder history, keyboard review, the letter dialog, synced trade-group toggling/feedback, chart reference labels, plain item-number/unit formatting, bilingual evidence errors, denied clipboard access, and a 390 px layout.
- The demo shows the values in [CHECKING.md](CHECKING.md#6-click-through-the-demo). It was last run with a real Claude key before #11; after #30 it was run with fixed text blocks only.

The bid chart labels the town’s estimate, middle bid, and average directly on their lines (#53).

The price table, findings and upload errors show plain item-number labels. Units use the long labels from #58.

The case view splits the clerk's workflow into four left-navigated pages (`Bieterübersicht`, `Preisspiegel`, `Issue-Tracker`, `Brief an Bieter`) with a floating `Amtsstempel` review assistant available on every page (#38, #39, #71).

## 4. Open items

- [x] Screen in German and English. To add a language: new file in `frontend/src/i18n/locales/`, register it in `frontend/src/i18n/config.ts`.
- [ ] Real reference prices: the demo cost estimate is made up. Real price databases (BKI, sirAdos) or the town's past tenders are licensed data and must not go into this public repo; they can be uploaded per case as a priced `.X84` file.
- [ ] Repeat the live Claude check on the four-page case review.
- [ ] Complete the five check parts in [CHECKING.md](CHECKING.md#split-the-work) and report findings to the team.
- [ ] Rehearse the 2-minute demo; start the backend one minute early so Claude's results are ready.
- [ ] Optional: deploy for a public demo link (it runs only on localhost now).
- [ ] Decide how real tender data is protected before any pilot (options A–D in [Arc42 §11, R1](docs/arc42/11_risks_and_technical_debt.md)).
- [ ] Chat (#21): repeat the live check in the browser in the floating `Prüfassistent` (the API was checked live with Claude on 2026-12-10). Free questions after the rules, history and work-log additions are not yet checked with a real key.
- [ ] Not built: PDF tenders, saving cases (cases live in memory, max 50), login. The current review can be reopened from the start screen until the page is reloaded.

## 5. Never do

- Commit to `main` directly. Branch, pull request, merge, delete the branch.
- Read, print or commit `.env`, or paste a key anywhere.
- Add real tender, company or personal data. Demo data stays made up, every company name ends in "(fiktiv)".
- Put the per-table Day 1 answers from the hackathon in the repo.
- Let Claude compute prices, totals, percentages or dates.
- Send anything to a bidder automatically.

## 6. Change log

- 2026-12-10: Demo bids look more realistic: Regionalbau, Umwelttechnik, Nordbau and Kommunal now have one or two odd prices each (`QUIRKS` in `demo_data.py`); Bieter D's trap, the ranking and the headline numbers are unchanged (#87).
- 2026-12-10: Bids by category no longer shows the "Trades: Rule" label; only "Trades: Claude" shows when Claude grouped the items (#86).
- 2026-12-10: Renamed the tool to Vergabekompass and added the stamp logo to the header, browser tab and chat (#73).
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
- 2026-12-10: Docs rewritten for readers new to procurement (`docs/plain-language`): plain-language problem with a demo example in the README, glossary extended and linked early, repeated content (run commands, demo numbers, rules, file maps, tool lists) kept in one place and linked from the others.
- 2026-12-10: PR #29 validated GAEB item codes, clarified finding decisions, reduced the bid-gap warning, and added coverage for failed evidence and clipboard access.
- 2026-12-10: Removed the bid-gap ruler from the headline box; the box keeps the gap, its status and the flag count (#33).
- 2026-12-10: Bid cards in "Angebote im Vergleich" show the company name instead of "Bieter A–D" (#34).
- 2026-12-10: Removed the yellow cost-shift box above the flag cards; the cost shift stays in each explanation and in the letter question. PRD FR-8 updated (#37).
- 2026-12-10: Issues #22, #25, #20, #26: backend Claude/fallback item grouping (`grouping.py`) + feedback API synced with `BidBreakdownChart` and collapsible `PriceTable` group subtotals (toggleable on/off); recorded ADR 0002 (whole-offer RCF vs trade-group diagnosis) and ADR 0003 (validated LLM skills & multi-agent freestyle ingestion roadmap).
- 2026-12-10: Flag cards lead with the deviation from the median and the estimate; explanation and rule fold into "Erklärung und Regel" (#36, part of #42).
- 2026-12-10: Start screen: the "GAEB-Dateien importieren" dropdown is now a "Neues Projekt" tile next to the sample case; its button opens the upload form (#31).
- 2026-12-10: After "Entwurf erstellen", the page scrolls to the draft and focuses it (#43).
- 2026-12-10: Decision buttons renamed to "Ins Schreiben aufnehmen" / "Kein Problem" (EN "Add to letter" / "Not a problem"); the chosen one shows a check mark (#40).
- 2026-12-10: Case chat (#21): "Fragen an den Prüfassistenten" under the letter. `POST /api/cases/{id}/chat` sends Claude the computed facts, the work log, the tender risks and the law excerpts (bidders as IDs only). Answers with a number not in the facts, or a source that does not exist, are withheld; without a key the panel says so.
- 2026-12-10: Demo has 10 fictional bids instead of 4 (#19); the cost estimate is a dashed reference card among the bids (#35) with a mocked "Herkunft der Schätzung" sources panel (#23); the bid chart uses short labels when bars get narrow.
- 2026-12-10: "Change files" panel in the case view closes on a click outside it and on Escape (focus returns to the button), not only on its own button (#51).
- 2026-12-10: Unit abbreviations shown in plain words on screen (psch → pauschal / lump sum, St → Stück / pcs, h → Std. / hrs, m2/m3 → m²/m³); the letter keeps the tender units (part of #45).
- 2026-12-10: In English, flag explanations show an English text block built from the computed numbers; the German original (Claude or Textbaustein) stays one click away (#41).
- 2026-12-10: Left side menu with lucide icons (#52): Ausschreibungen (House, preselected), Angebotsprüfung with its sections (Fehlende Leistungen, Preisspiegel, Preishinweise, Aufklärungsschreiben, Fragen an den Prüfassistenten), and Projekthistorie; the old link row above the case is gone; icon-only column under 1100 px; floating "Nach oben" button. The project history moved from the case page into its own screen that answers: earlier projects, on time, deadlines missed (longest delay), recorded Bonität issues, final invoice vs contract sum. Backend: optional `credit_note` per project outcome, `credit_issue_count` and `review_reasons` in the summary; a credit issue triggers review. Synthetic seed: one credit note for Bieter D.
- 2026-12-10: English note on the bid review page shortened to "Source texts stay in German." (the rule that the English UI says so stays).
- 2026-12-10: Chat additions (`worktree-chat-offline-and-rules`): five suggested questions answered by code (work without a key; free text off with a note); Claude's facts now include the review rules and thresholds, the project history and a work log built from this case's results; English number words (twice, three times …) are withheld too; item sources jump to the flag card.
- 2026-12-10: Hazardous-material findings moved out of the side column into their own full-width section "Fehlende Leistungen im LV" above the Preisspiegel, with a nav link (#44).
- 2026-12-10: Replaced the remaining item-number abbreviations in the review and checked the labels in both languages (#45).
- 2026-12-10: Moved the bid chart’s estimate, middle bid, and average labels into the chart (#53).
- 2026-12-10: Flag cards arranged in a two-column desktop grid with a left severity stripe, clear header hierarchy, and three framed key-number boxes (offered price, middle bid, cost estimate) so key figures stand out (#42).
- 2026-12-10: Case review split into three guided steps (Compare, Check warnings, Send letter) with a top next-action button in the summary (#38, #39).
- 2026-12-10: Bid chart is full width and taller, with the bidder details underneath instead of on the right (#76).
- 2026-12-10: Docs synced with `main` after #70 (`docs/sync-main-after-69`): HANDOFF state table and open PRs, CHECKING test count, ten-bid upload and new screens, PRD FR-16 to FR-19, Arc42 building blocks, runtime and testing, backend/frontend READMEs (endpoints, modules, components).
- 2026-12-10: Preisspiegel column headers show the fictional company names instead of "Bieter A–J" (#74); long names wrap in the header.
- 2026-12-10: README reordered for investors and judges (`worktree-docs-readme-pitch`): one-minute summary table, "Why it matters", "Why a town can trust it", accountability of the clerk, fit with GAEB/VOB/A, and a roadmap with sharing across towns, EU hosting and an audit trail.
- 2026-12-10: Restructured case UI into four left-navigated pages (`Bieterübersicht` compact mini-list with informal estimate and dynamic bidder-specific LV/risk details, `Preisspiegel` with groupings and chart, `Issue-Tracker` with required `"Kein Problem"` justification textbox, and `Brief an Bieter` clickable/editable for any bidder including free-text), plus a floating `Amtsstempel` review assistant widget across all pages (#71).
- 2026-12-10: Preisspiegel group rows start at the same left edge (#75); the group label cell was centered by the browser default for `th`.
- 2026-12-10: README redesign (`docs/readme-redesign`): badges and a one-line key-numbers strip, a Mermaid architecture diagram, a "What Claude does" section (jobs and guards), repeated trust/problem content merged, developer links, roadmap and legal basis collapsed, English number format in English text.
- 2026-12-10: UI cleanup (#85): no threshold chip on the start page, no alert card and no horizontal step tabs in the case (the left menu navigates), smaller case header, chart reference lines are three plain solid lines (blue median, orange mean, green estimate). Fixed the 390 px overflow in bidder details and hazardous-material lines. e2e assertions on the removed UI were dropped.
- 2026-12-10: Docs checked against `main` after #89 (`docs/readme-remove-graph`): Mermaid diagram removed from the README; README demo, CHECKING, PRD (FR-4, FR-6, FR-10, FR-13, FR-16, FR-17, FR-19), Arc42 §5, §6, §8, §11 and the glossary updated to the four-page review, the floating `Prüfassistent`, the dismissal reason and the free-text letter; demo flag counts made precise after #87 (9 on Bieter D, 16 in all); HANDOFF state table filled in up to #89.
