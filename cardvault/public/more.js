// Sets, alerts, phone setup and the passcode screen.
import { $, api, art, calm, el, guard, money, pills, post, tilt, toast } from './ui.js';
import { openCard } from './card.js';
const view = $('#view');
const NS = 'http://www.w3.org/2000/svg';
const back = (href, t) => el('a', { class: 'more back', href }, t);
function ring(part, size = 76) { // fills up when it appears
  const s = document.createElementNS(NS, 'svg'), R = 32, C = 2 * Math.PI * R; s.setAttribute('viewBox', '0 0 76 76'); s.setAttribute('class', 'ring'); s.setAttribute('width', size); s.setAttribute('aria-hidden', 'true');
  for (const c of ['track', 'arc']) { const n = document.createElementNS(NS, 'circle'); n.setAttribute('class', c); n.setAttribute('cx', 38); n.setAttribute('cy', 38); n.setAttribute('r', R); s.append(n); if (c === 'arc') { n.style.strokeDasharray = C; n.style.strokeDashoffset = C * (1 - part); if (!part) n.style.opacity = 0; if (!calm.matches) n.animate([{ strokeDashoffset: C }, { strokeDashoffset: C * (1 - part) }], { duration: 900, easing: 'cubic-bezier(.2,.8,.2,1)' }); } }
  const t = document.createElementNS(NS, 'text'); t.setAttribute('x', 38); t.setAttribute('y', 43); t.textContent = `${part > 0 && part < .01 ? '<1' : Math.floor(part * 100)}%`; s.append(t); return s;
}
const cost = (c) => (c.owned === c.total ? 'Complete!' : `${money(c.cost)} to finish${c.unpriced ? `, plus ${c.unpriced} with no price` : ''}`);

export async function setsPage() {
  const [, cat, grp] = location.hash.split('/'); if (grp) return setPage(cat, grp);
  const { sets } = await api('sets');
  view.replaceChildren(back('#portfolio', 'Back to portfolio'), el('h1', {}, 'Sets'), sets.length ? el('p', { class: 'soft', style: 'margin:8px 0 22px' }, 'How far along you are in every set you own a card from.') : el('p', { class: 'soft' }, 'Add a card and its set shows up here.'),
    el('div', { class: 'games' }, sets.map((s, i) => el('a', { class: 'game setrow', style: `--i:${Math.min(i, 14)}`, href: `#sets/${s.cat}/${s.grp}` }, ring(s.main.owned / s.main.total), el('span', { class: 'grow' }, el('b', {}, s.name), el('span', { class: 'soft small' }, `${s.main.owned} of ${s.main.total}${s.all.owned > s.main.owned ? `, plus ${s.all.owned - s.main.owned} secret` : ''} · ${s.game}`), el('span', { class: 'small' }, cost(s.main)))))));
}
const at = {};
async function setPage(cat, grp) {
  const s = await api(`set?cat=${Number(cat)}&grp=${Number(grp)}`), hasMore = s.all.total > s.main.total; let show = at.show ?? 'all', full = hasMore && (at.full ?? !s.main.owned), limit = 120;
  const head = el('div', { class: 'sethead' }), grid = el('div', { class: 'grid setgrid' }); let list = [];
  const tile = (x, i) => tilt(el('button', { class: `tile face ${x.owned ? '' : 'gap'}`, style: `--i:${Math.min(i, 20)}`, 'aria-label': `${x.card.name}, ${x.owned ? 'owned' : 'missing'}`, onclick: () => openCard(x.card.pid) }, art(x.card), el('b', {}, x.card.name), el('span', { class: 'soft small' }, `${x.key} · ${x.owned ? (x.owned > 1 ? `You have ${x.owned}` : 'You have it') : money(x.price)}`)));
  const draw = () => { const c = full ? s.all : s.main; limit = 120; list = s.slots.filter((x) => (full || x.main) && (show === 'all' || (show === 'have') === !!x.owned)); if (show === 'gaps') list.sort((a, b) => (a.price ?? 1e9) - (b.price ?? 1e9));
    head.replaceChildren(ring(c.owned / c.total, 110), el('div', {}, el('h1', {}, s.name), el('p', { class: 'soft' }, `${c.owned} of ${c.total} cards`), el('p', {}, el('b', {}, cost(c)))));
    grid.replaceChildren(...(list.length ? list.slice(0, limit).map(tile) : [el('p', { class: 'soft' }, show === 'gaps' ? 'Nothing missing. You finished it!' : 'None yet.')])); };
  const end = el('div', { style: 'height:1px' }); new IntersectionObserver((e) => { if (e[0].isIntersecting && limit < list.length) { const from = limit; limit += 120; grid.append(...list.slice(from, limit).map(tile)); } }).observe(end);
  view.replaceChildren(back('#sets', 'All sets'), head, el('div', { class: 'controls' }, pills('Show', [['all', 'All'], ['gaps', 'Missing'], ['have', 'Owned']], show, (v) => { at.show = show = v; draw(); }), hasMore ? pills('Which cards', [[false, 'Main set'], [true, 'With secret cards']], full, (v) => { at.full = full = v; draw(); }) : null), grid, end,
    el('p', { class: 'soft small', style: 'margin-top:24px' }, 'Cost adds up the cheapest version of each missing card at today’s Near Mint market price, before shipping. Any version you own counts.')); draw();
}

