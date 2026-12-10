# Vergabekompass

**Catches construction bids that look cheap but end up costing towns more.**

![Claude Opus 5.5](https://img.shields.io/badge/Claude-Opus%205.5-D97757)
![Python 3.13](https://img.shields.io/badge/Python-3.13-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![UI: DE | EN](https://img.shields.io/badge/UI-DE%20%7C%20EN-555555)
![Licence: MIT](https://img.shields.io/badge/licence-MIT-blue)

**~€211,000** of hidden extra cost found in one demo bid · **seconds** instead of hours of line-by-line checking · **0** numbers written by AI

Built by Team 3 on Thursday 10 December 2026 at the Claude Impact Lab, KI-Campus Tucherpark, Munich.

## In one minute

| | |
|---|---|
| **Problem** | Some building firms win public tenders with bids that are cheap on paper and expensive in practice. Small towns check bids by hand and miss the trick. |
| **Who pays** | Taxpayers. The extra cost shows up months later, when the project runs over budget. |
| **What we built** | A tool that reads the tender and all bids, marks the suspicious prices, finds work missing from the tender, and drafts the letter that asks the bidder to explain. |
| **Why trust it** | Code does every calculation. Claude only reads and writes text, and every claim shows its source. A person makes every decision. |

## The problem

A German town that needs construction work done, for example demolishing an old school, publishes a **tender**: a list of every job with an amount, such as "remove 500 m² of floor tiles". Building firms reply with **bids**, giving a price per unit for each job. The town multiplies, adds up, and usually has to pick the cheapest total.

Some firms game this. They price a few jobs at almost nothing and put high prices on jobs whose amounts tend to grow once work starts, such as removing rubble or paying workers by the hour. When those amounts grow, the "cheapest" bid ends up costing more than an honest one. German procurement law calls this a *Spekulationsangebot* (speculative bid).

In our demo, the cheapest bidder charges **1 cent** for the site fence, for power and water, and for traffic safety, and **€1** for setting up the whole site. At normal prices these jobs cost about €30,000. To make up for it, the same bidder charges about **three times the normal price** for rubble disposal and hourly work: about €211,000 extra.

Why it matters:

- **Public money.** One trick in one small tender can cost hundreds of thousands of euros, and towns run many tenders a year.
- **Clerks' time.** In a small town, one or two clerks check every bid line by line under time pressure. The tool does the comparison in seconds and points to the few lines worth a closer look.
- **Safety.** The tool also reads the tender itself and finds materials that may contain asbestos with no job for removing them safely: the town's own gaps, not only bidders' tricks.
- **Fairness.** Honest firms lose to bids that game the price list.

## What Vergabekompass does

1. **Compares the prices.** One row per job, one column per bidder: the *Preisspiegel*.
2. **Marks prices that look wrong.** Much lower or much higher than the other bidders or the town's own cost estimate. When one bidder has both, it shows how much is missing on the cheap jobs and how much extra sits on the expensive ones.
3. **Reads the tender for gaps.** Old floor tiles and fibre-cement panels in a 1972 school, but no job for removing asbestos safely? It says so and quotes the line.
4. **Drafts a letter to the bidder.** The law lets the town ask a bidder to explain its prices. The tool drafts that letter in German, with the legal sources.
5. **Remembers past projects.** How each bidder's earlier projects ended: on time or late, final invoice against contract sum.

German words on screen and in these docs are explained in the [glossary](docs/arc42/12_glossary.md).

## How it works

```mermaid
flowchart LR
    files["Tender + bids<br/>(GAEB files)"] --> parse["Read files<br/><i>code</i>"]
    parse --> calc["Compare prices,<br/>rank, mark outliers<br/><i>code</i>"]
    parse --> risks["Find hazardous<br/>materials in tender<br/><i>Claude</i>"]
    calc --> explain["Explain each<br/>marked price<br/><i>Claude</i>"]
    calc --> clerk{"Clerk confirms<br/>or rejects<br/><i>person</i>"}
    risks --> clerk
    explain --> clerk
    clerk --> letter["Draft letter: Claude's sentences,<br/>code's prices, dates, law<br/><i>Claude + code</i>"]
    letter --> send["Clerk sends it<br/><i>person</i>"]

    guard[["Guards: numbers only from code,<br/>quotes checked word for word,<br/>fixed text if anything fails"]]
    guard -.-> risks
    guard -.-> explain
    guard -.-> letter
```

## What Claude does

Claude (**Opus 5.5**, through the Anthropic Python SDK with structured output) does the work that needs reading and writing. Code does everything that needs counting.

| Claude's job | What it does | How code checks it |
|---|---|---|
| **Find gaps in the tender** | Reads the job descriptions and spots materials that may contain asbestos or other hazardous substances with no removal job | The quote must appear word for word in the tender item, or the finding is dropped |
| **Explain marked prices** | Two plain German sentences per marked price | Every number must be one the code sent for that price, or a fixed text is used |
| **Write the letter** | The opening, the request and the closing sentence | Claude may not write prices or dates; code inserts the price list, deadline and legal citations |
| **Group the jobs by trade** | Sorts tender items into trade groups for the price table | Every item lands in exactly one group; a keyword fallback runs without Claude |
| **Answer questions** | The review assistant answers the clerk's free questions about the case | Answers with a number or a source that is not in the case facts are withheld |

The guards in one line: **Claude never calculates.** If Claude's text contains a number the code did not give it, the text is thrown away. Bidders are sent as IDs, never names. Details: [backend/README.md](backend/README.md#how-claude-is-used-and-its-guards).

## Why a town can trust it

Public bodies can't use a tool that invents facts. Full list in the [product spec](docs/prd/vergabeguard-mvp.md#5-product-rules).

- **Every claim has a source.** Tender findings quote the tender; every legal reference links to the law text.
- **It works without AI.** Without an API key, or if Claude is unavailable, fixed text blocks take Claude's place. The comparison and the marked prices never depend on Claude.
- **A question, not an accusation.** Different ways of calculating can be legitimate. The letter asks; the clerk decides.
- **A person stays in charge, and is accountable.** The clerk confirms or rejects every marked price. Only confirmed prices go into the letter, which is always a draft (ENTWURF) that a person sends. Each decision belongs to a warning that shows its numbers and sources, so decisions stay visible and traceable.

## Demo in 2 minutes

The English screen shows the numbers below; the German screen writes them the German way (23,0 % and 211.000 €). Exact expected values for every step: [CHECKING.md](CHECKING.md#6-click-through-the-demo).

1. Click **Open sample case** (*Beispielfall öffnen*). The cheapest bid, from Bieter D, is 23.0% below the next one, so the alert turns red.
2. Bieter D is also 24.9% below the town's own cost estimate: cheap not only against the other firms, but against what the work should cost.
3. The price table shows red cells (jobs priced at 1 cent or €1) and orange cells (rubble disposal and hourly work at about three times the usual price). A box adds it up: about €30,000 missing on site setup, about €211,000 extra on jobs that tend to grow.
4. Claude has read the tender: tiles called "Floor-Flex" and "Faserzement" panels in a 1972 school suggest asbestos, but the tender has no asbestos removal job. Each finding quotes the tender line.
5. Confirm the marked prices and click **Create draft** (*Entwurf erstellen*). The letter names only Bieter D's own prices, because bids are confidential, and asks where the missing costs are.

All data is made up, and all bidders are fictional.

## Run it

You need [uv](https://docs.astral.sh/uv/) (Python) and Node 24 with corepack.

```bash
cp .env.example .env            # optional: put your ANTHROPIC_API_KEY in .env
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

The app also works without a key: Claude's parts are replaced by fixed text blocks, and the screen says so.

<details>
<summary><b>More for developers</b></summary>

- Test everything step by step: [CHECKING.md](CHECKING.md)
- Work on the code: [backend/README.md](backend/README.md) and [frontend/README.md](frontend/README.md)
- Architecture: [Arc42](docs/arc42/index.md) and [ADRs](docs/adrs/)
- Project status and open tasks: [HANDOFF.md](HANDOFF.md)

</details>

## What's next

<details>
<summary><b>Pilot, real reference prices, sharing across towns, EU hosting, audit trail</b></summary>

- **Pilot** on real, anonymised tenders from a partner town.
- **Fits how towns work.** It already reads GAEB files, the German standard for tenders and bids, and follows the VOB/A rules towns already apply.
- **Real reference prices.** Licensed price databases (BKI, sirAdos) or the town's own past tenders, uploaded per case.
- **Sharing across towns.** Towns that pool their results could spot a firm that games bids in several places, something no single town can see.
- **Hosting that public bodies can use.** Tender data must stay under EU data protection rules. The tool already sends Claude as little as possible (no names, no other bids); the next step is hosting in the EU, approved for public-sector use.
- **More rules and checks.** Bavarian state rules (VHB Bayern) and other states, alerts when a law source changes, contracts split into small pieces to avoid rules, unusual amounts.
- **Audit trail.** Save each case with who confirmed or dismissed each warning, and when.
- **Not built yet:** PDF tenders, saving cases, login.

</details>

## Legal basis

<details>
<summary><b>VOB/A §§ 14, 15, 16b, 16d: what the tool relies on</b></summary>

The rules come from the **VOB/A**, the German rulebook for awarding public construction contracts:

- **§ 15** lets the town ask a bidder to explain its prices before awarding the contract.
- **§ 16d** says a bid with an unreasonably high or low price must not win, and that the town must ask for an explanation in writing when a price looks too low.
- **§ 14 Abs. 8** says bids are confidential, so the letter never mentions other firms' prices.
- **§ 16b** lets the town take a bidder's past work into account, which is what the project history records.
- Bavarian towns follow the national part of VOB/A. Contracts above about €5.4 million (the EU threshold) follow a stricter EU version, which this MVP does not cover.

The letter, law texts and tender texts always stay in German, also in the English UI, so the letter is ready to send.

The short law excerpts with links, versions and the date they were last checked (2026-12-10) are in `backend/data/law/sources.json`. To update a rule, edit that file.

The percentages that trigger the red and amber alerts (10% and 20%) are our own review triggers, not limits from the law.

</details>

## Licence

MIT. See [LICENSE](LICENSE).
