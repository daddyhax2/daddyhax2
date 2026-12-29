import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { allowed, cardImage } from './images.js';
import { db } from './db.js';
import * as cat from './catalog.js';
import * as col from './collection.js';
import * as transfer from './transfer.js';
import * as sports from './sources/sports.js';
import * as ebay from './sources/ebay.js';
import { vision } from './vision.js';
import * as alerts from './alerts.js';
import * as auth from './auth.js';
import * as phone from './phone.js';
import * as sets from './sets.js';
import * as packs from './packs.js';
import * as backup from './backup.js';
import * as fun from './fun.js';

const PUBLIC = join(import.meta.dirname, '..', 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
export const CONDITIONS = ['Near Mint', 'Lightly Played', 'Moderately Played', 'Heavily Played', 'Damaged'];

class Bad extends Error { constructor(m, status = 400) { super(m); this.status = status; } }
async function body(req, max) {
  const chunks = []; let size = 0;
  for await (const c of req) { size += c.length; if (size > max) throw new Bad('That file is too big.', 413); chunks.push(c); }
  return Buffer.concat(chunks);
}
const json = async (req) => { const b = await body(req, 5e5); try { return JSON.parse(b); } catch { throw new Bad('Invalid request'); } };
const money = (v, what) => { if (v === '' || v == null) return null; const n = Number(v); if (!(n >= 0 && n < 1e8)) throw new Bad(`${what} must be 0 or more.`); return n; };
const count = (v) => { const n = Number(v ?? 1); if (!Number.isInteger(n) || n < 1 || n > 9999) throw new Bad('Quantity must be a whole number from 1 to 9999.'); return n; };
const fields = (b) => ({ sub: String(b.sub || 'Normal').slice(0, 60), grade: String(b.grade ?? '').slice(0, 20), condition: CONDITIONS.includes(b.condition) ? b.condition : 'Near Mint', qty: count(b.qty), paid: money(b.paid, 'Price paid'), override: money(b.override, 'Your price') });
const need = (pid) => cat.product(Number(pid)) ?? (() => { throw new Bad('Card not found', 404); })();
const cats = (q) => { const c = q.get('cat'); return c == null || c === '' ? cat.syncedCats() : [Number(c)]; };
const photo = async (p) => { try { return await p; } catch (e) { if (/unsupported image|corrupt|Input buffer|premature|pixel limit/i.test(e.message)) throw new Bad('That file is not a photo I can read.'); throw e; } };
const picture = async (card) => (await cardImage(card.image)) ?? (await cardImage(card.thumb)) ?? (() => { throw new Bad('There is no official picture of this card to compare with.'); })();

async function image(res, u) {
  if (!allowed(u)) throw new Bad('Image host not allowed', 403);
  const data = await cardImage(u) ?? (u.includes('_in_1000x1000') ? await cardImage(u.replace('_in_1000x1000', '_200w')) : null);
  if (!data) throw new Bad('Image unavailable', 502);
  res.writeHead(200, { 'Content-Type': data[0] === 0x89 ? 'image/png' : data[0] === 0xff ? 'image/jpeg' : 'image/webp', 'Cache-Control': 'max-age=2592000' }).end(data);
}
const routes = {
  'GET /api/overview': () => col.overview(),
  'GET /api/status': () => ({ refresh: col.refreshState, history: col.backfill, import: transfer.state, alerts: alerts.unseen(), sync: [...cat.jobs].map(([id, j]) => ({ cat: id, ...j })) }),
  'POST /api/refresh': () => { col.refresh(); return { ok: true }; },
  'GET /api/games': async () => { const have = new Set(cat.syncedCats()); return (await cat.games()).map((g) => ({ ...g, ready: g.id === cat.SPORTS ? sports.configured() : have.has(g.id), art: have.has(g.id) ? cat.topArt(g.id) : [] })); },
  'POST /api/sync': async (req) => { const id = Number((await json(req)).cat); if (!(await cat.games()).some((g) => g.id === id && id)) throw new Bad('Unknown game'); cat.syncGame(id); return { ok: true }; },
  'GET /api/search': async (_, q) => {
    const text = q.get('q')?.trim().slice(0, 100) ?? '', c = cats(q);
    if (c[0] === cat.SPORTS) {
      if (!sports.configured()) throw new Bad('Sports cards need a SportsCardsPro key. See Sources under Stats.');
      return { cards: text ? (await sports.search(text)).map((x) => cat.product(cat.saveSports(x))) : [] };
    }
    const sealed = q.get('sealed'); return { cards: cat.searchLocal(text, { cats: c, sort: q.get('sort') ?? 'match', sealed: sealed == null || sealed === '' ? null : sealed === '1' }) };
  },
  'GET /api/movers': (_, q) => ({ cards: cat.movers({ cats: cats(q), period: q.get('period'), dir: q.get('dir') === 'down' ? 'down' : 'up', min: Math.max(1, Number(q.get('min')) || 5), limit: Math.min(50, Number(q.get('limit')) || 20) }) }),
  'GET /api/card': async (_, q) => {
    let card = need(q.get('pid'));
    if (card.pid < 0 && sports.configured()) { cat.saveSports(await sports.card(-card.pid)); card = cat.product(card.pid); }
    const subs = card.subs.map((s) => s.sub).filter((s) => !s.startsWith('graded:'));
    return { card, history: col.seriesOf(card.pid), standing: fun.standing(card.pid), watched: !!db.prepare('SELECT 1 FROM watch WHERE pid=?').get(card.pid),
      owned: db.prepare('SELECT * FROM holdings WHERE pid=?').all(card.pid).map((h) => ({ ...h, report: undefined })), links: Object.fromEntries((subs.length ? subs : ['Normal']).map((s) => [s, ebay.soldLink(card, s)])), ebay: ebay.configured(),
      slabs: { ten: ebay.soldLink(card, 'PSA 10'), nine: ebay.soldLink(card, 'PSA 9'), prices: Object.fromEntries(card.subs.filter((s) => /PSA (9|10)$/.test(s.sub)).map((s) => [s.sub.replace('graded:', ''), s.now])) } };
  },
  'GET /api/sold': async (_, q) => (ebay.configured() ? { connected: true, ...(await ebay.sold(need(q.get('pid')), q.get('sub'))) } : { connected: false }),
  'POST /api/watch': async (req) => {
    const { pid, on } = await json(req); need(pid);
    db.prepare(on ? 'INSERT OR IGNORE INTO watch VALUES (?)' : 'DELETE FROM watch WHERE pid=?').run(pid); if (on) col.fillHistory(); return { ok: true };
  },
  'GET /api/watch': () => ({ cards: db.prepare('SELECT pid FROM watch').all().map((w) => cat.product(w.pid)).filter(Boolean) }),
  'POST /api/holdings': async (req) => { const b = await json(req); need(b.pid); const id = col.add({ pid: Number(b.pid), ...fields(b) }); col.fillHistory(); return { id }; },
  'PATCH /api/holdings': async (req, q) => { if (!col.edit(Number(q.get('id')), fields(await json(req)))) throw new Bad('Not in your collection', 404); return { ok: true }; },
  'POST /api/take': async (req) => {
    const b = await json(req), ids = [].concat(b.ids).slice(0, 5000).map(Number), kind = b.kind === 'sold' ? 'sold' : 'removed';
    const price = kind === 'sold' ? money(b.price, 'Sale price') : null; if (kind === 'sold' && price == null) throw new Bad('Enter what it sold for.');
    return { done: ids.filter((id) => col.take(id, { kind, qty: b.qty == null ? undefined : count(b.qty), price })).length };
  },
  'POST /api/bulk': async (req) => { const b = await json(req); if (!CONDITIONS.includes(b.condition)) throw new Bad('Pick a condition.'); const u = db.prepare('UPDATE holdings SET condition=? WHERE id=?'); return { done: [].concat(b.ids).slice(0, 5000).reduce((n, id) => n + Number(u.run(b.condition, Number(id)).changes), 0) }; },
  'GET /api/log': () => ({ log: db.prepare('SELECT * FROM log ORDER BY id DESC LIMIT 300').all() }),
  'POST /api/import': async (req) => { const text = (await body(req, 2e7)).toString('utf8'); try { await transfer.importCSV(text); } catch (e) { throw new Bad(e.message); } return { ok: true }; },
  'POST /api/scan': async (req, q) => { const img = await body(req, 25e6), { scan } = await import('./scan.js'); if (!cat.syncedCats().length) throw new Bad('Download a card game first, on the Search page.'); return photo(scan(img, q.get('cat') ? Number(q.get('cat')) : null)); },
  'POST /api/condition': async (req, q) => { const img = await body(req, 25e6), ref = await picture(need(q.get('pid'))); return photo(vision('condition', img, ref)); },
  'POST /api/foil': async (req, q) => { // two photos: a 4-byte length, the first photo, then the second
    const b = await body(req, 5e7), n = b.length > 4 ? b.readUInt32BE(0) : 0; if (!n || n + 4 >= b.length) throw new Bad('Two photos are needed.');
    return photo(vision('foil', [b.subarray(4, 4 + n), b.subarray(4 + n)], await picture(need(q.get('pid')))));
  },
  'GET /api/sets': () => ({ sets: sets.sets() }),
  'GET /api/set': (_, q) => sets.one(Number(q.get('cat')), Number(q.get('grp'))) ?? (() => { throw new Bad('Set not found', 404); })(),
  'GET /api/time': (_, q) => { const d = q.get('day') ?? ''; if (!/^\d{4}-\d\d-\d\d$/.test(d)) throw new Bad('Pick a day.'); return fun.timeAt(d); },
  'GET /api/badges': () => fun.badges(),
  'GET /api/packs': () => packs.list(),
  'POST /api/packs': async (req) => {
    const b = await json(req), name = String(b.name ?? '').trim().slice(0, 120), cost = money(b.cost, 'Cost'), pulls = [].concat(b.pulls ?? []).slice(0, 400).map((p) => ({ pid: need(p.pid).pid, sub: String(p.sub).slice(0, 60) }));
    if (!name) throw new Bad('What did you open?'); if (cost == null) throw new Bad('Enter what it cost.');
    const id = packs.open({ day: col.today(), name, pid: b.pid ? need(b.pid).pid : null, cost, pulls });
    if (b.keep) { for (const p of pulls) col.add({ ...p }); col.fillHistory(); } return { id };
  },
  'DELETE /api/packs': (_, q) => ({ done: packs.remove(Number(q.get('id'))) }),
  'GET /api/backups': () => ({ backups: backup.list() }),
  'POST /api/restore': async (req, q) => { let text; try { text = q.get('name') ? backup.read(q.get('name')) : (await body(req, 5e7)).toString('utf8'); const cards = backup.restore(text); col.fillHistory(); return { cards }; } catch (e) { throw new Bad(e.message, e.status); } },
  'GET /api/alerts': () => alerts.list(),
  'POST /api/seen': () => { alerts.seen(); return { ok: true }; },
  'POST /api/targets': async (req) => {
    const b = await json(req), card = need(b.pid), sub = String(b.sub), price = money(b.price, 'Target price');
    if (!price) throw new Bad('Enter a target price.'); const m = card.subs.find((s) => s.sub === sub); if (!m) throw new Bad('That finish has no price to track.');
    // Above today's price means "tell me when it climbs there"; below means "when it falls there".
    if (price === m.now) throw new Bad('That is today’s price. Pick a higher or lower one.');
    const dir = price > m.now ? 'above' : 'below';
    db.prepare('INSERT INTO targets (pid, sub, dir, price) VALUES (?,?,?,?)').run(card.pid, sub, dir, price); return { dir };
  },
  'DELETE /api/targets': (_, q) => { db.prepare('DELETE FROM targets WHERE id=?').run(Number(q.get('id'))); return { ok: true }; },
  'GET /api/phone': (req) => ({ local: auth.isLocal(req), passcode: auth.hasPasscode(), ...phone.status() }),
  'POST /api/phone': async (req) => {
    if (!auth.isLocal(req)) throw new Bad('Change this on the computer running CardVault.', 403);
    const b = await json(req), code = String(b.passcode ?? '');
    if (code) { if (code.length < 6 || code.length > 200) throw new Bad('Use at least 6 characters.'); auth.setPasscode(code); }
    if (b.on && !auth.hasPasscode()) throw new Bad('Choose a passcode first.');
    await phone.turn(!!b.on, createApp); return { local: true, passcode: auth.hasPasscode(), ...phone.status() };
  },
  'GET /api/sources': () => [{ label: 'TCGCSV', covers: 'TCGplayer market prices for every card game, updated daily, with history back to February 2024', on: true },
    { label: 'SportsCardsPro', covers: 'Sports cards, raw and graded', on: sports.configured(), needs: 'SPORTSCARDSPRO_TOKEN' }, { label: 'eBay sold listings', covers: 'Real sales from the last 90 days, and slab prices', on: ebay.configured(), needs: 'EBAY_CLIENT_ID and EBAY_CLIENT_SECRET' }],
};
export function createApp() {
  return createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    try {
      // Browsers always send Origin on cross-site writes; refuse those.
      if (req.method !== 'GET' && req.headers.origin && URL.parse(req.headers.origin)?.host !== req.headers.host) throw new Bad('Cross-site request refused', 403);
      if (url.pathname === '/api/login' && req.method === 'POST') {
        const got = auth.login((await json(req)).passcode ?? '', req.socket.remoteAddress);
        if (got === 'wait') throw new Bad('Too many tries. Wait 15 minutes.', 429); if (!got) throw new Bad('Wrong passcode.', 401);
        return res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': got }).end('{"ok":true}');
      }
      if (/^\/(api\/|img)/.test(url.pathname) && !auth.isLocal(req) && !auth.signedIn(req)) throw new Bad('Passcode needed', 401);
      if (url.pathname === '/img') return await image(res, url.searchParams.get('u') ?? '');
      if (url.pathname === '/api/export.csv') return res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="cardvault-${col.today()}.csv"` }).end(transfer.exportCSV());
      if (url.pathname === '/api/backup.json') return res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="cardvault-${col.today()}.json"` }).end(backup.snapshot());
      const route = routes[`${req.method} ${url.pathname}`];
      if (route) { const out = await route(req, url.searchParams); return res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(out)); }
      const file = normalize(join(PUBLIC, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname)));
      const data = file.startsWith(PUBLIC + sep) ? await readFile(file).catch(() => null) : null;
      if (!data) throw new Bad('Not found', 404);
      res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache', 'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'" }).end(data);
    } catch (e) {
      if (!(e instanceof Bad)) console.error(req.method, url.pathname, e.message);
      if (!res.headersSent) res.writeHead(e instanceof Bad ? e.status : 502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: e.message }));
    }
  });
}
