import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
process.env.DATA_DIR = mkdtempSync(join(tmpdir(), 'cardvault-'));
const { db, setMeta } = await import('../server/db.js');
const cat = await import('../server/catalog.js');
const col = await import('../server/collection.js');
const tr = await import('../server/transfer.js');
const ebay = await import('../server/sources/ebay.js');
const sports = await import('../server/sources/sports.js');
const { parse: parseDay, schedule } = await import('../server/archive.js');
const { parse, rank } = await import('../server/scan.js');
const { buildIndex, match } = await import('../server/names.js');
const { createApp } = await import('../server/app.js');

setMeta('games', JSON.stringify({ at: Date.now(), list: [{ id: 3, name: 'Pokemon' }] })); setMeta('synced:3', Date.now()); setMeta('marketDay', '2026-01-02');
const put = (pid, name, set, number, prices) => {
  db.prepare('INSERT INTO products VALUES (?,?,?,?,?,?,?,?,?,?,?,?)').run(...cat.toRow({ productId: pid, categoryId: 3, groupId: 1, name, extendedData: number ? [{ name: 'Number', value: number }] : [] }, set));
  for (const [sub, now, d1] of prices) { db.prepare('INSERT INTO market VALUES (?,?,?,?,?,?,?)').run(pid, sub, now, now, d1, null, null); for (const [d, p] of [['2026-01-01', d1], ['2026-01-02', now]]) db.prepare('INSERT INTO prices VALUES (?,?,?,?)').run(pid, sub, d, p); }
};
put(1, 'Charizard', 'Base Set', '004/102', [['Holofoil', 12, 10]]);
put(2, 'Charizard', 'Base Set (Shadowless)', '004/102', [['1st Edition Holofoil', 100, 100]]);
put(3, 'Dugtrio', 'Base Set (Shadowless)', '019/102', [['1st Edition', 121, 121], ['Unlimited', 30, 30]]);
put(4, 'Dugtrio', 'Base Set', '019/102', [['Normal', 5, 5]]);
put(5, 'Snorlax GX - SM05', 'SM Promos', 'SM05', [['Holofoil', 34, 34]]);
put(6, 'Snorlax GX - SM05', 'Jumbo Cards', 'SM05', [['Holofoil', 9, 9]]);
put(7, 'Booster Box', 'Base Set', '', [['Normal', 900, 900]]);

