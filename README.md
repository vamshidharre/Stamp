# Vergabekompass

**Catches construction bids that look cheap but end up costing towns more.**

Built by Team 3 on Thursday 10 December 2026 at the Claude Impact Lab, KI-Campus Tucherpark, Munich.

## In one minute

| | |
|---|---|
| **Problem** | Some building firms win public tenders with bids that are cheap on paper and expensive in practice. Small towns check bids by hand and miss the trick. |
| **Who pays** | Taxpayers. The extra cost shows up months later, when the project runs over budget. |
| **What we built** | A tool that reads the tender and all bids, marks the suspicious prices, finds work missing from the tender, and drafts the letter that asks the bidder to explain. |
| **Why trust it** | Code does every calculation. Claude only reads and writes text, and every claim shows its source. A person makes every decision. |
| **Example** | In our demo, the cheapest bid hides about 211.000 € of extra charges on one school demolition. |

## The problem

When a German town needs construction work done, for example demolishing an old school, it publishes a **tender**: a list of every job with an amount, such as "remove 500 m² of floor tiles". Building firms reply with **bids**, giving a price per unit for each job. The town multiplies prices by amounts, adds everything up, and usually has to pick the cheapest total.

Some firms game this. They price a few jobs at almost nothing and others far too high, so their total still comes out lowest. They put the high prices on jobs whose amounts tend to grow once work starts, such as removing rubble or paying workers by the hour. When those amounts grow, the town pays the high price on all the extra work, and the "cheapest" bid ends up costing more than an honest one. German procurement law calls this a *Spekulationsangebot* (speculative bid).

An example from our demo: the cheapest bidder charges **1 cent** for the site fence, for power and water on site, and for traffic safety, and **1 euro** for setting up the whole site with its containers. At normal prices these jobs cost about 30.000 €. To make up for it, the same bidder charges about **three times the normal price** for rubble disposal and hourly work.

In a small town, one or two clerks check every bid by hand, line by line, under time pressure. Tricks like this are easy to miss.

## Why it matters

- **Public money.** One trick in one small tender can cost hundreds of thousands of euros. German towns run many construction tenders every year.
- **Clerks' time.** Checking a bid line by line takes hours. The tool does the comparison in seconds and points the clerk to the few lines worth a closer look.
- **Safety.** The tool also reads the tender itself. In the demo it finds materials that may contain asbestos, with no job for removing them safely. That catches the town's own gaps, not only tricks by bidders.
- **Fairness.** Honest firms lose to bids that game the price list. Catching those bids makes competition fair again.

## What Vergabekompass does

1. **Compares the prices.** It reads the tender and all bids and puts them side by side, one row per job and one column per bidder. In German this table is called the *Preisspiegel*.
2. **Marks prices that look wrong.** A price is marked if it is much lower or much higher than what the other bidders ask, or than the town's own cost estimate. When one bidder has both, the tool shows how much money is missing on the cheap jobs and how much extra sits on the expensive ones.
3. **Reads the tender for gaps.** Claude reads the job descriptions. If they mention materials that may contain asbestos (old floor tiles, fibre-cement panels in a 1972 school) but the tender has no job for removing asbestos safely, it says so and quotes the line.
4. **Drafts a letter to the bidder.** The law lets the town ask a bidder to explain its prices before deciding. The tool writes a draft of that letter in German, with the legal sources.
5. **Remembers past projects.** The town records how each project ended: on time or late, final invoice against the contract sum. The next tender shows that history for each bidder.

German words you will see on screen and in these docs are explained in the [glossary](docs/arc42/12_glossary.md).

## Why a town can trust it

Public bodies can't use a tool that invents facts. These rules hold everywhere (full list in the [product spec](docs/prd/vergabeguard-mvp.md#5-product-rules)):

- **Claude never calculates.** Every number comes from code. If Claude's text contains a number that the code did not give it, the text is thrown away and a fixed text block is used.
- **Every claim has a source.** A tender finding is shown only if Claude's quote appears word for word in the tender. Every legal reference links to the law text.
- **It works without AI.** Without an API key, or if Claude is unavailable, fixed text blocks take Claude's place. The comparison and the marked prices never depend on Claude.
- **No names go to Claude.** Bidders are sent as IDs, and all demo data is made up.
- **A question, not an accusation.** Different ways of calculating can all be legitimate. The letter asks the bidder to explain; the clerk decides.

