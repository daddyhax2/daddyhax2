# CardVault

Every trading card in one collection, with prices that update daily. (Working title.)

```
npm install
npm start        # http://127.0.0.1:4321  (Node 22.13 or newer)
npm test
```

Your collection is stored in `data/` on your computer. Prices refresh once a day while the app is
running, or when you press **Update prices**. Each day's price is saved, which is what draws the charts.

## Price sources

| Cards | Source | Key |
|---|---|---|
| Pokemon | TCGdex (TCGplayer + Cardmarket) | none |
| Magic | Scryfall | none |
| Yu-Gi-Oh! | YGOPRODeck | none |
| One Piece, Lorcana, Digimon and about 55 more | TCGCSV, one-time download per game | none |
| Sports, with graded prices | SportsCardsPro | paid token |
| eBay sold listings | Marketplace Insights API | eBay must approve you |

Copy `.env.example` to `.env` to add keys. The SportsCardsPro and eBay connections follow the
published formats but **have not been run against the live services yet**.

## Rules the code follows

- No invented prices. A version with no price says "no price yet" and counts as $0.
- If a source fails, the last known price stays.
- Daily change is market movement only: adding a card is not a gain.
- Euro prices are shown but never mixed into dollar totals.
- eBay medians skip lots, proxies and wrong grades, and value a slab only with 3 or more sales.

## Scanning

Runs on your machine: OCR reads the name and number, fuzzy matching fixes misreads, then the
photo is compared with each candidate's art to find the printing. You confirm the match.
Tiny or old-style title fonts are its weak spot, and it does not read graded slab labels or
sports cards reliably.

## Adding a source

Add a file in `server/sources/` exporting `{ id, label, covers, configured(), search(text), card(id) }`
that returns cards shaped like the existing ones, then list it in `server/sources/index.js`.

## Before other people use it

There are no accounts or logins; it is a single-person app. A public or paid version also needs
commercial permission from each price source.
