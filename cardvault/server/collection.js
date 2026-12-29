// The collection: what you own, what it's worth, and how that has moved.
import { db, getMeta, setMeta, tx } from './db.js';
import { FIRST_DAY, latestDay, readDay, schedule, shift } from './archive.js';
import { describe, saveSports, SPORTS, syncedCats, syncGame, updateMarket } from './catalog.js';
import * as sports from './sources/sports.js';
import * as ebay from './sources/ebay.js';
import { check } from './alerts.js';

export const today = () => new Date().toLocaleDateString('sv');
const note = (kind, name, pid, qty, price = null, cost = null) => db.prepare('INSERT INTO log (day, kind, pid, name, qty, price, cost) VALUES (?,?,?,?,?,?,?)').run(today(), kind, pid, name, qty, price, cost);
const pct = (now, was) => (now != null && was ? (now - was) / was : null);

// Slabs aren't worth the raw price, so a graded card uses eBay's median or the price you set.
const priceSub = (h) => (h.grade ? `graded:${h.grade}` : h.sub);
const unit = (h, m) => h.override ?? m?.now ?? null;

export function overview() {
  const rows = db.prepare('SELECT * FROM holdings ORDER BY id DESC').all();
  const getP = db.prepare('SELECT * FROM products WHERE pid=?'), getM = db.prepare('SELECT * FROM market WHERE pid=? AND sub=?');
  const getS = db.prepare('SELECT day, price FROM prices WHERE pid=? AND sub=? ORDER BY day');
  const cache = new Map(), once = (k, f) => (cache.has(k) ? cache.get(k) : (cache.set(k, f()), cache.get(k)));
  const watched = new Set(db.prepare('SELECT pid FROM watch').all().map((w) => w.pid));
  const items = rows.map((h) => {
    const { subs, ...card } = once(h.pid, () => describe(getP.get(h.pid)));
    const sub = priceSub(h), m = once(`${h.pid}|${sub}`, () => getM.get(h.pid, sub)), price = unit(h, m);
    const series = once(`s${h.pid}|${sub}`, () => getS.all(h.pid, sub));
    const since = shift(getMeta('marketDay') ?? today(), -92), recent = series.filter((s) => s.day >= since);
    const hi = recent.reduce((a, s) => (!a || s.price > a.price ? s : a), null), lo = recent.reduce((a, s) => (!a || s.price < a.price ? s : a), null);
    const moving = h.override == null && m;
    return { id: h.id, card, sub: h.sub, grade: h.grade, condition: h.condition, qty: h.qty, paid: h.paid, override: h.override, added: h.added, watched: watched.has(h.pid),
      price, d1: moving ? m.d1 : null, d7: moving ? m.d7 : null, d30: moving ? m.d30 : null, pct1: moving ? pct(m.now, m.d1) : null,
      high: hi && { ...hi }, low: lo && { ...lo }, series };
  });
  // What the cards you own now would have been worth on each past day. Adding a card therefore
  // never looks like a gain. Before a card's first known price, that first price is used.
  const days = [...new Set(items.flatMap((i) => i.series.map((s) => s.day)))].sort(), sum = new Array(days.length).fill(0);
  for (const i of items) {
    if (i.price == null) continue;
    let k = 0, p = i.override ?? i.series[0]?.price ?? i.price;
    days.forEach((d, n) => { if (i.override == null) while (k < i.series.length && i.series[k].day <= d) p = i.series[k++].price; sum[n] += p * i.qty; });
  }
  const total = (list, f) => list.reduce((s, i) => s + f(i) * i.qty, 0);
  const priced = items.filter((i) => i.price != null), bought = priced.filter((i) => i.paid != null);
  const byGame = [...Map.groupBy(items, (i) => i.card.cat)].map(([cat, list]) => {
    const p = list.filter((i) => i.price != null), value = total(p, (i) => i.price), before = total(p, (i) => i.d1 ?? i.price);
    return { cat, game: list[0].card.game, value, change: value - before, pct: pct(value, before), count: list.reduce((s, i) => s + i.qty, 0), art: p.sort((a, b) => b.price - a.price).slice(0, 3).map((i) => i.card.thumb) };
  }).sort((a, b) => b.value - a.value);
  const value = total(priced, (i) => i.price);
  return { value, asOf: getMeta('marketDay'), d1: value - total(priced, (i) => i.d1 ?? i.price), history: days.map((day, n) => ({ day, value: sum[n] })), byGame,
    cost: bought.length ? total(bought, (i) => i.paid) : null, gain: bought.length ? total(bought, (i) => i.price - i.paid) : null, noCost: items.length - bought.length,
    cards: items.filter((i) => !i.card.sealed).reduce((s, i) => s + i.qty, 0), sealed: items.filter((i) => i.card.sealed).reduce((s, i) => s + i.qty, 0),
    graded: items.filter((i) => i.grade).reduce((s, i) => s + i.qty, 0), unpriced: items.length - priced.length,
    sold: { ...db.prepare("SELECT COUNT(*) n, COALESCE(SUM(price * qty), 0) income, COALESCE(SUM(CASE WHEN cost IS NOT NULL THEN (price - cost) * qty END), 0) profit FROM log WHERE kind='sold'").get() },
    items: items.map(({ series, ...i }) => i) };
}
export const seriesOf = (pid) => Object.fromEntries([...Map.groupBy(db.prepare('SELECT sub, day, price FROM prices WHERE pid=? ORDER BY day').all(pid), (r) => r.sub)].map(([sub, r]) => [sub, r.map((x) => ({ day: x.day, value: x.price }))]));

