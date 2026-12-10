# Vergabekompass (Team 3, Claude Impact Lab Munich)

Built on Thursday 10 December 2026 at the Claude Impact Lab, KI-Campus Tucherpark, Munich.

## The problem

When a German town needs construction work done, for example demolishing an old school, it publishes a **tender**: a list of every job with an amount, such as "remove 500 m² of floor tiles". Building firms reply with **bids**, giving a price per unit for each job. The town multiplies prices by amounts, adds everything up, and usually has to pick the cheapest total.

Some firms game this. They price a few jobs at almost nothing and others far too high, so their total still comes out lowest. They put the high prices on jobs whose amounts tend to grow once work starts, such as removing rubble or paying workers by the hour. When those amounts grow, the town pays the high price on all the extra work, and the "cheapest" bid ends up costing more than an honest one. German procurement law calls this a *Spekulationsangebot* (speculative bid).

An example from our demo: the cheapest bidder charges **1 cent** for the site fence, for power and water on site, and for traffic safety, and **1 euro** for setting up the whole site with its containers. At normal prices these jobs cost about 30.000 €. To make up for it, the same bidder charges about **three times the normal price** for rubble disposal and hourly work.

In a small town, one or two clerks check every bid by hand, line by line, under time pressure. Tricks like this are easy to miss.

## What Vergabekompass does

1. **Compares the prices.** It reads the tender and all bids and puts them side by side, one row per job and one column per bidder. In German this table is called the *Preisspiegel*.
2. **Marks prices that look wrong.** A price is marked if it is much lower or much higher than what the other bidders ask, or than the town's own cost estimate. When one bidder has both, the tool shows how much money is missing on the cheap jobs and how much extra sits on the expensive ones.
3. **Reads the tender for gaps.** Claude reads the job descriptions. If they mention materials that may contain asbestos (old floor tiles, fibre-cement panels in a 1972 school) but the tender has no job for removing asbestos safely, it says so and quotes the line.
4. **Drafts a letter to the bidder.** The law lets the town ask a bidder to explain its prices before deciding. The tool writes a draft of that letter in German, with the legal sources.

A person stays in charge. The clerk confirms or rejects every marked price, only confirmed ones go into the letter, and the letter is always a draft that a person sends.

German words you will see on screen and in these docs are explained in the [glossary](docs/arc42/12_glossary.md).

## Demo in 2 minutes

The numbers are written as the German screen shows them (comma for decimals). The exact expected values for every step are in [CHECKING.md](CHECKING.md#6-click-through-the-demo).

1. Click **Beispielfall öffnen** on the start screen. The cheapest bid, from Bieter D, is 23,0 % below the next one, so the alert turns red.
2. Bieter D is also 24,9 % below the town's own cost estimate. So it is not just cheap compared with the other firms; it is cheap compared with what the work should cost.
3. The price table shows red cells (jobs priced at 1 cent or 1 euro) and orange cells (rubble disposal and hourly work at about three times the usual price). A box adds it up: about 30.000 € missing on site setup, about 211.000 € extra on jobs that tend to grow.
4. Claude has read the tender: tiles called "Floor-Flex" and "Faserzement" panels in a 1972 school suggest asbestos, but the tender has no asbestos removal job. Each finding quotes the tender line.
5. Confirm the marked prices and click **Entwurf erstellen**. The draft letter appears. It names only Bieter D's own prices, because bids are confidential, and asks where the missing costs are.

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

The app also works without a key. Claude's parts are then replaced by fixed text blocks, and the screen says so.

Next steps:

- Test everything step by step: [CHECKING.md](CHECKING.md)
- Work on the code: [backend/README.md](backend/README.md) and [frontend/README.md](frontend/README.md)
- Project status and open tasks: [HANDOFF.md](HANDOFF.md)

## Who does what

| Task | Done by |
|---|---|
| Reading the tender and bid files | code |
| All maths: totals, ranking, gaps, which prices to mark | code |
| Finding hidden hazardous materials in the tender text | Claude |
| Explaining each marked price in plain German | Claude |
| Writing the letter | Claude writes the sentences; code adds the price list, dates and legal sources |
| Confirming each marked price and sending the letter | a person |

Four rules hold everywhere (full list in the [product spec](docs/prd/vergabeguard-mvp.md#5-product-rules)):

- **Claude never calculates.** Every number comes from code. If Claude's text contains a number that the code did not give it, the text is thrown away and a fixed text block is used.
- **Every claim has a source.** A tender finding is shown only if Claude's quote appears word for word in the tender. Every legal reference links to the law text.
- **Draft only.** Nothing is sent automatically. The letter is marked ENTWURF (draft).
- **No names go to Claude.** Bidders are sent as IDs, and all demo data is made up.

## Legal basis

The rules come from the **VOB/A**, the German rulebook for awarding public construction contracts. In short:

- **§ 15** lets the town ask a bidder to explain its prices before awarding the contract.
- **§ 16d** says a bid with an unreasonably high or low price must not win, and that the town must ask for an explanation in writing when a price looks too low.
- **§ 14 Abs. 8** says bids are confidential, so the letter never mentions other firms' prices.
- Bavarian towns follow the national part of VOB/A. Contracts above about 5,4 million euros (the EU threshold) follow a stricter EU version, which this MVP does not cover.

The short law excerpts with links, versions and the date they were last checked (2026-12-10) are in `backend/data/law/sources.json`. To update a rule, edit that file.

The percentages that trigger the red and amber alerts (10 % and 20 %) are our own review triggers, not limits from the law.

## What's next

- Run it on real, anonymised tenders from a partner town.
- Add Bavarian state rules (VHB Bayern) and other states, and alert the team when a law source changes.
- Add more checks: contracts split into small pieces to avoid rules, unusual amounts, missing hazardous-material jobs.

## Licence

MIT. See [LICENSE](LICENSE).
