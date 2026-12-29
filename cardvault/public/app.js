import { $, api, art, chart, countTo, cut, day, el, flow, guard, money, move, pct, pills, plural, post, RANGES, signed, tilt, toast, tone } from './ui.js';
import { openCard, CONDITIONS } from './card.js';
import { backupSection, badgesPage, packsPage, sellPage, timePage, toolStrip } from './play.js';
import { stackPage } from './stack.js';
import { openViewer } from './viewer.js';
import { takePhoto } from './camera.js';
import { alertsPage, badge, lockScreen, phoneSection, setsPage } from './more.js';
const view = $('#view'), saved = JSON.parse(localStorage.cardvault ?? '{}');
const st = { range: 30, hide: false, cat: '', sort: 'value', min: 5, fee: 13.25, order: .4, ...saved, find: '', q: '', shown: 0, results: null, photo: null, trade: [[], []] };
const keep = () => { const { range, hide, cat, sort, min, fee, order } = st; localStorage.cardvault = JSON.stringify({ range, hide, cat, sort, min, fee, order }); };
const secret = (v) => (st.hide ? '••••••' : v);

const thumb = (card) => el('div', { class: 'mini' }, art(card));
const sub = (h) => [h.grade || h.condition, h.sub].filter(Boolean).join(' · ');
const line = (card, { under, price, change, p, onclick }, i = 0) => el('button', { class: 'line', style: `--i:${i}`, onclick }, thumb(card), el('span', { class: 'grow' }, el('b', {}, card.name), el('span', { class: 'soft small' }, under)), el('span', { class: 'end' }, el('b', {}, money(price)), change == null ? null : move(change, p)));
const fan = (list, big) => el('div', { class: `fan ${big ? 'bigfan' : ''}` }, list.slice(0, 3).reverse().map((u, i) => { const m = el('img', { alt: '', loading: 'lazy', src: `/img?u=${encodeURIComponent(u)}`, style: `--n:${i - (Math.min(3, list.length) - 1) / 2}` }); m.onerror = () => m.remove(); return m; }));
const more = (href, t = 'View all') => el('a', { class: 'more', href }, t);
const marketLine = (c, i) => line(c, { under: [c.game, c.set, c.sub, c.number].filter(Boolean).join(' · '), price: c.price, change: c.price - c.was, p: (c.price - c.was) / c.was, onclick: () => openCard(c.pid, { sub: c.sub }) }, i);
const empty = () => el('div', { class: 'empty' }, el('h1', {}, 'Your collection starts here'), el('p', { class: 'soft' }, 'Bring your cards over from Collectr with a CSV export, or scan and search for them one at a time.'), el('button', { class: 'btn hot', onclick: importFile }, 'Import a CSV'), el('a', { class: 'btn', href: '#search' }, 'Search for a card'));