const SAY = { above: (e) => ['Hit your target', `Reached ${money(e.price)}. You asked for ${money(e.ref)}.`], below: (e) => ['Hit your target', `Fell to ${money(e.price)}. You asked for ${money(e.ref)}.`], spike: (e) => ['Jumped', `${money(e.ref)} to ${money(e.price)} in a day.`], drop: (e) => ['Dropped', `${money(e.ref)} to ${money(e.price)} in a day.`], high: (e) => ['3 month high', e.held ? `${money(e.price)}, above ${money(e.ref)}. Worth a look if you were planning to sell.` : `${money(e.price)}, above ${money(e.ref)}.`], low: (e) => ['3 month low', e.held ? `${money(e.price)}, below ${money(e.ref)}.` : `${money(e.price)}, below ${money(e.ref)}.`] };
export async function alertsPage() {
  const a = await api('alerts'), days = Map.groupBy(a.events, (e) => e.day);
  const row = (card, tag, cls, under, extra, i) => el('div', { class: 'line alert', style: `--i:${i}` }, el('button', { class: 'open', onclick: () => openCard(card.pid) }, el('div', { class: 'mini' }, art(card)), el('span', { class: 'grow' }, el('b', {}, card.name), el('span', { class: 'soft small wrap' }, under))), el('span', { class: `tag ${cls}` }, tag), extra);
  view.replaceChildren(el('h1', {}, 'Alerts'), el('p', { class: 'soft', style: 'margin:8px 0 26px;max-width:64ch' }, `Checked once a day when new prices arrive: your price targets, moves of 10% or more, and 3 month highs and lows on cards worth $5 or more that you own or starred.${a.push ? '' : ' To get them on your phone, set NTFY_URL in the .env file.'}`),
    a.targets.length ? el('section', {}, el('h2', {}, 'Your targets'), el('div', { class: 'lines' }, a.targets.map((t, i) => row(t.card, t.hit ? 'Hit' : 'Waiting', t.hit ? 'up' : 'soft', `${t.sub} · tell me ${t.dir} ${money(t.price)} · now ${money(t.card.subs.find((s) => s.sub === t.sub)?.now)}`, el('button', { class: 'btn icon', 'aria-label': `Remove target for ${t.card.name}`, onclick: guard(async () => { await api(`targets?id=${t.id}`, { method: 'DELETE' }); alertsPage(); }) }, '×'), i)))) : '',
    ...(days.size ? [...days].map(([d, l]) => el('section', {}, el('h2', {}, new Date(`${d}T12:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })), el('div', { class: 'lines' }, l.map((e, i) => { const [tag, text] = SAY[e.kind](e); return row(e.card, tag, ['above', 'spike', 'high'].includes(e.kind) ? 'up' : 'down', `${e.sub} · ${text}`, null, i); })))) : [el('p', { class: 'note' }, 'Nothing yet. Open any card and set a price to watch for.')]));
  await post('seen', {}); badge(0);
}
export const badge = (n) => { const b = $('#bell i'); b.hidden = !n; b.textContent = n > 99 ? '99+' : n; $('#bell').setAttribute('aria-label', n ? `Alerts, ${n} new` : 'Alerts'); };
// "Tell me when it hits $__", for the card sheet
export function targetForm(pid, sub) {
  const input = el('input', { class: 'field', type: 'number', min: .01, step: '0.01', inputmode: 'decimal', placeholder: 'Target price', 'aria-label': 'Target price', required: true });
  return el('form', { class: 'target', onsubmit: guard(async (e) => { e.preventDefault(); const r = await post('targets', { pid, sub: sub(), price: input.value }); toast(`I’ll flag it when it ${r.dir === 'above' ? 'climbs to' : 'falls to'} ${money(Number(input.value))}.`); input.value = ''; }) }, input, el('button', { class: 'btn' }, 'Alert me'));
}

export async function phoneSection() {
  const box = el('section'), draw = (p) => {
    const kids = [el('h2', {}, 'Use it on your phone')];
    if (!p.local) kids.push(el('p', { class: 'soft' }, 'You’re connected with your passcode. Change this on the computer running CardVault.'));
    else {
      const code = el('input', { class: 'field', type: 'password', autocomplete: 'new-password', minlength: 6, placeholder: p.passcode ? 'New passcode (optional)' : 'Choose a passcode', 'aria-label': 'Passcode' });
      if (p.on && p.url) { const n = Math.sqrt(p.qr.length), q = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path'); q.setAttribute('viewBox', `-3 -3 ${n + 6} ${n + 6}`); q.setAttribute('class', 'qr'); q.setAttribute('role', 'img'); q.setAttribute('aria-label', `Code for ${p.url}`); path.setAttribute('d', [...p.qr].map((v, i) => (v === '1' ? `M${i % n},${Math.floor(i / n)}h1v1h-1z` : '')).join('')); q.append(path);
        kids.push(el('div', { class: 'pair' }, q, el('div', {}, el('p', {}, el('b', {}, 'Scan this with your phone camera'), ', on the same wifi, then enter your passcode.'), el('p', { class: 'soft small' }, p.url), el('p', { class: 'soft small' }, 'To keep it like an app: Share, then Add to Home Screen. This computer has to stay on.')))); }
      else kids.push(el('p', { class: 'soft' }, 'Opens CardVault to phones on your home wifi, locked with a passcode. Don’t switch it on over public wifi, because the connection isn’t encrypted.'));
      if (p.error) kids.push(el('p', { class: 'note' }, p.error));
      const send = (on) => guard(async (e) => { e.preventDefault(); draw(await post('phone', { on, passcode: code.value })); toast(on ? (code.value ? 'Passcode saved.' : 'Phone access is on.') : 'Phone access is off.'); });
      kids.push(el('form', { class: 'target', onsubmit: send(true) }, code, el('button', { class: `btn ${p.on ? '' : 'hot'}` }, p.on ? 'Change passcode' : 'Turn on'), p.on ? el('button', { class: 'btn', type: 'button', onclick: send(false) }, 'Turn off') : null));
    }
    box.replaceChildren(...kids);
  };
  draw(await api('phone')); return box;
}
export function lockScreen(done) {
  const code = el('input', { class: 'field', type: 'password', autocomplete: 'current-password', 'aria-label': 'Passcode', placeholder: 'Passcode', required: true });
  const form = el('form', { class: 'lock', onsubmit: async (e) => { e.preventDefault(); try { await post('login', { passcode: code.value }); document.body.classList.remove('locked'); done(); } catch (x) { toast(x.message); code.value = ''; code.focus(); if (!calm.matches) form.animate([0, -10, 9, -6, 4, 0].map((v) => ({ translate: `${v}px` })), 380); } } }, el('img', { src: '/icon.svg', alt: '', width: 88 }), el('h1', {}, 'Your vault is locked'), code, el('button', { class: 'btn hot' }, 'Unlock'));
  document.body.classList.add('locked'); view.replaceChildren(form); code.focus();
}