## A person stays in charge, and is accountable

The clerk confirms or rejects every marked price. Only confirmed prices go into the letter, and the letter is always a draft (ENTWURF) that a person sends.

Each decision belongs to a specific warning, and the warning shows its numbers and sources. With a saved audit trail (next on the list), a later overrun can be traced back: which warning was shown, and who accepted it. The tool doesn't take responsibility away from the clerk. It makes the clerk's decisions visible, which is a reason to check each warning properly.

| Task | Done by |
|---|---|
| Reading the tender and bid files | code |
| All maths: totals, ranking, gaps, which prices to mark | code |
| Finding hidden hazardous materials in the tender text | Claude |
| Explaining each marked price in plain German | Claude |
| Writing the letter | Claude writes the sentences; code adds the price list, dates and legal sources |
| Confirming each marked price and sending the letter | a person |

## Demo in 2 minutes

The numbers are written as the German screen shows them (comma for decimals). The exact expected values for every step are in [CHECKING.md](CHECKING.md#6-click-through-the-demo).

1. Click **Beispielfall öffnen** on the start screen. The cheapest bid, from Bieter D, is 23,0 % below the next one, so the alert turns red.
2. Bieter D is also 24,9 % below the town's own cost estimate. So it is not just cheap compared with the other firms; it is cheap compared with what the work should cost.
3. The price table shows red cells (jobs priced at 1 cent or 1 euro) and orange cells (rubble disposal and hourly work at about three times the usual price). A box adds it up: about 30.000 € missing on site setup, about 211.000 € extra on jobs that tend to grow.
4. Claude has read the tender: tiles called "Floor-Flex" and "Faserzement" panels in a 1972 school suggest asbestos, but the tender has no asbestos removal job. Each finding quotes the tender line.
5. Confirm the marked prices and click **Entwurf erstellen**. The draft letter appears. It names only Bieter D's own prices, because bids are confidential, and asks where the missing costs are.

All data is made up, and all bidders are fictional.

## Why it fits how towns work

- **No new file formats.** It reads GAEB files, the German standard that tenders and bids already use.
- **Built on the law.** The checks follow the VOB/A, the rulebook towns already apply (see [Legal basis](#legal-basis)).
- **German where it counts.** The screen is in German and English; the letter, law texts and tender texts always stay German, so the letter is ready to send.

## What's next

- **Pilot** on real, anonymised tenders from a partner town.
- **Real reference prices.** Licensed price databases (BKI, sirAdos) or the town's own past tenders, uploaded per case.
- **Sharing across towns.** Towns that pool their results could spot a firm that games bids in several places, something no single town can see.
- **Hosting that public bodies can use.** Tender data must stay under EU data protection rules. The tool already sends Claude as little as possible (no names, no other bids); the next step is hosting in the EU, approved for public-sector use.
- **More rules and checks.** Bavarian state rules (VHB Bayern) and other states, alerts when a law source changes, contracts split into small pieces to avoid rules, unusual amounts.
- **Audit trail.** Save each case with who confirmed or dismissed each warning, and when.
- **Not built yet:** PDF tenders, saving cases, login.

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

The app also works without a key. Claude's parts are then replaced by fixed text blocks, and the screen says so.

Next steps:

- Test everything step by step: [CHECKING.md](CHECKING.md)
- Work on the code: [backend/README.md](backend/README.md) and [frontend/README.md](frontend/README.md)
- Project status and open tasks: [HANDOFF.md](HANDOFF.md)

## Legal basis

The rules come from the **VOB/A**, the German rulebook for awarding public construction contracts. In short:

- **§ 15** lets the town ask a bidder to explain its prices before awarding the contract.
- **§ 16d** says a bid with an unreasonably high or low price must not win, and that the town must ask for an explanation in writing when a price looks too low.
- **§ 14 Abs. 8** says bids are confidential, so the letter never mentions other firms' prices.
- **§ 16b** lets the town take a bidder's past work into account, which is what the project history records.
- Bavarian towns follow the national part of VOB/A. Contracts above about 5,4 million euros (the EU threshold) follow a stricter EU version, which this MVP does not cover.

The short law excerpts with links, versions and the date they were last checked (2026-12-10) are in `backend/data/law/sources.json`. To update a rule, edit that file.

The percentages that trigger the red and amber alerts (10 % and 20 %) are our own review triggers, not limits from the law.

## Licence

MIT. See [LICENSE](LICENSE).
