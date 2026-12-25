// Every product in every card game, stored locally so search is instant.
import { db, getMeta, setMeta, tx } from './db.js';
import { getJSON } from './http.js';
import { latestDay, readDay, shift } from './archive.js';
const API = 'https://tcgcsv.com/tcgplayer';
export const SPORTS = 0;
// TCGplayer also sells things that aren't cards.
const NOT_CARDS = /supplies|organizers|sleeves|deck boxes|tins|counters|playmats|pages|albums|storage|bundles|books|comics|funko|boardgames|bulk|^tcgplayer$|miniatures|axis & allies|heroclix|monsterpocalypse|dice masters|citadel|warhammer (?!age of sigmar champions)|^my little pony$/i;
const FEATURED = ['Pokemon', 'Magic', 'YuGiOh', 'One Piece', 'Disney Lorcana', 'Flesh and Blood', 'Riftbound', 'Dragon Ball Super: Fusion', 'Digimon', 'Gundam', 'Star Wars: Unlimited', 'Pokemon Japan', 'Union Arena', 'Weiss', 'Cardfight', 'Final Fantasy'];
const order = (n) => { const i = FEATURED.findIndex((f) => n === f || (f !== 'Pokemon' && n.startsWith(f))); return i < 0 ? 99 : i; };

export async function games() {
  let saved = JSON.parse(getMeta('games') ?? 'null');
  if (!saved || Date.now() - saved.at > 7 * 864e5) {
    try {
      const list = (await getJSON(`${API}/categories`)).results.map((c) => ({ id: c.categoryId, name: c.displayName || c.name })).filter((c) => !NOT_CARDS.test(c.name))
        .sort((a, b) => order(a.name) - order(b.name) || a.name.localeCompare(b.name)).map((c) => (c.name === 'YuGiOh' ? { ...c, name: 'Yu-Gi-Oh!' } : c));
      setMeta('games', JSON.stringify(saved = { at: Date.now(), list }));
    } catch (e) { if (!saved) throw e; }
  }
  return [...saved.list, { id: SPORTS, name: 'Sports cards' }];
}
export const gameName = (cat) => (cat === SPORTS ? 'Sports cards' : JSON.parse(getMeta('games') ?? '{"list":[]}').list.find((g) => g.id === cat)?.name ?? 'Cards');
export const syncedCats = () => db.prepare("SELECT key FROM meta WHERE key LIKE 'synced:%'").all().map((r) => Number(r.key.slice(7)));

