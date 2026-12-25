// Sports cards with graded prices, from SportsCardsPro (paid token).
// Field names are theirs and predate cards: "manual-only-price" really is PSA 10.
import { getJSON, SourceError } from '../http.js';
const API = 'https://www.sportscardspro.com/api';
const GRADES = [['loose-price', 'Ungraded'], ['cib-price', 'Grade 7'], ['new-price', 'Grade 8'], ['graded-price', 'Grade 9'],
  ['box-only-price', 'Grade 9.5'], ['manual-only-price', 'PSA 10'], ['bgs-10-price', 'BGS 10'], ['condition-17-price', 'CGC 10'], ['condition-18-price', 'SGC 10']];

export const configured = () => !!process.env.SPORTSCARDSPRO_TOKEN;
export function normalize(p) {
  const name = p['product-name'] ?? '';
  return { id: Number(p.id), name: name.replace(/\s*#\S+$/, ''), set: p['console-name'] ?? '', number: name.match(/#(\S+)$/)?.[1] ?? '',
    prices: GRADES.filter(([k]) => p[k] > 0).map(([k, sub]) => ({ sub, price: p[k] / 100 })) }; // they send pennies
}
const call = async (path, params) => {
  const r = await getJSON(`${API}/${path}?${new URLSearchParams({ t: process.env.SPORTSCARDSPRO_TOKEN, ...params })}`);
  if (r.status !== 'success') throw new SourceError(r['error-message'] ?? 'SportsCardsPro refused the request');
  return r;
};
export const search = async (q) => (await call('products', { q })).products.map(normalize);
export const card = async (id) => normalize(await call('product', { id }));
