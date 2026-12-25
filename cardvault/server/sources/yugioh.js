// Yu-Gi-Oh! via YGOPRODeck. One API card = many printings, so we split it per set code.
import { getJSON } from '../http.js';
const API = 'https://db.ygoprodeck.com/api/v7/cardinfo.php';

export function normalize(c) {
  const sets = c.card_sets?.length ? c.card_sets : [{ set_name: '', set_code: '', set_rarity: '', set_price: c.card_prices?.[0]?.tcgplayer_price }];
  return sets.map((s) => {
    const price = Number(s.set_price);
    return {
      id: `yugioh:${c.id}|${s.set_code}|${s.set_rarity}`, game: 'Yu-Gi-Oh!', name: c.name, set: s.set_name,
      number: s.set_code, rarity: s.set_rarity, image: c.card_images?.[0]?.image_url ?? '', url: c.ygoprodeck_url ?? '',
      prices: price > 0 ? [{ source: 'TCGplayer', variant: 'Normal', currency: 'USD', market: price, low: null, high: null }] : [],
    };
  });
}

export default {
  id: 'yugioh', label: 'YGOPRODeck', games: ['Yu-Gi-Oh!'], configured: () => true,
  covers: 'Yu-Gi-Oh!: price per set code and rarity',
  async search(text) {
    const code = text.match(/\b[A-Z0-9]{2,5}-[A-Z]{0,2}\d{3}\b/i)?.[0]?.toUpperCase();
    const name = text.replace(new RegExp(code ?? '^$', 'i'), '').trim();
    if (!name) return [];
    try {
      const r = await getJSON(`${API}?${new URLSearchParams({ fname: name, num: 20, offset: 0 })}`);
      const all = r.data.flatMap(normalize);
      const exact = code ? all.filter((c) => c.number === code) : [];
      return (exact.length ? exact : all).slice(0, 200);
    } catch (e) { if (e.status === 400) return []; throw e; } // 400 = no match
  },
  async card(id) {
    const r = await getJSON(`${API}?id=${encodeURIComponent(id.split('|')[0])}`);
    const hit = normalize(r.data[0]).find((c) => c.id === `yugioh:${id}`);
    if (!hit) throw new Error('That printing is no longer listed');
    return hit;
  },
};
