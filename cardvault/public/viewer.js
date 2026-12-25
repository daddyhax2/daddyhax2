// Full screen browsing: a nine-pocket binder you page through, or one card at a time.
import { $, art, calm, el, money, move, pills, tilt } from './ui.js';
import { openCard } from './card.js';
const dlg = $('#viewer'); let list = [], at = 0, mode = 'pages', busy = false, stage;
const pages = () => Math.ceil(list.length / 9);
function sheet(n) {
  const cells = list.slice(n * 9, n * 9 + 9);
  return el('div', { class: 'page' }, Array.from({ length: 9 }, (_, i) => { const h = cells[i]; return h ? el('button', { class: 'pocket', 'aria-label': h.card.name, onclick: () => { at = n * 9 + i; mode = 'one'; draw(); } }, art(h.card, true), h.qty > 1 ? el('span', { class: 'qty' }, `×${h.qty}`) : null) : el('span', { class: 'pocket' }); }));
}
const slide = (i, k) => { const h = list[i]; return el('div', { class: 'slide', style: `--k:${k}`, 'aria-hidden': String(k !== 0) }, h ? tilt(el('div', { class: 'big' }, art(h.card, true)), 14) : null); };
function facts(h) {
  return el('div', { class: 'onefacts' }, el('h1', {}, h.card.name), el('p', { class: 'soft' }, [h.card.set, h.card.number, h.grade || h.condition, h.sub].filter(Boolean).join(' · ')), el('div', { class: 'big-price' }, money(h.price)),
    el('div', { class: 'facts', style: 'justify-content:center' }, h.pct1 != null ? move(h.price - h.d1, h.pct1) : null, h.high && h.low ? el('span', { class: 'soft small' }, `3 month range ${money(h.low.price)} to ${money(h.high.price)}`) : null, h.qty > 1 ? el('span', { class: 'soft small' }, `You own ${h.qty}`) : null), el('button', { class: 'btn', onclick: () => openCard(h.card.pid, { holding: h }) }, 'Details'));
}
function draw() {
  const total = mode === 'pages' ? pages() : list.length, pos = mode === 'pages' ? Math.floor(at / 9) : at;
  stage = el('div', { class: `stage ${mode}` }, mode === 'pages' ? el('div', { class: 'book' }, sheet(pos)) : [el('div', { class: 'reel' }, [-1, 0, 1].map((k) => slide(at + k, k))), facts(list[at])]);
  const count = el('span', { class: 'count' }, `${mode === 'pages' ? 'Page' : 'Card'} ${pos + 1} of ${total}`);
  dlg.replaceChildren(el('div', { class: 'vtop' }, pills('View', [['pages', 'Pages'], ['one', 'One by one']], mode, (m) => { mode = m; draw(); }), el('button', { class: 'btn icon', 'aria-label': 'Close', onclick: () => dlg.close() }, '×')), stage,
    el('div', { class: 'vbar' }, el('button', { class: 'btn', disabled: pos === 0, onclick: () => go(-1) }, 'Back'), count, el('button', { class: 'btn', disabled: pos >= total - 1, onclick: () => go(1) }, 'Next')));
}
async function go(dir) {
  if (busy) return; const one = mode === 'one', pos = one ? at : Math.floor(at / 9), to = pos + dir; if (to < 0 || to >= (one ? list.length : pages())) return;
  busy = true; const ease = { duration: calm.matches ? 0 : one ? 320 : 620, easing: 'cubic-bezier(.3,.7,.2,1)' };
  try {
    if (one) { await Promise.all([...stage.querySelectorAll('.slide')].map((s) => s.animate([{ translate: '0' }, { translate: `${-dir * 78}%` }], ease).finished)); at = to; }
    else {
      const book = $('.book', stage), next = sheet(to), old = $('.page', book); // the outer sheet swings on the binder's rings
      if (dir > 0) { book.prepend(next); old.classList.add('turning'); await old.animate([{ transform: 'rotateY(0)' }, { transform: 'rotateY(-125deg)', opacity: 1, offset: .85 }, { transform: 'rotateY(-150deg)', opacity: 0 }], ease).finished; }
      else { next.classList.add('turning'); book.append(next); await next.animate([{ transform: 'rotateY(-150deg)', opacity: 0 }, { transform: 'rotateY(-125deg)', opacity: 1, offset: .15 }, { transform: 'rotateY(0)' }], ease).finished; }
      at = to * 9;
    }
  } finally { busy = false; } draw();
}
let x0 = null; dlg.addEventListener('pointerdown', (e) => { x0 = e.clientX; }); dlg.addEventListener('pointerup', (e) => { const d = e.clientX - (x0 ?? e.clientX); x0 = null; if (Math.abs(d) > 50) go(d < 0 ? 1 : -1); });
dlg.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); go(d); } });
export function openViewer(items, start = 'pages', index = 0) { if (!items.length) return; list = items; at = index; mode = start; draw(); if (!dlg.open) dlg.showModal(); }
