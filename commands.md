# Name ideas for our tool

Which one do you like?

| Name | The idea |
|---|---|
| **Vergabelupe** | magnifying glass for procurement |
| **Angebotslupe** | magnifying glass for offers |
| **BidLens** | Vergabelupe in English |
| **BidScope** | takes a close look |
| **SecondLook** | double-checks every offer |
| **PennyCatch** | catches 1-cent tricks |

# VergabeGuard demo commands

Everything you need to start and present the demo on Windows (PowerShell).

## 1. Start the app

Open two terminals in the `Team-3` folder.

Terminal 1, backend:

```powershell
cd backend
uv run uvicorn vergabeguard.api:app --port 8000
```

Terminal 2, web page:

```powershell
cd frontend
pnpm install
pnpm dev
```

Then open http://localhost:3000.

If `uv` or `pnpm` is not found, open a new terminal. To use an API key, add `--env-file ../.env` to the backend command.

## 2. Present the demo (about 2 minutes)

The screen is in German. Button names are shown exactly as they appear.

| Step | Click or show | Say |
|---|---|---|
| 1 | **Demo laden** | "A town is demolishing a school built in 1972. Four companies sent bids." |
| 2 | The red box | "Bidder D is 23 % cheaper than the next one. That looks like a bargain, so the tool checks why." |
| 3 | **Preisspiegel** (price comparison table) | "Red cells are prices as low as 1 cent. Orange cells are about three times the usual price. The bidder can earn the money back there later." |
| 4 | **Schadstoffrisiko im LV** (hazardous material risk in the tender) | "The tender mentions materials that suggest asbestos, but has no item for removing it safely." |
| 5 | **Bestätigt** (confirm) on a few cards, **Fehlalarm** (false alarm) on one | "A person decides about every warning." |
| 6 | **Entwurf erstellen** (create draft) | "The tool drafts the formal letter asking the bidder to explain these prices." |
| 7 | The letter and **Belege** (sources) | "It only includes confirmed warnings, cites the law, and stays a draft until a person releases it." |

All data is made up, and all bidders are fictional.

Without an API key, the top of the screen says "Claude ohne API-Schlüssel: Textbausteine". The texts are then fixed examples, not written by Claude.

## 3. Stop the app

Press `Ctrl+C` in both terminals.

## 4. If something goes wrong

| Problem | Fix |
|---|---|
| "Backend nicht erreichbar" (backend not reachable) | Start terminal 1, then reload the page. |
| The page does not open | Start terminal 2 and wait for "Ready". |
| Port 3000 or 8000 is already in use | The app is probably already running. Open http://localhost:3000. |
