// engine.js - clock, tweens, input, windows, camera shake, particles.
'use strict';
const SAVE = 'oathlight-save-1', OPT = 'oathlight-options';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const Opt = { sound: true, speed: 1, shake: !calm, flash: !calm };
try { Object.assign(Opt, JSON.parse(localStorage.getItem(OPT) || '{}')); } catch (e) { }
const saveOpt = () => { try { localStorage.setItem(OPT, JSON.stringify(Opt)); } catch (e) { } Sound.set(Opt.sound); };
Sound.on = Opt.sound;

const G = { mode: 'boot', t: 0, turbo: 1, bot: null, ui: [], timers: [], tweens: [], parts: [], pops: [], trauma: 0, stop: 0, flash: 0, flashC: '#fff', fade: 0, wipe: null, state: null };
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
const Ease = { lin: t => t, out: t => 1 - (1 - t) ** 3, in: t => t * t, io: t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2, back: t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2, bounce: t => { const n = 7.56, d = 2.75; return t < 1 / d ? n * t * t : t < 2 / d ? n * (t -= 1.5 / d) * t + .75 : t < 2.5 / d ? n * (t -= 2.25 / d) * t + .9375 : n * (t -= 2.625 / d) * t + .984; } };
const wait = ms => new Promise(res => G.timers.push({ t: ms, res }));
function tween(o, to, ms, ease = 'out') { return new Promise(res => { const from = {}; for (const k in to) from[k] = o[k]; G.tweens = G.tweens.filter(w => !(w.o === o && Object.keys(to).some(k => k in w.to) && (w.res(), 1))); G.tweens.push({ o, from, to, ms, t: 0, e: Ease[ease], res }); }); }
const shake = v => { if (Opt.shake) G.trauma = Math.min(1, G.trauma + v); };
const hitStop = ms => { G.stop = Math.max(G.stop, ms); };
const flash = (v, c = '#fff') => { G.flash = Opt.flash ? v : v * .25; G.flashC = c; };
function burst(x, y, n, cols, o = {}) { for (let i = 0; i < n; i++) { const a = rand(0, 6.283), s = rand(.2, 1) * (o.speed || 90); G.parts.push({ x: x + rand(-3, 3), y: y + rand(-3, 3), vx: Math.cos(a) * s, vy: Math.sin(a) * s - (o.up || 0), g: o.g ?? 160, life: rand(.25, .7) * (o.life || 1), t: 0, c: pick(cols), s: pick([1, 2, 2, 3]), world: o.world }); } }
function pop(s, x, y, c = CREAM, big) { G.pops.push({ s: String(s), x, y, c, t: 0, big }); }

/* one step of game time */
function step(dt) {
  G.t += dt; G.trauma = Math.max(0, G.trauma - dt * 1.8); G.flash = Math.max(0, G.flash - dt * 4);
  if (G.stop > 0) { G.stop -= dt * 1000; return; }
  const k = dt * 1000 * (G.mode === 'battle' ? Opt.speed : 1);
  for (const w of [...G.tweens]) { w.t += k; const p = Math.min(1, w.t / w.ms), e = w.e(p); for (const q in w.to) w.o[q] = p === 1 ? w.to[q] : lerp(w.from[q], w.to[q], e); if (p === 1) { G.tweens.splice(G.tweens.indexOf(w), 1); w.res(); } }
  for (const w of [...G.timers]) { w.t -= k; if (w.t <= 0) { G.timers.splice(G.timers.indexOf(w), 1); w.res(); } }
  for (const p of G.parts) { p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; } G.parts = G.parts.filter(p => p.t < p.life);
  for (const p of G.pops) p.t += dt * Opt.speed; G.pops = G.pops.filter(p => p.t < 1);
  G.ui.forEach(u => { u.age += dt * 1000; u.tick && u.tick(dt); });
}
function drawParts(g, ox = 0, oy = 0) { for (const p of G.parts) { g.fillStyle = p.c; const s = p.t / p.life > .6 ? 1 : p.s; g.fillRect(p.x - (p.world ? ox : 0) | 0, p.y - (p.world ? oy : 0) | 0, s, s); } }
function drawPops(g) { for (const p of G.pops) { const y = p.y - Ease.bounce(Math.min(1, p.t * 2)) * -6 - Math.max(0, .35 - p.t) * 40 - 6; if (p.big) { textC(g, p.s, p.x + 1, y, p.c); textC(g, p.s, p.x, y, p.c); } else textC(g, p.s, p.x, y, p.c); } }

