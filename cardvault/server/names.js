// Snap misread text ("Urbreeniex") to a real card name ("Umbreon ex").
import { db, getMeta } from './db.js';
import { plain } from './catalog.js';
export const clean = (s) => plain(s).replace(/[^\p{L}\d]+/gu, ' ').trim();
const grams = (s) => { const t = ` ${s} `, out = new Set(); for (let i = 0; i < t.length - 1; i++) out.add(t.slice(i, i + 2)); return out; };

export function buildIndex(names) {
  const list = [...new Set(names)].map((name) => ({ name, size: grams(clean(name)).size })), posts = new Map();
  list.forEach((n, i) => { for (const g of grams(clean(n.name))) posts.has(g) ? posts.get(g).push(i) : posts.set(g, [i]); });
  return { list, posts };
}
// Every run of 1-6 words is compared by shared letter pairs.
export function match({ list, posts }, lines) {
  const best = new Map();
  for (const line of lines) {
    const words = clean(line).split(' ').filter(Boolean).slice(0, 14);
    for (let a = 0; a < words.length; a++) for (let b = a + 1; b <= Math.min(words.length, a + 6); b++) {
      const text = words.slice(a, b).join(' '); if (text.length < 3) continue;
      const g = grams(text), shared = new Map();
      for (const x of g) for (const i of posts.get(x) ?? []) shared.set(i, (shared.get(i) ?? 0) + 1);
      for (const [i, n] of shared) {
        const dice = (2 * n) / (g.size + list[i].size); if (dice < 0.5) continue;
        const score = dice * Math.min(1, 0.7 + text.length * 0.03); // long matches are less likely to be luck
        if (score > (best.get(i) ?? 0)) best.set(i, score);
      }
    }
  }
  return [...best].map(([i, score]) => ({ name: list[i].name, score })).sort((x, y) => y.score - x.score).slice(0, 6);
}
const indexes = new Map();
export function nameIndex(cat) {
  const stamp = getMeta(`synced:${cat}`), hit = indexes.get(cat);
  if (hit?.stamp === stamp) return hit.index;
  const index = buildIndex(db.prepare("SELECT DISTINCT base FROM products WHERE cat=? AND number <> ''").all(cat).map((r) => r.base));
  indexes.set(cat, { stamp, index });
  return index;
}
