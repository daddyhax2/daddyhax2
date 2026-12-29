// Price targets you set, plus moves worth knowing about in cards you own or watch.
import { db, getMeta } from './db.js';
import { product } from './catalog.js';
import { shift } from './archive.js';
db.exec(`CREATE TABLE IF NOT EXISTS targets (id INTEGER PRIMARY KEY, pid INTEGER NOT NULL, sub TEXT NOT NULL, dir TEXT NOT NULL, price REAL NOT NULL, hit TEXT);
CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY, day TEXT NOT NULL, pid INTEGER NOT NULL, sub TEXT NOT NULL, kind TEXT NOT NULL, price REAL NOT NULL, ref REAL, seen INTEGER NOT NULL DEFAULT 0, UNIQUE (pid, sub, kind, day));`);
export const MOVE = 0.1, MIN = 5; // 10% in a day, on cards worth $5 or more
const money = (v) => `$${v.toFixed(2)}`;

export function check() {
  const day = getMeta('marketDay'); if (!day) return [];
  const put = db.prepare('INSERT OR IGNORE INTO events (day, pid, sub, kind, price, ref) VALUES (?,?,?,?,?,?)'), fresh = [];
  const add = (r, kind, ref) => { if (put.run(day, r.pid, r.sub, kind, r.now, ref).changes) fresh.push({ pid: r.pid, sub: r.sub, kind, price: r.now, ref }); };
  for (const t of db.prepare('SELECT t.*, m.now FROM targets t JOIN market m ON m.pid = t.pid AND m.sub = t.sub WHERE t.hit IS NULL AND m.now IS NOT NULL').all())
    if (t.dir === 'above' ? t.now >= t.price : t.now <= t.price) { add(t, t.dir, t.price); db.prepare('UPDATE targets SET hit=? WHERE id=?').run(day, t.id); }
  const range = db.prepare('SELECT MAX(price) hi, MIN(price) lo, COUNT(*) n FROM prices WHERE pid=? AND sub=? AND day >= ? AND day < ?');
  const recent = db.prepare("SELECT 1 FROM events WHERE pid=? AND sub=? AND kind=? AND day > ? LIMIT 1");
  // A price no current listing backs up is usually one odd sale, so it's skipped.
  for (const r of db.prepare(`SELECT m.* FROM market m WHERE m.now >= ? AND (m.low IS NULL OR m.low BETWEEN m.now * 0.4 AND m.now * 1.6)
      AND (EXISTS (SELECT 1 FROM holdings h WHERE h.pid = m.pid AND h.sub = m.sub AND h.grade = '') OR EXISTS (SELECT 1 FROM watch w WHERE w.pid = m.pid))`).all(MIN)) {
    if (r.d1 && Math.abs(r.now - r.d1) / r.d1 >= MOVE) add(r, r.now > r.d1 ? 'spike' : 'drop', r.d1);
    const h = range.get(r.pid, r.sub, shift(day, -92), day); if (h.n < 20 || h.hi < h.lo * 1.1) continue;
    for (const [kind, yes, ref] of [['high', r.now > h.hi, h.hi], ['low', r.now < h.lo, h.lo]]) if (yes && !recent.get(r.pid, r.sub, kind, shift(day, -14))) add(r, kind, ref);
  }
  if (fresh.length) push(fresh).catch((e) => console.error('Phone alert failed:', e.message));
  return fresh;
}
export const say = (e, name) => ({ above: `${name} reached ${money(e.price)}, your target was ${money(e.ref)}`, below: `${name} fell to ${money(e.price)}, your target was ${money(e.ref)}`, spike: `${name} jumped from ${money(e.ref)} to ${money(e.price)}`, drop: `${name} dropped from ${money(e.ref)} to ${money(e.price)}`, high: `${name} is at a 3 month high, ${money(e.price)}`, low: `${name} is at a 3 month low, ${money(e.price)}` })[e.kind];
// Optional: one message a day through an ntfy topic the owner chose.
async function push(list) {
  if (!process.env.NTFY_URL) return;
  const top = [...list].sort((a, b) => (['above', 'below'].includes(b.kind) - ['above', 'below'].includes(a.kind)) || b.price - a.price), lines = top.slice(0, 5).map((e) => say(e, product(e.pid)?.name ?? 'A card'));
  if (top.length > 5) lines.push(`and ${top.length - 5} more in CardVault`);
  const r = await fetch(process.env.NTFY_URL, { method: 'POST', headers: { Title: 'CardVault' }, body: lines.join('\n'), signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`ntfy answered ${r.status}`);
}
export const list = () => ({
  events: db.prepare('SELECT * FROM events ORDER BY day DESC, id DESC LIMIT 100').all().map((e) => ({ ...e, card: product(e.pid), held: !!db.prepare('SELECT 1 FROM holdings WHERE pid=?').get(e.pid) })).filter((e) => e.card),
  targets: db.prepare('SELECT * FROM targets ORDER BY hit IS NOT NULL, id DESC').all().map((t) => ({ ...t, card: product(t.pid) })).filter((t) => t.card), push: !!process.env.NTFY_URL });
export const unseen = () => db.prepare('SELECT COUNT(*) n FROM events WHERE seen=0').get().n;
export const seen = () => db.exec('UPDATE events SET seen=1');