/* ---------- input ---------- */
const Input = { held: {}, order: [], last: 0 };
const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', z: 'a', Enter: 'a', ' ': 'a', x: 'b', Escape: 'b', Backspace: 'b' };
function press(k) { Sound.unlock(); const u = G.ui[G.ui.length - 1]; if (u && u.key) u.key(k); else if (G.mode === 'field' && (k === 'a' || k === 'b')) fieldKey(k); else if (G.mode === 'field' && !F.busy) F.want = k; }
function hold(k, on) { Input.held[k] = on; Input.order = Input.order.filter(q => q !== k); if (on) Input.order.push(k); }
addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (!k) return; e.preventDefault(); if (e.repeat && (k === 'a' || k === 'b')) return; hold(k, true); press(k); });
addEventListener('keyup', e => { const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (k) hold(k, false); });
addEventListener('blur', () => { Input.held = {}; Input.order = []; });
function tapAt(x, y) { Sound.unlock(); const u = G.ui[G.ui.length - 1]; if (u && u.tap) u.tap(x, y); else if (u && u.key) u.key('a'); else if (G.mode === 'field') fieldKey('a'); }

/* ---------- windows ---------- */
function box(g, x, y, w, h, age = 999) {
  if (age < 110) { const k = Ease.out(age / 110), H = Math.max(4, h * k | 0); y += (h - H) / 2 | 0; h = H; }
  g.fillStyle = INK; g.fillRect(x, y, w, h); g.fillStyle = CREAM; g.fillRect(x + 1, y + 1, w - 2, h - 2); g.fillStyle = '#b98aa0'; g.fillRect(x + 2, y + 2, w - 4, h - 4);
  g.fillStyle = '#3a1f48'; g.fillRect(x + 3, y + 3, w - 6, h - 6); g.fillStyle = '#4a2a58'; g.fillRect(x + 3, y + 3, w - 6, Math.min(12, h - 6));
  g.fillStyle = INK; for (const [a, b] of [[x, y], [x + w - 1, y], [x, y + h - 1], [x + w - 1, y + h - 1]]) g.fillRect(a, b, 1, 1);
  return age >= 110;
}
function bar(g, x, y, w, v, c) { rect(g, INK, x - 1, y - 1, w + 2, 5); rect(g, '#6a4c78', x, y, w, 3); if (v > 0) rect(g, c, x, y, Math.max(1, w * v | 0), 3); }
const cursor = (g, x, y) => { x += Math.sin(G.t * 9) > 0 ? 1 : 0; g.fillStyle = INK; g.fillRect(x - 1, y - 1, 5, 9); g.fillStyle = GOLD; for (let i = 0; i < 4; i++) g.fillRect(x + i, y + i, 1, 7 - i * 2); };
const push = u => { u.age = 0; G.ui.push(u); return u; }, drop = u => { G.ui = G.ui.filter(q => q !== u); };

