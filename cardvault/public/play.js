// The fun and planning pages: showcase, time machine, sell planner, pack log, badges, backups.
import { $, api, art, calm, countTo, day, el, guard, money, move, pct, pills, plural, post, signed, svg, toast, tone } from './ui.js';
import { openCard } from './card.js';
import { net, plan } from './plan.js';
const view = $('#view'), dlg = $('#viewer');
const ICON = { stack: 'M7 7h10v14H7zM9 4h11v14', gem: 'M4 9l4-5h8l4 5-8 11zM4 9h16M12 20L8 9l4-5 4 5z', star: 'M12 3l2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8z', globe: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', ring: 'M12 3a9 9 0 109 9M12 7v5l3 2', shield: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM8.500 12l2.500 2.500 4.500-5', bolt: 'M13 3L5 14h6l-1 7 9-12h-6z', coin: 'M12 3a9 9 0 100 18 9 9 0 000-18zM15 9c-1-1.500-6-1.500-6 .8 0 2.700 6 1.500 6 4.400 0 2.300-5 2.300-6 .6M12 6.500v11', trend: 'M3 17l6-6 4 4 8-9M15 6h6v6', swap: 'M4 8h14l-4-4M20 16H6l4 4', clock: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l4 2' };
const icon = (n) => svg('svg', { viewBox: '0 0 24 24', class: 'ico', 'aria-hidden': 'true' }, svg('path', { d: ICON[n] }));
const line = (card, under, end, onclick, i = 0) => el('button', { class: 'line', style: `--i:${Math.min(i, 14)}`, onclick }, el('div', { class: 'mini' }, art(card)), el('span', { class: 'grow' }, el('b', {}, card.name), el('span', { class: 'soft small' }, under)), el('span', { class: 'end' }, end));
const back = () => el('a', { class: 'more back', href: '#portfolio' }, 'Back to portfolio');
const none = (text) => view.replaceChildren(back(), el('p', { class: 'soft' }, text));

export const toolStrip = (items) => el('div', { class: 'strip' }, [['Showcase', 'star', () => showcase(items)], ['Sell planner', 'coin', '#sell'], ['Time machine', 'clock', '#time'], ['Sets', 'ring', '#sets'], ['Market movers', 'trend', '#movers'], ['Trade check', 'swap', '#trade'], ['Scan a stack', 'stack', '#stack'], ['Year in review', 'gem', yearReview], ['Pack log', 'bolt', '#packs'], ['Badges', 'shield', '#badges']]
  .map(([t, i, go], n) => el(typeof go === 'string' ? 'a' : 'button', { class: 'tool', style: `--i:${n}`, ...(typeof go === 'string' ? { href: go } : { onclick: go }) }, icon(i), t)));

// A ring of your best cards you can spin. The shine follows each card's angle.
export function showcase(items) {
  const starred = items.filter((i) => i.watched), pool = (starred.length >= 3 ? starred : items).filter((i) => i.price != null && !i.card.sealed), seen = new Set();
  const list = [...pool].sort((a, b) => b.price - a.price).filter((i) => !seen.has(i.card.pid) && seen.add(i.card.pid)).slice(0, 10); if (list.length < 3) return toast('Add at least 3 cards with a price first.');
  const step = 360 / list.length, name = el('h1'), info = el('p', { class: 'soft' }), price = el('div', { class: 'big-price' }); let angle = 0, speed = 0, target = null, drag = null, front = -1, live = true, idle = performance.now();
  const cards = list.map((h, i) => el('button', { class: 'spin3d', style: `--a:${i * step}deg`, 'aria-label': `${h.card.name}, ${money(h.price)}`, onclick: () => { if (moved) return; if (front === i) openCard(h.card.pid, { holding: h }); else turnTo(i); } }, art(h.card, true), el('span', { class: 'foil' }), el('span', { class: 'backside' }, el('img', { src: '/icon.svg', alt: '' }))));
  const wheel = el('div', { class: 'wheel', style: `--n:${list.length}` }, cards), stage = el('div', { class: 'theatre' }, wheel, el('div', { class: 'floor' })); let moved = false;
  const norm = (d) => ((d + 180) % 360 + 360) % 360 - 180;
  const turnTo = (i) => { target = angle + norm(-i * step - angle); speed = 0; idle = performance.now(); };
  stage.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, a: angle, t: e.timeStamp, last: e.clientX }; moved = false; target = null; speed = 0; });
  const over = (e) => { if (!drag) return; const d = e.clientX - drag.x; if (Math.abs(d) > 6) moved = true; angle = drag.a + d * .28; speed = (e.clientX - drag.last) * .28 / Math.max(1, e.timeStamp - drag.t); drag.last = e.clientX; drag.t = e.timeStamp; idle = performance.now(); };
  const up = () => { drag = null; idle = performance.now(); }; addEventListener('pointermove', over); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  const keys = (e) => { const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (k) { e.preventDefault(); e.stopImmediatePropagation(); turnTo((front + k + list.length) % list.length); } }; dlg.addEventListener('keydown', keys, true);
  let then = performance.now();
  const frame = (t) => { if (!live) return; const dt = Math.min(50, t - then); then = t;
    if (target != null) { angle += (target - angle) * Math.min(1, dt * .009); if (Math.abs(target - angle) < .05) { angle = target; target = null; } }
    else if (!drag) { angle += speed * dt; speed *= .995 ** dt; if (Math.abs(speed) < .004) { if (speed) turnTo(front); speed = 0; if (!calm.matches && t - idle > 3500) angle -= dt * .009; } }
    wheel.style.transform = `translateZ(calc(var(--r) * -1)) rotateY(${angle}deg)`; let best = 0, off = 999;
    cards.forEach((c, i) => { const a = norm(i * step + angle), m = Math.abs(a); if (m < off) { off = m; best = i; } c.style.setProperty('--s', `${50 + a * 2.2}%`); c.style.setProperty('--dim', Math.max(.28, 1 - m / 130)); });
    if (best !== front) { front = best; const h = list[best]; name.textContent = h.card.name; info.textContent = [h.card.set, h.card.number, h.grade || h.sub].filter(Boolean).join(' · '); price.textContent = money(h.price); cards.forEach((c, i) => { c.tabIndex = i === best ? 0 : -1; }); }
    requestAnimationFrame(frame); };
  dlg.replaceChildren(el('div', { class: 'vtop' }, el('b', {}, starred.length >= 3 ? 'Your starred cards' : 'Your top cards'), el('button', { class: 'btn icon', 'aria-label': 'Close', onclick: () => dlg.close() }, '×')), stage, el('div', { class: 'onefacts showfacts' }, name, info, price, el('p', { class: 'soft small' }, 'Drag to spin. Tap the front card for details.')));
  dlg.addEventListener('close', () => { live = false; removeEventListener('pointermove', over); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); dlg.removeEventListener('keydown', keys, true); }, { once: true });
  if (!dlg.open) dlg.showModal(); requestAnimationFrame(frame);
}

