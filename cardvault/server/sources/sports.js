// Sports cards with graded prices, from SportsCardsPro (paid token).
// Field names are theirs and predate cards: "manual-only-price" really is PSA 10.
import { getJSON, SourceError } from '../http.js';
const API = 'https://www.sportscardspro.com/api';
const GRADES = [['loose-price', 'Ungraded'], ['cib-price', 'Grade 7'], ['new-price', 'Grade 8'], ['graded-price', 'Grade 9'],
  ['box-only-price', 'Grade 9.5'], ['manual-only-price', 'PSA 10'], ['bgs-10-price', 'BGS 10'], ['condition-17-price', 'CGC 10'], ['condition-18-price', 'SGC 10']];

export function normalize(p) {
  const name = p['product-name'] ?? '';
  return {
    id: `sports:${p.id}`, game: 'Sports', name: name.replace(/\s*#\S+$/, ''), set: p['console-name'] ?? '',
    number: name.match(/#(\S+)$/)?.[1] ?? '', rarity: '', image: '', url: '',
    prices: GRADES.filter(([k]) => p[k] > 0) // pennies
      .map(([k, variant]) => ({ source: 'SportsCardsPro', variant, currency: 'USD', market: p[k] / 100, low: null, high: null })),
  };
}
const call = async (path, params) => {
  const r = await getJSON(`${API}/${path}?${new URLSearchParams({ t: process.env.SPORTSCARDSPRO_TOKEN, ...params })}`);
  if (r.status !== 'success') throw new SourceError(r['error-message'] ?? 'SportsCardsPro refused the request');
  return r;
};
export default {
  id: 'sports', label: 'SportsCardsPro', games: ['Sports'], configured: () => !!process.env.SPORTSCARDSPRO_TOKEN,
  covers: 'Baseball, basketball, football, soccer, hockey, with PSA/BGS/CGC/SGC prices', needs: 'SPORTSCARDSPRO_TOKEN',
  search: async (q) => (await call('products', { q })).products.map(normalize),
  card: async (id) => normalize(await call('product', { id })),
};
