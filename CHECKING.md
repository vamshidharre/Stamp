# How to check Vergabekompass

A step-by-step guide for Team 3. Follow it top to bottom. Each step says what you should see. If you see something else, note it under "Report a problem" at the end.

New to the topic? Read the [README](README.md) first: it explains the problem in plain language. The screen is in German by default; English translations of the labels are given in brackets below, and every German term is in the [glossary](docs/arc42/12_glossary.md).

Time needed: about 15 minutes for steps 1 to 9, or about 20 minutes per part if the team splits the work.

## Split the work

Five parts, one per person, about 20 minutes each, all in parallel. Everyone does steps 1 to 5 below first, then only their own part. If someone is missing, Vamshidhar takes their part.

| Part | Owner | Checks | Steps in this guide |
|---|---|---|---|
| A. Demo and story | Susanne | The 2-minute demo runs smoothly and every number on screen matches. Practise the live talk with the real app and time it. Is the problem clear to someone who has never seen a tender? | 6, then the demo steps in [README.md](README.md) |
| B. Backend and uploads | Jan | Automatic backend checks; upload of the demo files; wrong, broken and duplicate files give a clear error; the API at http://localhost:8000/docs | 4 (backend), 7, and the error table in [backend/README.md](backend/README.md#api) |
| C. Law and letter | Friedrich | The letter is correct German and legally sound; each rule cited fits the confirmed flags; each "Quelle" link opens the right law page; the law excerpts in `backend/data/law/sources.json` are current; the price rules make sense | substeps 11 and 12 in section 6, [backend/README.md](backend/README.md#law-sources), [backend/README.md](backend/README.md#price-rules) |
| D. Claude's answers | Vamshidhar | Claude's texts contain no number the code did not send; risk quotes are real tender text; with no key the app still works ("Textbaustein"); run the demo 3 times and compare the answers | 3, 8 |
| E. Frontend and docs | Sergei | Automatic frontend checks; follow README, CHECKING.md and HANDOFF.md exactly as a newcomer and note anything unclear or wrong; the repo has no keys or real data | 4 (frontend), and every `.md` file |

Parts C and D send a few requests to Claude. Use the team key in your own `.env`, never in chat.

When you finish: report problems as in step 10, and put "Part X done, N problems" in the team chat. Fixes go on a branch with a pull request, as `AGENTS.md` says.

## 1. Get the latest code

Keep your current checkout if you are testing a review branch. For the merged build:

```bash
git checkout main
git pull
```

Rules for changes: never commit to `main`. Make a branch (`git checkout -b fix/short-name`), push it, open a pull request. Never commit `.env`.

## 2. Tools you need

| Tool | Check | Expected |
|---|---|---|
| Python package manager | `uv --version` | 0.13 or newer |
| Node | `node --version` | 24 or newer |
| pnpm (through corepack) | `corepack pnpm --version` | prints a version |

Use `corepack pnpm`, not npm or yarn. Use `uv`, not pip.

## 3. Add the API key (optional)

```bash
cp .env.example .env
```

Open `.env` and put your key after `ANTHROPIC_API_KEY=` (no spaces, no quotes). Never paste the key in chat, Slack or a commit.

Without a key the app still works. Claude's parts are then replaced by fixed text blocks, and the screen says "Claude ohne API-Schlüssel: Textbausteine".

## 4. Run the automatic checks

Backend:

```bash
cd backend
uv sync
uv run ruff check
uv run ruff format --check
uv run ty check --error-on-warning
uv run vulture
uv run pytest
```

Expected: "All checks passed!" from ruff and ty, no output from vulture, and "72 passed" from pytest.

Frontend:

```bash
cd frontend
corepack pnpm install
corepack pnpm exec oxlint --type-aware --type-check
corepack pnpm exec knip
corepack pnpm build
```

Expected: no errors from oxlint, no output from knip, and the build ends with the route list (`/` and `/_not-found`).

## 5. Start the app

Terminal 1, backend (from the repo root):

```bash
cd backend
uv run uvicorn vergabeguard.api:app --port 8000 --env-file ../.env
```

Leave out `--env-file ../.env` if you have no `.env` file.

Quick test: open http://localhost:8000/api/health. Expected: `{"ok":true,"claude":true,...}` (`claude` is `false` without a key).

Terminal 2, frontend:

```bash
cd frontend
corepack pnpm dev
```

Open http://localhost:3000.

With a key, wait about one minute after starting the backend. It prepares the demo with Claude in the background, so the demo is fast later.

## 6. Click through the demo

| Step | Do this | You should see |
|---|---|---|
| 1 | Look at the top right | "Claude aktiv (claude-opus-5-5)" |
| 2 | Click **Beispielfall öffnen** (open sample case) on the start screen | Project "Rückbau Grundschule Musterstadt (Baujahr 1972), Los 1 Abbruch" and the note "Synthetische Demodaten. Alle Bieter sind fiktiv." |
| 3 | Read the bid-gap panel | Bieter D (bidder D) is 23,0 % below the second-cheapest bid, past both internal review thresholds (10 % and 20 %). A red review label marks the result. |
| 4 | Read the compact bidder list (`Bieterübersicht`) | Ranked mini-list (no estimate card mixed in): cheapest Schnellabriss Muster GmbH (fiktiv) (D) 456.546,40 €, then Muster-Abbruch Solide GmbH (fiktiv) (A) 592.978,11 €, …, most expensive Premium Demontage Muster AG (fiktiv) (C) 759.268,72 €. Below the list sits the informal cost estimate ("Unverbindliche Kostenschätzung (Referenz): 607.947,00 €") with **Herkunft der Schätzung**, followed by dynamic details for the clicked bidder (flags, history link, and that bidder's prices on the hazardous-material tender items) |
| 5 | Open **Preisspiegel** (step 2) | Chart with category breakdown + groupings and the full price table with blue "Schätzung" (estimate) column. Each bidder column is headed with its company name. Red cells (too cheap) in column "Schnellabriss Muster GmbH (fiktiv)" (Bieter D) for item numbers 01.0010, 01.0020, 01.0040, 01.0050. Orange cells (too expensive) for 04.0020, 04.0030, 05.0010, 05.0020, 05.0030 |
| 6 | Click a red cell | The review switches to step 3 (**Issue-Tracker**), scrolls to the outlined finding and moves keyboard focus to it |
| 7 | In step 1 (**Bieterübersicht**), click different bidders and check "Fehlende Leistungen im LV: Schadstoffe" | Floor-Flex (02.0010), Mineralfaser-Rasterdecken (02.0020) and Faserzement (02.0060), each showing the clicked bidder's own offered price on that item plus the tender quote in „…“. Without a key the same three items come from the keyword rule ("Stichwortregel") |
| 8 | Open **Issue-Tracker** (step 3) and read the flag cards | Two-column grid on desktop with generous spacing and a red/amber left stripe. Each card leads with its status tag, item badge ("Position …") and title, followed by three comparison boxes: offered price ("Angebot") with quantity, deviation vs. "Mittleres Angebot" ("Median …"), and deviation vs. "Kostenschätzung" (…), coloured when that comparison fired. Open "Erklärung und Regel" to see the explanation, the rule, and "Erklärung: Claude" with a key or "Textbaustein" without one. In EN the explanation is an English text block built from the same numbers; "German original" shows the German text (and says "Claude" if Claude wrote it) |
| 9 | Click **Ins Schreiben aufnehmen** (add to letter) on one card and **Kein Problem** (not a problem) on another | The chosen button shows a check mark; added findings have a green selected button. Clicking **Kein Problem** opens and focuses the justification textbox ("Begründung erforderlich" → "Begründung erfasst" after typing). The top alert card updates to **Zum Schreiben (…)** |
| 10 | Open **Brief an Bieter** (step 4) and click **Entwurf erstellen** (or switch to a bidder with 0 issues) | Every bidder is clickable at the top. With confirmed issues, clicking **Entwurf erstellen** populates the editable subject and body (and shows **Vollansicht**). Switching to a bidder with 0 confirmed issues shows an empty editable free-text letter so the clerk can always write freely |
| 11 | Read the letter | Red "ENTWURF" (draft) stamp. The price list contains only the cards you confirmed. The deadline is 7 days from today and appears once. It contains **no** median, no other bidder, no cost estimate: only the bidder's own prices. For low items it asks whether their costs are in other items; for high items what they contain. It cites § 15 Abs. 1 Nr. 1 and § 15 Abs. 2 VOB/A, plus § 16d Abs. 1 Nr. 2 VOB/A if a confirmed card is "Auffällig niedrig". Changing a decision afterwards removes the letter, so it never shows outdated flags |
| 12 | Scroll to "Belege" (sources) | Each law citation has a "Quelle" (source) link that opens the source page |
| 13 | In step 2 (**Preisspiegel**), click **Gruppierung: Ein** (grouping on) above the chart, then **Gruppierung: Aus** | Chart and Preisspiegel switch together between trade groups with subtotals and the flat list. With an API key, the label "Gewerke: Claude" says Claude grouped the items; without one, no label shows. **Gruppierung anpassen** moves an item to another group |
| 14 | Click the stamp button (**Amtsstempel**) at the bottom right, on any page | The **Prüfassistent** (review assistant) opens. Click a suggested question ("Vorgeschlagene Fragen"): the code answers it, with or without a key. A free question needs a key; without one the panel says so. Item sources in an answer jump to the flag card |
| 15 | Click **Projekthistorie** (project history) in the left menu | Its own screen per bidder: earlier projects, on time, delays with the longest one, Bonität (credit-standing) issues, final invoice vs contract sum, and which review rule fired. Bieter D has one credit note. The form records a finished project |
| 16 | Scroll down, then click **Nach oben** (to top) | The page scrolls back to the top. Under 1100 px the side menu shows icons only |

Numbers in steps 3 to 5 must match exactly. Claude's wording changes from run to run, which is fine.

## 7. Test the file upload

GAEB is the German file format for tenders and bids: `.X83` is the tender, `.X84` a priced bid. Click **Neues Projekt** (new project) on the start screen's second tile, or **Dateien wechseln** (change files) inside a case.

1. In "Leistungsverzeichnis" (the tender's job list) choose `backend/data/demo/ausschreibung_schule_1972.X83`.
2. In "Angebote" (bids) choose the ten `bieter_*.X84` files (A to J) from the same folder.
3. Optional: in "Kostenschätzung" (cost estimate) choose `kostenschaetzung_hochbauamt.X84`. Without it, the app compares the bids only with each other.
4. Click **Prüfen** (check).

The numbers should match the demo. Tests also verify that the backend rejects unsupported file types, duplicate item codes, and prices for items outside the tender.

## 8. Things to check on purpose

- **Claude never invents numbers.** Every number in an explanation, a risk or the letter must also appear in the facts code sent (for an explanation: that flag's own card). Numbers written as words ("dreimal", "doppelt") are not allowed either. Code enforces this; if you find one that slips through, that's a bug.
- **Quotes are real.** Every quote in "Fehlende Leistungen im LV" must be text from that tender item.
- **Only confirmed flags go into the letter.** Confirm 2 flags, create the letter, and check that exactly those 2 are listed.
- **Without a key**, the app still works and says "Textbaustein" instead of "Claude".

## 9. Where things are

Which file does what: [backend/README.md](backend/README.md#folder-layout) and [frontend/README.md](frontend/README.md#folder-layout). Price thresholds: [backend/README.md](backend/README.md#price-rules). To update a law: [backend/README.md](backend/README.md#law-sources).

## 10. Report a problem

Open a GitHub issue, or tell the team, with:

1. The step number from this guide.
2. What you expected and what you saw (a screenshot helps).
3. Whether a key was set (the top right says "Claude aktiv" or "ohne API-Schlüssel").
4. Any error text from the backend terminal.

Common problems:

| Problem | Fix |
|---|---|
| "Backend nicht erreichbar" | The backend isn't running on port 8000. Start it (step 5) and reload the page. |
| `Path '../.env' does not exist` | Create `.env` (step 3) or start without `--env-file ../.env`. |
| "Textbaustein" although a key is set | The key is wrong or the backend was started without `--env-file ../.env`. Restart it. |
| Explanations take long | Normal right after starting with a key. Wait one minute and load the demo again. |
| `pnpm` not found | Use `corepack pnpm` instead of `pnpm`. |