test('value, change and gain; slabs are never priced as raw cards', () => {
  col.add({ pid: 1, sub: 'Holofoil', qty: 2, paid: 5 });
  col.add({ pid: 1, sub: 'Holofoil', grade: 'PSA 10', qty: 1 });
  const o = col.overview();
  assert.equal(o.value, 24); assert.equal(o.d1, 4); assert.equal(o.gain, 14); assert.equal(o.unpriced, 1); assert.equal(o.graded, 1);
  assert.deepEqual(o.history.map((h) => h.value), [20, 24]);
});
test('same card stacks; removing part keeps the rest; sales record profit', () => {
  const id = col.add({ pid: 1, sub: 'Holofoil', qty: 1, paid: 5 });
  assert.equal(col.holding(id).qty, 3);
  col.take(id, { kind: 'sold', qty: 1, price: 11 });
  assert.equal(col.holding(id).qty, 2); assert.equal(col.overview().sold.profit, 6);
});
test('search by name, number and sealed', () => {
  assert.deepEqual(cat.searchLocal('charizard 4/102').map((c) => c.pid).sort(), [1, 2]);
  assert.equal(cat.searchLocal('booster')[0].sealed, true);
  assert.equal(cat.searchLocal("x' OR 1=1 --").length, 0);
  assert.equal(cat.baseName('Charizard ex - 199/165'), 'Charizard ex'); assert.equal(cat.baseName('Monkey.D.Luffy (119) (SP)'), 'Monkey.D.Luffy');
});
test('Collectr rows find the right printing, and doubtful rows are reported', () => {
  const f = (name, set, number, sub) => tr.findProduct({ name, set, number, sub }, [3])?.pid ?? null;
  assert.equal(f('Dugtrio', 'Base Set (1st Edition & Shadowless)', '19', '1st Edition'), 3);
  assert.equal(f('Snorlax GX', 'Sun & Moon Promo', 'SM05', 'Holofoil'), 5);
  assert.equal(f('Charizard', 'Base Set', '4/102', 'Holofoil'), 1);
  assert.equal(f('Fakemon', 'Nope', '1/1'), null);
  const [r] = tr.readRows('Product Name,Card Number,Quantity\n"Mr. ""Mime"", x",6/64,2\n');
  assert.equal(r.name, 'Mr. "Mime", x'); assert.equal(r.qty, '2');
});
test('price archive parsing and schedule', () => {
  assert.equal(parseDay('{"success": true, "results": [{"productId":1,"subTypeName":"Normal","marketPrice":2}]}{"success": true, "results": [{"productId":2,"subTypeName":"Normal","marketPrice":null}]}').length, 1);
  const s = schedule('2026-12-24'); assert.equal(new Set(s).size, s.length); assert.ok(s.every((d) => d > '2024-02-08'));
});
test('ebay median separates raw from graded and drops junk', () => {
  const s = (title, price) => ({ title, price, currency: 'USD', date: '2026-01-01' });
  const items = [s('Charizard 4/102', 200), s('Charizard 4/102 NM', 220), s('Charizard', 5000), s('Charizard PSA 10', 9000), s('Charizard PSA 1', 90), s('Charizard proxy', 2)];
  assert.equal(ebay.summarize(items, 'Holofoil').median, 220);
  assert.deepEqual(ebay.summarize(items, 'PSA 1').sales.map((x) => x.price), [90]);
});
test('sports prices arrive in pennies', () => {
  const s = sports.normalize({ id: '9', 'product-name': 'Michael Jordan #57', 'console-name': '1986 Fleer', 'manual-only-price': 18000000 });
  assert.equal(s.number, '57'); assert.deepEqual(s.prices, [{ sub: 'PSA 10', price: 180000 }]);
});
test('scan: number parsing, noisy names, ranking', () => {
  assert.equal(parse('© 1999 Nintendo 4|102 *').number, '4/102'); assert.equal(parse('LOB-0O5').code, 'LOB-005'); assert.equal(parse('Illus. X  XY192 *').code, 'XY192');
  const ix = buildIndex(['Umbreon ex', 'Umbreon', 'Unown', 'Dark Magician']);
  assert.match(match(ix, ['STAGE1 Urnbreonex. HP'])[0].name, /^Umbreon/); assert.equal(match(ix, ['qqq zzz']).length, 0);
  const cards = [{ pid: 1, base: 'Charizard', nkey: '6/165' }, { pid: 2, base: 'Charizard', nkey: '4/102' }], names = [{ name: 'Charizard', score: 1 }];
  assert.equal(rank(cards, { names, number: '4/102' })[0].card.pid, 2);
  assert.equal(rank(cards, { names }, new Map([[1, 0.9], [2, 0.2]]))[0].card.pid, 1);
});
test('http: validation, image allowlist, path traversal, cross-site', async (t) => {
  const srv = createApp().listen(0, '127.0.0.1'); t.after(() => srv.close()); await new Promise((r) => srv.once('listening', r));
  const u = `http://127.0.0.1:${srv.address().port}`, st = async (p, o) => (await fetch(u + p, o)).status;
  assert.equal(await st('/api/overview'), 200); assert.equal(await st('/api/export.csv'), 200);
  assert.equal(await st('/img?u=http://169.254.169.254/'), 403); assert.equal(await st('/..%2fpackage.json'), 404);
  assert.equal(await st('/api/holdings?id=1', { method: 'PATCH', body: '{"qty":0}' }), 400);
  assert.equal(await st('/api/take', { method: 'POST', body: '{"ids":[1]}', headers: { origin: 'https://evil.test' } }), 403);
  assert.equal(await st('/api/scan', { method: 'POST', body: 'nope' }), 400);
});

const alerts = await import('../server/alerts.js'), auth = await import('../server/auth.js'), sets = await import('../server/sets.js');
test('sets: versions share a slot, secret cards are separate, cost uses the cheapest version', () => {
  const add = (pid, n, price) => { db.prepare('INSERT INTO products VALUES (?,?,?,?,?,?,?,?,?,?,?,?)').run(...cat.toRow({ productId: pid, categoryId: 3, groupId: 50, name: `C${n}`, extendedData: [{ name: 'Number', value: n }] }, 'Tiny')); if (price) db.prepare('INSERT INTO market VALUES (?,?,?,?,?,?,?)').run(pid, 'Normal', price, price, price, null, null); };
  for (let i = 1; i <= 12; i++) add(1000 + i, `${String(i).padStart(3, '0')}/012`, i === 12 ? null : 2);
  add(1100, '002/012', 1); add(1101, '015/012', 500);
  col.add({ pid: 1001, sub: 'Normal' });
  const s = sets.sets().find((x) => x.grp === 50);
  assert.deepEqual(s.main, { total: 12, owned: 1, cost: 19, unpriced: 1 }); assert.equal(s.all.cost, 519); assert.equal(s.all.total, 13);
});
test('alerts: targets fire once, big moves count, thin prices are skipped', () => {
  db.prepare("INSERT INTO targets (pid, sub, dir, price) VALUES (4,'Normal','above',4.5), (4,'Normal','below',2)").run();
  const kinds = alerts.check().map((e) => `${e.pid}:${e.kind}`);
  assert.ok(kinds.includes('4:above')); assert.ok(!kinds.includes('4:below')); assert.ok(kinds.includes('1:spike'));
  assert.equal(alerts.check().length, 0);
  db.prepare("UPDATE market SET low = 1 WHERE pid = 1").run(); setMeta('marketDay', '2026-01-03');
  assert.ok(!alerts.check().some((e) => e.pid === 1));
});
test('other devices need the passcode', async (t) => {
  const http = await import('node:http');
  const srv = createApp().listen(0, '127.0.0.1'); t.after(() => srv.close()); await new Promise((r) => srv.once('listening', r));
  // A Host other than localhost is treated as another device.
  const go = (path, { method = 'GET', body, headers = {} } = {}) => new Promise((ok, no) => { const q = http.request({ port: srv.address().port, host: '127.0.0.1', path, method, headers: { host: '192.168.1.5:4321', ...headers } }, (r) => { r.resume(); r.on('end', () => ok(r)); }); q.on('error', no); q.end(body); });
  const code = async (...a) => (await go(...a)).statusCode;
  for (const p of ['/api/overview', '/api/export.csv', '/img?u=x', '/api//overview', '/api/phone']) assert.equal(await code(p), 401, p);
  assert.equal(await code('/'), 200);
  assert.equal(await code('/api/login', { method: 'POST', body: '{"passcode":""}' }), 401);
  auth.setPasscode('hunter22');
  assert.equal(await code('/api/login', { method: 'POST', body: '{"passcode":"nope"}' }), 401);
  const r = await go('/api/login', { method: 'POST', body: '{"passcode":"hunter22"}' }), cookie = r.headers['set-cookie'][0]; assert.match(cookie, /HttpOnly; SameSite=Strict/);
  const headers = { cookie: cookie.split(';')[0] };
  assert.equal(await code('/api/overview', { headers }), 200);
  assert.equal(await code('/api/phone', { method: 'POST', body: '{"on":false}', headers }), 403);
  auth.setPasscode('another1'); assert.equal(await code('/api/overview', { headers }), 401);
  for (let i = 0; i < 8; i++) await code('/api/login', { method: 'POST', body: '{"passcode":"x"}' });
  assert.equal(await code('/api/login', { method: 'POST', body: '{"passcode":"another1"}' }), 429);
  assert.equal(await code('/api/overview', { headers: { host: 'localhost', 'x-forwarded-for': '8.8.8.8' } }), 401);
});

