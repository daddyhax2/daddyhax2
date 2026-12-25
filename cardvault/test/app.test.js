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
