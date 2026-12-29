// How much of each set you own, and what the rest would cost.
import { db } from './db.js';
import { describe, gameName } from './catalog.js';
db.exec('CREATE INDEX IF NOT EXISTS products_grp ON products(cat, grp)');
// "012/165" is in the main set; "199/165" is a secret card.
const inMain = (k) => { const m = /^(\d+)\/(\d+)$/.exec(k); return !!m && Number(m[1]) <= Number(m[2]); };
function build(cat, grp) {
  const rows = db.prepare(`SELECT p.*, (SELECT MIN(now) FROM market m WHERE m.pid = p.pid AND m.sub NOT LIKE 'graded:%') price, (SELECT SUM(qty) FROM holdings h WHERE h.pid = p.pid) qty
    FROM products p WHERE p.cat=? AND p.grp=? AND p.number <> ''`).all(cat, grp);
  // Versions sharing a number count as one card: owning any of them fills the slot, and the cheapest sets the price.
  const slots = [...Map.groupBy(rows, (r) => r.nkey)].map(([k, l]) => {
    const own = l.filter((r) => r.qty), pick = own[0] ?? l.reduce((a, r) => ((r.price ?? Infinity) < (a.price ?? Infinity) ? r : a));
    return { key: k, main: inMain(k), owned: own.reduce((s, r) => s + r.qty, 0), price: pick.price, row: pick };
  });
  if (slots.filter((s) => s.main).length < 10) for (const s of slots) s.main = true;
  return slots.sort((a, b) => a.key.localeCompare(b.key, 'en', { numeric: true }));
}
const count = (l) => { const miss = l.filter((s) => !s.owned); return { total: l.length, owned: l.length - miss.length, cost: miss.reduce((s, x) => s + (x.price ?? 0), 0), unpriced: miss.filter((x) => x.price == null).length }; };
export function sets() {
  return db.prepare("SELECT p.cat, p.grp, p.set_name name FROM holdings h JOIN products p ON p.pid = h.pid WHERE p.cat <> 0 AND p.number <> '' GROUP BY p.cat, p.grp").all().map((s) => {
    const all = build(s.cat, s.grp);
    return { ...s, game: gameName(s.cat), main: count(all.filter((x) => x.main)), all: count(all), art: all.filter((x) => x.owned).sort((a, b) => (b.price ?? 0) - (a.price ?? 0)).slice(0, 3).map((x) => x.row.image) };
  }).sort((a, b) => b.main.owned / b.main.total - a.main.owned / a.main.total);
}
export function one(cat, grp) {
  const all = build(cat, grp); if (!all.length) return null;
  return { cat, grp, name: all[0].row.set_name, game: gameName(cat), main: count(all.filter((x) => x.main)), all: count(all), slots: all.map(({ row, ...s }) => ({ ...s, card: describe(row) })) };
}
