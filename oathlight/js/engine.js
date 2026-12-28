// engine.js - clock, tweens, input, windows, camera shake, particles.
'use strict';
const BW = 256, BH = 192; // the touch screen
const SAVE = 'oathlight-save-1', OPT = 'oathlight-options';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const Opt = { skin: 0, sound: true, speed: 1, shake: !calm, flash: !calm };
try { Object.assign(Opt, JSON.parse(localStorage.getItem(OPT) || '{}')); } catch (e) { }
const skin = () => { document.body.dataset.skin = Opt.skin; }; skin();
const saveOpt = () => { skin(); try { localStorage.setItem(OPT, JSON.stringify(Opt)); } catch (e) { } Sound.set(Opt.sound); };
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
const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', z: 'a', Enter: 'a', ' ': 'a', x: 'b', Escape: 'b', Backspace: 'b', c: 'x', m: 'x', v: 'y' };
const topUI = () => G.ui.filter(u => u.key).pop();
function press(k) { Sound.unlock(); if (k === 'y') { Opt.speed = Opt.speed === 1 ? 1.5 : Opt.speed === 1.5 ? 2 : 1; saveOpt(); Sound.fx('move'); return toast('Battle speed x' + Opt.speed, 900); } const u = topUI(); if (k === 'x' && G.canSkip) { G.skip = 1; if (u && u.skip) u.skip(); return; } if (k === 'start') k = 'x'; if (k === 'sel') { Opt.skin = (Opt.skin + 1) % 4; saveOpt(); return Sound.fx('move'); } if (u) { if (k !== 'x') u.key(k); } else if (G.mode === 'field' && (k === 'a' || k === 'b' || k === 'x')) fieldKey(k === 'x' ? 'b' : k); else if (G.mode === 'field' && !F.busy) F.want = k; }
function hold(k, on) { Input.held[k] = on; Input.order = Input.order.filter(q => q !== k); if (on) Input.order.push(k); }
addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (!k) return; e.preventDefault(); if (e.repeat && (k === 'a' || k === 'b')) return; hold(k, true); press(k); });
addEventListener('keyup', e => { const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (k) hold(k, false); });
addEventListener('blur', () => { Input.held = {}; Input.order = []; });
// low: true when the touch screen was tapped, false for the top screen
function tapAt(x, y, low) { Sound.unlock(); const u = topUI(), v = G.ui.filter(q => q.tap && !!q.top === !low).pop(); if (v) v.tap(x, y); else if (u && u.top) u.key('a'); else if (!u && G.mode === 'field') { if (!low) fieldKey('a'); else if (y > 164) fieldKey('b'); } }

/* ---------- windows ---------- */
function box(g, x, y, w, h, age = 999) {
  if (age < 110) { const k = Ease.out(age / 110), H = Math.max(4, h * k | 0); y += (h - H) / 2 | 0; h = H; }
  g.fillStyle = INK; g.fillRect(x, y, w, h); g.fillStyle = CREAM; g.fillRect(x + 1, y + 1, w - 2, h - 2); g.fillStyle = '#b98aa0'; g.fillRect(x + 2, y + 2, w - 4, h - 4);
  g.fillStyle = '#3a1f48'; g.fillRect(x + 3, y + 3, w - 6, h - 6); g.fillStyle = '#4a2a58'; g.fillRect(x + 3, y + 3, w - 6, Math.min(12, h - 6));
  g.fillStyle = INK; for (const [a, b] of [[x, y], [x + w - 1, y], [x, y + h - 1], [x + w - 1, y + h - 1]]) g.fillRect(a, b, 1, 1);
  return age >= 110;
}
function bar(g, x, y, w, v, c) { v = Math.min(1, v); rect(g, INK, x - 1, y - 1, w + 2, 5); rect(g, '#6a4c78', x, y, w, 3); if (v > 0) rect(g, c, x, y, Math.max(1, w * v | 0), 3); }
const cursor = (g, x, y) => { x += Math.sin(G.t * 9) > 0 ? 1 : 0; g.fillStyle = INK; g.fillRect(x - 1, y - 1, 5, 9); g.fillStyle = GOLD; for (let i = 0; i < 4; i++) g.fillRect(x + i, y + i, 1, 7 - i * 2); };
const push = u => { u.age = 0; G.ui.push(u); return u; }, drop = u => { G.ui = G.ui.filter(q => q !== u); };