export async function timePage(fees) {
  const c = await api('overview'), days = c.history.map((h) => h.day); if (days.length < 2) return none('Past prices are still loading, or your collection is empty. Check back in a minute.');
  let shown = c.history[0].value, seq = 0, wait; const big = el('div', { class: 'total' }), when = el('h2'), then = el('p'), lists = el('div', { class: 'cols' }), start = Math.max(0, days.findIndex((d) => Date.parse(d) >= Date.parse(days.at(-1)) - 91 * 864e5));
  const slider = el('input', { type: 'range', class: 'dial', min: 0, max: days.length - 1, value: start, 'aria-label': 'Day', oninput: () => { paint(); clearTimeout(wait); wait = setTimeout(load, 120); } });
  const top = Math.max(...c.history.map((h) => h.value)) || 1, bars = el('div', { class: 'skyline', 'aria-hidden': 'true' }, c.history.map((h, i) => el('i', { style: `--h:${h.value / top};--i:${i}` })));
  const paint = () => { const i = Number(slider.value), h = c.history[i], d = c.value - h.value; when.textContent = day(h.day, true); countTo(big, shown, h.value); shown = h.value; slider.setAttribute('aria-valuetext', `${day(h.day, true)}, ${money(h.value)}`); [...bars.children].forEach((b, n) => b.classList.toggle('on', n === i));
    then.replaceChildren(Math.abs(d) < .01 ? 'The same as today.' : d > 0 ? 'Good thing you kept them. They’re worth ' : 'Selling then would have beaten today by ', Math.abs(d) < .01 ? '' : el('b', { class: tone(d) }, money(Math.abs(d))), Math.abs(d) < .01 ? '' : d > 0 ? ' more today.' : ', before fees.'); };
  const load = guard(async () => { const mine = ++seq, r = await api(`time?day=${days[slider.value]}`); if (mine !== seq) return; const col = (t, l) => el('section', {}, el('h2', {}, t), el('div', { class: 'lines' }, l.length ? l.map((m, i) => line(m.card, `${money(m.was)} then · ${m.sub}`, [el('b', {}, money(m.now)), move(m.now - m.was, (m.now - m.was) / m.was)], () => openCard(m.card.pid, { sub: m.sub }), i)) : el('p', { class: 'soft' }, 'Nothing moved that way.'))); lists.replaceChildren(col('Climbed the most since', r.up), col('Fell the most since', r.down)); });
  view.replaceChildren(back(), el('h1', {}, 'Time machine'), el('p', { class: 'soft', style: 'margin:8px 0 26px' }, 'Drag to any day and see what the cards you own now were worth.'), when, big, then, el('div', { class: 'timebox' }, bars, slider), lists); paint(); load();
}

