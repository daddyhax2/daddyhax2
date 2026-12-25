// The collection, its daily price snapshots, and what it's worth.
import { db } from './db.js';
import { getCard } from './sources/index.js';
import * as ebay from './sources/ebay.js';

export const today = () => new Date().toLocaleDateString('sv'); // local YYYY-MM-DD

export function saveSnapshot(card, day = today()) {
  db.prepare('INSERT INTO cards (id, json, refreshed) VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET json=excluded.json, refreshed=excluded.refreshed, error=NULL')
    .run(card.id, JSON.stringify(card), day);
  const put = db.prepare('INSERT OR REPLACE INTO prices VALUES (?,?,?,?,?,?,?,?)');
  for (const p of card.prices) put.run(card.id, p.source, p.variant, p.currency, day, p.market, p.low ?? null, p.high ?? null);
}

// One USD price per day for a card in a given version. eBay's median only fills in
// when no price guide covers that version. Euro prices are shown, never mixed in.
export function dailyPrices(cardId, variant) {
  const rows = db.prepare(`SELECT day, source, market FROM prices WHERE card_id=? AND variant=? AND currency='USD'
    ORDER BY day, source = 'eBay sold'`).all(cardId, variant);
  const byDay = new Map();
  for (const r of rows) if (!byDay.has(r.day)) byDay.set(r.day, r);
  return [...byDay.values()];
}
const priceOn = (series, day) => { let hit = null; for (const p of series) { if (p.day > day) break; hit = p; } return hit; };

export function overview() {
  const now = today();
  const items = db.prepare('SELECT h.*, c.json, c.refreshed, c.error FROM holdings h JOIN cards c ON c.id=h.card_id ORDER BY h.id DESC').all().map((h) => {
    const series = dailyPrices(h.card_id, h.variant);
    const last = series.at(-1) ?? null, prev = series.at(-2) ?? null;
    const { prices, ...card } = JSON.parse(h.json);
    return { id: h.id, card, variant: h.variant, qty: h.qty, paid: h.paid, added: h.added, error: h.error, series,
      price: last?.market ?? null, source: last?.source ?? null, asOf: last?.day ?? null,
      change: last && prev ? last.market - prev.market : null, since: prev?.day ?? null };
  });
  const days = [...new Set(items.flatMap((i) => i.series.map((p) => p.day)))].filter((d) => d <= now).sort();
  const history = days.map((day) => ({ day, value: items.reduce((sum, i) => (i.added <= day ? sum + (priceOn(i.series, day)?.market ?? 0) * i.qty : sum), 0) }))
    .filter((d) => items.some((i) => i.added <= d.day));
  const priced = items.filter((i) => i.price != null);
  const withCost = priced.filter((i) => i.paid != null);
  const total = (list, f) => list.reduce((s, i) => s + f(i) * i.qty, 0);
  const moved = priced.filter((i) => i.change != null);
  return {
    // Market movement only: adding a card must not look like a gain.
    value: total(priced, (i) => i.price), dayChange: moved.length ? total(moved, (i) => i.change) : null,
    cost: withCost.length ? total(withCost, (i) => i.paid) : null, gain: withCost.length ? total(withCost, (i) => i.price - i.paid) : null,
    count: items.reduce((s, i) => s + i.qty, 0), unpriced: items.length - priced.length, history,
    items: items.map(({ series, ...i }) => ({ ...i, spark: series.slice(-30).map((p) => p.market) })),
  };
}

export function addHolding({ card, variant, qty, paid }) {
  saveSnapshot(card);
  return Number(db.prepare('INSERT INTO holdings (card_id, variant, qty, paid, added) VALUES (?,?,?,?,?)').run(card.id, variant, qty, paid, today()).lastInsertRowid);
}
export const updateHolding = (id, { qty, paid }) => db.prepare('UPDATE holdings SET qty=?, paid=? WHERE id=?').run(qty, paid, id).changes;
export const removeHolding = (id) => db.prepare('DELETE FROM holdings WHERE id=?').run(id).changes;

export const refreshState = { running: false, done: 0, total: 0, failed: 0 };
export async function refreshAll({ force = false } = {}) {
  if (refreshState.running) return;
  const day = today();
  const rows = db.prepare('SELECT DISTINCT c.id, c.refreshed FROM cards c JOIN holdings h ON h.card_id=c.id').all().filter((r) => force || r.refreshed !== day);
  Object.assign(refreshState, { running: rows.length > 0, done: 0, total: rows.length, failed: 0 });
  for (const { id } of rows) {
    try {
      const card = await getCard(id);
      // Only slabs: a grade in the title is unambiguous, while "1st Edition" or "Reverse" often isn't.
      if (ebay.configured()) for (const { variant } of db.prepare('SELECT DISTINCT variant FROM holdings WHERE card_id=?').all(id)) {
        if (!ebay.gradeOf(variant) || card.prices.some((p) => p.variant === variant && p.currency === 'USD')) continue;
        const { sales, median } = await ebay.sold(card, variant).catch(() => ({ sales: [] }));
        if (sales.length >= 3) card.prices.push({ source: 'eBay sold', variant, currency: 'USD', market: median, low: null, high: null });
      }
      saveSnapshot(card, day);
    } catch (e) { // keep yesterday's price and say so, rather than dropping the card to $0
      refreshState.failed++;
      db.prepare('UPDATE cards SET error=? WHERE id=?').run(e.message, id);
    }
    refreshState.done++;
  }
  refreshState.running = false;
}
