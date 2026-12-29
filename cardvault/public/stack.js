// Scan many cards in one go, and the grading sums in the card sheet.
import { $, api, art, el, guard, money, plural, post, signed, toast, tone } from './ui.js';
import { gradeMath } from './grade.js';
const view = $('#view'); let rows = [], busy = false;
export function stackPage() {
  const list = el('div', { class: 'stack' }), foot = el('div', { class: 'sticky' }), status = el('p', { class: 'soft', role: 'status' });
  const live = () => list.isConnected;
  const total = () => { const on = rows.filter((r) => r.on && r.card), left = rows.filter((r) => !r.done).length; status.textContent = left ? `Reading your photos, ${rows.length - left} of ${rows.length} done…` : rows.length ? 'Check each one, then add them.' : '';
    foot.replaceChildren(on.length ? el('button', { class: 'btn hot', disabled: busy && !!left, onclick: guard(async (e) => { e.currentTarget.disabled = true; let n = 0; try { for (const r of on) { await post('holdings', { pid: r.card.pid, sub: r.sub, qty: 1 }); rows.splice(rows.indexOf(r), 1); n++; } } finally { if (n) toast(`${plural(n, 'card')} added.`); draw(); } }) }, `Add ${plural(on.length, 'card')} · ${money(on.reduce((s, r) => s + (r.card.subs.find((x) => x.sub === r.sub)?.now ?? 0), 0))}`) : ''); };
  const choose = (r, card) => { r.card = card; r.sub = card?.subs.length ? card.subs[0].sub : 'Normal'; };
  const row = (r, i) => el('div', { class: `stackrow ${r.done && !r.on ? 'off' : ''}`, style: `--i:${Math.min(i, 12)}` }, el('img', { class: 'snap', src: r.url, alt: 'Your photo' }), r.card ? art(r.card) : el('div', { class: `art ${r.done ? '' : 'wait'}` }),
    el('div', { class: 'grow' }, !r.done ? el('b', {}, 'Waiting…') : r.error ? [el('b', {}, 'Couldn’t read this one'), el('span', { class: 'soft small wrap' }, r.error)] : [
      el('b', {}, r.card.name), el('span', { class: 'soft small' }, `${r.sure ? '' : 'Not sure. '}${r.card.set} · ${r.card.number}`),
      el('div', { class: 'choice' }, el('select', { class: 'field', 'aria-label': 'Which card is it?', onchange: (e) => { choose(r, r.cards[e.target.value]); r.on = true; draw(); } }, r.cards.slice(0, 20).map((c, n) => el('option', { value: n, selected: c === r.card }, `${c.name} · ${c.set} · ${c.number}`))),
        r.card.subs.length ? el('select', { class: 'field', 'aria-label': 'Finish', onchange: (e) => { r.sub = e.target.value; total(); } }, r.card.subs.map((s) => el('option', { value: s.sub, selected: s.sub === r.sub }, `${s.sub} ${money(s.now)}`))) : null)]),
    r.card ? el('input', { type: 'checkbox', checked: r.on, 'aria-label': `Add ${r.card.name}`, onchange: (e) => { r.on = e.target.checked; draw(); } }) : el('button', { class: 'btn icon', 'aria-label': 'Take off the list', onclick: () => { rows = rows.filter((x) => x !== r); draw(); } }, '×'));
  const draw = () => { if (live()) { list.replaceChildren(...rows.map(row)); total(); } };
  const work = async () => { if (busy) return; busy = true; try { for (let r; (r = rows.find((x) => !x.done));) { try { const out = await post('scan?cat=', r.file); r.cards = out.cards; r.sure = out.read.sure; if (out.cards.length) { choose(r, out.cards[0]); r.on = r.sure; } else r.error = 'Try a closer photo without glare, or search for it.'; } catch (e) { r.error = e.message; } r.done = true; pageDraw(); } } finally { busy = false; pageDraw(); } };
  pageDraw = draw;
  const pick = () => { const f = el('input', { type: 'file', accept: 'image/*', multiple: true }); f.onchange = () => { rows.push(...[...f.files].slice(0, 60).map((file) => ({ file, url: URL.createObjectURL(file), done: false, on: false }))); draw(); work(); }; f.click(); };
  view.replaceChildren(el('a', { class: 'more back', href: '#portfolio' }, 'Back to portfolio'), el('h1', {}, 'Scan a stack'), el('p', { class: 'soft', style: 'margin:8px 0 18px;max-width:60ch' }, 'Take one photo per card, then pick them all here. Only confident matches are ticked for you, and nothing is added until you say so.'), el('button', { class: 'btn hot', onclick: pick }, 'Choose photos'), status, list, foot); draw();
}
let pageDraw = () => {};

export function gradeCheck(raw, slabs) {
  const saved = JSON.parse(localStorage.grading ?? '{}'), fees = JSON.parse(localStorage.cardvault ?? '{}'), out = el('div'), num = (label, name, value, step = '0.01') => { const i = el('input', { class: 'field', type: 'number', min: 0, step, inputmode: 'decimal', value, oninput: () => run() }); f[name] = i; return el('label', {}, label, i); }, f = {};
  const chance = el('input', { type: 'range', class: 'dial', min: 0, max: 100, value: 30, 'aria-label': 'Chance of a 10', oninput: () => run() }), says = el('b');
  const body = el('div', { class: 'gradebox' }, el('div', { class: 'three' }, num('PSA 10 sells for $', 'ten', slabs.prices['PSA 10']), num('PSA 9 sells for $', 'nine', slabs.prices['PSA 9']), num('Grading and shipping $', 'cost', saved.cost)), el('p', { class: 'small' }, 'Look up real sales: ', el('a', { href: slabs.ten, target: '_blank', rel: 'noopener' }, 'PSA 10'), ' and ', el('a', { href: slabs.nine, target: '_blank', rel: 'noopener' }, 'PSA 9'), '.'), el('p', {}, 'Chance it gets a 10: ', says), chance, out);
  const run = () => { says.textContent = `${chance.value}%`; const v = Object.fromEntries(Object.entries(f).map(([k, i]) => [k, i.value === '' ? null : Number(i.value)])); if (v.cost != null) localStorage.grading = JSON.stringify({ cost: v.cost }); const r = raw();
    if (r == null || Object.values(v).some((x) => x == null)) return out.replaceChildren(el('p', { class: 'soft small' }, 'Fill in all three to see if it pays.'));
    const g = gradeMath({ raw: r, ...v, chance: Number(chance.value), fee: fees.fee, order: fees.order });
    out.replaceChildren(el('div', { class: 'note' }, el('b', { class: tone(g.gain) }, g.gain > 0 ? `Grading comes out ${money(g.gain)} ahead on average` : `Selling it raw comes out ${money(-g.gain)} ahead`), el('p', { class: 'small' }, `Raw you keep ${money(g.now)}. A 10 leaves ${signed(g.win)}, a 9 leaves ${signed(g.miss)}. `, g.need == null ? 'Even a sure 10 wouldn’t beat selling it raw.' : g.need === 0 ? 'It pays off even with a 9.' : `You’d need better than a ${Math.ceil(g.need * 100)}% chance of a 10.`), el('p', { class: 'small soft' }, 'Anything below a 9 brings less than this.'))); };
  const box = el('details', { class: 'grading' }, el('summary', {}, 'Should I grade it?'), body); box.addEventListener('toggle', run); return box;
}
