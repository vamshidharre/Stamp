# Vergabekompass frontend

The screen a procurement clerk works with: open a case, read the price table (*Preisspiegel*), confirm or reject each marked price, see the hazardous materials found in the tender, and create the draft letter.

New to the topic? The problem is explained in the [README](../README.md#the-problem), and German terms in the [glossary](../docs/arc42/12_glossary.md).

The frontend only displays and collects decisions. All prices, totals, percentages and dates come from the backend. Before you start here, the backend must be running: see [../backend/README.md](../backend/README.md). Step-by-step test guide: [../CHECKING.md](../CHECKING.md).

## Contents

- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Folder layout](#folder-layout)
- [What the screen shows](#what-the-screen-shows)
- [How it talks to the backend](#how-it-talks-to-the-backend)
- [Scripts and quality checks](#scripts-and-quality-checks)
- [Troubleshooting](#troubleshooting)
- [Rules for changes](#rules-for-changes)

## Quick start

You need Node 24 or newer. pnpm comes through corepack, which ships with Node, so you don't install it separately. Always type `corepack pnpm`, because plain `pnpm` may not be on your PATH.

```bash
cd frontend
corepack pnpm install
corepack pnpm dev
```

Open http://localhost:3000. The top right shows the backend status:

| Text | Meaning |
|---|---|
| Claude aktiv (claude-opus-5-5) | Backend running with an API key |
| Claude ohne API-Schlüssel: Textbausteine | Backend running without a key; fixed text blocks instead of Claude |
| Backend nicht erreichbar | Backend not running on port 8000 |

## Configuration

| Variable | Default | Meaning |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` | Backend address |

You only need it if the backend runs somewhere else. Put it in `frontend/.env.local` (git ignores it) or set it in the shell before `corepack pnpm dev`. Next.js builds the value into the page, so restart `dev` or rebuild after changing it.

The backend only accepts requests from `http://localhost:3000` and `http://127.0.0.1:3000`. Run the frontend on port 3000.

## Folder layout

```text
frontend/
├── package.json            scripts and dependencies (pnpm only)
├── pnpm-lock.yaml          locked versions, commit it
├── pnpm-workspace.yaml     pnpm settings
├── next.config.ts          Next.js settings
├── tsconfig.json           TypeScript settings (strict mode on)
└── src/
    ├── app/
    │   ├── layout.tsx      HTML frame, page title and fonts
    │   ├── page.tsx        the whole screen: side menu, screens (tenders, bid review, project history), loading, upload, letter button
    │   ├── globals.css     base styles (no CSS framework)
    │   ├── board.css       tender board
    │   ├── chart.css       bid breakdown chart
    │   ├── workspace.css   workspace layout and motion styles
    │   ├── shell.css       side menu and Go to top button
    │   └── history.css     project history view
    ├── components/
    │   ├── UploadDock.tsx        drag-and-drop GAEB upload
    │   ├── TenderBoard.tsx       demo entry and bid figures
    │   ├── NewProjectTile.tsx    disclosure for importing a tender
    │   ├── Summary.tsx           alert box with next-step CTA and the bid cards
    │   ├── CaseStepper.tsx       four-page switcher (Bieterübersicht, Preisspiegel, Issue-Tracker, Brief an Bieter)
    │   ├── PriceTable.tsx        Preisspiegel with red and orange cells
    │   ├── BidBreakdownChart.tsx stacked bid chart with estimate and median lines
    │   ├── FlagList.tsx          finding cards with include and dismiss actions and status filters
    │   ├── RiskList.tsx          hazardous-material risks with tender quotes
    │   ├── SideNav.tsx           left menu: tenders (preselected), bid review with its sections, project history
    │   ├── GoToTop.tsx           floating Go to top button after scrolling
    │   ├── HistoryView.tsx       project history: review questions, finished projects, credit-standing notes
    │   ├── HistoryForm.tsx       form to record a finished project
    │   ├── FloatingAssistant.tsx stamp button (Amtsstempel) and popover for the review assistant
    │   ├── ChatPanel.tsx         Prüfassistent: suggested and free questions
    │   ├── ChangeFilesMenu.tsx   "Dateien wechseln" panel inside a case
    │   ├── LanguageSwitcher.tsx  DE/EN switch
    │   └── LetterView.tsx        draft letter, reading dialog, copy button, sources
    ├── i18n/
    │   ├── config.ts       registry of languages (label, Intl locale, messages)
    │   ├── localeStore.ts  current language, saved in localStorage
    │   ├── I18nProvider.tsx context and useI18n() hook: t (texts) and fmt (numbers)
    │   ├── errorText.ts    backend error code to translated message
    │   └── locales/        de.ts (source of truth) and en.ts, typed as Messages
    └── lib/
        ├── api.ts          backend calls and response types
        └── format.ts       locale-aware numbers, money (€ placement) and percent signs
```

## What the screen shows

From top to bottom:

1. **Tender board.** The sample card previews the bid figures. Use **Beispielfall öffnen** to review it, or click **Neues Projekt** on the second tile to choose a tender, at least two bids and an optional estimate. In a loaded case, use **Dateien wechseln** to review different files. The board keeps a way back to the current review.
2. **Alert box & four-page navigation** (`Summary.tsx`, `CaseStepper.tsx`, `SideNav.tsx`). Red, amber or green alert box with the gap between the lowest and second-lowest bid and a next-action button. Both the left menu and the four-step bar switch between **Bieterübersicht** (1), **Preisspiegel** (2), **Issue-Tracker** (3) and **Brief an Bieter** (4).
3. **Page 1 — Bieterübersicht: Compact mini-list, informal estimate & dynamic details** (`Summary.tsx`, `RiskList.tsx`). Ranked mini-list of bidders (without the estimate mixed in), an informal reference line for the cost estimate with **Herkunft der Schätzung**, and a dynamic detail panel showing the selected bidder's flagged items, project history link, and **Fehlende Leistungen im LV: Schadstoffe** enriched with the selected bidder's prices on those items.
4. **Page 2 — Preisspiegel: Groupings & visualization** (`BidBreakdownChart.tsx`, `PriceTable.tsx`). Stacked bid breakdown chart with semantic grouping toggle/filter above the full-width **Preisspiegel**. Activating a red or orange cell switches to step 3 (**Issue-Tracker**) and focuses the matching finding.
5. **Page 3 — Issue-Tracker** (`FlagList.tsx`). A bidder switcher bar and two-column grid of flag cards. **Ins Schreiben aufnehmen** adds the finding to that bidder's letter; **Kein Problem** requires a short justification in the card's text box.
6. **Page 4 — Brief an Bieter** (`LetterView.tsx`). Clickable bidder pills at the top let the clerk open a letter for any bidder. Confirmed issues generate a VOB/A draft via **Entwurf erstellen**, while bidders without issues start with an empty editable free-text letter. **Vollansicht** opens the reading dialog and **Text kopieren** copies the current draft.
7. **Floating Amtsstempel assistant** (`FloatingAssistant.tsx`, `ChatPanel.tsx`). Fixed official-stamp launcher in the bottom-right corner on every page, opening the case assistant popover.

The sample image illustrates the building type. [Public-domain image and credit on Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Au_hallertau_hauptschule.JPG)

Each explanation, risk and letter says whether Claude wrote it ("Claude") or a fixed text block was used ("Textbaustein" or "Stichwortregel").

Decisions (added to the letter, or "Kein Problem" with a reason) live only in the browser. Changing a decision removes a letter already shown, so the letter always matches the current decisions. Reloading the page or loading another case clears them. The frontend never sends anything outside the app; the letter is copied by hand after a person has read it.

## How it talks to the backend

All calls are in `src/lib/api.ts`:

| Function | Request |
|---|---|
| `api.health()` | `GET /api/health` |
| `api.demo()` | `GET /api/cases/demo` |
| `api.upload(tender, bids, estimate)` | `POST /api/cases` (multipart: `tender`, `bids`, optional `estimate`) |
| `api.risks(caseId)` | `GET /api/cases/{caseId}/risks` |
| `api.explanations(caseId)` | `GET /api/cases/{caseId}/explanations` |
| `api.letter(caseId, bidderId, flagIds)` | `POST /api/cases/{caseId}/letter` |

After a case loads, risks and explanations are requested at the same time and appear when ready. With Claude, a fresh case takes about 10 to 15 seconds for these; the demo is prepared when the backend starts, so it appears at once. A letter takes about 7 seconds the first time; the button shows "Claude formuliert den Entwurf …" meanwhile.

Money values arrive as strings (for example `"456546.40"`). `src/lib/format.ts` only formats them for display in the chosen language (`456.546,40 €` in German, `€456,546.40` in English). The frontend does no calculations.

Upload and draft errors appear at the top of the workspace. Project outcome form errors appear next to the form. Both use the translated API codes in `src/i18n/errorText.ts`. Failed evidence requests and denied clipboard access show a message in the affected section.

## Scripts and quality checks

| Command | What it does |
|---|---|
| `corepack pnpm dev` | Development server on http://localhost:3000 |
| `corepack pnpm build` | Production build (also checks that the pages compile) |
| `corepack pnpm start` | Serves the production build (run `build` first) |
| `corepack pnpm lint` | oxlint with type-aware rules and TypeScript type check |
| `corepack pnpm knip` | Finds unused files, exports and dependencies |
| `corepack pnpm e2e` | Playwright end-to-end tests in `e2e/` (starts backend and frontend itself if they are not running) |

Run these before you push:

```bash
corepack pnpm lint
corepack pnpm knip
corepack pnpm build
```

Expected: no findings from `lint` and `knip`, and the build lists the routes `/` and `/_not-found`. `corepack pnpm e2e` runs the Playwright tests in `e2e/`. For everything else, check by hand with [../CHECKING.md](../CHECKING.md).

## Troubleshooting

| Problem | Fix |
|---|---|
| `pnpm` not found | Use `corepack pnpm` instead. |
| "Backend nicht erreichbar" | Start the backend (see [../backend/README.md](../backend/README.md)) and reload the page. |
| Status says "Textbausteine" although you set a key | The backend was started without `--env-file ../.env`, or the key is wrong. Restart the backend. |
| Page loads but "Failed to fetch" in a red box | Usually the frontend is not on port 3000 (Next.js picks 3001 if 3000 is busy), so the backend refuses it. Stop the other process on port 3000 and restart `dev`. |
| Explanations say "wird geladen …" for a long time | Normal for a few seconds with Claude. If it stays, check the backend terminal for errors. |

## Rules for changes

The repo rules in [../AGENTS.md](../AGENTS.md) apply (branch and pull request, `pnpm` and `oxlint` only, strict TypeScript, no comments, files under 900 lines, every visible text in German and English). Two rules matter most here: the frontend does no calculations, since numbers come from the backend; and `AGENTS.md` in this folder is written by Next.js itself, so leave it as it is.