// ask(): a menu on the touch screen. Resolves to the chosen index, or -1 when cancelled.
function ask(m) {
  const n = m.items.length; m.i = clamp(m.i || 0, 0, n - 1); m.cols = m.cols || 1; const rh = m.rh || 18, rows = Math.ceil(n / m.cols), vis = Math.min(rows, m.vis || Math.min(rows, (BH - (m.title ? 30 : 14)) / rh | 0));
  m.w = m.w || Math.max(...m.items.map(i => i.t.length + (i.s ? String(i.s).length + 1 : 0)), (m.title || '').length) * 6 + 34; const top = m.title ? 16 : 0; m.h = m.h || vis * rh + 11 + top; m.x = m.x ?? (BW - m.w) / 2 | 0; m.y = m.y ?? (BH - m.h) / 2 | 0; let scroll = 0;
  if (G.bot) { const r = G.bot('ask', m); if (r !== undefined) return wait(1).then(() => r); }
  return new Promise(res => {
    const cw = (m.w - 10) / m.cols, done = v => { drop(u); res(v); }, move = i => { if (i !== m.i) { m.i = i; Sound.fx('move'); u.hop = 0; m.on && m.on(i); } };
    const choose = () => { if (m.items[m.i].off) { Sound.fx('no'); u.no = 200; return; } Sound.fx('ok'); done(m.i); };
    const u = push({
      choose(i) { move(i); choose(); },
      tick(dt) { u.no = Math.max(0, (u.no || 0) - dt * 1000); u.hop = Math.min(1, (u.hop ?? 1) + dt * 9); },
      draw(g) {
        const x = m.x + (u.no ? Math.sin(u.no * .06) * 3 | 0 : 0); if (!box(g, x, m.y, m.w, m.h, u.age)) return;
        if (m.title) text(g, m.title, x + 9, m.y + 8, GOLD);
        const r = m.i / m.cols | 0; if (r < scroll) scroll = r; if (r >= scroll + vis) scroll = r - vis + 1;
        for (let i = scroll * m.cols; i < Math.min(n, (scroll + vis) * m.cols); i++) {
          const it = m.items[i], ix = x + 5 + (i % m.cols) * cw | 0, y = m.y + 5 + top + ((i / m.cols | 0) - scroll) * rh, on = i === m.i, w = cw - 1 | 0, iy = y + ((rh - 8) >> 1), c = it.off ? DIM : on ? '#ffffff' : it.c || CREAM;
          rect(g, on ? '#8a4a70' : '#4a2a58', ix, y, w, rh - 1); rect(g, on ? '#c8708c' : '#5c3868', ix, y, w, 1); rect(g, on ? '#6a3458' : '#33193f', ix, y + rh - 2, w, 1);
          if (on) cursor(g, ix + 4, iy); text(g, it.t, ix + 11 + (on ? Math.round(Ease.back(u.hop) * 2) : 0), iy, c); if (it.s !== undefined) textR(g, it.s, ix + w - 4, iy, it.off ? DIM : it.sc || GOLD);
        }
        if (scroll) textR(g, '^', x + m.w - 5, m.y + 5, GOLD); if (scroll + vis < rows) textR(g, 'v', x + m.w - 5, m.y + m.h - 12, GOLD);
      },
      key(k) { if (u.age < 60) return; const c = m.cols; if (k === 'up') { let j = m.i - c; if (j < 0) { j = (rows - 1) * c + m.i % c; if (j >= n) j -= c; if (j < 0) j = n - 1; } move(j); } else if (k === 'down') { let j = m.i + c; if (j >= n) j = m.i % c; move(j); } else if (k === 'left' && c > 1) move((m.i - 1 + n) % n); else if (k === 'right' && c > 1) move((m.i + 1) % n); else if (k === 'a') choose(); else if (k === 'b' && m.cancel !== false) { Sound.fx('back'); done(-1); } },
      tap(x, y) { if (u.age < 60) return; if (x < m.x || x > m.x + m.w || y < m.y || y > m.y + m.h) { if (m.cancel !== false) this.key('b'); return; } if (y < m.y + 5 + top) return; const i = (scroll + clamp((y - m.y - 5 - top) / rh | 0, 0, vis - 1)) * m.cols + clamp((x - m.x - 5) / cw | 0, 0, m.cols - 1); if (i >= 0 && i < n) { move(i); choose(); } },
    }); m.on && m.on(m.i); m.ui = u;
  });
}
const wrap = (s, n) => { const out = []; let l = ''; for (const w of s.split(' ')) { if ((l + ' ' + w).trim().length > n) { out.push(l); l = w; } else l = (l + ' ' + w).trim(); } out.push(l); return out; };

