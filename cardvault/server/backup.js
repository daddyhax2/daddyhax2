// A small daily copy of everything that can't be downloaded again: your cards, sales, packs and alerts.
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DATA_DIR, db, tx } from './db.js';
import { today } from './collection.js';
import './alerts.js';
import './packs.js';
const DIR = join(DATA_DIR, 'backups'), KEEP = 30, NAME = /^cardvault-[\w-]+\.json$/;
mkdirSync(DIR, { recursive: true });
const TABLES = ['holdings', 'watch', 'log', 'targets', 'packs', 'pulls'];
const columns = (t) => db.prepare(`PRAGMA table_info(${t})`).all().map((c) => c.name);
export function snapshot() {
  const out = { app: 'cardvault', version: 1, made: new Date().toISOString() };
  for (const t of TABLES) out[t] = db.prepare(`SELECT * FROM ${t}`).all();
  // Card names travel along, so a restore works on a new computer before any game is downloaded.
  out.products = db.prepare('SELECT * FROM products WHERE pid IN (SELECT pid FROM holdings UNION SELECT pid FROM watch UNION SELECT pid FROM targets UNION SELECT pid FROM pulls)').all();
  return JSON.stringify(out);
}
const write = (name) => { const file = join(DIR, name); writeFileSync(`${file}.part`, snapshot()); renameSync(`${file}.part`, file); };
export function daily() {
  if (!db.prepare('SELECT 1 FROM holdings LIMIT 1').get()) return; // never let an empty collection push out good copies
  const name = `cardvault-${today()}.json`; if (existsSync(join(DIR, name))) return;
  write(name);
  const old = readdirSync(DIR).filter((f) => /^cardvault-\d{4}-\d\d-\d\d\.json$/.test(f)).sort(); for (const f of old.slice(0, -KEEP)) unlinkSync(join(DIR, f));
}
export const list = () => readdirSync(DIR).filter((f) => NAME.test(f)).sort().reverse().map((name) => { const d = JSON.parse(readFileSync(join(DIR, name), 'utf8')); return { name, made: d.made, cards: d.holdings.reduce((s, h) => s + h.qty, 0) }; });
export function restore(text) {
  let d; try { d = JSON.parse(text); } catch { d = null; }
  if (d?.app !== 'cardvault' || d.version !== 1 || ![...TABLES, 'products'].every((t) => Array.isArray(d[t]))) throw new Error('That isn’t a CardVault backup.');
  if (db.prepare('SELECT 1 FROM holdings LIMIT 1').get()) write(`cardvault-before-restore-${Date.now()}.json`); // so a restore can be undone
  tx(() => {
    for (const t of ['products', ...TABLES]) {
      if (t !== 'products') db.exec(`DELETE FROM ${t}`);
      const cols = columns(t);
      for (const r of d[t]) { const use = cols.filter((c) => r[c] !== undefined); db.prepare(`INSERT OR ${t === 'products' ? 'IGNORE' : 'REPLACE'} INTO ${t} (${use.join(',')}) VALUES (${use.map(() => '?').join(',')})`).run(...use.map((c) => r[c])); }
    }
    if (db.prepare('SELECT 1 FROM holdings WHERE pid NOT IN (SELECT pid FROM products)').get()) throw new Error('This backup is missing card details, so nothing was changed.');
  });
  return d.holdings.reduce((s, h) => s + h.qty, 0);
}
export const read = (name) => { if (!NAME.test(name) || !existsSync(join(DIR, name))) throw new Error('Backup not found.'); return readFileSync(join(DIR, name), 'utf8'); };
