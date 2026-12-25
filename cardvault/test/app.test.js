import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
process.env.DATA_DIR = mkdtempSync(join(tmpdir(), 'cardvault-'));
const col = await import('../server/collection.js');
const ebay = await import('../server/sources/ebay.js');
const pokemon = await import('../server/sources/pokemon.js');
const sports = await import('../server/sources/sports.js');
const yugioh = await import('../server/sources/yugioh.js');
const { parse, rank } = await import('../server/scan.js');
const { buildIndex, match } = await import('../server/names.js');
const { createApp } = await import('../server/app.js');
const { db } = await import('../server/db.js');

const card = (id, market, extra = []) => ({ id, game: 'T', name: id, set: '', number: '', prices: [{ source: 'TCGplayer', variant: 'Normal', currency: 'USD', market }, ...extra] });

test('value and daily change follow snapshots; euros are never added in', () => {
  col.addHolding({ card: card('t:a', 12, [{ source: 'Cardmarket', variant: 'Normal', currency: 'EUR', market: 999 }]), variant: 'Normal', qty: 2, paid: 5 });
  db.exec("UPDATE holdings SET added='2020-01-01'");
  col.saveSnapshot(card('t:a', 10), '2020-01-01');
  db.prepare('UPDATE cards SET refreshed=?').run(col.today());
  const o = col.overview();
  assert.equal(o.value, 24); assert.equal(o.dayChange, 4); assert.equal(o.gain, 14);
  assert.deepEqual(o.history.map((h) => h.value), [20, 24]);
});
test('a new card adds value but is not counted as a market gain', () => {
  col.addHolding({ card: card('t:b', 100), variant: 'Normal', qty: 1, paid: null });
  const o = col.overview();
  assert.equal(o.value, 124); assert.equal(o.dayChange, 4); assert.equal(o.history[0].value, 20);
});
test('failed refresh keeps the last price', async () => {
  await col.refreshAll({ force: true }); // "t" is not a real source, so both fail
  assert.equal(col.refreshState.failed, 2);
  const o = col.overview();
  assert.equal(o.value, 124); assert.ok(o.items[0].error);
});
test('ebay median separates raw from graded and drops junk', () => {
  const s = (title, price) => ({ title, price, currency: 'USD', date: '2026-01-01' });
  const items = [s('Charizard 4/102', 200), s('Charizard 4/102 NM', 220), s('Charizard', 5000), s('Charizard PSA 10', 9000), s('Charizard PSA 1', 90), s('Charizard proxy', 2)];
  assert.equal(ebay.summarize(items, 'Holofoil').median, 220);
  assert.deepEqual(ebay.summarize(items, 'PSA 10').sales.map((x) => x.price), [9000]);
  assert.deepEqual(ebay.summarize(items, 'PSA 1').sales.map((x) => x.price), [90]);
});
test('source formats', () => {
  const tp = { unit: 'USD', holofoil: { productId: 1, marketPrice: 1000 }, 'reverse-holofoil': { productId: 1, marketPrice: null }, '1st-edition-holofoil': { productId: 1, marketPrice: 2000 } };
  const p = pokemon.normalize({ id: 'x-1', localId: '4', name: 'A', set: { name: 'S', cardCount: { official: 102 } }, pricing: { tcgplayer: tp },
    variants_detailed: [{ type: 'holo', subtype: 'unlimited', pricing: { tcgplayer: tp } }, { type: 'holo', subtype: 'shadowless', stamp: ['1st-edition'], pricing: { tcgplayer: null } }] });
  assert.equal(p.number, '4/102'); assert.deepEqual(p.prices.map((x) => x.variant), ['Holofoil', '1st Edition Holofoil']);
  assert.deepEqual(p.unpriced, ['Holofoil (1st Edition Shadowless)']);
  const s = sports.normalize({ id: '9', 'product-name': 'Michael Jordan #57', 'console-name': 'Basketball Cards 1986 Fleer', 'loose-price': 250000, 'manual-only-price': 18000000 });
  assert.equal(s.number, '57'); assert.equal(s.prices.find((x) => x.variant === 'PSA 10').market, 180000);
  assert.equal(yugioh.normalize({ id: 1, name: 'D', card_sets: [{ set_code: 'LOB-005', set_rarity: 'Ultra Rare', set_price: '30.5' }, { set_code: 'SDY-006', set_rarity: 'Common', set_price: '0' }] })[1].prices.length, 0);
});
test('scan: number parsing, noisy names, ranking', () => {
  assert.equal(parse('© 1999 Nintendo 4|102 *').number, '4/102');
  assert.equal(parse('LOB-0O5').code, 'LOB-005');
  const ix = buildIndex(['Umbreon ex', 'Umbreon', 'Unown', 'Pokémon Center', 'Dark Magician']);
  assert.match(match(ix, ['STAGE1 Urnbreonex. HP'])[0].name, /^Umbreon/);
  assert.equal(match(ix, ['xx DARK MAGIClAN tab'])[0].name, 'Dark Magician');
  assert.equal(match(ix, ['qqq zzz']).length, 0);
  const cards = [{ id: '1', name: 'Charizard', number: '6/165' }, { id: '2', name: 'Charizard', number: '4/102' }], names = [{ name: 'Charizard', score: 1 }];
  assert.equal(rank(cards, { names, number: '4/102' })[0].card.id, '2');
  assert.equal(rank(cards, { names }, new Map([['1', 0.9], ['2', 0.2]]))[0].card.id, '1');
});
test('http: validation, image allowlist, path traversal, cross-site', async (t) => {
  const srv = createApp().listen(0, '127.0.0.1'); t.after(() => srv.close());
  await new Promise((r) => srv.once('listening', r));
  const u = `http://127.0.0.1:${srv.address().port}`, st = async (p, o) => (await fetch(u + p, o)).status;
  assert.equal(await st('/api/collection'), 200);
  assert.equal(await st('/img?u=http://169.254.169.254/'), 403);
  assert.equal(await st('/..%2fpackage.json'), 404);
  assert.equal(await st('/api/holdings?id=1', { method: 'PATCH', body: '{"qty":0}' }), 400);
  assert.equal(await st('/api/holdings?id=1', { method: 'DELETE', headers: { origin: 'https://evil.test' } }), 403);
  assert.equal(await st('/api/scan', { method: 'POST', body: 'nope' }), 400);
});
