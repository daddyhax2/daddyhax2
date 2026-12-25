// eBay sold listings (last 90 days) through the Marketplace Insights API.
// eBay approves developers for this one by one; until then we link to eBay's own sold search.
import { getJSON } from '../http.js';
let token = null;

export const configured = () => !!(process.env.EBAY_CLIENT_ID && process.env.EBAY_CLIENT_SECRET);
const GRADED = /\b(PSA|BGS|CGC|SGC|BECKETT|TAG)\b/i;
const JUNK = /\b(proxy|custom|reprint|replica|digital|lot|bundle|you pick|choose your)\b/i;
export const gradeOf = (variant) => variant?.match(/^(PSA|BGS|CGC|SGC) [\d.]+$/)?.[0] ?? null;

export function query(card, variant) {
  const number = String(card.number ?? '').split('/')[0];
  return [card.name.replace(/\s+-\s+\S*\d\S*$/, ''), card.pid < 0 ? card.set : '', number, gradeOf(variant) ?? variant?.match(/1st Edition|Shadowless|Reverse Holo/i)?.[0] ?? ''].filter(Boolean).join(' ');
}
export const soldLink = (card, variant) =>
  `https://www.ebay.com/sch/i.html?${new URLSearchParams({ _nkw: query(card, variant), LH_Sold: 1, LH_Complete: 1, _sop: 13 })}`;

// Keep only sales of this card in this state, then take the median so one odd sale can't move it.
export function summarize(items, variant) {
  const grade = gradeOf(variant);
  const sales = items.filter((i) => !JUNK.test(i.title) && i.currency === 'USD' && i.price > 0
    && (grade ? new RegExp(`\\b${grade.replace(' ', '\\s*').replace('.', '\\.')}(?![\\d.])`, 'i').test(i.title) : !GRADED.test(i.title)))
    .sort((a, b) => b.date.localeCompare(a.date));
  if (!sales.length) return { sales, median: null };
  const p = sales.map((s) => s.price).sort((a, b) => a - b), m = p.length >> 1;
  return { sales, median: p.length % 2 ? p[m] : (p[m - 1] + p[m]) / 2 };
}

async function auth() {
  if (token && token.until > Date.now()) return token.value;
  const r = await getJSON('https://api.ebay.com/identity/v1/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: `Basic ${Buffer.from(`${process.env.EBAY_CLIENT_ID}:${process.env.EBAY_CLIENT_SECRET}`).toString('base64')}` },
    body: new URLSearchParams({ grant_type: 'client_credentials', scope: 'https://api.ebay.com/oauth/api_scope/buy.marketplace.insights' }),
  });
  token = { value: r.access_token, until: Date.now() + (r.expires_in - 120) * 1000 };
  return token.value;
}
export async function sold(card, variant) {
  const r = await getJSON(`https://api.ebay.com/buy/marketplace_insights/v1_beta/item_sales/search?${new URLSearchParams({ q: query(card, variant), limit: 100 })}`,
    { headers: { Authorization: `Bearer ${await auth()}`, 'X-EBAY-C-MARKETPLACE-ID': 'EBAY_US' } });
  return summarize((r.itemSales ?? []).map((i) => ({
    title: i.title, price: Number(i.lastSoldPrice?.value), currency: i.lastSoldPrice?.currency, date: i.lastSoldDate ?? '', url: i.itemWebUrl,
  })), variant);
}
