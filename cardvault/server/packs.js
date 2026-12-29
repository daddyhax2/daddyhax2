// Packs and boxes you opened: what they cost, and what came out.
import { db, tx } from './db.js';
import { product } from './catalog.js';
db.exec(`CREATE TABLE IF NOT EXISTS packs (id INTEGER PRIMARY KEY, day TEXT NOT NULL, name TEXT NOT NULL, pid INTEGER, cost REAL NOT NULL);
CREATE TABLE IF NOT EXISTS pulls (id INTEGER PRIMARY KEY, pack INTEGER NOT NULL, pid INTEGER NOT NULL, sub TEXT NOT NULL, price REAL);`);
export function open({ day, name, pid = null, cost, pulls }) {
  return tx(() => {
    const id = Number(db.prepare('INSERT INTO packs (day, name, pid, cost) VALUES (?,?,?,?)').run(day, name, pid, cost).lastInsertRowid);
    const put = db.prepare('INSERT INTO pulls (pack, pid, sub, price) VALUES (?,?,?,(SELECT now FROM market WHERE pid=? AND sub=?))');
    for (const p of pulls) put.run(id, p.pid, p.sub, p.pid, p.sub); return id;
  });
}
export const remove = (id) => tx(() => { db.prepare('DELETE FROM pulls WHERE pack=?').run(id); return db.prepare('DELETE FROM packs WHERE id=?').run(id).changes; });
export function list() {
  const pulls = Map.groupBy(db.prepare('SELECT l.*, m.now FROM pulls l LEFT JOIN market m ON m.pid = l.pid AND m.sub = l.sub ORDER BY m.now DESC').all(), (p) => p.pack);
  const packs = db.prepare('SELECT * FROM packs ORDER BY day DESC, id DESC').all().map((p) => { const l = pulls.get(p.id) ?? []; return { ...p, value: l.reduce((s, x) => s + (x.now ?? x.price ?? 0), 0), pulls: l.map((x) => ({ sub: x.sub, was: x.price, now: x.now, card: product(x.pid) })).filter((x) => x.card) }; });
  const sum = (f) => packs.reduce((s, p) => s + f(p), 0);
  return { packs, spent: sum((p) => p.cost), value: sum((p) => p.value), wins: packs.filter((p) => p.value > p.cost).length };
}
