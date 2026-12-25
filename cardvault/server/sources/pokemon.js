// Pokemon via TCGdex, which refreshes TCGplayer (USD) and Cardmarket (EUR) prices daily.
// (pokemontcg.io is better known, but its prices were over two months old when checked.)
import { getJSON } from '../http.js';
const API = 'https://api.tcgdex.net/v2/en';
const DIGITAL = /^([AB]\d\w?|P-[AB])-/; // TCG Pocket: phone-game cards, nothing to own
const LABELS = { '1st-edition': '1st Edition', holo: 'Holofoil', holofoil: 'Holofoil', reverse: 'Reverse Holofoil' };
const title = (s) => LABELS[s] ?? s.split('-').map((w) => LABELS[w] ?? w[0].toUpperCase() + w.slice(1)).join(' ');
const variantName = (key) => (key.startsWith('1st-edition-') ? `1st Edition ${title(key.slice(12))}` : title(key));
const bare = (n) => String(n).toUpperCase().replace(/^0+(?=\d)/, '');

export function normalize(c) {
  const prices = [], unpriced = [], products = new Set();
  const add = (tp, note) => {
    for (const [key, p] of Object.entries(tp ?? {})) {
      if (p?.marketPrice == null) continue;
      const variant = variantName(key) + (note ? ` (${note})` : '');
      products.add(p.productId);
      if (!prices.some((x) => x.variant === variant)) prices.push({ source: 'TCGplayer', variant, currency: 'USD', market: p.marketPrice, low: p.lowPrice ?? null, high: p.highPrice ?? null });
    }
  };
  add(c.pricing?.tcgplayer);
  for (const v of c.variants_detailed ?? []) {
    if (v.size && v.size !== 'standard') continue;
    const note = [...(v.stamp ?? []), v.subtype].filter(Boolean).map(title).join(' ');
    const tp = v.pricing?.tcgplayer, id = Object.values(tp ?? {}).find((p) => p?.productId)?.productId;
    // A printing with no US price is listed as such, so nobody files a 1st Edition under the common price.
    if (!id) { if (note) unpriced.push(`${title(v.type)} (${note})`); } else if (!products.has(id)) add(tp, note);
  }
  const cm = c.pricing?.cardmarket;
  if (cm?.trend) prices.push({ source: 'Cardmarket', variant: 'Trend', currency: 'EUR', market: cm.trend, low: cm.low ?? null, high: null });
  const pid = [...products][0], total = c.set?.cardCount?.official;
  return {
    id: `pokemon:${c.id}`, game: 'Pokemon', name: c.name, set: c.set?.name ?? '',
    number: total && /^\d+$/.test(c.localId) ? `${c.localId}/${total}` : c.localId, rarity: c.rarity ?? '',
    image: pid ? `https://tcgplayer-cdn.tcgplayer.com/product/${pid}_in_1000x1000.jpg` : c.image ? `${c.image}/high.webp` : '',
    url: pid ? `https://www.tcgplayer.com/product/${pid}` : '', prices, unpriced: [...new Set(unpriced)],
  };
}

const cache = new Map();
async function memo(path, ms) {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < ms) return hit.data;
  const data = await getJSON(`${API}/${path}`, { retries: 3 });
  cache.set(path, { at: Date.now(), data });
  if (cache.size > 800) cache.delete(cache.keys().next().value);
  return data;
}
const detail = (id) => memo(`cards/${encodeURIComponent(id)}`, 6e5).then(normalize);
const all = async (list) => (await Promise.allSettled(list)).filter((r) => r.status === 'fulfilled').map((r) => r.value);

async function byNumber(num, total) {
  const sets = (await memo('sets', 864e5)).filter((s) => s.cardCount.official === total && !DIGITAL.test(`${s.id}-`));
  const full = await all(sets.map((s) => memo(`sets/${encodeURIComponent(s.id)}`, 864e5)));
  return all(full.flatMap((s) => s.cards.filter((c) => bare(c.localId) === bare(num))).map((c) => detail(c.id)));
}

export default {
  id: 'pokemon', label: 'TCGdex', games: ['Pokemon'], configured: () => true,
  covers: 'Pokemon: daily TCGplayer market prices and Cardmarket trend',
  async search(text) {
    const m = text.match(/([A-Za-z]{0,3}\d{1,3})\s*\/\s*[A-Za-z]{0,3}(\d{1,3})/);
    const name = text.replace(m?.[0] ?? '', '').trim();
    if (m) {
      const hits = await byNumber(m[1], Number(m[2]));
      const same = hits.filter((c) => c.name.toLowerCase().includes(name.toLowerCase()));
      if (same.length || !name) return same;
    }
    if (!name) return [];
    const brief = (await getJSON(`${API}/cards?${new URLSearchParams({ name })}`, { retries: 3 })).filter((c) => !DIGITAL.test(c.id));
    const exact = (c) => (c.name.toLowerCase() === name.toLowerCase() ? 0 : 1);
    const cards = await all(brief.sort((a, b) => exact(a) - exact(b)).slice(0, 150).map((c) => detail(c.id)));
    return cards.sort((a, b) => (b.prices[0]?.market ?? 0) - (a.prices[0]?.market ?? 0));
  },
  card: async (id) => normalize(await getJSON(`${API}/cards/${encodeURIComponent(id)}`, { retries: 3 })),
};
