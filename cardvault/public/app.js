const $ = (s, r = document) => r.querySelector(s);
const view = $('#view'), sheet = $('#sheet'), camera = $('#camera');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const store = { games: null, game: localStorage.game || 'all', results: null, shownValue: 0, sort: 'value', only: '', find: '' };

// Card names come from outside, so text is only ever set as text, never as HTML.
function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'style') n.style.cssText = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...kids.flat().filter((k) => k != null && k !== false));
  return n;
}
const money = (v, cur = 'USD') => v == null ? 'No price' : new Intl.NumberFormat('en-US', { style: 'currency', currency: cur }).format(v);
const signed = (v) => (v >= 0 ? '+' : '−') + money(Math.abs(v));
const tone = (v) => (v > 0 ? 'up' : v < 0 ? 'down' : 'soft');
const day = (d) => new Date(`${d}T12:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
async function api(path, opts) {
  let r; try { r = await fetch(`/api/${path}`, opts); } catch { throw new Error('CardVault isn’t running. Start it again, then retry.'); }
  const j = await r.json(); if (!r.ok) throw new Error(j.error); return j;
}
let toastTimer;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 3200); }
const guard = (fn) => async (...a) => { try { await fn(...a); } catch (e) { toast(e.message); } };

function art(card) {
  const box = el('div', { class: 'art', 'data-name': card.name });
  if (card.image) { const i = el('img', { alt: '', loading: 'lazy', src: `/img?u=${encodeURIComponent(card.image)}` }); i.onload = () => i.classList.add('in'); i.onerror = () => i.remove(); box.append(i); }
  return box;
}
function tilt(host, strength = 9) {
  host.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' && !host.classList.contains('big')) return;
    const a = $('.art', host), r = a.getBoundingClientRect(), x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    a.style.cssText = `--ry:${(x - .5) * 2 * strength}deg;--rx:${(.5 - y) * 2 * strength}deg;--mx:${x * 100}%;--my:${y * 100}%`;
  });
  host.addEventListener('pointerleave', () => { $('.art', host).style.cssText = ''; });
  return host;
}
function countTo(node, from, to) {
  if (calm.matches || document.hidden) return void (node.textContent = money(to));
  const t0 = performance.now();
  (function step(t) { const p = Math.min(1, Math.max(0, (t - t0) / 900)); node.textContent = money(from + (to - from) * (1 - (1 - p) ** 4)); if (p < 1 && node.isConnected) requestAnimationFrame(step); })(t0);
}

function chart(points, label, W = 720, H = 220) {
  if (points.length < 2) return el('p', { class: 'soft' }, 'Price history starts today. The line appears after tomorrow’s prices come in.');
  const NS = 'http://www.w3.org/2000/svg', s = (t, a, txt) => { const n = document.createElementNS(NS, t); for (const k in a) n.setAttribute(k, a[k]); if (txt != null) n.textContent = txt; return n; };
  const vals = points.map((p) => p.value), lo = Math.min(...vals), hi = Math.max(...vals), pad = (hi - lo) * .15 || hi * .05 || 1;
  const min = Math.max(0, lo - pad), max = hi + pad, L = 64, R = 12, T = 12, B = 28;
  const time = points.map((p) => +new Date(`${p.day}T12:00`)), x = (i) => L + (time[i] - time[0]) / (time.at(-1) - time[0]) * (W - L - R), y = (v) => T + (max - v) / (max - min) * (H - T - B);
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${label}: ${money(vals[0])} on ${day(points[0].day)} to ${money(vals.at(-1))} on ${day(points.at(-1).day)}` });
  for (const f of [0, .5, 1]) { const v = min + (max - min) * f; svg.append(s('line', { class: 'gridl', x1: L, x2: W - R, y1: y(v), y2: y(v) }), s('text', { x: L - 8, y: y(v) + 4, 'text-anchor': 'end' }, max < 100 ? money(v) : money(Math.round(v)).replace('.00', ''))); }
  svg.append(s('text', { x: L, y: H - 6 }, day(points[0].day)), s('text', { x: W - R, y: H - 6, 'text-anchor': 'end' }, day(points.at(-1).day)));
  svg.append(s('path', { class: 'ln', pathLength: 1, d: points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.value)}`).join('') }));
  const hair = s('line', { class: 'hair', y1: T, y2: H - B }), dot = s('circle', { class: 'dot', r: 5 }); svg.append(hair, dot);
  const tip = el('div', { class: 'tip' }), box = el('div', { class: 'chart', tabindex: 0 }, svg, tip);
  let at = points.length - 1;
  const show = (i, on = true) => { at = i; const X = x(i); dot.setAttribute('cx', X); dot.setAttribute('cy', y(vals[i])); hair.setAttribute('x1', X); hair.setAttribute('x2', X); hair.style.opacity = tip.style.opacity = on ? 1 : 0; tip.replaceChildren(el('strong', {}, money(vals[i])), day(points[i].day)); tip.style.left = `${X / W * 100}%`; tip.style.transform = `translateX(${X > W / 2 ? 'calc(-100% - 10px)' : '10px'})`; };
  const rest = () => show(points.length - 1, false); rest();
  box.addEventListener('pointermove', (e) => { const r = svg.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * W; show(points.reduce((b, _, i) => Math.abs(x(i) - px) < Math.abs(x(b) - px) ? i : b, 0)); });
  box.addEventListener('pointerleave', rest); box.addEventListener('focus', () => show(at)); box.addEventListener('blur', rest);
  box.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); show(Math.min(points.length - 1, Math.max(0, at + d))); } });
  return el('div', {}, box, el('details', {}, el('summary', {}, 'Show as table'), el('div', { class: 'scroll' }, el('table', {}, [...points].reverse().map((p) => el('tr', {}, el('td', {}, day(p.day)), el('td', {}, money(p.value))))))));
}

function tile(card, i, { price, sub, change, qty, onclick }) {
  const a = art(card); if (qty > 1) a.append(el('span', { class: 'qty' }, `×${qty}`));
  return tilt(el('button', { class: 'tile', style: `--i:${i}`, onclick }, a, el('b', {}, card.name), el('span', { class: 'soft small' }, sub),
    el('span', { class: 'row' }, el('strong', {}, price == null ? 'No price' : money(price)), change ? el('span', { class: `small ${tone(change)}` }, signed(change)) : null)));
}

async function showCollection() {
  const c = await api('collection');
  if (!c.items.length) return view.replaceChildren(el('div', { class: 'empty' }, el('h1', {}, 'Your collection starts with one card'),
    el('p', { class: 'soft' }, 'Scan or search a card, pick your version, and CardVault checks its price every day.'), el('button', { class: 'btn hot', onclick: openScan }, 'Scan a card'), el('a', { class: 'btn', href: '#add' }, 'Search instead')));
  const total = el('div', { class: 'total' }, money(c.value));
  const refresh = el('button', { class: 'btn', onclick: guard(async () => { await api('refresh', { method: 'POST' }); watchRefresh(refresh); }) }, 'Update prices');
  const grid = el('div', { class: 'grid' }), games = [...new Set(c.items.map((i) => i.card.game))];
  const draw = () => {
    const q = store.find.toLowerCase(), by = { value: (a, b) => (b.price ?? -1) * b.qty - (a.price ?? -1) * a.qty, move: (a, b) => Math.abs(b.change ?? 0) - Math.abs(a.change ?? 0), new: (a, b) => b.id - a.id, name: (a, b) => a.card.name.localeCompare(b.card.name) };
    const list = c.items.filter((i) => (!store.only || i.card.game === store.only) && `${i.card.name} ${i.card.set}`.toLowerCase().includes(q)).sort(by[store.sort]);
    grid.replaceChildren(...list.length ? list.map((h, i) => tile(h.card, i, { price: h.price, change: h.change, qty: h.qty, sub: `${h.card.set} · ${h.variant}`, onclick: () => openCard(h.card.id, h) })) : [el('p', { class: 'soft' }, 'No cards match.')]);
  };
  const pick = (label, key, opts) => { const s = el('select', { class: 'field', 'aria-label': label, onchange: () => { store[key] = s.value; draw(); } }, opts.map(([v, t]) => el('option', { value: v, selected: store[key] === v }, t))); return s; };
  if (!games.includes(store.only)) store.only = '';
  view.replaceChildren(
    el('section', { class: 'worth' }, el('div', {}, el('h1', { class: 'small soft', style: 'font-size:16px;letter-spacing:0;font-weight:500' }, 'Your collection is worth'), total,
      el('div', { class: 'facts' }, c.dayChange != null ? el('span', { class: tone(c.dayChange) }, `${signed(c.dayChange)} since last update`) : null, c.gain != null ? el('span', { class: tone(c.gain) }, `${signed(c.gain)} vs what you paid`) : null,
        el('span', { class: 'soft' }, `${c.count} ${c.count === 1 ? 'card' : 'cards'}`), c.unpriced ? el('span', { class: 'soft' }, `${c.unpriced} without a price`) : null)), chart(c.history, 'Collection value')),
    el('div', { class: 'tools' }, el('input', { class: 'field grow', type: 'search', placeholder: 'Find in your collection', 'aria-label': 'Find in your collection', value: store.find, oninput: (e) => { store.find = e.target.value; draw(); } }),
      games.length > 1 ? pick('Game', 'only', [['', 'All games'], ...games.map((g) => [g, g])]) : null, pick('Sort', 'sort', [['value', 'Most valuable'], ['move', 'Biggest movers'], ['new', 'Newest'], ['name', 'Name']]), refresh), grid);
  draw(); countTo(total, store.shownValue, c.value); store.shownValue = c.value;
  if ((await api('refresh')).running) watchRefresh(refresh);
}
async function watchRefresh(btn) {
  btn.disabled = true;
  for (;;) { const s = await api('refresh'); if (!s.running) { toast(s.failed ? `Updated ${s.total - s.failed} of ${s.total}. The rest kept their last price.` : 'Prices are up to date.'); break; } btn.textContent = `Updating ${s.done} of ${s.total}`; await new Promise((r) => setTimeout(r, 500)); }
  if (btn.isConnected) showCollection();
}

async function showAdd() {
  const out = el('div'), select = el('select', { class: 'field', 'aria-label': 'Card type' }, el('option', { value: 'all' }, 'All card types'));
  const input = el('input', { class: 'field', name: 'q', type: 'search', placeholder: 'Charizard 4/102', 'aria-label': 'Card name or number', autocomplete: 'off' });
  const form = el('form', { class: 'finder', onsubmit: guard(async (e) => { e.preventDefault(); if (!input.value.trim()) return input.focus(); out.replaceChildren(el('p', { class: 'soft' }, 'Searching…'), el('div', { class: 'bar scanbar' }, el('i'))); try { showResults(out, await api(`search?${new URLSearchParams({ q: input.value, game: store.game })}`)); } catch (err) { out.replaceChildren(el('p', { class: 'note' }, err.message)); } }) },
    el('div', { class: 'full' }, select), el('div', { class: 'full' }, input), el('button', { class: 'btn' }, 'Search'), el('button', { class: 'btn hot', type: 'button', onclick: openScan }, 'Scan'));
  view.replaceChildren(el('h1', {}, 'Add cards'), form, out);
  if (store.results) showResults(out, store.results);
  store.games ??= await api('games');
  select.append(...store.games.map((g) => el('option', { value: g.id }, g.ready || g.download ? g.name : `${g.name} (needs key)`)));
  select.value = store.game; if (!select.value) select.value = store.game = 'all';
  const check = () => { const g = store.games.find((x) => x.id === store.game); if (g?.download && !g.ready) offerDownload(out, g); };
  select.onchange = () => { store.game = localStorage.game = select.value; store.results = null; out.replaceChildren(); check(); }; if (!store.results) check();
}
function offerDownload(out, g) {
  const fill = el('i'), status = el('p', { class: 'soft small' }), b = el('button', { class: 'btn', onclick: guard(async () => {
    b.remove(); box.append(el('div', { class: 'bar' }, fill), status); await api('sync', { method: 'POST', body: JSON.stringify({ game: g.id }) });
    for (;;) { const s = await api(`sync?game=${g.id}`); const p = s.total ? s.done / s.total : 0; fill.style.transform = `scaleX(${p})`; status.textContent = `${Math.round(p * 100)}% · ${s.done} of ${s.total || '…'} sets`; if (!s.running) { if (s.error) throw new Error(s.error); break; } await new Promise((r) => setTimeout(r, 400)); }
    g.ready = true; status.textContent = `${g.name} is ready. Search for a card.`; }) }, `Download ${g.name}`);
  const box = el('div', { class: 'note' }, el('p', {}, `${g.name} needs a one-time download of its card list before you can search it.`), b); out.replaceChildren(box);
}
function showResults(out, r) {
  store.results = r; const cards = r.cards ?? r.matches.map((m) => m.card), kids = [];
  if (r.read) kids.push(el('p', { class: 'note' }, cards.length ? r.read.sure ? `Looks like ${r.read.name}. Tap the exact card that matches yours.` : 'Not sure about this one. If your card isn’t here, retake the photo closer up, or search by name.' : 'I couldn’t read that card. Fill the frame, avoid glare, or search by name.'));
  if (r.problems.length) kids.push(el('p', { class: 'note' }, `Some sources didn’t answer: ${r.problems.join('; ')}`));
  if (!cards.length && !r.read && !r.problems.length) kids.push(el('p', { class: 'soft' }, 'No cards found. Check the spelling or pick a card type.'));
  kids.push(el('div', { class: 'grid' }, cards.map((c, i) => tile(c, i, { price: c.prices.find((p) => p.currency === 'USD')?.market, sub: [c.set, c.number].filter(Boolean).join(' · '), onclick: () => openCard(c.id) }))));
  out.replaceChildren(...kids);
}

async function openCard(id, holding) {
  const close = el('button', { class: 'btn close', 'aria-label': 'Close', onclick: () => sheet.close() }, '×');
  sheet.replaceChildren(close, el('div', { class: 'detail' }, el('p', { class: 'soft' }, 'Loading prices…'))); if (!sheet.open) sheet.showModal();
  let d; try { d = await api(`card?${new URLSearchParams({ id })}`); } catch (e) { return $('.detail', sheet).replaceChildren(el('p', {}, e.message)); }
  const { card } = d, price = el('div', { class: 'big-price' }), from = el('p', { class: 'soft small' }), hist = el('section'), sold = el('section');
  const versions = d.variants, hasPrice = (v) => card.prices.some((p) => p.variant === v && p.currency === 'USD'), select = el('select', { class: 'field', name: 'variant', disabled: !!holding }, versions.map((v) => el('option', { value: v, selected: holding?.variant === v }, hasPrice(v) ? v : `${v} · no price yet`)));
  if (holding && !versions.includes(holding.variant)) select.append(el('option', { selected: true }, holding.variant));
  const update = async () => {
    const v = select.value, p = card.prices.find((x) => x.variant === v && x.currency === 'USD');
    price.textContent = money(p?.market ?? holding?.price); from.textContent = !p && holding?.price != null ? `${holding.source}, ${day(holding.asOf)}` : p ? `${p.source} market price${p.low != null ? `, listed from ${money(p.low)}` : ''}` : 'No price guide covers this version yet.';
    const h = d.history[v] ?? []; hist.replaceChildren(...(h.length ? [el('h2', {}, 'Price history'), chart(h, `${card.name} price`, 480, 190)] : []));
    const link = el('a', { class: 'btn', target: '_blank', rel: 'noopener', href: d.links[v] ?? d.links[''] }, 'See sold listings on eBay');
    sold.replaceChildren(link); const s = await api(`sold?${new URLSearchParams({ id, variant: v })}`).catch(() => null);
    if (s?.connected && select.value === v) sold.replaceChildren(el('h2', {}, s.sales.length ? `eBay sold median ${money(s.median)}` : 'No eBay sales in 90 days'), el('div', { class: 'scroll' }, el('table', {}, s.sales.slice(0, 20).map((x) => el('tr', {}, el('td', {}, el('a', { href: /^https:/.test(x.url) ? x.url : null, target: '_blank', rel: 'noopener' }, x.title)), el('td', {}, money(x.price)))))), link);
  };
  select.onchange = update;
  const form = el('form', { onsubmit: guard(async (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(form));
    if (holding) await api(`holdings?id=${holding.id}`, { method: 'PATCH', body: JSON.stringify(f) }); else await api('holdings', { method: 'POST', body: JSON.stringify({ ...f, id }) });
    sheet.close(); toast(holding ? 'Saved.' : `${card.name} is in your collection.`); if (location.hash !== '#add') showCollection(); }) },
    el('label', { class: 'wide' }, 'Version', select), el('label', {}, 'How many', el('input', { class: 'field', name: 'qty', type: 'number', min: 1, max: 9999, step: 1, value: holding?.qty ?? 1, required: true })),
    el('label', {}, 'Paid each (optional)', el('input', { class: 'field', name: 'paid', type: 'number', min: 0, step: '0.01', inputmode: 'decimal', placeholder: '$', value: holding?.paid ?? null })),
    el('button', { class: 'btn hot wide' }, holding ? 'Save changes' : 'Add to collection'),
    holding ? el('button', { class: 'btn wide', type: 'button', onclick: guard(async (e) => { const b = e.currentTarget; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to remove it'; return; } await api(`holdings?id=${holding.id}`, { method: 'DELETE' }); sheet.close(); toast(`${card.name} removed.`); showCollection(); }) }, 'Remove from collection') : null);
  $('.detail', sheet).replaceChildren(tilt(el('div', { class: 'big' }, art(card)), 14), el('div', {}, el('h1', { style: 'padding-right:44px' }, card.name), el('p', { class: 'soft', style: 'margin:6px 0 18px' }, [card.set, card.number, card.rarity].filter(Boolean).join(' · ')), price, from,
    d.stale ? el('p', { class: 'note small', style: 'margin-top:14px' }, `Showing the last saved price. ${d.stale}`) : null, form, hist,
    card.prices.length > 1 ? el('section', {}, el('h2', {}, 'All prices'), el('table', {}, card.prices.map((p) => el('tr', {}, el('td', {}, `${p.source} · ${p.variant}`), el('td', {}, money(p.market, p.currency)))))) : null, sold));
  update();
}
sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); });

// Scan: live camera when the browser allows it, otherwise the phone's own camera/photo picker.
let stream;
async function openScan() {
  const file = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: () => file.files[0] && send(file.files[0]) });
  if (!navigator.mediaDevices?.getUserMedia) return file.click();
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 2560 }, height: { ideal: 1440 } } }); } catch { return file.click(); }
  const video = el('video', { playsinline: true, autoplay: true }); video.muted = true; video.srcObject = stream;
  const guide = el('div', { class: 'guide' });
  const snap = () => { // crop the frame to exactly what's inside the outline
    if (!video.videoWidth) return; const v = video.getBoundingClientRect(), g = guide.getBoundingClientRect(), k = Math.max(v.width / video.videoWidth, v.height / video.videoHeight);
    const c = el('canvas'); c.width = g.width / k; c.height = g.height / k;
    c.getContext('2d').drawImage(video, (g.left - v.left - (v.width - video.videoWidth * k) / 2) / k, (g.top - v.top - (v.height - video.videoHeight * k) / 2) / k, c.width, c.height, 0, 0, c.width, c.height);
    c.toBlob((b) => { camera.close(); send(b); }, 'image/jpeg', .95);
  };
  camera.replaceChildren(el('div', { class: 'cam' }, video, guide), el('div', { class: 'cambar' }, el('button', { class: 'btn hot', style: 'grid-column:1/-1', onclick: snap }, 'Take photo'), el('button', { class: 'btn', onclick: () => { camera.close(); file.click(); } }, 'Use a photo'), el('button', { class: 'btn', onclick: () => camera.close() }, 'Cancel')));
  camera.showModal();
}
camera.addEventListener('close', () => { stream?.getTracks().forEach((t) => t.stop()); stream = null; });
async function send(blob) {
  store.results = null; if (location.hash !== '#add') { location.hash = '#add'; await new Promise((r) => setTimeout(r, 60)); }
  const out = view.lastElementChild; out.replaceChildren(el('p', { class: 'soft' }, 'Reading your card…'), el('div', { class: 'bar scanbar' }, el('i')));
  try { showResults(out, await api(`scan?game=${encodeURIComponent(store.game)}`, { method: 'POST', body: blob })); } catch (e) { out.replaceChildren(el('p', { class: 'note' }, e.message)); }
}

async function showSources() {
  const list = await api('sources');
  view.replaceChildren(el('h1', {}, 'Price sources'), el('p', { class: 'soft', style: 'margin:10px 0 20px;max-width:60ch' }, 'Where every price comes from. Sources that need a key turn on when you add it to the .env file and restart.'),
    ...list.map((s) => el('div', { class: 'src' }, el('h2', {}, s.label), el('span', { class: `state ${s.on ? 'on' : 'soft'}` }, s.on ? 'On' : 'Needs a key'), el('p', { class: 'soft' }, s.on ? s.covers : `${s.covers}. Add ${s.needs}.`))));
}

const pages = { '#collection': showCollection, '#add': showAdd, '#sources': showSources };
async function route() {
  const h = pages[location.hash] ? location.hash : '#collection';
  document.querySelectorAll('nav a').forEach((a) => a.getAttribute('href') === h ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  view.style.animation = 'none'; void view.offsetWidth; view.style.animation = '';
  try { await pages[h](); } catch (e) { view.replaceChildren(el('div', { class: 'empty' }, el('h1', {}, 'That didn’t load'), el('p', { class: 'soft' }, e.message), el('button', { class: 'btn', onclick: route }, 'Try again'))); }
}
addEventListener('hashchange', route); route();