const nameOf = (pid) => db.prepare('SELECT name FROM products WHERE pid=?').get(pid)?.name ?? 'Card';
export function add({ pid, sub, grade = '', condition = 'Near Mint', qty = 1, paid = null, override = null, report = null }) {
  // The same card in the same state stacks instead of making a second entry.
  const same = !report && db.prepare('SELECT id, qty, paid FROM holdings WHERE pid=? AND sub=? AND grade=? AND condition=? AND paid IS ? AND override IS ? AND report IS NULL').get(pid, sub, grade, condition, paid, override);
  if (same) db.prepare('UPDATE holdings SET qty = qty + ? WHERE id=?').run(qty, same.id);
  const id = same?.id ?? Number(db.prepare('INSERT INTO holdings (pid, sub, grade, condition, qty, paid, override, added, report) VALUES (?,?,?,?,?,?,?,?,?)').run(pid, sub, grade, condition, qty, paid, override, today(), report && JSON.stringify(report)).lastInsertRowid);
  note('added', nameOf(pid), pid, qty, null, paid);
  return id;
}
export const holding = (id) => db.prepare('SELECT * FROM holdings WHERE id=?').get(id);
export function edit(id, v) {
  return db.prepare('UPDATE holdings SET sub=?, grade=?, condition=?, qty=?, paid=?, override=? WHERE id=?').run(v.sub, v.grade, v.condition, v.qty, v.paid, v.override, id).changes;
}
export function take(id, { kind, qty, price = null }) { // kind: 'removed' or 'sold'
  const h = holding(id); if (!h) return false;
  const n = Math.min(qty ?? h.qty, h.qty);
  return tx(() => {
    if (n === h.qty) db.prepare('DELETE FROM holdings WHERE id=?').run(id); else db.prepare('UPDATE holdings SET qty = qty - ? WHERE id=?').run(n, id);
    note(kind, nameOf(h.pid), h.pid, n, price, h.paid); return true;
  });
}

