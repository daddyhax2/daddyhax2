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
- **Sets:** how much of each set you own, what's missing and what finishing it would cost.
- **Showcase, time machine, sell planner, pack log, scan a stack, year in review, badges:** under Portfolio.
- **Alerts:** price targets, big daily moves, 3 month highs and lows.
- **Stats:** gain, what you'd keep after eBay fees, where the value sits, highs and lows, activity.

Your collection is stored in `data/` on your computer. A small copy is saved every day in `data/backups` (the last 30
are kept). Stats has buttons to download one and to restore.

## Prices

| Cards | Source | Key |
|---|---|---|
| Every card game | TCGCSV, a daily copy of TCGplayer market prices | none |
| Sports, with graded prices | SportsCardsPro | paid token |
| eBay sold listings, slab prices | Marketplace Insights API | eBay must approve you |

Copy `.env.example` to `.env` to add keys. The SportsCardsPro and eBay connections follow the
published formats but **have not been run against the live services yet**.

New prices appear once a day, shortly after 20:00 UTC. Past prices go back to February 2024: daily for the last month,
then every few days, then weekly, then monthly. They come from downloaded archives kept in `data/archive` (around 350 MB).

- No invented prices. A card with no price says so and counts as $0. A slab never uses the raw card's price.
- Prices are for Near Mint. Nothing here prices played cards, so worn cards are worth less than shown.
- The value line is what today's cards were worth on each past day, so adding a card is never a gain.

## Condition and finish checks

Both run on your machine and compare your photo with the official picture. They have only been tested on
simulated photos. Treat the answer as a hint.

- **Condition** looks at the front: corners, edges, centering, creases and marks. It can't see fine scratches or the back.
- **Holo or reverse** needs two photos at different tilts, and looks at where the shine moved.

Scanning struggles with tiny or old-style title fonts (early Magic especially), graded slabs and sports cards.

## On your phone

Stats, then "Use it on your phone". Choose a passcode, scan the code on the same wifi, and add it to your home screen.
The computer running CardVault needs no passcode; every other device does. The connection is plain HTTP, so use it on
your home wifi only. Taking photos opens the phone's own camera.

For alerts as phone notifications, install the ntfy app, subscribe to a topic with a long random name, and set
`NTFY_URL=https://ntfy.sh/that-name` in `.env`. Card names and prices then pass through ntfy, and anyone who knows
the topic name can read them.

## Before other people use it

There is one passcode and no accounts; it is a single-person app. A public or paid version also needs
commercial permission from each price source.
