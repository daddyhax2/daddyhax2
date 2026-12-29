// The time machine, badges, and "is it any good?"
import { db, getMeta, setMeta } from './db.js';
import { overview, today } from './collection.js';
import { sets } from './sets.js';
import { describe } from './catalog.js';

// Every card you own now, at its price on a past day.
export function timeAt(day) {
  const at = db.prepare('SELECT price FROM prices WHERE pid=? AND sub=? AND day<=? ORDER BY day DESC LIMIT 1'), first = db.prepare('SELECT price, day FROM prices WHERE pid=? AND sub=? ORDER BY day LIMIT 1');
  const { items, asOf } = overview(); let value = 0, now = 0; const moved = [];
  for (const i of items) {
    if (i.price == null) continue;
    const sub = i.grade ? `graded:${i.grade}` : i.sub, real = i.override == null ? at.get(i.card.pid, sub, day)?.price : null, was = i.override ?? real ?? first.get(i.card.pid, sub)?.price ?? i.price;
    value += was * i.qty; now += i.price * i.qty;
    if (real != null && Math.abs(i.price - was) >= 0.01) moved.push({ id: i.id, card: i.card, sub: i.sub, qty: i.qty, was, now: i.price });
  }
  moved.sort((a, b) => (b.now - b.was) * b.qty - (a.now - a.was) * a.qty);
  return { day, asOf, value, now, up: moved.filter((m) => m.now > m.was).slice(0, 5), down: moved.filter((m) => m.now < m.was).slice(-5).reverse() };
}

export function badges() {
  const o = overview(), done = sets(), n = (q) => db.prepare(q).get().n, top = Math.max(0, ...o.items.map((i) => i.price ?? 0)), best = Math.max(0, ...done.map((s) => s.main.owned / s.main.total));
  const steps = (id, icon, have, goals, name, text) => goals.map((g) => ({ id: `${id}${g}`, icon, have, goal: g, name: name(g), text: text(g) })), num = (g) => g.toLocaleString('en-US');
  const all = [
    ...steps('cards', 'stack', o.cards, [10, 100, 500, 1000], (g) => ({ 10: 'Starter deck', 100: 'Shoebox', 500: 'Binder boss', 1000: 'Card shop' })[g], (g) => `Own ${num(g)} cards`),
    ...steps('value', 'gem', o.value, [100, 1000, 5000], (g) => ({ 100: 'Pocket money', 1000: 'Four figures', 5000: 'Treasure room' })[g], (g) => `Collection worth $${num(g)}`),
    ...steps('grail', 'star', top, [50, 250, 1000], (g) => ({ 50: 'Nice pull', 250: 'Heavy hitter', 1000: 'Grail' })[g], (g) => `Own one card worth $${num(g)}`),
    ...steps('games', 'globe', o.byGame.length, [2, 5], (g) => ({ 2: 'Crossover', 5: 'Multiverse' })[g], (g) => `Collect ${g} games`),
    ...steps('set', 'ring', Math.floor(best * 100), [25, 50, 100], (g) => ({ 25: 'On the way', 50: 'Halfway there', 100: 'Set master' })[g], (g) => `Reach ${g}% of a main set`),
    ...steps('slab', 'shield', o.graded, [1], () => 'Slabbed', () => 'Own a graded card'),
    ...steps('pack', 'bolt', n('SELECT COUNT(*) n FROM packs'), [1, 25], (g) => ({ 1: 'First rip', 25: 'Pack addict' })[g], (g) => `Log ${g === 1 ? 'a pack' : `${g} packs`}`),
    ...steps('sale', 'coin', o.sold.n, [1, 10], (g) => ({ 1: 'Open for business', 10: 'Dealer' })[g], (g) => `Record ${g === 1 ? 'a sale' : `${g} sales`}`),
  ];
  const got = JSON.parse(getMeta('badges') ?? '{}'), fresh = []; // once earned, a badge stays yours
  for (const b of all) { if (b.have >= b.goal && !got[b.id]) { got[b.id] = today(); fresh.push(b.id); } b.earned = got[b.id] ?? null; }
  if (fresh.length) setMeta('badges', JSON.stringify(got));
  return { badges: all, fresh };
}

// Where a card's price stands in its own set.
export function standing(pid) {
  const p = db.prepare('SELECT * FROM products WHERE pid=?').get(pid); if (!p || !p.number || p.cat === 0) return null;
  const card = describe(p), mine = Math.max(0, ...card.subs.filter((s) => !s.sub.startsWith('graded:')).map((s) => s.now ?? 0)); if (!mine) return null;
  const all = db.prepare("SELECT MAX(m.now) v FROM products p JOIN market m ON m.pid = p.pid AND m.sub NOT LIKE 'graded:%' WHERE p.cat=? AND p.grp=? AND p.number <> '' GROUP BY p.pid").all(p.cat, p.grp).map((r) => r.v);
  return { rank: all.filter((v) => v > mine).length + 1, total: all.length };
}