/* ---------- talking heads ---------- */
const VOICE = { maud: 300, tomkin: 640, guard: 190, woman: 460, man: 170, bard: 420, marta: 400, dorn: 130, pell: 500, osk: 210, halden: 180, moth: 105, moth2: 150, hollow: 62, knight: 220, rogue: 420, brawler: 250, cleric: 470, mage: 380, spellblade: 440 };
const FACEBG = { maud: ['#7a5a98', '#5c4080'], tomkin: ['#4c94a8', '#34708c'], moth: ['#6c2c44', '#481c38'], moth2: ['#3c5c84', '#2a4068'], hollow: ['#1c1230', '#0e0818'], halden: ['#c88050', '#a05c44'], dorn: ['#b8643c', '#8c4434'], pell: ['#4c8c78', '#346458'], osk: ['#8c84b0', '#645c8c'], marta: ['#d09058', '#a86c48'], guard: ['#5c88b8', '#40648c'], woman: ['#c87890', '#a05870'], man: ['#88a868', '#64844c'], bard: ['#d8a058', '#b07844'] };
function drawFace(g, id, x, y, o = {}) { // framed portrait. o.mood, o.mouth, o.k (0-1 slide in)
  const [a, b] = FACEBG[id] || ['#8c5c80', '#6a4068'], bl = (G.t + id.length * .7) % 3.4, eyes = o.mood && o.mood !== 'mad' ? o.mood : bl < .07 || bl > .16 && bl < .22 ? 'half' : bl < .16 ? 'shut' : 'open';
  rect(g, INK, x, y, FW + 6, FW + 6); rect(g, CREAM, x + 1, y + 1, FW + 4, FW + 4); rect(g, '#b98aa0', x + 2, y + 2, FW + 2, FW + 2); rect(g, a, x + 3, y + 3, FW, FW); for (let i = 0; i < 9; i++) rect(g, b, x + 3, y + 3 + i * 9 + (i & 1), FW, i + 1);
  g.save(); g.beginPath(); g.rect(x + 3, y + 3, FW, FW); g.clip(); const br = Math.sin(G.t * 2.2) > .3 ? 1 : 0, j = o.mood === 'mad' ? Math.round(Math.sin(G.t * 40)) : 0; g.drawImage(faceImg(id, eyes, o.mouth || 0), x + 2 + j, y + 4 + br - (o.mouth === 2 ? 1 : 0)); g.restore();
}
const WHO = {}; // speaker name -> portrait, filled in by data.js
// say(): typewriter dialogue on the top screen. Start a line with {sad}, {happy}, {shut} or {mad} for the speaker's expression.
async function say(lines, who, o = {}) {
  const face = o.face || WHO[who]; let first = true;
  for (let s of [].concat(lines)) {
    let mood; s = s.replace(/^\{(\w+)\}/, (_, q) => (mood = q, '')); const all = wrap(s, face ? 34 : 47);
    for (let p = 0; p < all.length; p += 3) {
      if (G.bot) { await wait(1); continue; } if (G.skip) return;
      const slide = first; first = false;
      await new Promise(res => {
        const L = all.slice(p, p + 3), full = L.join(''), tot = full.length; let n = 0, b = 0, pause = 0;
        const u = push({ top: 1, say: 1,
          tick(dt) { if (slide && face && u.age < 220) return; if (pause > 0) { pause -= dt; return; } if (n < tot) { const m = n | 0; n = Math.min(tot, n + dt * (o.slow ? 24 : 46)); if (n - b > 2.6) { b = n; if (full[n | 0] !== ' ') Sound.fx('blip', VOICE[face] || 330); } if ((n | 0) > m && n < tot && '.!?,'.includes(full[m])) pause = full[m] === ',' ? .09 : .2; } },
          draw(g) {
            const k = slide ? Ease.back(Math.min(1, u.age / 240)) : 1, ch = (full[n | 0] || '').toLowerCase(), talking = n < tot && !(pause > 0), mouth = !talking ? 0 : 'aeiou'.includes(ch) && ch ? 2 : ch === ' ' ? 0 : Math.sin(G.t * 26) > -.2 ? 1 : 0;
            const x = face ? 88 : 8, w = face ? 228 : 304, y = 132; if (!box(g, x, y, w, 56, slide ? u.age : 999)) { if (face) drawFace(g, face, Math.round(lerp(-90, 5, k)), 106, { mood }); return; }
            if (face) drawFace(g, face, Math.round(lerp(-90, 5, k)), 106, { mood, mouth }); if (who) { const q = who.length * 6 + 12; box(g, x + 6, y - 10, q, 17); text(g, who, x + 12, y - 5, GOLD); }
            let c = n | 0; L.forEach((l, i) => { text(g, l.slice(0, Math.max(0, c)), x + 11, y + 12 + i * 13); c -= l.length; }); if (n >= tot) { const yy = y + 46 + (Math.sin(G.t * 8) > 0 ? 1 : 0); rect(g, GOLD, x + w - 14, yy, 5); rect(g, GOLD, x + w - 13, yy + 1, 3); rect(g, GOLD, x + w - 12, yy + 2); }
          },
          key(k) { if (k !== 'a' && k !== 'b') return; if (n < tot) { n = tot; pause = 0; } else { drop(u); res(); } }, skip() { drop(u); res(); } });
      });
    }
  }
}
function toast(s, ms = 1500) { const u = push({ top: 1, draw(g) { const k = u.age < 200 ? Ease.back(u.age / 200) : u.age > ms - 200 ? Math.max(0, (ms - u.age) / 200) : 1, w = s.length * 6 + 24; box(g, VW / 2 - w / 2 | 0, -22 + 30 * k | 0, w, 20); textC(g, s, VW / 2, -15 + 30 * k | 0, GOLD); } }); setTimeoutGame(() => drop(u), ms); }
const setTimeoutGame = (f, ms) => wait(ms).then(f);
async function wipeOut(kind) { G.wipe = { k: 0, kind }; await tween(G.wipe, { k: 1 }, kind === 'battle' ? 520 : 260, 'io'); }
async function wipeIn() { if (!G.wipe) return; await tween(G.wipe, { k: 0 }, 260, 'io'); G.wipe = null; }
function drawWipe(g) { const w = G.wipe; if (!w || !w.k) return; g.fillStyle = INK; if (w.kind === 'battle') { for (let i = 0; i < 14; i++) { const k = clamp(w.k * 2 - i / 14, 0, 1) * VW; g.fillRect(i % 2 ? VW - k : 0, i * 14, k, 14); } } else { const r = (1 - w.k) * 190; for (let y = 0; y < VH; y += 4) { const d = Math.abs(y + 2 - VH / 2), h = d < r ? Math.round(Math.sqrt(r * r - d * d) / 4) * 4 : 0; g.fillRect(0, y, VW / 2 - h, 4); g.fillRect(VW / 2 + h, y, VW / 2 - h, 4); } } }
