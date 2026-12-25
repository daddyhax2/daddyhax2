# CardVault

Every trading card in one collection, with prices that update daily. (Working title.)

```
npm install
npm start        # http://127.0.0.1:4321  (Node 22.13 or newer)
npm test
```

- **Home:** what your cards are worth, the value over time, what moved today, a total per game.
- **Search:** market price of any card, with Add to collection. Each game downloads once.
- **Scan:** photo to card. You confirm the match.
- **Portfolio:** binder pages, one by one, market movers, trade check, bulk edits, CSV import and export.
- **Stats:** gain, what you'd keep after eBay fees, where the value sits, highs and lows, activity.

Your collection is stored in `data/` on your computer. Back that folder up, or use Export.

## Prices

| Cards | Source | Key |
|---|---|---|
| Every card game | TCGCSV, a daily copy of TCGplayer market prices | none |
| Sports, with graded prices | SportsCardsPro | paid token |
| eBay sold listings, slab prices | Marketplace Insights API | eBay must approve you |

Copy `.env.example` to `.env` to add keys. The SportsCardsPro and eBay connections follow the
published formats but **have not been run against the live services yet**.

New prices appear once a day, shortly after 20:00 UTC. Past prices go back to February 2024: daily for the last 90 days,
then weekly, then monthly. They come from downloaded archives kept in `data/archive` (around 350 MB).

- No invented prices. A card with no price says so and counts as $0. A slab never uses the raw card's price.
- Prices are for Near Mint. Nothing here prices played cards, so worn cards are worth less than shown.
- The value line is what today's cards were worth on each past day, so adding a card is never a gain.

## Condition and finish checks

Both run on your machine and compare your photo with the official picture. They have only been tested on
simulated photos. Treat the answer as a hint.

- **Condition** looks at the front: corners, edges, centering, creases and marks. It can't see fine scratches or the back.
- **Holo or reverse** needs two photos at different tilts, and looks at where the shine moved.

Scanning struggles with tiny or old-style title fonts (early Magic especially), graded slabs and sports cards.

## Before other people use it

There are no accounts or logins; it is a single-person app. A public or paid version also needs
commercial permission from each price source.