export async function sellPage(fees) {
  const c = await api('overview'); if (!c.items.length) return none('Add some cards first.');
  const st = { goal: Number(sessionStorage.goal) || 100, mode: 'few' }, out = el('div'), goal = el('input', { class: 'field', type: 'number', min: 1, step: 1, inputmode: 'decimal', value: st.goal, 'aria-label': 'Goal in dollars', oninput: () => { st.goal = Number(goal.value) || 0; sessionStorage.goal = st.goal; draw(); } });
  const why = { few: 'The fewest cards that get you there.', time: 'Cards closest to their 3 month high go first.', spare: 'Only extra copies. You keep one of everything.' };
  const draw = () => { if (!st.goal) return out.replaceChildren(el('p', { class: 'soft' }, 'Type a goal.')); const r = plan(c.items, st.goal, { mode: st.mode, ...fees }), stars = c.items.filter((i) => i.watched).length, fill = el('i');
    out.replaceChildren(el('p', { class: 'soft' }, why[st.mode]), el('h2', { style: 'margin-top:14px' }, !r.picks.length ? 'No cards fit that.' : r.reached ? `Sell ${plural(r.picks.length, 'card')} and keep about ${money(r.sum)}` : `That gets you about ${money(r.sum)} of ${money(st.goal)}`), el('div', { class: 'bar' }, fill),
      el('div', { class: 'lines', style: 'margin-top:16px' }, r.picks.map((p, i) => line(p.item.card, [p.item.grade || p.item.condition, p.item.sub, p.item.high ? (p.off < .03 ? 'near its 3 month high' : `${pct(p.off)} below its high`) : null].filter(Boolean).join(' · '), [el('b', {}, money(p.item.price)), el('span', { class: 'soft small' }, `you keep ${money(p.take)}`)], () => openCard(p.item.card.pid, { holding: p.item }), i))),
      el('p', { class: 'soft small', style: 'margin-top:18px' }, `After a ${fees.fee}% fee and ${money(fees.order)} per order, before shipping. Uses Near Mint prices, so played cards bring less. ${stars ? `Your ${plural(stars, 'starred entry').replace('entrys', 'entries')} ${stars === 1 ? 'is' : 'are'} never picked.` : 'Star a card to keep it out of this.'}`));
    requestAnimationFrame(() => { fill.style.transform = `scaleX(${Math.min(1, r.sum / st.goal)})`; }); };
  view.replaceChildren(back(), el('h1', {}, 'Sell planner'), el('div', { class: 'goal' }, el('span', {}, 'I want to make $'), goal), el('div', { class: 'controls' }, pills('How to choose', [['few', 'Fewest cards'], ['time', 'Best timing'], ['spare', 'Only spares']], st.mode, (v) => { st.mode = v; draw(); })), out); draw();
}

