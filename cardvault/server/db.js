import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
export const DATA_DIR = process.env.DATA_DIR ?? join(import.meta.dirname, '..', 'data');
mkdirSync(join(DATA_DIR, 'img'), { recursive: true });
export const db = new DatabaseSync(join(DATA_DIR, 'cardvault.db'));
db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS cards (id TEXT PRIMARY KEY, json TEXT NOT NULL, refreshed TEXT, error TEXT);
CREATE TABLE IF NOT EXISTS prices (
  card_id TEXT NOT NULL, source TEXT NOT NULL, variant TEXT NOT NULL, currency TEXT NOT NULL,
  day TEXT NOT NULL, market REAL NOT NULL, low REAL, high REAL,
  PRIMARY KEY (card_id, source, variant, currency, day));
CREATE TABLE IF NOT EXISTS holdings (
  id INTEGER PRIMARY KEY, card_id TEXT NOT NULL REFERENCES cards(id), variant TEXT NOT NULL,
  qty INTEGER NOT NULL CHECK (qty > 0), paid REAL, added TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS catalog (id TEXT PRIMARY KEY, game INTEGER NOT NULL, haystack TEXT NOT NULL, json TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS catalog_game ON catalog(game);
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
`);
