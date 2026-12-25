// Every other TCG (One Piece, Lorcana, Digimon, ...) from tcgcsv.com's daily copy of
// TCGplayer's catalog. It has no search, so a game is downloaded once and searched locally.
import { getJSON } from '../http.js';
import { db } from '../db.js';
const API = 'https://tcgcsv.com/tcgplayer';
// TCGplayer also sells things that aren't cards.
const NOT_CARDS = /supplies|organizers|sleeves|deck boxes|tins|counters|playmats|pages|albums|storage|bundles|books|comics|funko|boardgames|bulk|^tcgplayer$|miniatures|axis & allies|heroclix|monsterpocalypse|dice masters|citadel|warhammer (?!age of sigmar champions)/i;
const FEATURED = ['One Piece', 'Disney Lorcana', 'Pokemon Japan', 'Riftbound', 'Digimon', 'Dragon Ball Super: Fusion', 'Gundam', 'Star Wars: Unlimited', 'Flesh and Blood'];
const featured = (name) => { const i = FEATURED.findIndex((f) => name.startsWith(f)); return i < 0 ? 99 : i; };
const LIVE = new Set([1, 2, 3]); // Magic, Yu-Gi-Oh!, Pokemon have their own live sources
const DAY = 86400000;
let games = null;
export const sync = new Map(); // categoryId -> { done, total, error }

export function normalize(p, prices, game, set) {
  const ext = Object.fromEntries((p.extendedData ?? []).map((e) => [e.name, e.value]));
  return {
    id: `tcgcsv:${p.categoryId}-${p.groupId}-${p.productId}`, game, name: p.name, set, number: ext.Number ?? '',
    rarity: ext.Rarity ?? '', image: (p.imageUrl ?? '').replace('_200w', '_in_1000x1000'), url: p.url ?? '',
    prices: prices.filter((x) => x.productId === p.productId && x.marketPrice != null)
      .map((x) => ({ source: 'TCGplayer', variant: x.subTypeName, currency: 'USD', market: x.marketPrice, low: x.lowPrice, high: x.highPrice })),
  };
}

export async function listGames() {
  if (!games || Date.now() - games.at > DAY) {
    const r = await getJSON(`${API}/categories`);
    games = { at: Date.now(), list: r.results.filter((c) => !LIVE.has(c.categoryId) && !NOT_CARDS.test(c.displayName || c.name))
      .map((c) => ({ id: c.categoryId, name: c.displayName || c.name })).sort((a, b) => featured(a.name) - featured(b.name) || a.name.localeCompare(b.name)) };
  }
  return games.list;
}

const groupCache = new Map();
async function group(cat, gid) {
  const key = `${cat}-${gid}`, hit = groupCache.get(key);
  if (hit && Date.now() - hit.at < DAY / 4) return hit.data;
  const [products, prices] = await Promise.all([getJSON(`${API}/${cat}/${gid}/products`), getJSON(`${API}/${cat}/${gid}/prices`)]);
  const data = { products: products.results, prices: prices.results };
  groupCache.set(key, { at: Date.now(), data });
  if (groupCache.size > 40) groupCache.delete(groupCache.keys().next().value);
  return data;
}

export async function syncGame(cat) {
  if (sync.get(cat)?.running) return;
  const state = { running: true, done: 0, total: 0, error: null };
  sync.set(cat, state);
  try {
    const game = (await listGames()).find((g) => g.id === cat);
    if (!game) throw new Error('Unknown game');
    const groups = (await getJSON(`${API}/${cat}/groups`)).results;
    state.total = groups.length;
    const put = db.prepare('INSERT OR REPLACE INTO catalog (id, game, haystack, json) VALUES (?,?,?,?)');
    for (const g of groups) {
      const { products, prices } = await group(cat, g.groupId);
      db.exec('BEGIN');
      for (const p of products) {
        const c = normalize(p, prices, game.name, g.name);
        put.run(c.id, cat, `${c.name} ${c.number} ${c.set}`.toLowerCase(), JSON.stringify(c));
      }
      db.exec('COMMIT');
      state.done++;
    }
    db.prepare('INSERT OR REPLACE INTO meta VALUES (?,?)').run(`catalog:${cat}`, new Date().toISOString());
  } catch (e) { state.error = e.message; } finally { state.running = false; }
}

export const syncedAt = (cat) => db.prepare('SELECT value FROM meta WHERE key=?').get(`catalog:${cat}`)?.value ?? null;

export default {
  id: 'tcgcsv', label: 'TCGCSV', configured: () => true,
  covers: 'One Piece, Lorcana, Digimon, Star Wars and the rest of TCGplayer',
  search(text, cat) {
    const words = text.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8);
    if (!words.length) return [];
    const where = words.map(() => `haystack LIKE ? ESCAPE '\\'`).join(' AND ');
    const args = words.map((w) => `%${w.replace(/[\\%_]/g, '\\$&')}%`);
    // Singles have a collector number; sealed boxes don't, so they sort last.
    return db.prepare(`SELECT json FROM catalog WHERE game=? AND ${where} LIMIT 400`).all(cat, ...args)
      .map((r) => JSON.parse(r.json)).sort((a, b) => (b.number ? 1 : 0) - (a.number ? 1 : 0));
  },
  async card(id) {
    const [cat, gid, pid] = id.split('-').map(Number);
    const { products, prices } = await group(cat, gid);
    const p = products.find((x) => x.productId === pid);
    if (!p) throw new Error('No longer in the catalog');
    const old = db.prepare('SELECT json FROM catalog WHERE id=?').get(`tcgcsv:${id}`);
    const { game, set } = old ? JSON.parse(old.json) : { game: '', set: '' };
    return normalize(p, prices, game, set);
  },
};
