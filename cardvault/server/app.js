import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { allowed, cardImage } from './images.js';
import { db } from './db.js';
import { sources, search, getCard } from './sources/index.js';
import { listGames, syncGame, sync, syncedAt } from './sources/tcgcsv.js';
import * as ebay from './sources/ebay.js';
import * as col from './collection.js';

const PUBLIC = join(import.meta.dirname, '..', 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

class Bad extends Error { constructor(m, status = 400) { super(m); this.status = status; } }
async function body(req, max) {
  const chunks = []; let size = 0;
  for await (const c of req) { size += c.length; if (size > max) throw new Bad('That file is too big (15 MB max).', 413); chunks.push(c); }
  return Buffer.concat(chunks);
}
const json = async (req) => { try { return JSON.parse(await body(req, 1e5)); } catch (e) { throw e instanceof Bad ? e : new Bad('Invalid request'); } };
const qtyPaid = (b) => {
  const qty = Number(b.qty), paid = b.paid === '' || b.paid == null ? null : Number(b.paid);
  if (!Number.isInteger(qty) || qty < 1 || qty > 9999) throw new Bad('Quantity must be a whole number from 1 to 9999.');
  if (paid != null && !(paid >= 0 && paid < 1e8)) throw new Bad('Price paid must be 0 or more.');
  return { qty, paid };
};

// Every version you could own: priced ones first, then printings and slabs with no price guide yet.
const SLABS = ['PSA 10', 'PSA 9', 'PSA 8', 'BGS 10', 'BGS 9.5', 'CGC 10', 'SGC 10'];
const versionsOf = (card) => {
  const priced = card.prices.filter((p) => p.currency === 'USD').map((p) => p.variant);
  return [...new Set([...(priced.length ? priced : ['Normal']), ...(card.unpriced ?? []), ...SLABS])];
};

// Cached copy of card art: the card databases ask apps not to hotlink.
async function image(res, u) {
  if (!allowed(u)) throw new Bad('Image host not allowed', 403);
  const data = await cardImage(u);
  if (!data) throw new Bad('Image unavailable', 502);
  const type = data[0] === 0x89 ? 'image/png' : data[0] === 0xff ? 'image/jpeg' : 'image/webp';
  res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'max-age=2592000' }).end(data);
}

const routes = {
  'GET /api/collection': () => col.overview(),
  'GET /api/refresh': () => col.refreshState,
  'POST /api/refresh': () => { col.refreshAll({ force: true }); return col.refreshState; },
  'GET /api/games': async () => {
    const live = [['pokemon', 'Pokemon'], ['magic', 'Magic: The Gathering'], ['yugioh', 'Yu-Gi-Oh!'], ['sports', 'Sports cards']]
      .map(([id, name]) => ({ id, name, ready: sources[id].configured() }));
    try { return [...live, ...(await listGames()).map((g) => ({ id: `tcgcsv:${g.id}`, name: g.name, ready: !!syncedAt(g.id), download: true }))]; } catch { return live; }
  },
  'POST /api/sync': async (req) => { const cat = Number((await json(req)).game?.split(':')[1]); if (!cat) throw new Bad('Unknown game'); syncGame(cat); return { ok: true }; },
  'GET /api/sync': (_, q) => sync.get(Number(q.get('game')?.split(':')[1])) ?? {},
  'GET /api/search': async (_, q) => { const t = q.get('q')?.trim().slice(0, 100); if (!t) throw new Bad('Type a card name.'); const r = await search(t, q.get('game') || 'all'); return { ...r, cards: r.cards.slice(0, 80) }; },
  'POST /api/scan': async (req, q) => {
    const image = await body(req, 15e6);
    const { scan } = await import('./scan.js');
    try { return await scan(image, q.get('game') || 'all'); } catch (e) { if (/unsupported image|corrupt|Input buffer/i.test(e.message)) throw new Bad('That file is not a photo I can read.'); throw e; }
  },
  'GET /api/card': async (_, q) => {
    const id = q.get('id') ?? '', saved = db.prepare('SELECT json FROM cards WHERE id=?').get(id);
    let card, stale = null;
    try { card = await getCard(id); } catch (e) { if (!saved) throw e; card = JSON.parse(saved.json); stale = e.message; }
    const variants = versionsOf(card);
    return { card, stale, variants, links: Object.fromEntries(['', ...variants].map((v) => [v, ebay.soldLink(card, v)])),
      history: Object.fromEntries(variants.map((v) => [v, col.dailyPrices(id, v).map((p) => ({ day: p.day, value: p.market }))])) };
  },
  'GET /api/sold': async (_, q) => {
    if (!ebay.configured()) return { connected: false };
    return { connected: true, ...(await ebay.sold(await getCard(q.get('id') ?? ''), q.get('variant'))) };
  },
  'POST /api/holdings': async (req) => {
    const b = await json(req), card = await getCard(String(b.id)); // re-fetched: never trust client prices
    const variant = String(b.variant);
    if (!versionsOf(card).includes(variant)) throw new Bad('Pick one of the listed versions.');
    return { id: col.addHolding({ card, variant, ...qtyPaid(b) }) };
  },
  'PATCH /api/holdings': async (req, q) => { if (!col.updateHolding(Number(q.get('id')), qtyPaid(await json(req)))) throw new Bad('Not in your collection', 404); return { ok: true }; },
  'DELETE /api/holdings': (_, q) => { if (!col.removeHolding(Number(q.get('id')))) throw new Bad('Not in your collection', 404); return { ok: true }; },
  'GET /api/sources': () => [...Object.values(sources).map((s) => ({ label: s.label, covers: s.covers, on: s.configured(), needs: s.needs })),
    { label: 'eBay sold listings', covers: 'Real sales from the last 90 days, any card', on: ebay.configured(), needs: 'EBAY_CLIENT_ID and EBAY_CLIENT_SECRET' }],
};

export function createApp() {
  return createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    try {
      // Browsers always send Origin on cross-site writes; refuse those.
      if (req.method !== 'GET' && req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) throw new Bad('Cross-site request refused', 403);
      if (url.pathname === '/img') return await image(res, url.searchParams.get('u'));
      const route = routes[`${req.method} ${url.pathname}`];
      if (route) {
        const out = await route(req, url.searchParams);
        return res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(out));
      }
      const file = normalize(join(PUBLIC, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname)));
      const data = file.startsWith(PUBLIC + sep) ? await readFile(file).catch(() => null) : null;
      if (!data) throw new Bad('Not found', 404);
      res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache',
        'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'" }).end(data);
    } catch (e) {
      if (!res.headersSent) res.writeHead(e instanceof Bad ? e.status : 502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: e.message }));
    }
  });
}
