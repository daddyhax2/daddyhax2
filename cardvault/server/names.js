// Every real card name, so a misread like "Urbreeniex" still lands on "Umbreon ex".
import { db } from './db.js';
import { getJSON } from './http.js';
const WEEK = 7 * 864e5;
const LISTS = {
  pokemon: async () => (await getJSON('https://api.tcgdex.net/v2/en/cards', { retries: 3, timeout: 60000 })).map((c) => c.name),
  magic: async () => (await getJSON('https://api.scryfall.com/catalog/card-names', { timeout: 60000 })).data,
  yugioh: async () => (await getJSON('https://db.ygoprodeck.com/api/v7/cardinfo.php', { timeout: 60000 })).data.map((c) => c.name),
};
const indexes = new Map();
export const clean = (s) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\d]+/gu, ' ').trim();
const grams = (s) => { const t = ` ${s} `, out = new Set(); for (let i = 0; i < t.length - 1; i++) out.add(t.slice(i, i + 2)); return out; };

export function buildIndex(names) {
  const list = [...new Set(names)].map((name) => ({ name, size: grams(clean(name)).size })), posts = new Map();
  list.forEach((n, i) => { for (const g of grams(clean(n.name))) posts.has(g) ? posts.get(g).push(i) : posts.set(g, [i]); });
  return { list, posts };
}
// Best names for some noisy text: every run of 1-6 words is compared by shared letter pairs.
export function match({ list, posts }, lines) {
  const best = new Map();
  for (const line of lines) {
    const words = clean(line).split(' ').filter(Boolean).slice(0, 14);
    for (let a = 0; a < words.length; a++) for (let b = a + 1; b <= Math.min(words.length, a + 6); b++) {
      const text = words.slice(a, b).join(' '); if (text.length < 4) continue;
      const g = grams(text), shared = new Map();
      for (const x of g) for (const i of posts.get(x) ?? []) shared.set(i, (shared.get(i) ?? 0) + 1);
      for (const [i, n] of shared) {
        const dice = (2 * n) / (g.size + list[i].size); if (dice < 0.5) continue;
        const score = dice * Math.min(1, 0.7 + text.length * 0.03); // long matches are less likely to be luck
        if (score > (best.get(i) ?? 0)) best.set(i, score);
      }
    }
  }
  return [...best].map(([i, score]) => ({ name: list[i].name, score })).sort((x, y) => y.score - x.score).slice(0, 5);
}
export async function nameIndex(game) {
  const hit = indexes.get(game);
  if (hit && Date.now() - hit.at < WEEK) return hit.index;
  let names;
  if (LISTS[game]) {
    const row = db.prepare('SELECT value FROM meta WHERE key=?').get(`names:${game}`), saved = row && JSON.parse(row.value);
    if (saved && Date.now() - saved.at < WEEK) names = saved.names;
    else try {
      names = [...new Set(await LISTS[game]())];
      db.prepare('INSERT OR REPLACE INTO meta VALUES (?,?)').run(`names:${game}`, JSON.stringify({ at: Date.now(), names }));
    } catch (e) { if (!saved) throw e; names = saved.names; }
  } else if (game.startsWith('tcgcsv:')) names = db.prepare('SELECT json FROM catalog WHERE game=?').all(Number(game.slice(7))).map((r) => JSON.parse(r.json)).filter((c) => c.number).map((c) => c.name.replace(/\s*\(.*$/, ''));
  else return null;
  const index = buildIndex(names);
  if (names.length) indexes.set(game, { at: Date.now(), index });
  return index;
}