const { plan } = await import('../public/plan.js'), backup = await import('../server/backup.js'), packs = await import('../server/packs.js'), fun = await import('../server/fun.js');
test('sell planner: reaches the goal, skips favorites, keeps one of each when selling spares', () => {
  const it = (id, price, x = {}) => ({ id, price, qty: 1, high: { price }, ...x }), o = { fee: 10, order: 0 };
  const few = plan([it(1, 100), it(2, 60), it(3, 20), it(4, 500, { watched: true })], 100, o);
  assert.deepEqual(few.picks.map((p) => p.item.id), [1, 3]); assert.ok(few.reached);
  assert.deepEqual(plan([it(1, 100, { high: { price: 200 } }), it(2, 60)], 50, { ...o, mode: 'time' }).picks.map((p) => p.item.id), [2]);
  const spare = plan([it(1, 100, { qty: 3 }), it(2, 60)], 1000, { ...o, mode: 'spare' }); assert.equal(spare.picks.length, 2); assert.equal(spare.reached, false);
});
test('packs count what the pulls are worth', () => {
  packs.open({ day: '2026-01-02', name: 'Box', cost: 20, pulls: [{ pid: 1, sub: 'Holofoil' }, { pid: 4, sub: 'Normal' }] });
  const l = packs.list(); assert.equal(l.value, 17); assert.equal(l.wins, 0); assert.equal(l.packs[0].pulls.length, 2);
});
test('time machine uses that day’s prices', () => {
  const a = fun.timeAt('2026-01-01'), b = fun.timeAt('2026-01-02'); assert.ok(a.value < b.value); assert.equal(b.value, b.now); assert.equal(a.up[0].card.pid, 1);
});
test('backup and restore bring everything back, and bad files change nothing', () => {
  const file = backup.snapshot(), before = col.overview().value, n = db.prepare('SELECT COUNT(*) n FROM holdings').get().n;
  for (const bad of ['nope', '{}', JSON.stringify({ ...JSON.parse(file), holdings: [{ id: 1, pid: 999999, sub: 'x', qty: 1, added: 'x' }] })]) assert.throws(() => backup.restore(bad));
  assert.equal(db.prepare('SELECT COUNT(*) n FROM holdings').get().n, n);
  db.exec('DELETE FROM holdings; DELETE FROM packs; DELETE FROM products WHERE pid=1');
  backup.restore(file); assert.equal(col.overview().value, before); assert.equal(packs.list().packs.length, 1);
  assert.throws(() => backup.read('../collection.db'));
  backup.daily(); assert.ok(backup.list().length >= 1);
});
test('badges stay earned', () => {
  const a = fun.badges(); assert.ok(a.fresh.includes('slab1')); assert.equal(fun.badges().fresh.length, 0);
});

test('grading sums: break-even chance matches the expected value', async () => {
  const { gradeMath } = await import('../public/grade.js'), base = { raw: 100, ten: 400, nine: 90, cost: 30, fee: 10, order: 0 };
  const g = gradeMath({ ...base, chance: 50 }); assert.equal(g.now, 90); assert.equal(g.win, 330); assert.equal(g.miss, 51); assert.ok(Math.abs(g.gain - 100.5) < 1e-9);
  assert.ok(Math.abs(gradeMath({ ...base, chance: g.need * 100 }).gain) < 1e-9);
  assert.equal(gradeMath({ ...base, ten: 105, chance: 100 }).need, null);
});
