// CSV in and out. Reads a Collectr export (same names TCGplayer uses) and our own.
import { db } from './db.js';
import { bare, baseName, games, plain, syncGame, syncedCats } from './catalog.js';
import * as col from './collection.js';

export function parseCSV(text) {
  const rows = [[]]; let cell = '', quoted = false; text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c; }
    else if (c === '"') quoted = true;
    else if (c === ',') { rows.at(-1).push(cell); cell = ''; }
    else if (c === '\n') { rows.at(-1).push(cell.replace(/\r$/, '')); cell = ''; rows.push([]); }
    else cell += c;
  }
  rows.at(-1).push(cell.replace(/\r$/, ''));
  return rows.filter((r) => r.some((x) => x.trim()));
}
const COLS = { game: /^(category|game)/, set: /^(set|expansion|group)/, name: /^(product name|name|card name|product$)/, number: /^(card number|number|collector)/, sub: /^(variance|variant|printing|finish|version)/,
  grade: /^grade/, condition: /^(card )?condition/, paid: /^(average cost paid|cost|price paid|paid|purchase)/, qty: /^(quantity|qty|count)/, override: /^(price override|my price)/, rarity: /^rarity/ };
const key = (s) => plain(s ?? '').replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');
const num = (s) => { const n = Number(String(s ?? '').replace(/[$,\s]/g, '')); return String(s ?? '').trim() && Number.isFinite(n) && n > 0 ? n : null; };

export const state = { running: false, done: 0, total: 0, added: 0, missed: [], error: null };
export function readRows(text) {
  const [head, ...rows] = parseCSV(text), at = {};
  for (const [k, re] of Object.entries(COLS)) { const i = (head ?? []).findIndex((h) => re.test(h.trim().toLowerCase())); if (i >= 0) at[k] = i; }
  if (at.name == null) throw new Error('That CSV has no card name column.');
  return rows.map((r) => Object.fromEntries(Object.entries(at).map(([k, i]) => [k, (r[i] ?? '').trim()])));
}
export function findProduct(row, cats) {
  const inCats = `cat IN (${cats.join(',')})`, n = bare(row.number), name = key(baseName(row.name ?? ''));
  const pool = n ? db.prepare(`SELECT * FROM products WHERE ${inCats} AND (nkey = ? OR nkey LIKE ?)`).all(n, `${n.replace(/[%_]/g, '')}/%`)
    : db.prepare(`SELECT * FROM products WHERE ${inCats} AND (name = ? OR base = ?)`).all(row.name, baseName(row.name));
  const fits = pool.filter((p) => key(p.base) === name || key(p.name) === key(row.name));
  if (fits.length < 2) return fits[0] ?? null;
  // Several printings share this name and number: weigh the set name, the finish, and the exact title.
  const want = words(row.set), subs = db.prepare('SELECT sub FROM market WHERE pid=?');
  const scored = fits.map((p) => {
    const have = words(p.set_name), hit = [...want].filter((w) => have.has(w)).length;
    let score = (4 * hit) / (want.size + have.size || 1);
    if (key(p.set_name) === key(row.set)) score += 3;
    if (row.sub && subs.all(p.pid).some((x) => key(x.sub) === key(row.sub))) score += 1;
    if (key(p.name) === key(row.name)) score += 0.3;
    if (/jumbo/i.test(p.set_name) && !want.has('jumbo')) score -= 2;
    return { p, score };
  }).sort((a, b) => b.score - a.score);
  return scored[0].score - scored[1].score > 0.05 ? scored[0].p : null; // unsure: report it, don't guess
}
const words = (s) => new Set(plain(s ?? '').replace(/sun (&|and) moon/g, 'sm').replace(/sword (&|and) shield/g, 'swsh').replace(/scarlet (&|and) violet/g, 'sv').replace(/promos?\b/g, 'promo').replace(/[^a-z0-9]+/g, ' ').split(' ').filter((w) => w && !['the', 'and', 'cards', 'card', 'set'].includes(w)));
export async function importCSV(text) {
  if (state.running) throw new Error('An import is already running.');
  const rows = readRows(text), list = await games();
  Object.assign(state, { running: true, done: 0, total: rows.length, added: 0, missed: [], error: null });
  (async () => {
    const catOf = (g) => { const k = key(g); return !k ? null : (list.find((x) => key(x.name) === k) ?? list.find((x) => key(x.name).startsWith(k) || k.startsWith(key(x.name))))?.id ?? null; };
    const cats = [...new Set(rows.map((r) => catOf(r.game)).filter(Boolean))], have = new Set(syncedCats());
    for (const c of cats) if (!have.has(c)) await syncGame(c);
    for (const r of rows) {
      const cat = catOf(r.game), p = findProduct(r, cat ? [cat] : syncedCats());
      if (p) {
        const subs = db.prepare('SELECT sub FROM market WHERE pid=? ORDER BY now').all(p.pid).map((s) => s.sub);
        const sub = subs.find((s) => key(s) === key(r.sub)) ?? (r.sub ? r.sub : subs[0] ?? 'Normal');
        const grade = /^(|ungraded|raw|none|0)$/i.test(r.grade ?? '') ? '' : r.grade;
        col.add({ pid: p.pid, sub, grade, condition: r.condition || 'Near Mint', qty: Math.max(1, Math.round(num(r.qty) ?? 1)), paid: num(r.paid), override: num(r.override) });
        state.added++;
      } else if (state.missed.length < 500) state.missed.push([r.name, r.set, r.number].filter(Boolean).join(' · '));
      state.done++;
      if (state.done % 50 === 0) await new Promise((r) => setImmediate(r));
    }
  })().catch((e) => { state.error = e.message; }).finally(() => { state.running = false; col.fillHistory(); });
}
const safe = (v) => { let s = String(v ?? ''); if (/^[=+\-@\t]/.test(s) && !/^-?[\d.]+$/.test(s)) s = `'${s}`; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export function exportCSV() {
  const head = ['Category', 'Set', 'Product Name', 'Card Number', 'Rarity', 'Variance', 'Grade', 'Card Condition', 'Average Cost Paid', 'Quantity', 'Market Price', 'Price Override', 'Date Added'];
  return [head, ...col.overview().items.map((i) => [i.card.game, i.card.set, i.card.name, i.card.number, i.card.rarity, i.sub, i.grade || 'Ungraded', i.condition, i.paid, i.qty, i.price, i.override, i.added])].map((r) => r.map(safe).join(',')).join('\n');
}