function finder(label, params, onpick) { // small search box with results under it
  const hits = el('div', { class: 'lines' }), q = el('input', { class: 'field', type: 'search', placeholder: label, 'aria-label': label, oninput: () => { clearTimeout(wait); wait = setTimeout(guard(async () => { const text = q.value.trim(); if (!text) return hits.replaceChildren(); const r = await api(`search?${new URLSearchParams({ q: text, ...params })}`); if (q.value.trim() !== text) return; hits.replaceChildren(...r.cards.slice(0, 8).flatMap((c) => c.subs.map((s) => ({ c, s }))).slice(0, 8).map(({ c, s }) => line(c, `${c.set} · ${s.sub}`, el('b', {}, money(s.now)), () => { onpick(c, s); q.value = ''; hits.replaceChildren(); q.focus(); }))); }), 180); } }); let wait; return [q, hits];
}
export async function packsPage() {
  const r = await api('packs'), diff = r.value - r.spent, pulls = [], list = el('div', { class: 'lines' }), sum = el('p', { class: 'soft' }); let product = null;
  const name = el('input', { class: 'field', name: 'name', required: true, maxlength: 120, oninput: () => { product = null; } }), cost = el('input', { class: 'field', name: 'cost', type: 'number', min: 0, step: '0.01', inputmode: 'decimal', required: true }), keepIt = el('input', { type: 'checkbox', checked: true });
  const draw = () => { list.replaceChildren(...pulls.map((p, i) => line(p.card, `${p.sub} · tap to take off`, el('b', {}, money(p.price)), () => { pulls.splice(i, 1); draw(); }))); sum.textContent = pulls.length ? `${plural(pulls.length, 'pull')} worth ${money(pulls.reduce((s, p) => s + (p.price ?? 0), 0))}` : ''; };
  const form = el('form', { class: 'packform note', onsubmit: guard(async (e) => { e.preventDefault(); await post('packs', { name: name.value, cost: cost.value, pid: product, keep: keepIt.checked, pulls: pulls.map((p) => ({ pid: p.card.pid, sub: p.sub })) }); toast('Opening saved.'); if (keepIt.checked && pulls.length) dispatchEvent(new Event('collection')); packsPage(); }) }, el('h2', {}, 'What did you open?'), ...finder('Find a pack or box', { sealed: 1 }, (c, s) => { name.value = `${c.name}`; product = c.pid; if (!cost.value) cost.value = s.now; }), el('div', { class: 'two' }, el('label', {}, 'Name', name), el('label', {}, 'What you paid $', cost)), el('h2', {}, 'What did you pull?'), ...finder('Find a card you pulled', { sealed: 0 }, (card, s) => { pulls.push({ card, sub: s.sub, price: s.now }); draw(); }), list, sum, el('label', { class: 'tick' }, keepIt, 'Also add the pulls to my collection'), el('button', { class: 'btn hot' }, 'Save opening'));
  const tile = (t, v, cls = '') => el('div', {}, el('span', { class: 'soft small' }, t), el('b', { class: cls }, v));
  view.replaceChildren(back(), el('h1', {}, 'Pack log'), r.packs.length ? el('div', {}, el('div', { class: 'counts' }, tile('Spent', money(r.spent)), tile('Pulls worth now', money(r.value)), tile(diff >= 0 ? 'Ahead' : 'Behind', signed(diff), tone(diff)), tile('Beat the price', `${r.wins} of ${r.packs.length}`))) : el('p', { class: 'soft', style: 'margin:8px 0 20px' }, 'Log what you open and see if ripping packs is paying off. Only the pulls you list are counted.'), form,
    ...r.packs.map((p, i) => { const d = p.value - p.cost; return el('section', { class: 'opening', style: `--i:${i}` }, el('div', { class: 'ohead' }, el('div', { class: 'grow' }, el('h2', {}, p.name), el('p', { class: 'soft small' }, `${day(p.day, true)} · paid ${money(p.cost)}`)), el('b', { class: tone(d) }, signed(d)), el('button', { class: 'btn icon', 'aria-label': `Delete ${p.name}`, onclick: guard(async (e) => { const b = e.currentTarget; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Delete?'; return; } await api(`packs?id=${p.id}`, { method: 'DELETE' }); packsPage(); }) }, '×')), el('div', { class: 'pulls' }, p.pulls.map((x) => el('button', { class: 'face', 'aria-label': x.card.name, onclick: () => openCard(x.card.pid, { sub: x.sub }) }, art(x.card), el('b', { class: 'small' }, money(x.now ?? x.was)))))); })); draw();
}

export async function badgesPage() {
  const { badges, fresh } = await api('badges'), got = badges.filter((b) => b.earned).length, val = (b, v) => (b.id.startsWith('value') || b.id.startsWith('grail') ? `$${Math.floor(v).toLocaleString()}` : b.id.startsWith('set') ? `${v}%` : Math.floor(v).toLocaleString());
  view.replaceChildren(back(), el('h1', {}, 'Badges'), el('p', { class: 'soft', style: 'margin:8px 0 24px' }, `${got} of ${badges.length} earned`), el('div', { class: 'medals' }, badges.map((b, i) => el('div', { class: `medal ${b.earned ? 'won' : ''} ${fresh.includes(b.id) ? 'fresh' : ''}`, style: `--i:${i};--p:${Math.min(1, b.have / b.goal)}` }, el('div', { class: 'disc' }, icon(b.icon)), el('b', {}, b.name), el('span', { class: 'soft small' }, b.text), el('span', { class: 'small' }, b.earned ? `Earned ${day(b.earned)}` : `${val(b, b.have)} of ${val(b, b.goal)}`), b.earned ? null : el('div', { class: 'bar' }, el('i', { style: 'transform:scaleX(var(--p))' }))))));
}

// "Is it any good?" in plain words, from the card's own numbers.
export function verdict(card, standing, s) {
  if (!standing || s?.now == null) return null; const { rank, total } = standing, out = [];
  out.push(rank === 1 ? `The most valuable card of ${total} in this set.` : rank <= 10 ? `Number ${rank} of ${total} in this set by price.` : rank <= total * .25 ? `Better than most: top ${Math.ceil(rank / total * 100)}% of its set by price.` : rank <= total * .6 ? 'Middle of the pack for its set.' : 'One of the common, cheaper cards in its set.');
  if (s.d30) { const m = (s.now - s.d30) / s.d30; out.push(Math.abs(m) < .03 ? 'Its price has been steady this month.' : `It’s ${m > 0 ? 'up' : 'down'} ${Math.abs(Math.round(m * 100))}% this month.`); }
  if (s.now < 2) out.push('Fees would eat most of a single sale, so trade it or sell it in a bundle.'); else if (s.now >= 20) out.push('Worth a sleeve and a hard case.');
  return el('p', { class: 'note verdict' }, el('b', {}, s.now >= 20 || rank <= 10 ? 'Yes, it’s a good one. ' : s.now >= 5 ? 'Decent. ' : 'Not a big one. '), out.join(' '));
}

export async function backupSection() {
  const { backups } = await api('backups'), box = el('section');
  const put = async (path, blob) => { const r = await api(path, { method: 'POST', body: blob ?? '' }); toast(`${plural(r.cards, 'card')} restored.`); dispatchEvent(new Event('collection')); };
  const row = (b) => el('tr', {}, el('td', {}, `${new Date(b.made).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}${b.name.includes('before') ? ', before a restore' : ''}`), el('td', {}, plural(b.cards, 'card')), el('td', {}, el('button', { class: 'btn', onclick: guard(async (e) => { const t = e.currentTarget; if (!t.dataset.sure) { t.dataset.sure = 1; t.textContent = 'Replace my collection?'; return; } await put(`restore?name=${encodeURIComponent(b.name)}`); }) }, 'Restore')));
  box.replaceChildren(el('h2', {}, 'Backups'), el('p', { class: 'soft' }, 'CardVault saves a copy every day and keeps the last 30. Download one now and then too, in case this computer breaks.'), el('div', { class: 'acts', style: 'margin:14px 0' }, el('a', { class: 'btn', href: '/api/backup.json', download: true }, 'Download a backup'), el('button', { class: 'btn', onclick: () => { const f = el('input', { type: 'file', accept: '.json' }); f.onchange = guard(() => put('restore', f.files[0])); f.click(); } }, 'Restore from a file')), backups.length ? el('details', {}, el('summary', {}, plural(backups.length, 'saved copy').replace('copys', 'copies')), el('div', { class: 'scroll' }, el('table', { class: 'backs' }, backups.map(row)))) : null); return box;
}

// The year as a few full screen cards you tap through.
const yearReview = guard(async () => {
  const c = await api('overview'); if (!c.items.length) return toast('Add some cards first.');
  const year = c.asOf.slice(0, 4), first = `${year}-01-01`, [t, packs, log, b] = await Promise.all([api(`time?day=${first}`), api('packs'), api('log'), api('badges')]);
  const priced = c.items.filter((i) => i.price != null).sort((x, y) => y.price - x.price), diff = t.now - t.value, mine = log.log.filter((l) => l.day.startsWith(year)), added = mine.filter((l) => l.kind === 'added').reduce((s, l) => s + l.qty, 0), sold = mine.filter((l) => l.kind === 'sold'), deal = priced.filter((i) => i.paid > 0 && i.price > i.paid).sort((x, y) => (y.price - y.paid) - (x.price - x.paid))[0], op = packs.packs.filter((p) => p.day.startsWith(year)), got = b.badges.filter((x) => x.earned?.startsWith(year)).length;
  const pic = (card) => tiltless(card), tiltless = (card) => el('div', { class: 'hero-card' }, art(card, true)), big = (v) => el('div', { class: 'total' }, v), pages = [];
  const add = (...kids) => pages.push(kids);
  add(el('h1', {}, `Your ${year} in cards`), el('div', { class: 'spread' }, priced.slice(0, 5).map((i, n, l) => el('div', { style: `--n:${n - (l.length - 1) / 2}` }, art(i.card, true)))), el('p', { class: 'soft' }, 'Tap to begin.'));
  add(el('p', {}, 'The cards you own now went from'), big(money(t.value)), el('p', {}, 'in January to'), big(money(t.now)), el('p', { class: tone(diff) }, `${signed(diff)} (${pct(diff / t.value)})`));
  if (t.up[0]) add(el('p', {}, 'Your biggest climber'), pic(t.up[0].card), el('h1', {}, t.up[0].card.name), el('p', {}, `${money(t.up[0].was)} to ${money(t.up[0].now)}`), move(t.up[0].now - t.up[0].was, (t.up[0].now - t.up[0].was) / t.up[0].was));
  if (t.down[0]) add(el('p', {}, 'The one that hurt'), pic(t.down[0].card), el('h1', {}, t.down[0].card.name), el('p', {}, `${money(t.down[0].was)} to ${money(t.down[0].now)}`), move(t.down[0].now - t.down[0].was, (t.down[0].now - t.down[0].was) / t.down[0].was));
  if (deal) add(el('p', {}, 'Your best buy'), pic(deal.card), el('h1', {}, deal.card.name), el('p', {}, `You paid ${money(deal.paid)}. It’s worth ${money(deal.price)}.`));
  if (op.length) { const d = op.reduce((s, p) => s + p.value - p.cost, 0); add(el('p', {}, `You logged ${plural(op.length, 'opening')}`), big(signed(d)), el('p', {}, d >= 0 ? 'Luck was on your side.' : 'The packs won this year.')); }
  if (priced[0]) add(el('p', {}, 'The crown of your collection'), pic(priced[0].card), el('h1', {}, priced[0].card.name), big(money(priced[0].price)));
  add(el('h1', {}, 'That’s a wrap'), el('div', { class: 'counts wrapup' }, [['Cards added', added], ['Sales', sold.length], ['Games', c.byGame.length], ['Badges earned', got]].map(([k, v]) => el('div', {}, el('b', {}, v.toLocaleString()), el('span', { class: 'soft' }, k)))));
  let at = 0; const bars = el('div', { class: 'storybar' }, pages.map(() => el('i'))), stage = el('div', { class: 'story' });
  const show = () => { stage.replaceChildren(el('div', { class: 'scene' }, pages[at].map((k, i) => { k.style.setProperty('--i', i); return k; }))); [...bars.children].forEach((x, i) => x.classList.toggle('on', i <= at)); prev.disabled = !at; next.textContent = at === pages.length - 1 ? 'Done' : 'Next'; };
  const go = (d) => { if (at + d >= pages.length) return dlg.close(); at = Math.max(0, at + d); show(); }, prev = el('button', { class: 'btn', onclick: () => go(-1) }, 'Back'), next = el('button', { class: 'btn hot', onclick: () => go(1) }, 'Next');
  stage.addEventListener('click', (e) => go(e.clientX < innerWidth * .3 ? -1 : 1)); const keys = (e) => { const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (k) { e.preventDefault(); e.stopImmediatePropagation(); go(k); } }; dlg.addEventListener('keydown', keys, true); dlg.addEventListener('close', () => dlg.removeEventListener('keydown', keys, true), { once: true });
  dlg.replaceChildren(el('div', { class: 'vtop' }, bars, el('button', { class: 'btn icon', 'aria-label': 'Close', onclick: () => dlg.close() }, '×')), stage, el('div', { class: 'vbar' }, prev, next)); show(); dlg.showModal(); next.focus();
});
