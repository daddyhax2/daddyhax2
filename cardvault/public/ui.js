export const $ = (s, r = document) => r.querySelector(s);
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
// Card names come from outside, so text is only ever set as text, never as HTML.
export function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (k === 'style') n.style.cssText = v; else n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...kids.flat(3).filter((k) => k != null && k !== false)); return n;
}
const NS = 'http://www.w3.org/2000/svg';
export const svg = (t, a = {}, ...kids) => { const n = document.createElementNS(NS, t); for (const k in a) if (a[k] != null) n.setAttribute(k, a[k]); n.append(...kids.flat().filter((k) => k != null)); return n; };
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
export const money = (v) => (v == null ? 'No price' : usd.format(v));
export const signed = (v) => (v < -0.004 ? '−' : '+') + usd.format(Math.abs(v));
export const pct = (v) => (v == null || !Number.isFinite(v) ? '' : `${v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(2)}%`);
export const tone = (v) => (v > 0.004 ? 'up' : v < -0.004 ? 'down' : 'soft');
export const day = (d, y = false) => new Date(`${d}T12:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(y ? { year: 'numeric' } : {}) });
export const plural = (n, w) => `${n.toLocaleString()} ${w}${n === 1 ? '' : 's'}`;
export async function api(path, opts) {
  let r; try { r = await fetch(`/api/${path}`, opts); } catch { throw new Error('CardVault isn’t running. Start it again, then retry.'); }
  const j = await r.json(); if (r.status === 401 && path !== 'login') dispatchEvent(new Event('locked')); if (!r.ok) throw new Error(j.error); return j;
}
export const post = (path, b, method = 'POST') => api(path, { method, body: b instanceof Blob ? b : JSON.stringify(b) });
let timer;
export function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(timer); timer = setTimeout(() => t.classList.remove('show'), 3200); }
export const guard = (fn) => async (...a) => { try { await fn(...a); } catch (e) { toast(e.message); } };
export const move = (v, p) => (v == null ? null : Math.abs(v) < 0.005 ? el('span', { class: 'move soft' }, 'No change') : el('span', { class: `move ${tone(v)}` }, el('i', { class: v > 0 ? 'tri' : 'tri dn' }), `${signed(v)}${p == null ? '' : ` (${pct(p)})`}`));

export function art(card, big = false) {
  const box = el('div', { class: 'art', 'data-name': card.name }), src = big ? card.image : card.thumb;
  if (src) { const i = el('img', { alt: '', loading: big ? null : 'lazy', src: `/img?u=${encodeURIComponent(src)}` }); i.onload = () => i.classList.add('in'); i.onerror = () => i.remove(); box.append(i); }
  return box;
}
export function tilt(host, strength = 9) {
  host.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return; const a = $('.art', host), r = a.getBoundingClientRect(), x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    a.style.cssText = `--ry:${(x - .5) * 2 * strength}deg;--rx:${(.5 - y) * 2 * strength}deg;--mx:${x * 100}%;--my:${y * 100}%`;
  });
  host.addEventListener('pointerleave', () => { $('.art', host).style.cssText = ''; }); return host;
}
export function countTo(node, from, to) {
  if (calm.matches || document.hidden) return void (node.textContent = money(to)); const t0 = performance.now();
  (function step(t) { const p = Math.min(1, Math.max(0, (t - t0) / 900)); node.textContent = money(from + (to - from) * (1 - (1 - p) ** 4)); if (p < 1 && node.isConnected) requestAnimationFrame(step); })(t0);
}
// A row of choices where the highlight slides to the picked one.
export function pills(label, options, value, onpick) {
  const glow = el('i', { class: 'glow' }), box = el('div', { class: 'pills', role: 'group', 'aria-label': label }, glow);
  const place = () => { const b = $('[aria-pressed=true]', box); if (b) glow.style.cssText = `width:${b.offsetWidth}px;transform:translateX(${b.offsetLeft}px)`; };
  for (const [v, t] of options) box.append(el('button', { type: 'button', 'aria-pressed': String(v === value), onclick: (e) => { box.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', 'false')); e.currentTarget.setAttribute('aria-pressed', 'true'); place(); onpick(v); } }, t));
  new ResizeObserver(place).observe(box); return box;
}
export const RANGES = [['1D', 1], ['7D', 7], ['1M', 30], ['3M', 91], ['6M', 182], ['MAX', 1e5]];
export function cut(points, days) {
  if (!points.length) return []; const from = Date.parse(points.at(-1).day) - days * 864e5; const i = points.findIndex((p) => Date.parse(p.day) >= from); return points.slice(Math.max(0, i));
}
export function chart(points, label, { W = 720, H = 240, hide = false } = {}) {
  if (innerWidth < 720) { W = 400; H = 210; }
  if (points.length < 2) return el('p', { class: 'soft quiet' }, 'No price history yet.');
  const vals = points.map((p) => p.value), lo = Math.min(...vals), hi = Math.max(...vals), pad = (hi - lo) * .12 || hi * .05 || 1;
  const min = Math.max(0, lo - pad), max = hi + pad, L = 58, R = 10, T = 12, B = 26, years = points[0].day.slice(0, 4) !== points.at(-1).day.slice(0, 4);
  const time = points.map((p) => Date.parse(p.day)), x = (i) => L + (time[i] - time[0]) / (time.at(-1) - time[0]) * (W - L - R), y = (v) => T + (max - v) / (max - min) * (H - T - B);
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${label}: ${money(vals[0])} on ${day(points[0].day, true)} to ${money(vals.at(-1))} on ${day(points.at(-1).day, true)}` });
  const text = (a, t) => { const n = svg('text', a); n.textContent = t; return n; };
  for (const f of [0, .5, 1]) { const v = min + (max - min) * f; s.append(svg('line', { class: 'gridl', x1: L, x2: W - R, y1: y(v), y2: y(v) }), text({ x: L - 8, y: y(v) + 4, 'text-anchor': 'end' }, hide ? '••' : max - min < 8 ? money(v) : `$${Math.round(v).toLocaleString()}`)); }
  s.append(text({ x: L, y: H - 6 }, day(points[0].day, years)), text({ x: W - R, y: H - 6, 'text-anchor': 'end' }, day(points.at(-1).day, years)));
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join('');
  const id = `g${Math.random().toString(36).slice(2)}`; s.append(svg('defs', {}, svg('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 }, svg('stop', { offset: 0, 'stop-color': '#f26b3a', 'stop-opacity': .38 }), svg('stop', { offset: 1, 'stop-color': '#f26b3a', 'stop-opacity': 0 }))));
  s.append(svg('path', { class: 'area', fill: `url(#${id})`, d: `${d}L${W - R},${H - B}L${L},${H - B}Z` }), svg('path', { class: 'ln', pathLength: 1, d }));
  const hair = svg('line', { class: 'hair', y1: T, y2: H - B }), dot = svg('circle', { class: 'dot', r: 5 }); s.append(hair, dot);
  const tip = el('div', { class: 'tip' }), box = el('div', { class: 'chart', tabindex: 0 }, s, tip); let at = points.length - 1;
  const show = (i, on = true) => { at = i; const X = x(i); dot.setAttribute('cx', X); dot.setAttribute('cy', y(vals[i])); hair.setAttribute('x1', X); hair.setAttribute('x2', X); hair.style.opacity = tip.style.opacity = on ? 1 : 0; tip.replaceChildren(el('strong', {}, hide ? '••••' : money(vals[i])), day(points[i].day, years)); tip.style.left = `${X / W * 100}%`; tip.style.transform = `translateX(${X > W / 2 ? 'calc(-100% - 10px)' : '10px'})`; };
  const rest = () => show(points.length - 1, false); rest();
  box.addEventListener('pointermove', (e) => { const r = s.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * W; show(points.reduce((b, _, i) => (Math.abs(x(i) - px) < Math.abs(x(b) - px) ? i : b), 0)); });
  box.addEventListener('pointerleave', rest); box.addEventListener('focus', () => show(at)); box.addEventListener('blur', rest);
  box.addEventListener('keydown', (e) => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (k) { e.preventDefault(); show(Math.min(points.length - 1, Math.max(0, at + k))); } });
  return el('div', {}, box, hide ? null : el('details', {}, el('summary', {}, 'Show as table'), el('div', { class: 'scroll' }, el('table', {}, [...points].reverse().map((p) => el('tr', {}, el('td', {}, day(p.day, true)), el('td', {}, money(p.value))))))));
}
// Flow graph: columns of { id, name, value, color } joined by { from, to, value }.
export function flow(cols, links, W = 900, H = 420) {
  const total = Math.max(...cols.map((c) => c.reduce((s, n) => s + n.value, 0))), gap = 12, most = Math.max(...cols.map((c) => c.length)), k = (H - gap * (most - 1) - 8) / total, bar = 12, right = 170, pos = new Map();
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Where your collection value sits' }), tip = el('div', { class: 'tip' }), box = el('div', { class: 'chart flow' }, s, tip);
  cols.forEach((c, i) => { const h = c.reduce((t, n) => t + n.value * k, 0) + gap * (c.length - 1); let y = (H - h) / 2; for (const n of c) { pos.set(n.id, { n, i, x: 2 + i * (W - right - bar) / (cols.length - 1), y, h: Math.max(2, n.value * k), out: y, in: y }); y += n.value * k + gap; } });
  const paths = links.map((l) => { const a = pos.get(l.from), b = pos.get(l.to), w = l.value * k, y0 = a.out + w / 2, y1 = b.in + w / 2, x0 = a.x + bar, x1 = b.x, m = (x0 + x1) / 2; a.out += w; b.in += w; return svg('path', { class: 'rib', 'data-l': `${l.from}|${l.to}`, d: `M${x0},${y0}C${m},${y0} ${m},${y1} ${x1},${y1}`, stroke: l.color, 'stroke-width': Math.max(1, w), fill: 'none' }); });
  s.append(...paths);
  const say = (e, a, b, v) => { const r = box.getBoundingClientRect(); tip.replaceChildren(el('strong', {}, money(v)), b ? `${a} → ${b}` : a); tip.style.opacity = 1; const X = e.clientX - r.left; tip.style.left = `${X}px`; tip.style.top = `${e.clientY - r.top - 62}px`; tip.style.transform = `translateX(${X > r.width / 2 ? '-100%' : '0'})`; };
  const focus = (keep) => paths.forEach((p) => p.classList.toggle('dim', keep != null && !keep(p.dataset.l)));
  const reach = (id) => { const set = new Set(), walk = (n, f, t) => links.forEach((l) => { if (l[f] === n) { set.add(`${l.from}|${l.to}`); walk(l[t], f, t); } }); walk(id, 'from', 'to'); walk(id, 'to', 'from'); return (l) => set.has(l); };
  paths.forEach((p, i) => { const l = links[i]; p.addEventListener('pointermove', (e) => { focus((x) => x === p.dataset.l); say(e, pos.get(l.from).n.name, pos.get(l.to).n.name, l.value); }); });
  for (const { n, x, y, h } of pos.values()) {
    const t = svg('text', { x: x + bar + 7, y: y + h / 2 + (h > 34 ? -2 : 5) }); t.textContent = n.name.length > 22 ? `${n.name.slice(0, 21)}…` : n.name;
    const v = h > 34 ? svg('text', { class: 'val', x: x + bar + 7, y: y + h / 2 + 15 }) : null; if (v) v.textContent = money(n.value);
    const hit = svg('rect', { x: x - 6, y: y - 4, width: 150, height: h + 8, fill: 'transparent' }); hit.addEventListener('pointermove', (e) => { focus(reach(n.id)); say(e, n.name, null, n.value); });
    s.append(svg('rect', { x, y, width: bar, height: h, rx: 3, fill: n.color }), t, ...(v ? [v] : []), hit);
  }
  box.addEventListener('pointerleave', () => { focus(null); tip.style.opacity = 0; }); return box;
}