async function home() {
  const c = await api('overview'); if (!c.items.length) return view.replaceChildren(empty());
  const total = el('div', { class: 'total' }, secret(money(c.value))), delta = el('p'), plot = el('div', { class: 'plot' });
  const draw = () => { const p = cut(c.history, st.range), d = p.length > 1 ? p.at(-1).value - p[0].value : null, name = { 1: 'in the last day', 7: 'in the last 7 days', 30: 'in the last 30 days', 91: 'in the last 3 months', 182: 'in the last 6 months' }[st.range] ?? `since ${day(p[0]?.day ?? c.asOf, true)}`;
    delta.replaceChildren(d == null ? '' : el('span', { class: tone(d) }, `${secret(signed(d))} (${pct(d / p[0].value)}) ${name}`)); plot.replaceChildren(chart(p, 'Collection value', { hide: st.hide })); };
  const best = [...c.items].filter((i) => i.price != null).sort((a, b) => b.price - a.price).slice(0, 4);
  const trend = el('div', { class: 'lines' });
  view.replaceChildren(el('section', { class: 'hero' }, el('div', {}, el('p', { class: 'soft' }, 'Your cards are worth'), el('div', { class: 'row' }, total, el('button', { class: 'btn icon eye', 'aria-pressed': String(st.hide), 'aria-label': 'Hide values', onclick: () => { st.hide = !st.hide; keep(); route(); } }, el('span', {}, st.hide ? 'Show' : 'Hide'))), delta, el('p', { class: 'soft small' }, `Market prices from ${day(c.asOf)}. The line is what today’s cards were worth on each day.`)), el('div', {}, plot, pills('Time range', RANGES.map(([t, n]) => [n, t]), st.range, (v) => { st.range = v; keep(); draw(); }))),
    el('div', { class: 'cols' }, el('section', {}, el('h2', {}, 'Most valuable'), el('div', { class: 'lines' }, best.map((h, i) => line(h.card, { under: sub(h), price: h.price, change: h.d1 == null ? null : h.price - h.d1, p: h.pct1, onclick: () => openCard(h.card.pid, { holding: h }) }, i))), more('#portfolio')),
      el('section', {}, el('h2', {}, 'Moving today'), trend, more('#movers'))),
    el('section', {}, el('h2', {}, 'Collections'), el('div', { class: 'games' }, c.byGame.map((g, i) => el('button', { class: 'game', style: `--i:${i}`, onclick: () => { st.only = g.cat; location.hash = '#portfolio'; } }, fan(g.art), el('span', { class: 'grow' }, el('b', {}, g.game), el('span', { class: 'soft small' }, plural(g.count, 'card'))), el('span', { class: 'end' }, el('b', {}, secret(money(g.value))), st.hide ? null : move(g.change, g.pct)))))));
  draw(); if (!st.hide) countTo(total, st.shown, c.value); st.shown = c.value;
  const [up, down] = await Promise.all(['up', 'down'].map((dir) => api(`movers?dir=${dir}&limit=2&min=20`))); const m = [...up.cards, ...down.cards];
  trend.replaceChildren(...(m.length ? m.map(marketLine) : [el('p', { class: 'soft' }, 'No price moves today.')]));
}

