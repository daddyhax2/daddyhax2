import { $, api, art, chart, cut, day, el, guard, money, move, pct, pills, post, RANGES, tilt, toast } from './ui.js';
import { takePhoto } from './camera.js';
import { targetForm } from './more.js';
import { gradeCheck } from './stack.js';
import { verdict } from './play.js';
const sheet = $('#sheet');
export const CONDITIONS = ['Near Mint', 'Lightly Played', 'Moderately Played', 'Heavily Played', 'Damaged'];
const GRADES = ['', 'PSA 10', 'PSA 9', 'PSA 8', 'PSA 7', 'BGS 10', 'BGS 9.5', 'BGS 9', 'CGC 10', 'CGC 9', 'SGC 10', 'SGC 9', 'TAG 10'];
sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); });
const changed = () => dispatchEvent(new Event('collection'));

// photo: the picture just scanned, reused for the condition check so you don't take it twice
export async function openCard(pid, { holding = null, photo = null, sub = null } = {}) {
  const close = el('button', { class: 'btn close', 'aria-label': 'Close', onclick: () => sheet.close() }, '×'), detail = el('div', { class: 'detail' }, el('p', { class: 'soft' }, 'Loading prices…'));
  sheet.replaceChildren(close, detail); if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0;
  let d; try { d = await api(`card?pid=${pid}`); } catch (e) { return detail.replaceChildren(el('p', {}, e.message)); }
  const { card } = d, subs = card.subs.filter((s) => !s.sub.startsWith('graded:')), names = subs.length ? subs.map((s) => s.sub) : ['Normal'];
  if (holding && !names.includes(holding.sub)) names.push(holding.sub);
  let finish = holding?.sub ?? (names.includes(sub) ? sub : names[0]), range = 91;
  const price = el('div', { class: 'big-price' }), moves = el('div', { class: 'facts' }), hist = el('section'), ebay = el('div'), check = el('div', { class: 'check' });
  const options = el('div', { class: 'finishes', role: 'radiogroup', 'aria-label': 'Finish' });
  const draw = () => {
    options.replaceChildren(...names.map((n) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(n === finish), onclick: () => { finish = n; draw(); } }, el('b', {}, n), el('span', {}, money(subs.find((s) => s.sub === n)?.now)))));
    const s = subs.find((x) => x.sub === finish); price.textContent = money(s?.now);
    moves.replaceChildren(...[['1 day', s?.d1], ['7 days', s?.d7], ['30 days', s?.d30]].filter(([, w]) => w).map(([t, w]) => el('span', {}, move(s.now - w, (s.now - w) / w), el('span', { class: 'soft small' }, ` ${t}`))), s?.low != null ? el('span', { class: 'soft small' }, `Lowest listing ${money(s.low)}`) : '');
    const h = d.history[finish] ?? [], box = el('div'), plot = () => { const c = cut(h, range), hi = c.reduce((a, p) => (p.value > a.value ? p : a), c[0]), lo = c.reduce((a, p) => (p.value < a.value ? p : a), c[0]); box.replaceChildren(chart(c, `${card.name} price`, { W: 520, H: 210 }), el('p', { class: 'soft small' }, `High ${money(hi.value)} on ${day(hi.day)}, low ${money(lo.value)} on ${day(lo.day)}`)); };
    if (h.length > 1) { plot(); hist.replaceChildren(el('h2', {}, 'Price history'), pills('Time range', RANGES.slice(1).map(([t, n]) => [n, t]), range, (v) => { range = v; plot(); }), box); }
    else hist.replaceChildren(el('p', { class: 'soft small' }, 'Star this card or add it to load its past prices.'));
    ebay.replaceChildren(el('a', { class: 'btn', target: '_blank', rel: 'noopener', href: d.links[finish] ?? Object.values(d.links)[0] }, 'See sold listings on eBay'));
    if (d.ebay) api(`sold?${new URLSearchParams({ pid, sub: finish })}`).then((r) => r.sales && ebay.prepend(el('h2', {}, r.sales.length ? `eBay sold median ${money(r.median)}` : 'No eBay sales in 90 days'), el('div', { class: 'scroll' }, el('table', {}, r.sales.slice(0, 20).map((x) => el('tr', {}, el('td', {}, x.title), el('td', {}, money(x.price)))))))).catch(() => {});
  };
  const star = el('button', { class: 'btn icon', type: 'button', 'aria-pressed': String(d.watched), 'aria-label': 'Watch this card', onclick: guard(async () => { const on = star.getAttribute('aria-pressed') !== 'true'; await post('watch', { pid, on }); star.setAttribute('aria-pressed', String(on)); toast(on ? 'On your watchlist.' : 'Off your watchlist.'); }) }, '★');
  const condition = el('select', { class: 'field', name: 'condition' }, CONDITIONS.map((c) => el('option', { selected: holding?.condition === c }, c)));
  const mine = el('label', { class: 'wide', hidden: !holding?.grade && holding?.override == null && subs.length > 0 }, 'Your price (used instead of the market)', el('input', { class: 'field', name: 'override', type: 'number', min: 0, step: '0.01', placeholder: 'Leave empty to use the market', value: holding?.override }));
  const grade = el('select', { class: 'field', name: 'grade', onchange: () => { mine.hidden = !grade.value && subs.length > 0; } }, GRADES.map((g) => el('option', { value: g, selected: holding?.grade === g }, g || 'Not graded')));
  const canFoil = names.includes('Reverse Holofoil') && names.length > 1, stage = el('div', { class: 'big' }, art(card, true)); tilt(stage, 14);

  const inspect = async (blob) => {
    check.replaceChildren(el('p', { class: 'soft' }, 'Checking corners, edges and centering…'), el('div', { class: 'bar scanbar' }, el('i')));
    try { const r = await post(`condition?pid=${pid}`, blob); check.replaceChildren(...report(r)); if (r.ok && r.suggestion && !holding) condition.value = r.suggestion; } catch (e) { check.replaceChildren(el('p', { class: 'note' }, e.message)); }
  };
  const foil = guard(async () => {
    const a = await takePhoto('Photo 1 of 2: hold the card flat'); if (!a) return;
    const b = await takePhoto('Photo 2 of 2: tilt the top away from you'); if (!b) return;
    check.replaceChildren(el('p', { class: 'soft' }, 'Looking for where the shine moved…'), el('div', { class: 'bar scanbar' }, el('i')));
    const head = new DataView(new ArrayBuffer(4)); head.setUint32(0, a.size); let r;
    try { r = await post(`foil?pid=${pid}`, new Blob([head, a, b])); } catch (e) { return check.replaceChildren(el('p', { class: 'note' }, e.message)); }
    if (!r.ok) return check.replaceChildren(el('p', { class: 'note' }, r.why));
    const f = names.includes(r.finish) ? r.finish : r.finish && r.finish !== 'Reverse Holofoil' ? names.find((n) => n !== 'Reverse Holofoil') : null; if (f) { finish = f; draw(); }
    const where = { Holofoil: 'The shine moved inside the picture.', 'Reverse Holofoil': 'The shine moved around the picture, not in it.', Normal: 'Nothing flashed between the two photos.' }[r.finish] ?? 'The shine moved everywhere, so I can’t tell. Pick the finish yourself.';
    check.replaceChildren(el('div', { class: 'note' }, el('b', {}, f ? `${r.sure ? 'This is' : 'Probably'} ${f}` : 'Not sure'), el('p', {}, where)));
  });
  const form = el('form', { onsubmit: guard(async (e) => {
    e.preventDefault(); const v = { ...Object.fromEntries(new FormData(form)), sub: finish, pid }; if (mine.hidden) v.override = null;
    if (holding) await post(`holdings?id=${holding.id}`, v, 'PATCH'); else await post('holdings', v); sheet.close(); toast(holding ? 'Saved.' : `${card.name} is in your collection.`); changed();
  }) }, el('label', {}, 'Condition', condition), el('label', {}, 'Grade', grade), el('label', {}, 'How many', el('input', { class: 'field', name: 'qty', type: 'number', min: 1, max: 9999, step: 1, value: holding?.qty ?? 1, required: true })),
  el('label', {}, 'Paid each (optional)', el('input', { class: 'field', name: 'paid', type: 'number', min: 0, step: '0.01', inputmode: 'decimal', placeholder: '$', value: holding?.paid })), mine, el('div', { class: 'sticky wide' }, el('button', { class: 'btn hot' }, holding ? 'Save changes' : 'Add to collection'), star));
  const owned = holding ? [] : d.owned, sell = el('div', { class: 'sell' });
  if (holding) sell.append(el('button', { class: 'btn', type: 'button', onclick: () => {
    const p = el('input', { class: 'field', type: 'number', min: 0, step: '0.01', 'aria-label': 'Sold for, each', placeholder: 'Sold for, each', value: subs.find((s) => s.sub === finish)?.now }), n = el('input', { class: 'field', type: 'number', min: 1, max: holding.qty, value: 1, 'aria-label': 'How many sold' });
    sell.replaceChildren(el('div', { class: 'sellrow' }, p, n, el('button', { class: 'btn hot', type: 'button', onclick: guard(async () => { await post('take', { ids: [holding.id], kind: 'sold', qty: n.value, price: p.value }); sheet.close(); toast('Sale recorded.'); changed(); }) }, 'Record sale')));
  } }, 'I sold this'), el('button', { class: 'btn', type: 'button', onclick: guard(async (e) => { const b = e.currentTarget; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to remove'; return; } await post('take', { ids: [holding.id], kind: 'removed' }); sheet.close(); toast(`${card.name} removed.`); changed(); }) }, 'Remove'));
  detail.replaceChildren(el('div', {}, stage, el('div', { class: 'tools2' }, card.cat && !card.sealed ? el('button', { class: 'btn', type: 'button', onclick: guard(async () => { const b = await takePhoto('Lay the card flat on a plain, dark surface'); if (b) inspect(b); }) }, 'Check condition') : null, canFoil ? el('button', { class: 'btn', type: 'button', onclick: foil }, 'Holo or reverse?') : null), check),
    el('div', {}, el('h1', { style: 'padding-right:44px' }, card.name), el('p', { class: 'soft', style: 'margin:6px 0 16px' }, [card.game, card.set, card.number, card.rarity].filter(Boolean).join(' · ')), price, moves, verdict(card, d.standing, subs.at(-1)), options,
      owned.length ? el('p', { class: 'note small' }, `You own ${owned.map((o) => `${o.qty} ${o.grade || o.sub}`).join(', ')}.`) : null, form, sell, hist, subs.length ? el('section', {}, el('h2', {}, 'Price alert'), targetForm(pid, () => finish)) : null, subs.length && !card.sealed && !holding?.grade ? gradeCheck(() => subs.find((s) => s.sub === finish)?.now, d.slabs) : null, ebay));
  draw(); if (photo && card.cat && !card.sealed) inspect(photo);
}

const LEVEL = ['Clean', 'Light wear', 'Worn'];
function report(r) {
  if (!r.ok) return [el('p', { class: 'note' }, r.why)];
  const boxes = [...(r.corners ?? []), ...(r.edges ?? [])].filter((z) => z.level).map((z) => ({ ...z, label: `${z.name}: ${LEVEL[z.level].toLowerCase()}` })).concat(r.marks.map((m) => ({ box: m.box, level: 2, label: m.long ? 'Possible crease or scratch' : 'Mark or glare' })));
  const side = (v) => (v == null ? 'No plain border to measure' : `${v}/${100 - v}`), worst = (l) => (l ? LEVEL[Math.max(...l.map((z) => z.level))] : 'White border hides wear');
  return [el('div', { class: 'shot' }, el('img', { src: r.image, alt: 'Your card, flattened' }), boxes.map((b, i) => el('i', { class: `spot l${b.level}`, title: b.label, style: `left:${b.box[0] * 100}%;top:${b.box[1] * 100}%;width:${b.box[2] * 100}%;height:${b.box[3] * 100}%;--i:${i}` }))),
    el('h2', {}, r.suggestion ? `Looks ${r.suggestion}` : 'Couldn’t judge this one'),
    el('table', {}, [['Corners', worst(r.corners)], ['Edges', worst(r.edges)], ['Front marks', !r.surfaceClear ? 'Too much shine to tell' : r.marks.length ? `${r.marks.length} to look at` : 'None seen'], ['Centering, left to right', side(r.centering.leftRight)], ['Centering, top to bottom', side(r.centering.topBottom)]].map(([a, b]) => el('tr', {}, el('td', {}, a), el('td', {}, b)))),
    el('p', { class: 'soft small' }, r.blurry ? 'The photo is a bit blurry. A sharper one gives a better answer.' : 'An estimate from the front only. Fine scratches and the back aren’t checked.')];
}