// ask(): a menu. Resolves to the chosen index, or -1 when cancelled.
function ask(m) {
  const n = m.items.length; m.i = clamp(m.i || 0, 0, n - 1); m.cols = m.cols || 1; const rh = m.rh || 12, rows = Math.ceil(n / m.cols), vis = Math.min(rows, m.vis || rows);
  m.w = m.w || Math.max(...m.items.map(i => i.t.length)) * 6 + 28; const top = m.title ? 14 : 0; m.h = m.h || vis * rh + 12 + top; let scroll = 0;
  if (G.bot) { const r = G.bot('ask', m); if (r !== undefined) return wait(1).then(() => r); }
  return new Promise(res => {
    const cw = (m.w - 12) / m.cols, done = v => { drop(u); res(v); }, move = i => { if (i !== m.i) { m.i = i; Sound.fx('move'); u.hop = 0; m.on && m.on(i); } };
    const choose = () => { if (m.items[m.i].off) { Sound.fx('no'); u.no = 200; return; } Sound.fx('ok'); done(m.i); };
    const u = push({
      tick(dt) { u.no = Math.max(0, (u.no || 0) - dt * 1000); u.hop = Math.min(1, (u.hop ?? 1) + dt * 9); },
      draw(g) {
        const x = m.x + (u.no ? Math.sin(u.no * .06) * 3 | 0 : 0); if (!box(g, x, m.y, m.w, m.h, u.age)) return;
        if (m.title) text(g, m.title, x + 8, m.y + 6, GOLD);
        const r = m.i / m.cols | 0; if (r < scroll) scroll = r; if (r >= scroll + vis) scroll = r - vis + 1;
        for (let i = scroll * m.cols; i < Math.min(n, (scroll + vis) * m.cols); i++) { const it = m.items[i], ix = x + 6 + (i % m.cols) * cw | 0, iy = m.y + 7 + top + ((i / m.cols | 0) - scroll) * rh, on = i === m.i; if (on) { rect(g, '#6a3c6c', ix - 1, iy - 2, cw - 1 | 0, 11); cursor(g, ix + 1, iy); } text(g, it.t, ix + 9 + (on ? Math.round(Ease.back(u.hop) * 2) : 0), iy, it.off ? DIM : on ? '#ffffff' : it.c || CREAM); if (it.s) textR(g, it.s, ix + cw - 5 | 0, iy, it.off ? DIM : it.sc || GOLD); }
        if (scroll) textR(g, '^', x + m.w - 4, m.y + 4, GOLD); if (scroll + vis < rows) textR(g, 'v', x + m.w - 4, m.y + m.h - 11, GOLD);
      },
      key(k) { if (u.age < 60) return; const c = m.cols; if (k === 'up') move((m.i - c + n * c) % n); else if (k === 'down') move((m.i + c) % n); else if (k === 'left' && c > 1) move((m.i - 1 + n) % n); else if (k === 'right' && c > 1) move((m.i + 1) % n); else if (k === 'a') choose(); else if (k === 'b' && m.cancel !== false) { Sound.fx('back'); done(-1); } },
      tap(x, y) { if (u.age < 60) return; if (x < m.x || x > m.x + m.w || y < m.y || y > m.y + m.h) { if (m.cancel !== false) this.key('b'); return; } const i = (scroll + ((y - m.y - 5 - top) / rh | 0)) * m.cols + clamp((x - m.x - 6) / cw | 0, 0, m.cols - 1); if (i >= 0 && i < n) { move(i); choose(); } },
    }); m.on && m.on(m.i);
  });
}
const wrap = (s, n) => { const out = []; let l = ''; for (const w of s.split(' ')) { if ((l + ' ' + w).trim().length > n) { out.push(l); l = w; } else l = (l + ' ' + w).trim(); } out.push(l); return out; };
// say(): typewriter dialogue
async function say(lines, who, o = {}) {
  for (const s of [].concat(lines)) {
    const all = wrap(s, 37); for (let p = 0; p < all.length; p += 3) {
      if (G.bot) { await wait(1); continue; }
      await new Promise(res => {
        const L = all.slice(p, p + 3), tot = L.join('').length; let n = 0, b = 0;
        const u = push({ y: o.y ?? 164, tick(dt) { if (n < tot) { n = Math.min(tot, n + dt * 55); if (n - b > 3) { b = n; Sound.fx('blip'); } } }, draw(g) { const y = u.y; if (!box(g, 8, y, 240, 54, p ? 999 : u.age)) return; if (who) { const w = who.length * 6 + 12; box(g, 14, y - 11, w, 17); text(g, who, 20, y - 6, GOLD); } let k = n | 0; L.forEach((l, i) => { text(g, l.slice(0, Math.max(0, k)), 18, y + 11 + i * 13); k -= l.length; }); if (n >= tot) { const yy = y + 43 + (Math.sin(G.t * 8) > 0 ? 1 : 0); g.fillStyle = GOLD; g.fillRect(234, yy, 5, 1); g.fillRect(235, yy + 1, 3, 1); g.fillRect(236, yy + 2, 1, 1); } }, key(k) { if (k !== 'a' && k !== 'b') return; if (n < tot) n = tot; else { drop(u); res(); } } });
      });
    }
  }
}
function toast(s, ms = 1500) { const u = push({ draw(g) { const k = u.age < 200 ? Ease.back(u.age / 200) : u.age > ms - 200 ? Math.max(0, (ms - u.age) / 200) : 1, w = s.length * 6 + 24; box(g, 128 - w / 2 | 0, -22 + 30 * k | 0, w, 20); textC(g, s, 128, -15 + 30 * k | 0, GOLD); } }); G.ui.unshift(G.ui.pop()); setTimeoutGame(() => drop(u), ms); }
const setTimeoutGame = (f, ms) => wait(ms).then(f);
async function wipeOut(kind) { G.wipe = { k: 0, kind }; await tween(G.wipe, { k: 1 }, kind === 'battle' ? 520 : 260, 'io'); }
async function wipeIn() { if (!G.wipe) return; await tween(G.wipe, { k: 0 }, 260, 'io'); G.wipe = null; }
function drawWipe(g) { const w = G.wipe; if (!w || !w.k) return; g.fillStyle = INK; if (w.kind === 'battle') { for (let i = 0; i < 14; i++) { const k = clamp(w.k * 2 - i / 14, 0, 1) * VW; g.fillRect(i % 2 ? VW - k : 0, i * 16, k, 16); } } else { const r = (1 - w.k) * 175; for (let y = 0; y < VH; y += 4) { const d = Math.abs(y + 2 - VH / 2), h = d < r ? Math.round(Math.sqrt(r * r - d * d) / 4) * 4 : 0; g.fillRect(0, y, VW / 2 - h, 4); g.fillRect(VW / 2 + h, y, VW / 2 - h, 4); } } }