function resultTile(c, i) {
  const best = c.subs.at(-1), one = c.subs.length < 2;
  const add = el('button', { class: 'btn add', onclick: guard(async () => { if (!one) return openCard(c.pid, { photo: st.photo }); add.disabled = true; try { await post('holdings', { pid: c.pid, sub: best?.sub, qty: 1 }); add.textContent = 'Added'; add.classList.add('done'); toast(`${c.name} is in your collection.`); setTimeout(() => { add.textContent = 'Add another'; add.classList.remove('done'); }, 1400); } finally { add.disabled = false; } }) }, 'Add to collection');
  return el('div', { class: 'tile', style: `--i:${i}` }, tilt(el('button', { class: 'face', onclick: () => openCard(c.pid, { photo: st.photo }) }, art(c), el('b', {}, c.name), el('span', { class: 'soft small' }, [c.set, c.number].filter(Boolean).join(' · ')), el('span', { class: 'prices' }, c.subs.length ? c.subs.map((s) => el('span', {}, el('span', { class: 'soft small' }, s.sub), el('strong', {}, money(s.now)), s.d1 ? move(s.now - s.d1, (s.now - s.d1) / s.d1) : null)) : el('span', { class: 'soft' }, 'No price yet')))), add);
}
async function search() {
  const games = await api('games'), out = el('div'), ready = games.filter((g) => g.ready); let seq = 0, wait;
  if (st.cat !== '' && !games.some((g) => g.id === st.cat && g.ready)) st.cat = '';
  const show = (r) => { if (!out.isConnected) return; st.results = r; const kids = [];
    if (r.read) kids.push(el('p', { class: 'note' }, !r.cards.length ? 'I couldn’t read that card. Fill the frame, avoid glare, or search by name.' : r.read.sure ? `Looks like ${r.read.name}. Pick the exact card that matches yours.` : 'Not sure about this one. If your card isn’t here, retake the photo closer up, or search by name.'));
    if (!r.cards.length && !r.read) kids.push(el('p', { class: 'soft' }, 'No cards found. Check the spelling, or try the number, like 4/102.'));
    kids.push(el('div', { class: 'grid' }, r.cards.map(resultTile))); out.replaceChildren(...kids); };
  const run = async (now) => { clearTimeout(wait); st.photo = null; clear.hidden = !st.q; const mine = ++seq; if (!st.q && st.cat === '' && !st.star) { st.results = null; return tiles(); }
    if (st.cat === 0 && !now) return; wait = setTimeout(async () => { try { const r = st.star && !st.q ? await api('watch') : await api(`search?${new URLSearchParams({ q: st.q, cat: st.cat, sort: st.q ? order.value : order.value === 'match' ? 'value' : order.value, sealed: kind.value })}`); if (mine === seq) show(r); } catch (e) { out.replaceChildren(el('p', { class: 'note' }, e.message)); } }, now ? 0 : 180); };
  const tiles = () => out.replaceChildren(el('h2', {}, ready.length ? 'Card games' : 'Pick the games you collect'), ready.length ? '' : el('p', { class: 'soft', style: 'margin:6px 0 16px' }, 'Each game downloads once, then searches instantly.'), el('div', { class: 'tilesg' }, games.map((g, i) => { const fill = el('i'), b = el('button', { class: `gtile ${g.ready ? '' : 'off'}`, style: `--i:${Math.min(i, 16)}`, onclick: guard(async () => {
    if (g.ready) { st.cat = g.id; game.value = g.id; return run(true); } if (g.id === 0) return void (location.hash = '#stats');
    if (b.dataset.busy) return; b.dataset.busy = 1; b.append(el('div', { class: 'bar' }, fill)); await post('sync', { cat: g.id });
    for (;;) { const s = (await api('status')).sync.find((x) => x.cat === g.id); if (!s) break; fill.style.transform = `scaleX(${s.total ? s.done / s.total : 0})`; label.textContent = `Downloading ${s.total ? Math.round(s.done / s.total * 100) : 0}%`; if (!s.running) { if (s.error) { delete b.dataset.busy; label.textContent = 'Failed. Tap to retry'; throw new Error(s.error); } break; } await new Promise((r) => setTimeout(r, 500)); }
    toast(`${g.name} is ready.`); if (out.isConnected && !st.q) search(); }) }, g.art.length ? fan(g.art, true) : null, el('b', {}, g.name)), label = el('span', { class: 'soft small' }, g.ready ? '' : g.id === 0 ? 'Needs a key' : 'Tap to download'); if (!g.ready) b.append(label); return b; })));
  const input = el('input', { type: 'search', placeholder: 'Search any card for its price', 'aria-label': 'Search any card', value: st.q, autocomplete: 'off', enterkeyhint: 'search', oninput: () => { st.q = input.value.trim(); st.star = false; star.setAttribute('aria-pressed', 'false'); run(); } });
  const clear = el('button', { type: 'button', 'aria-label': 'Clear', hidden: !st.q, onclick: () => { input.value = st.q = ''; input.focus(); run(true); } }, '×');
  const star = el('button', { class: 'btn icon', 'aria-pressed': String(!!st.star), 'aria-label': 'Watchlist', onclick: () => { st.star = !st.star; st.q = input.value = ''; star.setAttribute('aria-pressed', String(st.star)); run(true); } }, '★');
  const game = el('select', { class: 'field', 'aria-label': 'Card game', onchange: () => { st.cat = game.value === '' ? '' : Number(game.value); keep(); run(true); } }, el('option', { value: '' }, 'All games'), ready.map((g) => el('option', { value: g.id, selected: st.cat === g.id }, g.name)));
  const order = el('select', { class: 'field', 'aria-label': 'Sort', onchange: () => run(true) }, [['match', 'Best match'], ['value', 'Highest price'], ['low', 'Lowest price'], ['up', 'Rising today'], ['down', 'Falling today']].map(([v, t]) => el('option', { value: v }, t)));
  const kind = el('select', { class: 'field', 'aria-label': 'Type', onchange: () => run(true) }, [['', 'Cards and sealed'], ['0', 'Cards only'], ['1', 'Sealed only']].map(([v, t]) => el('option', { value: v }, t)));
  view.replaceChildren(el('form', { class: 'sbar', role: 'search', onsubmit: (e) => { e.preventDefault(); input.blur(); run(true); } }, el('button', { class: 'cam-btn', type: 'button', 'aria-label': 'Scan a card', onclick: scan }, $('#scan svg').cloneNode(true)), input, clear, star), el('div', { class: 'tools' }, game, order, kind), out);
  if (st.results) show(st.results); else run(true);
}
const scan = guard(async () => {
  const blob = await takePhoto('Line the card up with the frame'); if (!blob) return;
  st.q = ''; st.star = false; st.results = null; history.pushState(null, '', '#search'); scrollTo(0, 0); await route(); // drawn fully first, so it can't overwrite the result
  view.lastElementChild.replaceChildren(el('p', { class: 'soft' }, 'Reading your card…'), el('div', { class: 'bar scanbar' }, el('i')));
  let r; try { r = await post(`scan?cat=${st.cat}`, blob); } catch (e) { return view.lastElementChild.replaceChildren(el('p', { class: 'note' }, e.message)); }
  st.results = r; await search(); st.photo = blob;
});
$('#scan').onclick = scan;

