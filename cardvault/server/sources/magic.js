// Magic: The Gathering via Scryfall.
import { getJSON } from '../http.js';
const API = 'https://api.scryfall.com';

export function normalize(c) {
  const prices = [];
  const add = (source, variant, currency, v) => v != null && prices.push({ source, variant, currency, market: Number(v), low: null, high: null });
  add('TCGplayer', 'Normal', 'USD', c.prices?.usd);
  add('TCGplayer', 'Foil', 'USD', c.prices?.usd_foil);
  add('TCGplayer', 'Etched Foil', 'USD', c.prices?.usd_etched);
  add('Cardmarket', 'Normal', 'EUR', c.prices?.eur);
  add('Cardmarket', 'Foil', 'EUR', c.prices?.eur_foil);
  const img = c.image_uris ?? c.card_faces?.[0]?.image_uris;
  return {
    id: `magic:${c.id}`, game: 'Magic', name: c.name, set: c.set_name, number: c.collector_number,
    rarity: c.rarity ?? '', image: img?.large ?? img?.normal ?? '', url: c.purchase_uris?.tcgplayer ?? c.scryfall_uri ?? '', prices,
  };
}

const search = async (q) => {
  try {
    const r = await getJSON(`${API}/cards/search?${new URLSearchParams({ q, unique: 'prints', order: 'released' })}`);
    return r.data.slice(0, 60).map(normalize);
  } catch (e) { if (e.status === 404) return []; throw e; }
};

export default {
  id: 'magic', label: 'Scryfall', games: ['Magic'], configured: () => true,
  covers: 'Magic: every printing, TCGplayer and Cardmarket prices',
  search: (text) => search(`${text.replace(/["\\]/g, ' ')} game:paper`),
  // Scryfall corrects OCR typos for us.
  async fuzzy(name) {
    try {
      const c = await getJSON(`${API}/cards/named?${new URLSearchParams({ fuzzy: name })}`);
      return search(`!"${c.name}" game:paper`);
    } catch (e) { if (e.status === 404) return []; throw e; }
  },
  card: async (id) => normalize(await getJSON(`${API}/cards/${encodeURIComponent(id)}`)),
};