// Past prices for cards that don't have them yet.
export const backfill = { running: false, done: 0, total: 0, error: null };
let again = false;
export async function fillHistory() {
  if (backfill.running) { again = true; return; }
  const pids = db.prepare('SELECT DISTINCT p.pid, p.cat, p.grp FROM products p JOIN (SELECT pid FROM holdings UNION SELECT pid FROM watch) h ON h.pid = p.pid WHERE p.pid > 0 AND p.pid NOT IN (SELECT pid FROM filled)').all();
  if (!pids.length) return;
  Object.assign(backfill, { running: true, done: 0, total: 1, error: null });
  try {
    const want = new Set(pids.map((p) => p.pid)), targets = [...new Set(pids.map((p) => `${p.cat}/${p.grp}`))];
    const queue = schedule(await latestDay()), put = db.prepare('INSERT OR IGNORE INTO prices VALUES (?,?,?,?)');
    backfill.total = queue.length;
    await Promise.all([1, 2, 3].map(async () => {
      for (let day; (day = queue.shift());) {
        const rows = ((await readDay(day, targets)) ?? []).filter((r) => want.has(r.pid));
        tx(() => { for (const r of rows) put.run(r.pid, r.sub, day, r.price); });
        backfill.done++;
      }
    }));
    tx(() => { const f = db.prepare('INSERT OR IGNORE INTO filled VALUES (?)'); for (const p of want) f.run(p); });
  } catch (e) { backfill.error = e.message; } finally { backfill.running = false; }
  if (again) { again = false; return fillHistory(); }
}

export const refreshState = { running: false, error: null };
export async function refresh() {
  if (refreshState.running) return;
  Object.assign(refreshState, { running: true, error: null });
  try {
    const cats = syncedCats(), before = getMeta('marketDay');
    const day = cats.length ? await latestDay() : before;
    if (day && day !== before) {
      await updateMarket(cats);
      const held = db.prepare('SELECT DISTINCT p.pid, p.cat, p.grp FROM products p JOIN (SELECT pid FROM holdings UNION SELECT pid FROM watch) h ON h.pid = p.pid WHERE p.pid > 0').all();
      const want = new Set(held.map((p) => p.pid)), targets = [...new Set(held.map((p) => `${p.cat}/${p.grp}`))], put = db.prepare('INSERT OR REPLACE INTO prices VALUES (?,?,?,?)');
      // Also fill in any days the app was closed.
      for (let d = day, i = 0; targets.length && d > (before ?? shift(day, -1)) && d > FIRST_DAY && i < 31; d = shift(d, -1), i++) {
        const rows = ((await readDay(d, targets)) ?? []).filter((r) => want.has(r.pid));
        tx(() => { for (const r of rows) put.run(r.pid, r.sub, d, r.price); });
      }
    }
    await refreshKeyed();
    check();
    for (const c of cats) if (c !== SPORTS && Date.now() - Number(getMeta(`synced:${c}`)) > 7 * 864e5) await syncGame(c).catch(() => {}); // new sets
  } catch (e) { refreshState.error = e.message; } finally { refreshState.running = false; }
  fillHistory();
}
// Sources that need a key: sports cards, and eBay medians for slabs.
async function refreshKeyed() {
  const t = today(), snap = db.prepare('INSERT OR REPLACE INTO prices VALUES (?,?,?,?)');
  if (getMeta('keyedDay') === t) return;
  if (sports.configured()) for (const { pid } of db.prepare('SELECT DISTINCT pid FROM holdings WHERE pid < 0').all()) {
    const c = await sports.card(-pid).catch(() => null); if (c) { saveSports(c); for (const p of c.prices) snap.run(pid, p.sub, t, p.price); }
  }
  if (ebay.configured()) for (const { pid, grade } of db.prepare("SELECT DISTINCT pid, grade FROM holdings WHERE grade <> ''").all()) {
    const { sales, median } = await ebay.sold(describe(db.prepare('SELECT * FROM products WHERE pid=?').get(pid)), grade).catch(() => ({ sales: [] }));
    if (sales.length < 3) continue;
    const sub = `graded:${grade}`, old = db.prepare('SELECT now FROM market WHERE pid=? AND sub=?').get(pid, sub);
    db.prepare('INSERT OR REPLACE INTO market VALUES (?,?,?,?,?,?,?)').run(pid, sub, median, null, old?.now ?? null, null, null); snap.run(pid, sub, t, median);
  }
  setMeta('keyedDay', t);
}
