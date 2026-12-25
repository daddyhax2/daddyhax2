import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
export const DATA_DIR = process.env.DATA_DIR ?? join(import.meta.dirname, '..', 'data');
for (const d of ['img', 'archive']) mkdirSync(join(DATA_DIR, d), { recursive: true });
export const db = new DatabaseSync(join(DATA_DIR, 'collection.db'));
// pid is TCGplayer's product id (sports cards use a negative SportsCardsPro id).
// sub is the finish: Normal, Holofoil, Reverse Holofoil, 1st Edition...
db.exec(`
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS products (pid INTEGER PRIMARY KEY, cat INTEGER NOT NULL, grp INTEGER NOT NULL, name TEXT NOT NULL, base TEXT NOT NULL,
  set_name TEXT NOT NULL, number TEXT NOT NULL, nkey TEXT NOT NULL, rarity TEXT NOT NULL, image TEXT NOT NULL, url TEXT NOT NULL, hay TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS products_cat ON products(cat, nkey);
CREATE TABLE IF NOT EXISTS market (pid INTEGER NOT NULL, sub TEXT NOT NULL, now REAL, low REAL, d1 REAL, d7 REAL, d30 REAL, PRIMARY KEY (pid, sub)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS prices (pid INTEGER NOT NULL, sub TEXT NOT NULL, day TEXT NOT NULL, price REAL NOT NULL, PRIMARY KEY (pid, sub, day)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS filled (pid INTEGER PRIMARY KEY);
CREATE TABLE IF NOT EXISTS holdings (id INTEGER PRIMARY KEY, pid INTEGER NOT NULL, sub TEXT NOT NULL, grade TEXT NOT NULL DEFAULT '', condition TEXT NOT NULL DEFAULT 'Near Mint',
  qty INTEGER NOT NULL CHECK (qty > 0), paid REAL, override REAL, added TEXT NOT NULL, report TEXT);
CREATE TABLE IF NOT EXISTS watch (pid INTEGER PRIMARY KEY);
CREATE TABLE IF NOT EXISTS log (id INTEGER PRIMARY KEY, day TEXT NOT NULL, kind TEXT NOT NULL, pid INTEGER, name TEXT NOT NULL, qty INTEGER NOT NULL, price REAL, cost REAL);
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
`);
export const getMeta = (k) => db.prepare('SELECT value FROM meta WHERE key=?').get(k)?.value ?? null;
export const setMeta = (k, v) => db.prepare('INSERT OR REPLACE INTO meta VALUES (?,?)').run(k, String(v));
export function tx(fn) { db.exec('BEGIN'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } }
