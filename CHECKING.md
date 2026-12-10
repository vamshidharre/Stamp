# How to check VergabeGuard

A step-by-step guide for Team 3. Follow it top to bottom. Each step says what you should see. If you see something else, note it under "Report a problem" at the end.

Time needed: about 15 minutes.

## 1. Get the latest code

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

Expected: "All checks passed!" from ruff and ty, no output from vulture, and "47 passed" from pytest.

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
| 2 | Click **Demo laden** | Project "Rückbau Grundschule Musterstadt (Baujahr 1972), Los 1 Abbruch" and the note "Synthetische Demodaten. Alle Bieter sind fiktiv." |
| 3 | Read the red box | "Bieter D liegt 23,0 % unter dem zweitgünstigsten Angebot" |
| 4 | Read the four bid cards | D 456.546,40 €, A 592.978,11 €, B 648.558,74 €, C 759.268,72 €. Under the red box: "Kostenschätzung der Vergabestelle: 607.947,00 €". D says "-24,9 % zur Kostenschätzung" and "deutlich unter Schätzung"; C "+24,9 %" and "deutlich über Schätzung" |
| 5 | Look at the Preisspiegel | A blue "Schätzung" column after "Menge". Red cells in column Bieter D for OZ 01.0010, 01.0020, 01.0040, 01.0050. Orange cells for 04.0020, 04.0030, 05.0010, 05.0020, 05.0030 |
| 6 | Click a red cell | The page scrolls to that flag card and outlines it |
| 7 | Read "Schadstoffrisiko im LV" | Floor-Flex (02.0010), Mineralfaser-Rasterdecken (02.0020) and Faserzement (02.0060), each with a quote from the tender in „…“. Without a key the same three items come from the keyword rule ("Stichwortregel") |
| 8 | Read the flag cards | Above them, the box "Mögliche Kostenverschiebung": 30.489,69 € below on OZ 01.0010, 01.0020, 01.0040, 01.0050 and 211.390,80 € above on OZ 04.0020, 04.0030, 05.0010, 05.0020, 05.0030. Each card shows the mittleres Angebot (Median) and the Kostenschätzung, chips "Vergleich mit den Angeboten" and "Vergleich mit der Kostenschätzung", an explanation, and ends with "Erklärung: Claude" |
| 9 | Click **Bestätigt** on some cards, **Fehlalarm** on one | Bestätigt turns red, Fehlalarm greys the card out |
| 10 | Click **Entwurf erstellen** | The button says "Claude formuliert den Entwurf …", then the letter appears (about 7 seconds) |
| 11 | Read the letter | Red "ENTWURF" stamp. The price list contains only the cards you confirmed. The deadline is 7 days from today and appears once. It contains **no** median, no other bidder, no cost estimate: only the bidder's own prices. For low items it asks whether their costs are in other items; for high items what they contain. It cites § 15 Abs. 1 Nr. 1 and § 15 Abs. 2 VOB/A, plus § 16d Abs. 1 Nr. 2 VOB/A if a confirmed card is "Auffällig niedrig". Changing a decision afterwards removes the letter, so it never shows outdated flags |
| 12 | Scroll to "Belege" | Each law citation has a "Quelle" link that opens the source page |

Numbers in steps 3 to 5 must match exactly. Claude's wording changes from run to run, which is fine.

## 7. Test the file upload

1. In "LV (.X83)" choose `backend/data/demo/ausschreibung_schule_1972.X83`.
2. In "Angebote (.X84)" choose the four `bieter_*.X84` files from the same folder.
3. Optional: in "Kostenschätzung" choose `kostenschaetzung_hochbauamt.X84`. Without it, the app compares the bids only with each other.
4. Click **Prüfen**.

Expected: the same numbers as the demo. (Wrong file types are rejected by the backend; a test covers this.)

## 8. Things to check on purpose

- **Claude never invents numbers.** Every number in an explanation, a risk or the letter must also appear in the facts code sent (for an explanation: that flag's own card). Numbers written as words ("dreimal", "doppelt") are not allowed either. Code enforces this; if you find one that slips through, that's a bug.
- **Quotes are real.** Every quote in "Schadstoffrisiko im LV" must be text from that tender item.
- **Only confirmed flags go into the letter.** Confirm 2 flags, create the letter, and check that exactly those 2 are listed.
- **Without a key**, the app still works and says "Textbaustein" instead of "Claude".

## 9. Where things are

| What | File |
|---|---|
| Price checks and thresholds (10 %, 20 %, 1,00 €, 25 %, 200 %) | `backend/src/vergabeguard/scoring.py` |
| Claude prompts, checks and fallback texts | `backend/src/vergabeguard/review.py` |
| Claude API call (model, settings) | `backend/src/vergabeguard/claude_ai.py` |
| Law excerpts with links and versions (checked 2026-12-10) | `backend/data/law/sources.json` |
| Demo tender and bids (synthetic) | `backend/src/vergabeguard/demo_data.py`, files in `backend/data/demo/` |
| API endpoints | `backend/src/vergabeguard/api.py` |
| Screen | `frontend/src/app/page.tsx`, `frontend/src/components/` |

To update a law, edit `sources.json` (quote, version, url, and the `checked` date), then run the backend tests.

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