export const bare = (n) => String(n ?? '').toUpperCase().replace(/\s/g, '').split('/').map((p) => p.replace(/^0+(?=\d)/, '')).join('/');
// "Charizard ex - 199/165" and "Luffy (119) (SP)" -> the name printed on the card
export const baseName = (n) => n.replace(/\s*\(.*$/, '').replace(/\s+-\s+[A-Z]{0,5}\d+[A-Za-z]?(\/\S+)?$/, '').trim() || n;
export const plain = (s) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
export function toRow(p, set) {
  const ext = Object.fromEntries((p.extendedData ?? []).map((e) => [e.name, e.value]));
  const number = ext.Number ?? '', base = baseName(p.name);
  return [p.productId, p.categoryId, p.groupId, p.name, base, set, number, bare(number), ext.Rarity ?? '', p.imageUrl ?? '', p.url ?? '', plain(`${p.name} ${number} ${bare(number)} ${set}`)];
}
const PUT = 'INSERT OR REPLACE INTO products VALUES (?,?,?,?,?,?,?,?,?,?,?,?)';

export const jobs = new Map(); // cat -> { running, done, total, error }
const promises = new Map();
export function syncGame(cat) {
  if (jobs.get(cat)?.running) return promises.get(cat);
  const job = { running: true, done: 0, total: 0, error: null };
  jobs.set(cat, job);
  const run = (async () => {
    const groups = (await getJSON(`${API}/${cat}/groups`)).results;
    job.total = groups.length + 4; // + four days of prices
    const put = db.prepare(PUT), queue = [...groups];
    await Promise.all([1, 2, 3, 4].map(async () => {
      for (let g; (g = queue.shift());) {
        const { results } = await getJSON(`${API}/${cat}/${g.groupId}/products`, { retries: 3 });
        tx(() => { for (const p of results) put.run(...toRow(p, g.name)); });
        job.done++;
      }
    }));
    await updateMarket([cat], () => job.done++);
    setMeta(`synced:${cat}`, Date.now());
  })().catch((e) => { job.error = e.message; throw e; }).finally(() => { job.running = false; });
  promises.set(cat, run); run.catch(() => {});
  return run;
}
export async function updateMarket(cats, tick = () => {}) {
  const latest = await latestDay(), targets = cats.filter((c) => c !== SPORTS).map(String);
  if (!targets.length) return latest;
  const maps = [];
  for (const back of [0, 1, 7, 30]) { maps.push(new Map(((await readDay(shift(latest, -back), targets)) ?? []).map((r) => [`${r.pid}|${r.sub}`, r]))); tick(); }
  const put = db.prepare('INSERT OR REPLACE INTO market VALUES (?,?,?,?,?,?,?)');
  tx(() => { for (const [k, r] of maps[0]) put.run(r.pid, r.sub, r.price, r.low, ...maps.slice(1).map((m) => m.get(k)?.price ?? null)); });
  setMeta('marketDay', latest);
  return latest;
}

export function saveSports(c) { // { id, name, set, number, prices: [{ sub, price }] }
  const pid = -Number(c.id);
  db.prepare(PUT).run(pid, SPORTS, 0, c.name, c.name, c.set, c.number, bare(c.number), '', '', '', plain(`${c.name} ${c.number} ${c.set}`));
  const old = db.prepare('SELECT now FROM market WHERE pid=? AND sub=?'), put = db.prepare('INSERT OR REPLACE INTO market VALUES (?,?,?,?,?,?,?)');
  for (const p of c.prices) put.run(pid, p.sub, p.price, null, old.get(pid, p.sub)?.now ?? null, null, null);
  return pid;
}

const HD = (u) => u.replace('_200w', '_in_1000x1000');
export function describe(p) {
  const subs = db.prepare('SELECT sub, now, low, d1, d7, d30 FROM market WHERE pid=? ORDER BY now').all(p.pid).map((s) => ({ ...s }));
  return { pid: p.pid, cat: p.cat, game: gameName(p.cat), name: p.name, set: p.set_name, number: p.number, rarity: p.rarity, sealed: !p.number && p.cat !== SPORTS,
    image: HD(p.image), thumb: p.image, url: p.url, subs };
}
export const product = (pid) => { const p = db.prepare('SELECT * FROM products WHERE pid=?').get(pid); return p ? describe(p) : null; };

const SORT = { match: '', value: 'price DESC', low: 'price ASC', up: 'move DESC', down: 'move ASC' };
export function searchLocal(text, { cats = syncedCats(), sort = 'match', limit = 60, sealed = null } = {}) {
  const words = plain(text).replace(/[^\p{L}\d/.'’-]+/gu, ' ').split(' ').filter(Boolean).slice(0, 8).map((w) => (/^[a-z]{0,3}\d+(\/\w+)?$/.test(w) ? bare(w).toLowerCase() : w));
  if (!cats.length) return [];
  const where = [`cat IN (${cats.map(Number).join(',')})`, ...words.map(() => "hay LIKE ? ESCAPE '\\'")];
  if (sealed != null) where.push(sealed ? "number = ''" : "number <> ''");
  const q = plain(text).trim();
  return db.prepare(`SELECT p.*, (SELECT MAX(now) FROM market m WHERE m.pid = p.pid) price, (SELECT MAX((now - d1) / d1) FROM market m WHERE m.pid = p.pid AND d1 >= 1) move
    FROM products p WHERE ${where.join(' AND ')}
    ORDER BY ${SORT[sort] ? `${SORT[sort]} NULLS LAST,` : ''} (lower(base) = ?) DESC, (number <> '') DESC, price DESC LIMIT ?`)
    .all(...words.map((w) => `%${w.replace(/[\\%_]/g, '\\$&')}%`), q, limit).map(describe);
}
export function movers({ cats, period = 'd1', dir = 'up', min = 5, limit = 20 }) {
  const col = { d1: 'd1', d7: 'd7', d30: 'd30' }[period] ?? 'd1';
  if (!cats.length) return [];
  // Cards that barely sell can jump wildly on one listing: require a believable lowest price too.
  return db.prepare(`SELECT p.*, m.sub, m.now, m.${col} was FROM market m JOIN products p ON p.pid = m.pid
    WHERE p.cat IN (${cats.map(Number).join(',')}) AND m.now >= ? AND m.${col} >= ? AND m.now <> m.${col} AND m.low BETWEEN m.now * 0.4 AND m.now * 1.6 AND p.number <> ''
      AND m.now ${dir === 'up' ? '>' : '<'} m.${col}
    ORDER BY (m.now - m.${col}) / m.${col} ${dir === 'up' ? 'DESC' : 'ASC'} LIMIT ?`).all(min, min, limit).map((r) => ({ ...describe(r), sub: r.sub, price: r.now, was: r.was }));
}
const arts = new Map();
export function topArt(cat) { // three pricey cards to stand in for a logo
  const k = `${cat}|${getMeta('marketDay')}|${getMeta(`synced:${cat}`)}`;
  if (!arts.has(k)) arts.set(k, db.prepare("SELECT p.image, MAX(m.now) v FROM products p JOIN market m ON m.pid = p.pid WHERE p.cat=? AND p.number <> '' AND p.image <> '' GROUP BY p.pid ORDER BY v DESC LIMIT 3").all(cat).map((r) => r.image));
  return arts.get(k);
}