async function portfolio() {
  const c = await api('overview'); if (!c.items.length) return view.replaceChildren(empty());
  const grid = el('div', { class: 'grid' }), bulk = el('div', { class: 'bulk', hidden: true }), picked = new Set(); let choosing = false, shown = [];
  const by = { value: (a, b) => (b.price ?? -1) - (a.price ?? -1), up: (a, b) => (b.pct1 ?? -9) - (a.pct1 ?? -9), down: (a, b) => (a.pct1 ?? 9) - (b.pct1 ?? 9), new: (a, b) => b.id - a.id, name: (a, b) => a.card.name.localeCompare(b.card.name), set: (a, b) => a.card.set.localeCompare(b.card.set) || a.card.number.localeCompare(b.card.number, 'en', { numeric: true }) };
  const card = (h, i) => { const a = art(h.card); if (h.qty > 1) a.append(el('span', { class: 'qty' }, `×${h.qty}`)); const t = tilt(el('button', { class: 'tile face', style: `--i:${i}`, 'aria-pressed': choosing ? String(picked.has(h.id)) : null, onclick: () => { if (!choosing) return openCard(h.card.pid, { holding: h }); picked.has(h.id) ? picked.delete(h.id) : picked.add(h.id); t.setAttribute('aria-pressed', String(picked.has(h.id))); tools(); } }, a, el('b', {}, h.card.name), el('span', { class: 'soft small' }, h.card.set), el('span', { class: 'soft small' }, sub(h)), el('span', { class: 'prices' }, el('strong', {}, money(h.price)), h.pct1 == null ? null : move(h.price - h.d1, h.pct1)))); return t; };
  let limit = 60; const io = new IntersectionObserver((e) => { if (e[0].isIntersecting && limit < shown.length) { const from = limit; limit += 60; grid.append(...shown.slice(from, limit).map(card)); } }), end = el('div', { style: 'height:1px' }); io.observe(end);
  const draw = () => { const q = st.find.toLowerCase(); shown = c.items.filter((h) => (st.only == null || h.card.cat === st.only) && `${h.card.name} ${h.card.set} ${h.card.number}`.toLowerCase().includes(q)).sort(by[st.sort] ?? by.value); limit = 60; grid.replaceChildren(...(shown.length ? shown.slice(0, limit).map(card) : [el('p', { class: 'soft' }, 'No cards match.')])); };
  const tools = () => { bulk.hidden = !choosing; const ids = [...picked], cond = el('select', { class: 'field', 'aria-label': 'Set condition', onchange: guard(async () => { await post('bulk', { ids, condition: cond.value }); toast('Condition updated.'); portfolio(); }) }, el('option', { value: '' }, 'Set condition'), CONDITIONS.map((x) => el('option', {}, x)));
    bulk.replaceChildren(el('b', {}, `${ids.length} picked`), el('button', { class: 'btn', onclick: () => { shown.forEach((h) => picked.add(h.id)); limit = shown.length; grid.replaceChildren(...shown.map(card)); tools(); } }, 'Pick all'), cond, el('button', { class: 'btn', disabled: !ids.length, onclick: guard(async (e) => { const b = e.currentTarget; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = `Tap again to remove ${ids.length}`; return; } await post('take', { ids, kind: 'removed' }); toast(`${plural(ids.length, 'entry').replace('entrys', 'entries')} removed.`); portfolio(); }) }, 'Remove'), el('button', { class: 'btn', onclick: () => { choosing = false; picked.clear(); tools(); draw(); } }, 'Done')); };
  const pick = (label, value, opts, set) => { const s = el('select', { class: 'field', 'aria-label': label, onchange: () => { set(s.value); draw(); } }, opts.map(([v, t]) => el('option', { value: v, selected: String(value) === String(v) }, t))); return s; };
  if (st.only != null && !c.byGame.some((g) => g.cat === st.only)) st.only = null;
  view.replaceChildren(el('div', { class: 'phead' }, el('div', {}, el('p', { class: 'soft' }, plural(c.cards + c.sealed, 'card')), el('div', { class: 'total mid' }, secret(money(c.value)))), el('div', { class: 'acts' }, el('button', { class: 'btn hot', onclick: () => openViewer(shown, 'pages') }, 'Binder pages'), el('button', { class: 'btn hot', onclick: () => openViewer(shown, 'one') }, 'One by one'), el('button', { class: 'btn', onclick: () => { choosing = true; tools(); draw(); } }, 'Select'), el('button', { class: 'btn', onclick: importFile }, 'Import'), el('a', { class: 'btn', href: '/api/export.csv', download: true }, 'Export'))),
    toolStrip(c.items), el('div', { class: 'tools' }, el('input', { class: 'field grow', type: 'search', placeholder: 'Search your collection', 'aria-label': 'Search your collection', value: st.find, oninput: (e) => { st.find = e.target.value; draw(); } }), pick('Game', st.only ?? '', [['', 'All games'], ...c.byGame.map((g) => [g.cat, g.game])], (v) => { st.only = v === '' ? null : Number(v); }), pick('Sort', st.sort, [['value', 'Most valuable'], ['up', 'Rising today'], ['down', 'Falling today'], ['new', 'Newest'], ['name', 'Name'], ['set', 'Set and number']], (v) => { st.sort = v; keep(); })), bulk, grid, end);
  draw();
}
async function movers() {
  let period = 'd1', who = 'mine', dir = 'up'; const out = el('div', { class: 'lines' });
  const c = await api('overview'); if (!c.items.length) who = 'market';
  const draw = guard(async () => { let rows;
    if (who === 'market') rows = (await api(`movers?${new URLSearchParams({ period, dir, limit: 30 })}`)).cards.map(marketLine);
    else rows = c.items.filter((h) => h[period] && (dir === 'up' ? h.price > h[period] : h.price < h[period])).map((h) => ({ h, p: (h.price - h[period]) / h[period] })).sort((a, b) => (dir === 'up' ? b.p - a.p : a.p - b.p)).slice(0, 40).map(({ h, p }, i) => line(h.card, { under: `${h.card.set} · ${sub(h)}`, price: h.price, change: h.price - h[period], p, onclick: () => openCard(h.card.pid, { holding: h }) }, i));
    out.replaceChildren(...(rows.length ? rows : [el('p', { class: 'soft' }, 'Nothing moved that way in this period.')])); });
  view.replaceChildren(el('h1', {}, 'Market movers'), el('div', { class: 'controls' }, pills('Which cards', [['mine', 'My cards'], ['market', 'Whole market']], who, (v) => { who = v; draw(); }), pills('Direction', [['up', 'Rising'], ['down', 'Dipping']], dir, (v) => { dir = v; draw(); }), pills('Period', [['d1', '1D'], ['d7', '7D'], ['d30', '1M']], period, (v) => { period = v; draw(); })), out, el('p', { class: 'soft small', style: 'margin-top:20px' }, 'The whole market list covers games you’ve downloaded, cards worth $5 or more, and skips prices that no current listing backs up.')); draw();
}
async function trade() {
  const out = el('div', { class: 'cols' }), sum = el('div', { class: 'balance' }), value = (l) => l.reduce((s, x) => s + x.price * x.qty, 0);
  const total = () => { const [a, b] = st.trade.map(value), d = b - a, big = Math.max(a, b) || 1; sum.replaceChildren(el('div', { class: 'scale' }, el('i', { style: `flex:${Math.max(.02, a / big)}` }), el('i', { class: 'get', style: `flex:${Math.max(.02, b / big)}` })), el('h2', {}, !a && !b ? 'Add cards to both sides' : Math.abs(d) / big <= .05 ? 'That’s a fair trade' : d > 0 ? `You come out ${money(d)} ahead` : `You’d be giving up ${money(-d)}`), a && b ? el('p', { class: 'soft small' }, `${pct(Math.abs(d) / big)} apart at today’s market prices. Condition isn’t included, so check that too.`) : ''); };
  const draw = () => { out.replaceChildren(...['You give', 'You get'].map((t, side) => { const list = st.trade[side], hits = el('div', { class: 'lines' }), q = el('input', { class: 'field', type: 'search', placeholder: 'Add a card', 'aria-label': `${t}: add a card`, oninput: () => { clearTimeout(wait); wait = setTimeout(guard(async () => { if (!q.value.trim()) return hits.replaceChildren(); const r = await api(`search?${new URLSearchParams({ q: q.value })}`); hits.replaceChildren(...r.cards.slice(0, 8).flatMap((c) => c.subs.map((s) => ({ c, s }))).slice(0, 10).map(({ c, s }) => line(c, { under: `${c.set} · ${s.sub}`, price: s.now, onclick: () => { list.push({ card: c, sub: s.sub, price: s.now, qty: 1 }); draw(); } }))); }), 180); } }); let wait;
    return el('section', {}, el('h2', {}, `${t} ${money(value(list))}`), el('div', { class: 'lines' }, list.map((x, i) => line(x.card, { under: `${x.sub} · tap to take off`, price: x.price, onclick: () => { list.splice(i, 1); draw(); } }))), q, hits); })); total(); };
  view.replaceChildren(el('h1', {}, 'Trade check'), sum, out); draw();
}
const COLORS = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'], GRAY = '#7f9186';
async function stats() {
  const [c, log, src] = await Promise.all([api('overview'), api('log'), api('sources')]); const tile = (t, v, cls = '') => el('div', {}, el('span', { class: 'soft small' }, t), el('b', { class: cls }, v));
  const kids = [el('h1', {}, 'Stats'), el('div', { class: 'counts' }, tile('Cards', c.cards.toLocaleString()), tile('Sealed', c.sealed.toLocaleString()), tile('Graded', c.graded.toLocaleString()), tile('Value', secret(money(c.value))))];
  if (c.items.length) {
    const priced = c.items.filter((i) => i.price != null);
    kids.push(el('section', {}, el('h2', {}, 'Your performance'), c.cost != null ? el('div', { class: 'counts' }, tile('Paid', secret(money(c.cost))), tile('Worth now', secret(money(c.cost + c.gain))), tile('Gain', secret(signed(c.gain)), tone(c.gain)), tile('Return', pct(c.gain / c.cost), tone(c.gain))) : null, c.noCost ? el('p', { class: 'soft small' }, `${plural(c.noCost, 'card')} without a price paid ${c.noCost === 1 ? 'isn’t' : 'aren’t'} counted here. Open a card to add one.`) : null, c.sold.n ? el('p', {}, `You’ve sold ${money(c.sold.income)} of cards, for `, el('span', { class: tone(c.sold.profit) }, `${signed(c.sold.profit)} profit`), '.') : null));
    const box = el('div'); const sell = () => { const solo = priced.filter((i) => i.price >= st.min), n = solo.reduce((s, i) => s + i.qty, 0), gross = solo.reduce((s, i) => s + i.price * i.qty, 0), net = gross * (1 - st.fee / 100) - n * st.order, rest = c.value - gross;
      box.replaceChildren(el('div', { class: 'counts' }, tile('Worth listing alone', `${n} cards`), tile('Market value', secret(money(gross))), tile('After eBay fees', secret(money(net)), 'up'), tile('Left as bulk', secret(money(rest))))); };
    const num = (t, k, step) => el('label', {}, t, el('input', { class: 'field', type: 'number', min: 0, step, value: st[k], oninput: (e) => { st[k] = Number(e.target.value) || 0; keep(); sell(); } }));
    kids.push(el('section', {}, el('h2', {}, 'If you sold today'), box, el('div', { class: 'nums' }, num('List alone above $', 'min', 1), num('Fee %', 'fee', .05), num('Fee per order $', 'order', .05)), el('p', { class: 'soft small' }, 'Before shipping. Cheap cards usually cost more to sell one by one than they bring in.'))); sell();
    // Game -> set -> price band
    const top = [...priced].reduce((m, i) => m.set(i.card.set, (m.get(i.card.set) ?? 0) + i.price * i.qty), new Map()), big = new Set([...top].sort((a, b) => b[1] - a[1]).slice(0, 7).map((x) => x[0])), G = new Map(c.byGame.filter((g) => g.value > 0).map((g, i) => [g.cat, { id: `g${i < 7 ? g.cat : 'x'}`, name: i < 7 ? g.game : 'Other games', color: i < 7 ? COLORS[i] : GRAY }]));
    const band = (p) => (p >= 100 ? ['b4', '$100 and up'] : p >= 20 ? ['b3', '$20 to $100'] : p >= 5 ? ['b2', '$5 to $20'] : ['b1', 'Under $5']), cols = [new Map(), new Map(), new Map()], links = new Map();
    const bump = (m, id, name, color, v) => { const n = m.get(id) ?? { id, name, color, value: 0 }; n.value += v; m.set(id, n); }, link = (from, to, color, v) => { const k = `${from}|${to}`, l = links.get(k) ?? { from, to, color, value: 0 }; l.value += v; links.set(k, l); };
    for (const i of priced) { const v = i.price * i.qty, g = G.get(i.card.cat); if (!g || !v) continue; const s = big.has(i.card.set) ? `s${i.card.set}` : 'sx', [b, bn] = band(i.price); bump(cols[0], g.id, g.name, g.color, v); bump(cols[1], s, big.has(i.card.set) ? i.card.set : 'All other sets', GRAY, v); bump(cols[2], b, bn, GRAY, v); link(g.id, s, g.color, v); link(s, b, GRAY, v); }
    const cs = cols.map((m, i) => [...m.values()].sort((a, b) => (i === 2 ? b.id.localeCompare(a.id) : b.value - a.value)));
    if (cs[0].length && !st.hide) kids.push(el('section', {}, el('h2', {}, 'Where your value sits'), el('p', { class: 'soft small' }, 'Game, then set, then how much each card is worth. Point at or tap any part to follow it.'), el('div', { class: 'wide-scroll' }, flow(cs, [...links.values()]))));
    const spread = priced.filter((i) => i.high && i.low && i.price >= 5 && i.high.price > i.low.price * 1.05).map((i) => ({ i, off: (i.high.price - i.price) / i.high.price, up: (i.price - i.low.price) / i.low.price }));
    const rows = (l, say) => el('div', { class: 'lines' }, l.length ? l.slice(0, 5).map((x, n) => line(x.i.card, { under: say(x), price: x.i.price, onclick: () => openCard(x.i.card.pid, { holding: x.i }) }, n)) : el('p', { class: 'soft' }, 'None right now.'));
    kids.push(el('div', { class: 'cols' }, el('section', {}, el('h2', {}, 'Near their 3 month high'), rows(spread.filter((x) => x.off <= .03).sort((a, b) => b.up - a.up), (x) => `Up ${pct(x.up)} from its low on ${day(x.i.low.day)}`)), el('section', {}, el('h2', {}, 'Furthest below their high'), rows(spread.filter((x) => x.off > .03).sort((a, b) => b.off - a.off), (x) => `Down ${pct(x.off)} from ${money(x.i.high.price)} on ${day(x.i.high.day)}`))));
  }
  if (log.log.length) kids.push(el('section', {}, el('h2', {}, 'Activity'), el('div', { class: 'scroll' }, el('table', {}, log.log.map((l) => el('tr', {}, el('td', {}, `${day(l.day)} · ${l.kind} ${l.qty} ${l.name}`), el('td', {}, l.price != null ? money(l.price * l.qty) : '')))))));
  kids.push(await phoneSection(), await backupSection());
  kids.push(el('section', {}, el('h2', {}, 'Price sources'), src.map((s) => el('div', { class: 'src' }, el('b', {}, s.label), el('span', { class: s.on ? 'up' : 'soft' }, s.on ? 'On' : 'Needs a key'), el('p', { class: 'soft small' }, s.on ? s.covers : `${s.covers}. Add ${s.needs} to the .env file.`))))); view.replaceChildren(...kids);
}
function importFile() {
  const f = el('input', { type: 'file', accept: '.csv,text/csv' }); f.onchange = guard(async () => { await post('import', f.files[0]); toast('Import started.'); follow(); }); f.click();
}
// One progress strip for everything that runs in the background.
let following = false, missed = null;
async function follow() {
  if (following) return; following = true; const box = $('#work'), fill = el('i'), text = el('span'), was = { on: false };
  try { for (;;) { const s = await api('status'); badge(s.alerts); const y = s.sync.find((x) => x.running); const job = s.import.running && y ? [`Downloading the card list`, y.done, y.total] : s.import.running ? ['Importing your cards', s.import.done, s.import.total] : s.history.running ? ['Loading past prices', s.history.done, s.history.total] : null;
    if (s.import.total && !s.import.running && s.import.added + s.import.missed.length && missed !== s.import.total) { missed = s.import.total; if (was.on) { toast(`${s.import.added} cards imported${s.import.missed.length ? `, ${s.import.missed.length} not matched` : ''}.`); calmRoute(); } }
    if (!job) { box.replaceChildren(); if (was.on) { calmRoute(); if (s.import.missed.length) box.replaceChildren(el('details', { class: 'note' }, el('summary', {}, `${s.import.missed.length} rows couldn’t be matched. Add these by hand.`), el('div', { class: 'scroll' }, s.import.missed.map((m) => el('p', { class: 'small' }, m))))); } break; }
    if (!was.on) box.replaceChildren(el('div', { class: 'note' }, text, el('div', { class: 'bar' }, fill))); was.on = true; const p = job[2] ? job[1] / job[2] : 0; fill.style.transform = `scaleX(${p})`; text.textContent = `${job[0]}: ${Math.round(p * 100)}%`; await new Promise((r) => setTimeout(r, 700)); } } catch { /* the page itself reports connection trouble */ } finally { following = false; }
}
const calmRoute = () => { if (location.hash !== '#search' && !document.activeElement?.matches('input, select')) route(); }; // never redraw under someone typing
const pages = { '#home': home, '#search': search, '#portfolio': portfolio, '#stats': stats, '#movers': movers, '#trade': trade, '#sets': setsPage, '#alerts': alertsPage, '#sell': () => sellPage({ fee: st.fee, order: st.order, min: st.min }), '#time': timePage, '#packs': packsPage, '#badges': badgesPage, '#stack': stackPage };
async function route() {
  const at = location.hash.split('/')[0], h = pages[at] ? at : '#home', tab = ['#home', '#search', '#stats', '#alerts'].includes(h) ? h : '#portfolio';
  document.querySelectorAll('nav a').forEach((a) => (a.getAttribute('href') === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  $('#bell').toggleAttribute('aria-current', h === '#alerts');
  try { await pages[h](); } catch (e) { if (document.body.classList.contains('locked')) return; view.replaceChildren(el('div', { class: 'empty' }, el('h1', {}, 'That didn’t load'), el('p', { class: 'soft' }, e.message), el('button', { class: 'btn', onclick: route }, 'Try again'))); }
}
addEventListener('hashchange', () => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); view.style.animation = 'none'; void view.offsetWidth; view.style.animation = ''; scrollTo(0, 0); route(); });
addEventListener('collection', () => { if (location.hash !== '#search') route(); follow(); });
addEventListener('locked', () => { if (!document.body.classList.contains('locked')) lockScreen(() => { route(); follow(); }); });
route(); follow();
