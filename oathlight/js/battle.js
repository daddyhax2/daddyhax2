// battle.js - turn-based fights. Rules first, then the show.
'use strict';
let B = null;
const newHero = (cls, name) => { const h = { cls, name, lv: 1, xp: 0, weapon: 'w0', armor: 'a0', hp: 0, mp: 0 }; const s = stats(h); h.hp = s.hp; h.mp = s.mp; return h; };
function stats(h) { const c = CLASSES[h.cls], l = h.lv - 1, w = GEAR[h.weapon], a = GEAR[h.armor], g = q => Math.floor(q[0] + q[1] * l); return { hp: g(c.hp), mp: g(c.mp), atk: g(c.atk) + w.pow, def: g(c.def) + a.pow, mag: g(c.mag) + (w.mag || 0) + (a.mag || 0), agi: g(c.agi), crit: c.crit }; }
const skillsOf = h => CLASSES[h.cls].skills.filter(s => s[0] <= h.lv).map(s => s[1]);
const physDmg = (atk, def) => Math.max(1, (atk * 1.55 - def * .8) * rand(.88, 1.12));
const magDmg = (pow, mag, def) => Math.max(1, (pow + mag * 1.35 - def * .5) * rand(.92, 1.08));

const SLOTS = { 1: [[104, 158]], 2: [[72, 130], [124, 172]], 3: [[52, 126], [132, 134], [84, 180]] };
// the camera: zooms towards a unit and eases back
const cam = (z, u) => { const c = B.cam; if (u) { const [x, y] = mid(u); tween(c, { z, x, y }, 360, 'io'); } else tween(c, { z: 1, x: VW / 2, y: VH / 2 }, 420, 'io'); };
async function battle(list, o = {}) {
  const bg = o.bg || 'field', snap = [];
  B = { bg, foes: [], heroes: [], fx: [], msg: '', msgT: 0, dark: 0, turn: 0, active: null, boss: list[0] === 'lampeater', cam: { z: 1, x: VW / 2, y: VH / 2 }, cut: {} };
  const count = {}; list.forEach(k => count[k] = (count[k] || 0) + 1); const seen = {};
  list.forEach((k, i) => { const f = FOES[k], [x, y] = B.boss ? [110, 176] : SLOTS[list.length][i]; seen[k] = (seen[k] || 0) + 1; B.foes.push({ foe: 1, k, f, name: f.name + (count[k] > 1 ? ' ' + 'ABC'[seen[k] - 1] : ''), hp: f.hp, max: f.hp, x: x - 220, y, hx: x, sx: 1, sy: 1, fl: 0, al: 1, ph: i * 1.7, w: MONS[k][0], h: MONS[k][1], st: {} }); });
  G.state.party.forEach((h, i) => B.heroes.push({ h, name: h.name, x: 238 + i * 11 + 110, hx: 238 + i * 11, y: 112 + i * 23, hy: 112 + i * 23, sx: 1, sy: 1, fl: 0, al: 1, pose: '', st: {}, shown: h.hp }));
  G.mode = 'battle'; G.parts = []; Sound.music(B.boss ? 'boss' : 'battle', .15); wipeIn(); if (B.boss && !G.bot) await bossEntrance(B.foes[0]);
  B.foes.forEach((f, i) => wait(i * 80).then(() => tween(f, { x: f.hx }, 420, 'back'))); B.heroes.forEach((u, i) => wait(i * 60).then(() => tween(u, { x: u.hx }, 380, 'out')));
  await wait(560);
  const names = [...new Set(list)].map(k => FOES[k].name + (count[k] > 1 ? ' x' + count[k] : '')).join(', ');
  await msg(B.boss ? 'It turns its burning eyes on you!' : names + (list.length > 1 ? ' attack!' : ' attacks!'), 750);
  if (o.adv === 'first') { flash(.4, GOLD); await msg('You caught them off guard! Free turn!', 800); } if (o.adv === 'ambush') { shake(.4); await msg('Ambushed from behind!', 800); }
  let first = o.adv, out;
  while (!out) {
    B.turn++; B.heroes.forEach(u => { u.st.guard = u.st.cover = 0; if (u.st.bless) u.st.bless--; });
    let acts = []; if (first !== 'ambush') { const c = await commands(); if (c === 'run') { if (!B.boss && (first === 'first' || Math.random() < .7)) { out = 'run'; break; } await msg("Couldn't get away!", 650); } else acts = c; }
    if (first !== 'first') for (const f of living(B.foes)) { acts.push({ u: f, ai: 1 }); if (B.boss && f.rage && B.turn % 2) acts.push({ u: f, ai: 1, second: 1 }); }
    first = null; const sp = a => a.quick ? 99 : (a.u.foe ? a.u.f.agi : stats(a.u.h).agi) * rand(.75, 1.25); acts.forEach(a => a.s = a.second ? 0 : sp(a)); acts.sort((a, b) => b.s - a.s);
    B.acting = 1; for (const a of acts) { if (!isUp(a.u)) continue; await (a.ai ? foeAct(a) : heroAct(a)); const bz = B.foes[0]; if (bz.st.turn2 && isUp(bz)) { bz.st.turn2 = 0; bz.st.charge = 0; B.dark = 0; await phaseTwo(bz); } if (!living(B.foes).length) { out = 'win'; break; } if (!living(B.heroes).length) { out = 'lose'; break; } } B.acting = 0;
  }
  if (out === 'win') await victory(B.quiet); else if (out === 'run') { await msg('Got away safely!', 100); Sound.fx('swing'); B.heroes.forEach(u => { if (isUp(u)) tween(u, { x: 360 }, 420, 'in'); }); await wait(420); } else { Sound.music(''); await wait(700); }
  if (out !== 'lose') B.heroes.forEach(u => { if (u.h.hp <= 0) u.h.hp = 1; });
  return out;
}
const isUp = u => u.foe ? u.hp > 0 : u.h.hp > 0, living = a => a.filter(isUp);
async function msg(s, ms) { B.msg = s; B.msgT = 0; if (ms) { await wait(ms); if (B.msg === s) B.msg = ''; } }

/* ---------- choosing ---------- */
async function commands() {
  const acts = [], up = living(B.heroes); let i = 0;
  while (i < up.length) {
    const u = up[i]; B.active = u; u.pose = 'ready'; tween(u, { x: u.hx - 10 }, 120); const a = await command(u, i > 0); u.pose = ''; tween(u, { x: u.hx }, 120);
    if (a === 'back') { i = Math.max(0, i - 1); acts.pop(); continue; } if (a === 'run') { B.active = null; return 'run'; } acts.push({ u, ...a }); i++;
  }
  B.active = null; B.msg = ''; return acts;
}
async function command(u, canBack) {
  for (;;) {
    B.msg = ''; const c = await ask({ x: 4, y: 98, w: 248, h: 92, rh: 27, cols: 2, items: ['Fight', 'Skill', 'Item', 'Defend', 'Run'].map(t => ({ t, off: t === 'Run' && B.boss })), i: u.st.li || 0, cancel: canBack, unit: u, kind: 'cmd' });
    if (c < 0) return 'back'; u.st.li = c;
    if (c === 0) { const t = await target(living(B.foes), u); if (t) return { kind: 'fight', t }; }
    if (c === 1) {
      const ks = skillsOf(u.h), s = await ask({ x: 4, y: 98, w: 248, h: 92, rh: 20, vis: 4, items: ks.map(k => ({ t: SKILLS[k].name, s: SKILLS[k].mp + ' MP', off: SKILLS[k].mp > u.h.mp })), i: u.st.si || 0, on: i => msg(SKILLS[ks[i]].help), unit: u, kind: 'skill', ks });
      if (s >= 0) { u.st.si = s; const k = ks[s], q = SKILLS[k], t = q.who === 'foe' ? await target(living(B.foes), u, q.el) : q.who === 'ally' ? await target(living(B.heroes), u) : 1; if (t) return { kind: 'skill', k, t, quick: q.cover }; }
    }
    if (c === 2) {
      const ks = Object.keys(ITEMS).filter(k => G.state.items[k] > 0); if (!ks.length) { Sound.fx('no'); await msg('The bag is empty.', 600); continue; }
      const s = await ask({ x: 4, y: 98, w: 248, h: 92, rh: 26, items: ks.map(k => ({ t: ITEMS[k].name, s: 'x' + G.state.items[k] })), on: i => msg(ITEMS[ks[i]].help), unit: u, kind: 'item', ks });
      if (s >= 0) { const q = ITEMS[ks[s]], t = await target(q.raise ? B.heroes.filter(v => !isUp(v)) : living(B.heroes), u); if (t) return { kind: 'item', k: ks[s], t }; }
    }
    if (c === 3) return { kind: 'defend', quick: 1 }; if (c === 4) return 'run';
  }
}
function target(list, who, el) {
  if (!list.length) { Sound.fx('no'); return msg('Nobody needs that right now.', 600).then(() => null); }
  if (G.bot) { const r = G.bot('target', { list, who, el }); if (r) return wait(1).then(() => r); }
  list = [...list].sort((a, b) => a.y - b.y || a.x - b.x); let i = list[0].foe ? Math.max(0, list.indexOf(who.st.lt)) : Math.max(0, list.indexOf([...list].sort((a, b) => a.h.hp / stats(a.h).hp - b.h.hp / stats(b.h).hp)[0]));
  // the list sits on the touch screen while an arrow points at the target up top; tapping the monster works too
  const foe = list[0].foe, m = { x: 4, y: 98, w: 248, h: 92, rh: foe ? 26 : 20, i, items: list.map(t => foe ? { t: t.name, s: G.state.known[t.k] ? 'weak: ' + t.f.weak : '', sc: MINT } : { t: t.name, s: t.h.hp + '/' + stats(t.h).hp }), on: q => i = q }, p = ask(m);
  const u = push({ top: 1, draw(g) { const t = list[i], w = foe ? t.w : 16, h = foe ? t.h : 26, x = t.x + w * .5 + 3 + Math.sin(G.t * 10) * 1.5 | 0, y = t.y - h * .5 | 0; g.fillStyle = INK; for (let k = 0; k < 7; k++) g.fillRect(x + k - 1, y - k - 1, 2, k * 2 + 3); g.fillStyle = GOLD; for (let k = 0; k < 6; k++) g.fillRect(x + k, y - k, 1, k * 2 + 1); }, tap(x, y) { const n = list.findIndex(t => Math.abs(x - t.x) < (foe ? t.w : 20) / 2 + 4 && y < t.y + 4 && y > t.y - (foe ? t.h : 26) - 4); if (n >= 0) m.ui.choose(n); } });
  return p.then(r => { drop(u); if (r < 0) return null; if (foe) who.st.lt = list[r]; return list[r]; });
}

/* ---------- effects ---------- */
const mid = u => [u.x, u.y - (u.foe ? u.h * (u.f.boss ? .58 : .5) : 12)];
const addFx = (ms, draw) => new Promise(res => B.fx.push({ t: 0, ms, draw, res }));
const slashFx = (u, c = '#fff', dir = 1) => { const [x, y] = mid(u); addFx(170, (g, p) => { g.fillStyle = c; for (let i = 0; i < 26; i++) { const q = i / 25; if (q > p * 1.6 || q < p * 1.6 - .75) continue; const a = -2.4 + q * 2.6, r = 17, w = Math.sin(q * Math.PI) * 4 + 1 | 0; g.fillRect(x + Math.cos(a) * r * dir - w / 2 | 0, y + Math.sin(a) * r + 6 | 0, w, w); } }); };
const punchFx = u => { const [x, y] = mid(u); addFx(150, (g, p) => { g.fillStyle = p < .5 ? '#fff' : GOLD; const r = 5 + p * 13; for (let i = 0; i < 8; i++) { const a = i * .785 + .3; for (let k = r * .5; k < r; k += 2) g.fillRect(x + Math.cos(a) * k | 0, y + Math.sin(a) * k | 0, 2, 2); } }); };
function spellFx(el, us) {
  for (const u of us) { const [x, y] = mid(u);
    if (el === 'fire') { for (let k = 0; k < 4; k++) wait(k * 70).then(() => burst(x + rand(-8, 8), y + 8, 12, ['#ffe27a', '#ff9a3c', '#e6503c'], { g: -160, speed: 60 })); addFx(420, (g, p) => { for (let i = 0; i < 5; i++) { const f = TILE['flame' + ((G.t * 14 + i) % 3 | 0)], s = Math.sin(p * Math.PI) * (1.2 + (i % 2) * .6); g.drawImage(f, x - 24 + i * 9 - 8 * s + 6 | 0, y + 14 - 12 * s | 0, 16 * s | 0, 12 * s | 0); } }); }
    if (el === 'frost') addFx(460, (g, p) => { for (let i = 0; i < 6; i++) { const a = i * 1.047, d = p < .5 ? 34 * (1 - p * 1.7) : 5 + (p - .5) * 30, X = x + Math.cos(a) * d | 0, Y = y + Math.sin(a) * d | 0; rect(g, INK, X - 3, Y - 4, 7, 9); rect(g, '#9ce4ff', X - 2, Y - 3, 5, 7); rect(g, '#fff', X - 1, Y - 3, 2, 4); } });
    if (el === 'storm') addFx(320, (g, p) => { if (p > .3 && p < .42) return; let X = x + 6; for (let Y = 0; Y < y + 10; Y += 7) { const n = x + rand(-9, 9); for (let k = 0; k < 7; k++) { const q = lerp(X, n, k / 7) | 0; rect(g, '#ffe27a', q - 2, Y + k, 5, 1); rect(g, '#fff', q - 1, Y + k, 2, 1); } X = n; } });
    if (el === 'holy') addFx(480, (g, p) => { const w = Math.sin(p * Math.PI) * 22 | 0; g.globalAlpha = .75; rect(g, '#fff4c8', x - w / 2 | 0, 0, w, y + 14); g.globalAlpha = 1; rect(g, '#fff', x - w / 4 | 0, 0, w / 2 | 0, y + 14); });
  }
}
const healFx = us => { Sound.fx('heal'); for (const u of us) for (let k = 0; k < 5; k++) wait(k * 60).then(() => burst(u.x, u.y - 6, 4, ['#7ce0b0', '#d8ffe0', '#fff'], { g: -120, speed: 30, up: 20 })); };
const squash = u => { u.sx = 1.3; u.sy = .75; tween(u, { sx: 1, sy: 1 }, 260, 'back'); };

function hurt(t, n, { crit, weak, soak } = {}) {
  if (soak) { t.hp = Math.min(t.max, t.hp + n); pop(n, ...mid(t), MINT); return; }
  const g = t.st.guard ? .5 : 1; n = Math.max(1, Math.round(n * g)); t.fl = .14; squash(t); const [x, y] = mid(t);
  if (t.foe) t.hp = Math.max(0, t.hp - n); else { t.h.hp = Math.max(0, t.h.hp - n); tween(t, { x: t.hx + 8 }, 60).then(() => tween(t, { x: t.hx }, 160)); }
  pop(n, x, y, weak || crit ? GOLD : t.foe ? '#fff' : '#ff9a8a', weak || crit); if (weak) pop('WEAK!', x, y - 13, CORAL); else if (crit) pop('CRIT!', x, y - 13, CORAL); if (g < 1) pop('guard', x, y - 12, SKY);
  const big = weak || crit; Sound.fx(big ? 'crit' : t.foe ? 'hit' : 'hurt'); shake(big ? .55 : .3); hitStop(big ? 110 : 50); burst(x, y, big ? 22 : 9, t.foe ? ['#fff', GOLD, CORAL] : ['#fff', '#ff9a8a']); if (big) flash(.3);
  if (t.foe && t.f.boss && !t.rage && !t.calm && t.hp < t.max * .5 && t.hp > 0) t.st.turn2 = 1;
}
async function checkDown(ts) {
  for (const t of ts) if (!isUp(t) && !t.down) {
    if (t.foe && t.f.boss) { await lastLight(t); continue; }
    t.down = 1; Sound.fx('die'); if (t.foe) { const [x, y] = mid(t); burst(x, y, 20, ['#b98aa0', '#6d4f98', '#fff'], { g: -60 }); await tween(t, { al: 0, sy: 1.5, sx: .5 }, 260, 'in'); G.state.known[t.k] = 1; }
    else { t.st = {}; await msg(t.name + ' falls!', 500); }
  }
}

/* ---------- acting ---------- */
const retarget = (t, list) => isUp(t) ? t : pick(living(list)); // no wasted swings at the already-dead
async function lunge(u) { const d = u.foe ? 12 : -22; u.pose = 'ready'; await tween(u, { x: u.hx + d }, 130, 'out'); }
async function swing(u, t, mult, el, first) {
  const s = stats(u.h), wel = el || GEAR[u.h.weapon].el, weak = wel && t.f.weak === wel, crit = Math.random() < s.crit + (u.st.focus ? .1 : 0);
  u.pose = 'swing'; u.sw = 0; tween(u, { sw: 1 }, 130, 'in'); Sound.fx('swing'); await wait(95); (u.h.cls === 'brawler' ? punchFx : slashFx)(t, wel ? EL[wel] : '#fff', first ? 1 : -1);
  let n = physDmg(s.atk + (u.st.bless ? 3 + u.h.lv : 0), t.f.def) * mult * (crit ? 1.7 : 1) * (weak ? 1.5 : 1) * (t.st.stun ? 1.3 : 1); if (u.st.focus) n *= 2.5; hurt(t, n, { crit, weak }); if (weak) crack(t); await wait(170);
}
function crack(t) { if (t.st.charge && ++t.st.crack >= 2) { t.st.charge = 0; t.st.stun = 1; B.dark = 0; flash(.6, '#fff09c'); shake(.8); Sound.fx('boom'); const [x, y] = mid(t); burst(x, y, 40, ['#fff09c', '#fff', '#9ce4ff'], { speed: 150 }); pop('BROKEN!', x, y - 26, GOLD, 1); } }
const BIG = { quake: 1, storm: 1, mendall: 1, runeblade: 1, cleave: 1, twinfang: 1, bless: 1, radiance: 1, bulwark: 1 };
async function cutIn(u, name) { // the hero's face slams across the screen
  if (G.bot || B.cut[u.name]) return; B.cut[u.name] = 1; Sound.fx('cut'); const c = { k: 0 }, p = push({ top: 1, draw(g) { const k = c.k, y = 58, H = Math.round(56 * Math.min(1, k * 3) * (k > .88 ? (1 - k) / .12 : 1)); if (H < 2) return; const Y = y + 28 - H / 2 | 0, col = CLOTH[u.h.cls]; rect(g, '#fff', 0, Y - 2, VW, H + 4); rect(g, col.C, 0, Y, VW, H); g.save(); g.beginPath(); g.rect(0, Y, VW, H); g.clip(); for (let i = 0; i < 26; i++) { const x = ((i * 67 + G.t * (500 + i % 5 * 130)) % 420) - 60; rect(g, i % 3 ? col.c : '#ffffff60', x | 0, y + (i * 23 % 56), 40 + i % 4 * 14, 1 + i % 2); } const x = k < .25 ? lerp(330, 176, Ease.out(k / .25)) : k > .8 ? lerp(164, -160, (k - .8) / .2) : lerp(176, 164, (k - .25) / .55), im = faceImg(u.h.cls, 'open', 2); g.drawImage(im, Math.round(x), y - 40, 152, 152); if (k > .15) { bigText(g, name, clamp(name.length * 9 + 12, 60, 110), y + 18, 2, '#ffffff', GOLD); } g.restore(); } }); await tween(c, { k: 1 }, 760, 'lin'); drop(p); }
async function heroAct(a) {
  const u = a.u, h = u.h;
  if (a.kind === 'defend') { u.st.guard = 1; Sound.fx('buff'); pop('guard', u.x, u.y - 14, SKY); await wait(180); return; }
  if (a.kind === 'fight') { const t = retarget(a.t, B.foes); if (u.st.focus) await cutIn(u, 'FOCUS!'); await lunge(u); await swing(u, t, 1, null, 1); u.st.focus = 0; u.pose = ''; await tween(u, { x: u.hx }, 110); await checkDown([t]); return; }
  if (a.kind === 'item') {
    const q = ITEMS[a.k]; if (!(G.state.items[a.k] > 0)) return; let t = a.t; if (!q.raise && !isUp(t)) t = pick(living(B.heroes)); if (q.raise && isUp(t)) return; G.state.items[a.k]--; msg(u.name + ' uses ' + q.name); u.pose = 'cast'; await wait(260); healFx([t]);
    const s = stats(t.h); if (q.raise) { t.h.hp = Math.ceil(s.hp * .4); t.down = 0; pop('UP!', t.x, t.y - 14, GOLD, 1); } if (q.heal) { const n = Math.min(q.heal, s.hp - t.h.hp); t.h.hp += n; pop(n, t.x, t.y - 14, MINT); } if (q.mp) { const n = Math.min(q.mp, s.mp - t.h.mp); t.h.mp += n; pop(n + ' MP', t.x, t.y - 14, SKY); } await wait(420); u.pose = ''; B.msg = ''; return;
  }
  const q = SKILLS[a.k], s = stats(h); if (h.mp < q.mp) return; h.mp -= q.mp; if (BIG[a.k] || u.st.focus) await cutIn(u, q.name); msg(q.name);
  if (q.phys) {
    let ts = q.who === 'foes' ? living(B.foes) : [retarget(a.t, B.foes)]; await lunge(u);
    if (q.who === 'foes') { for (const t of ts) await swing(u, t, q.phys, q.el, 1); } else for (let i = 0; i < (q.hits || 1); i++) { if (!isUp(ts[0])) { if (!living(B.foes).length) break; ts.push(ts[0] = pick(living(B.foes))); } await swing(u, ts[0], q.phys, q.el, i % 2 === 0); }
    if (q.steal) { const n = Math.ceil(ts[0].f.gold * rand(.35, .6)); if (ts[0].st.robbed) pop('empty', ts[0].x, ts[0].y - 30, DIM); else { ts[0].st.robbed = 1; G.state.gold += n; Sound.fx('coin'); pop('+' + n + 'g', ts[0].x, ts[0].y - 30, GOLD); burst(ts[0].x, ts[0].y - 14, 10, [GOLD, '#fff4c8']); } await wait(200); }
    u.st.focus = 0; u.pose = ''; await tween(u, { x: u.hx }, 110); B.msg = ''; await checkDown([...new Set([...ts, ...B.foes])]); return;
  }
  u.pose = 'cast'; await tween(u, { x: u.hx - 8 }, 100); burst(u.x - 4, u.y - 18, 10, [q.el ? EL[q.el] : MINT, '#fff'], { g: -40, speed: 40 }); await wait(200);
  if (q.pow) { const ts = q.who === 'foes' ? living(B.foes) : [retarget(a.t, B.foes)]; Sound.fx(q.el); spellFx(q.el, ts); if (q.el !== 'fire') flash(.25, EL[q.el]); await wait(q.el === 'storm' ? 180 : 330); for (const t of ts) { const weak = t.f.weak === q.el, soak = t.f.eats === q.el; hurt(t, Math.round(magDmg(q.pow, s.mag, t.f.def) * (weak ? 1.6 : 1) * (t.st.stun ? 1.3 : 1)), { weak, soak }); if (soak) await msg('It drinks the flame!', 700); if (weak) crack(t); } await wait(260); await checkDown(ts); }
  if (q.heal) { const ts = q.who === 'party' ? living(B.heroes) : [isUp(a.t) ? a.t : pick(living(B.heroes))]; healFx(ts); await wait(260); for (const t of ts) { const n = Math.min(Math.round(q.heal + s.mag * 1.8), stats(t.h).hp - t.h.hp); t.h.hp += n; pop(n, t.x, t.y - 14, MINT); } await wait(240); }
  if (q.buff) { Sound.fx('buff'); living(B.heroes).forEach(t => { t.st.bless = q.buff + 1; burst(t.x, t.y - 4, 8, [GOLD, '#fff'], { g: -120, speed: 40 }); pop('ATK up', t.x, t.y - 16, GOLD); }); await wait(420); }
  if (q.cover) { u.st.cover = u.st.guard = 1; Sound.fx('buff'); pop('BULWARK', u.x - 6, u.y - 14, SKY, 1); await wait(280); }
  if (q.focus) { u.st.focus = 1; Sound.fx('charge'); burst(u.x, u.y - 8, 18, [CORAL, GOLD], { g: -100 }); pop('FOCUS', u.x, u.y - 14, CORAL, 1); await wait(380); }
  u.pose = ''; await tween(u, { x: u.hx }, 100); B.msg = '';
}
async function foeAct(a) {
  const u = a.u, f = u.f; if (u.st.stun) { u.st.stun = 0; await msg(u.name + ' is reeling!', 550); return; }
  const front = () => { const c = B.heroes.find(v => isUp(v) && v.st.cover); return c || pick(living(B.heroes).flatMap((v, i) => Array(4 - Math.min(3, i)).fill(v))); };
  const strike = async (m, name) => { const t = front(); if (name) msg(name); u.pose = 'wind'; await tween(u, { x: u.hx - 8 }, 170); u.pose = 'strike'; await tween(u, { x: f.boss ? u.hx + 26 : lerp(u.hx, t.hx, .5) }, 110, 'in'); Sound.fx('swing'); slashFx(t, '#ffb0a0', -1); await wait(60); hurt(t, physDmg(f.atk, stats(t.h).def) * .72 * m); u.pose = ''; await tween(u, { x: u.hx }, 180); await wait(90); B.msg = ''; await checkDown([t]); };
  const all = async (name, pow, col) => { msg(name); u.pose = 'wind'; await wait(200); u.pose = 'strike'; u.sy = 1.12; tween(u, { sy: 1 }, 400, 'back'); await wait(200); const ts = living(B.heroes); for (const t of ts) burst(t.x, t.y - 10, 10, col, { g: -30 }); Sound.fx('frost'); await wait(160); for (const t of ts) hurt(t, magDmg(pow, f.mag, stats(t.h).def) * .62); await wait(320); u.pose = ''; B.msg = ''; await checkDown(ts); };
  if (f.smash) { if (u.st.charge) { u.st.charge = 0; shake(.5); return strike(2.3, 'ROOF BREAKER!'); } if (Math.random() < .4) { u.st.charge = 1; u.st.crack = 0; Sound.fx('charge'); burst(...mid(u), 16, [CORAL, GOLD], { g: -90 }); return msg(u.name + ' winds up a huge swing! (Defend!)', 1000); } return strike(1); }
  if (f.boss) {
    if (u.st.charge && !a.second) { u.st.charge = 0; msg('SWALLOWED DAWN!'); u.pose = 'fold'; cam(1.3, u); Sound.fx('charge'); await wait(620); cam(1); u.pose = 'strike'; B.dark = 0; B.ray = 1; tween(B, { ray: 0 }, 900); flash(1, '#fff09c'); shake(1); Sound.fx('boom'); const [x, y] = mid(u); for (let i = 0; i < 3; i++) burst(x + 30, y, 26, ['#fff', '#fff09c', '#ff9a3c'], { speed: 220, g: 0 }); const ts = living(B.heroes); await wait(140); for (const t of ts) hurt(t, magDmg(26, f.mag, stats(t.h).def)); await wait(520); u.pose = ''; B.msg = ''; return checkDown(ts); }
    if (!u.st.charge && !a.second && B.turn % 4 === 2) { u.st.charge = 1; u.st.crack = 0; Sound.fx('charge'); u.pose = 'fold'; tween(B, { dark: .62 }, 700); await msg('It inhales all the light...', 1000); await msg('Defend, or crack it with 2 weak hits!', 1100); u.pose = ''; return; }
    if (Math.random() < .35) { Sound.fx('wing'); return u.rage ? all('Burning Wings', 10, ['#ffe27a', '#ff9a3c', '#e6503c']) : all('Wingdust', 9, ['#a57cbc', '#f58c5c', '#fff']); } return strike(1, pick(['Hooked legs', 'Diving slam']));
  }
  if (f.cast && Math.random() < f.cast[3]) { const [n, k, p] = f.cast; if (k === 'all') return all(n, p, ['#e0506a', '#ff9a8a', '#fbe6c4']); const t = front(); msg(n); u.pose = 'wind'; await tween(u, { sx: 1.15, sy: .9 }, 160); u.pose = 'strike'; tween(u, { sx: 1, sy: 1 }, 200, 'back'); Sound.fx('fire'); spellFx('fire', [t]); await wait(260); hurt(t, magDmg(p, f.mag, stats(t.h).def) * .7); await wait(260); u.pose = ''; B.msg = ''; return checkDown([t]); }
  return strike(1);
}

/* ---------- winning ---------- */
async function victory(quiet) {
  if (!quiet) Sound.music('win', .2); const alive = living(B.heroes), xp = B.foes.reduce((s, f) => s + f.f.xp, 0), gold = B.foes.reduce((s, f) => s + f.f.gold, 0); G.state.gold += gold; B.cheer = !quiet;
  const lines = [[quiet ? 'Rest now, Keeper.' : 'Victory!', GOLD], ['+' + xp + ' XP each', CREAM], ['+' + gold + ' gold', CREAM]]; await panel(lines);
  for (const u of B.heroes) { if (!isUp(u)) u.h.hp = 1; const h = u.h; h.xp += xp; while (h.xp >= xpFor(h.lv)) { h.xp -= xpFor(h.lv); const a = stats(h); h.lv++; const b = stats(h); h.hp = b.hp; h.mp = b.mp; if (!quiet) Sound.fx('level'); burst(u.x, u.y - 10, 24, [GOLD, '#fff', CORAL], { up: 50 }); pop('LEVEL UP!', u.x - 10, u.y - 16, GOLD, 1); const nw = CLASSES[h.cls].skills.filter(s => s[0] === h.lv).map(s => SKILLS[s[1]].name); await panel([[h.name + ' is level ' + h.lv + '!', GOLD], ['HP', a.hp, b.hp], ['MP', a.mp, b.mp], ['Attack', a.atk, b.atk], ['Magic', a.mag, b.mag], ['Defense', a.def, b.def], ...nw.map(n => ['New skill: ' + n, MINT])]); } }
}
function panel(lines) {
  if (G.bot) return wait(1); return new Promise(res => { const h = lines.length * 14 + 18, w = 190, x = 33, y = (BH - h) / 2 | 0; const u = push({ draw(g) { if (!box(g, x, y, w, h, u.age)) return; lines.forEach((l, i) => { if (u.age < 110 + i * 70) return; const Y = y + 10 + i * 14; text(g, l[0], x + 11, Y, l.length === 2 ? l[1] : CREAM); if (l.length === 3) { const k = clamp((u.age - 200 - i * 70) / 350, 0, 1); textR(g, l[1] + ' >', x + 134, Y, DIM); textR(g, Math.round(lerp(l[1], l[2], k)), x + 166, Y, l[2] > l[1] ? MINT : CREAM); } }); }, key(k) { if ((k === 'a' || k === 'b') && u.age > 250) { drop(u); Sound.fx('ok'); res(); } }, tap() { this.key('a'); } }); });
}

async function bossEntrance(f) { // eyes in the dark, then wings
  B.black = 1; B.eyes = 0; f.x = f.hx; f.al = 1; f.pose = 'fold'; await wait(500); tween(B, { eyes: 1 }, 500); Sound.fx('charge'); await wait(1300); B.cam = { z: 2.2, x: f.hx, y: 90 }; tween(B.cam, { z: 1, x: VW / 2, y: VH / 2 }, 1500, 'out'); tween(B, { black: 0 }, 900); f.pose = 'strike'; Sound.fx('roar'); shake(1); flash(.8, '#ff9a7c'); await wait(700); f.pose = '';
  const u = push({ top: 1, draw(g) { const k = clamp(u.age / 260, 0, 1), o = clamp((1900 - u.age) / 260, 0, 1), w = Math.round(VW * Math.min(k, o)); rect(g, INK, (VW - w) / 2 | 0, 128, w, 44); rect(g, CORAL, (VW - w) / 2 | 0, 129, w, 1); rect(g, CORAL, (VW - w) / 2 | 0, 170, w, 1); if (w > 300) { bigText(g, 'LAMPEATER', VW / 2, 134, 2, '#fff4c8', '#ff7a5c'); textC(g, 'that which swallowed the dawn', VW / 2, 158, DIM); } } }); await wait(1900); drop(u);
}

/* ---------- drawing ---------- */
function drawUnit(g, u) {
  let img, w, h, x = u.x, y = u.y, sx = u.sx, sy = u.sy;
  if (u.foe) { if (u.al <= 0 && !u.scatter) return; if (u.scatter) return; const o = u.f.boss ? { rage: u.rage, calm: u.calm, dim: u.dimmed, glow: !!u.st.charge } : {}; img = monImg(u.k, G.t * (u.rage ? 1.5 : u.k === 'bat' ? 1.6 : u.f.boss ? .55 : .8) + u.ph * .37, u.fallen ? 'fold' : u.pose || (u.fl > 0 ? 'wind' : ''), o); if (u.fl > .05) img = whiteOf(img); if (u.k === 'bat') y += Math.sin(G.t * 3 + u.ph) * 4 - 16; if (u.f.boss && !u.fallen) y += Math.sin(G.t * 2.2) * 4 - 6; if (u.st.charge) x += Math.sin(G.t * 50) * 1.2; }
  else { const A = ART.battle[u.h.cls], up = isUp(u); img = !up ? A.dead : u.fl > 0 && !u.pose ? A.white : u.pose ? A[u.pose] : u.st.guard ? A.ready : B.cheer && Math.sin(G.t * 7 + u.hy) > 0 ? A.cast : u.h.hp < stats(u.h).hp * .25 ? A.kneel : A.idle; if (up && !u.pose) sy *= 1 + Math.sin(G.t * 4 + u.hy) * .02; }
  w = img.width * sx; h = img.height * sy; g.globalAlpha = .3; g.fillStyle = INK; const sw = (u.foe ? img.width * (u.f.boss ? .5 : .7) : 14) * Math.min(1, u.al); g.fillRect(x - sw / 2 | 0, u.y - 2, sw | 0, 4); g.fillRect(x - sw / 2 + 2 | 0, u.y - 3, Math.max(0, sw - 4) | 0, 6); g.globalAlpha = Math.max(0, Math.ceil(u.al * 4) / 4);
  g.drawImage(img, Math.round(x - w / 2), Math.round(y - h), Math.round(w), Math.round(h)); g.globalAlpha = 1;
  if (!u.foe && u.pose === 'swing') { const c = u.h.cls; if (c !== 'brawler') { const st = c === 'mage' || c === 'cleric', len = c === 'rogue' ? 9 : 14, a = lerp(-1.2, -3.5, u.sw || 0), hx = x - 7, hy = u.y - 11; for (let k = 0; k < len; k++) { const X = hx + Math.cos(a) * k | 0, Y = hy + Math.sin(a) * k | 0; rect(g, INK, X - 1, Y - 1, 4, 4); } for (let k = 0; k < len; k++) { const X = hx + Math.cos(a) * k | 0, Y = hy + Math.sin(a) * k | 0; rect(g, st ? (k > len - 4 ? CORAL : '#a86c40') : k < 3 ? GOLD : GEAR[u.h.weapon].el ? '#9ce4ff' : '#f0f6ff', X, Y, 2, 2); } } }
  if (!u.foe && u.st.focus && isUp(u) && Math.random() < .3) burst(x, u.y - 4, 1, [CORAL, GOLD], { g: -120, speed: 20 });
}
function drawBattle(g, dt) {
  const sway = Math.sin(G.t * .35) * 5; drawScene(g, B.bg, G.t, sway + (B.cam.x - VW / 2) * .1, 0);
  if (B.dark) { g.globalAlpha = Math.round(B.dark * 8) / 8; rect(g, '#0c0618', 0, 0, VW, VH); g.globalAlpha = 1; }
  if (B.dark && B.lantern) { const u = B.heroes[0]; halo(g, u.x - 6 | 0, u.y - 22 | 0, 90 * B.lantern + Math.sin(G.t * 5) * 3, '#ffd080', 6); }
  [...B.foes, ...B.heroes].sort((a, b) => a.y - b.y).forEach(u => { u.fl = Math.max(0, u.fl - dt); drawUnit(g, u); });
  if (B.lantern) { const u = B.heroes[0], x = u.x - 9 | 0, y = u.y - 30 | 0; rect(g, INK, x - 1, y - 1, 7, 9); rect(g, '#ffd878', x, y, 5, 7); rect(g, '#fff', x + 1, y + 2, 3, 4); rect(g, '#d08c3c', x, y, 5, 1); }
  if (B.dark && B.foes[0].st.charge) { const f = B.foes[0], [x, y] = mid(f); for (let i = 0; i < 2; i++) { const a = rand(0, 6.28), d = rand(50, 120); G.parts.push({ x: x + Math.cos(a) * d, y: y + 14 + Math.sin(a) * d, vx: -Math.cos(a) * d * 2, vy: -Math.sin(a) * d * 2, g: 0, life: .45, t: 0, c: '#fff09c', s: 2 }); } halo(g, x | 0, y + 14 | 0, 40 + Math.sin(G.t * 12) * 6, '#ffe08c'); }
  if (B.ray > .02) { const [x, y] = mid(B.foes[0]); g.globalAlpha = B.ray * .7; g.fillStyle = '#fff4b0'; for (let i = 0; i < 14; i++) { const a = i * .449 + G.t * .8; for (let d = 14; d < 300; d += 3) g.fillRect(x + Math.cos(a) * d | 0, y + 14 + Math.sin(a) * d | 0, 3 + d * .06 | 0, 3 + d * .06 | 0); } g.globalAlpha = 1; }
  if (B.moths) for (const m of B.moths) { m.t += dt; const k = m.t - m.d; if (k < 0) { rect(g, m.c, m.x | 0, m.y | 0, 6, 6); continue; } const x = m.x + m.vx * k + Math.sin(k * 3 + m.p) * 7 | 0, y = m.y + m.vy * k * (1 + k * .4) | 0, w = Math.sin(G.t * 18 + m.p) > 0; if (y < -8) continue; g.globalAlpha = .3; rect(g, '#ffd878', x - 2, y - 2, 6, 5); g.globalAlpha = 1; rect(g, '#fff4c0', x, y, 2, 2); rect(g, '#ffd878', x - (w ? 2 : 1), y - (w ? 1 : 0), w ? 2 : 1, w ? 2 : 1); rect(g, '#ffd878', x + 2, y - (w ? 1 : 0), w ? 2 : 1, w ? 2 : 1); }
  for (const f of B.fx) { f.t += dt * 1000 * Opt.speed; f.draw(g, Math.min(1, f.t / f.ms)); if (f.t >= f.ms) f.res(); } B.fx = B.fx.filter(f => f.t < f.ms);
  drawParts(g); drawPops(g); if (B.black) { g.globalAlpha = Math.ceil(B.black * 8) / 8; rect(g, '#05030a', 0, 0, VW, VH); g.globalAlpha = 1; if (B.eyes) for (const s of [-1, 1]) { const x = B.foes[0].hx + s * 12, y = 86, h = Math.round(12 * B.eyes); rect(g, '#a02c48', x - 6, y - h / 2 | 0, 12, h); rect(g, '#ff7a50', x - 5, y - h / 2 + 1 | 0, 9, Math.max(1, h - 3)); rect(g, '#fff', x - 4, y - h / 2 + 2 | 0, 3, Math.max(0, h - 8)); } }
}
function drawBattleUI(g) { // top screen
  if (B.boss && !B.black && !B.quiet) { const f = B.foes[0]; f.sh = lerp(f.sh ?? f.hp, f.hp, .1); rect(g, INK, 60, 183, 200, 7); rect(g, '#5c2c48', 61, 184, 198, 5); rect(g, '#fff4dc', 61, 184, 198 * f.sh / f.max | 0, 5); rect(g, f.rage ? '#ff8a3c' : CORAL, 61, 184, 198 * f.hp / f.max | 0, 5); rect(g, INK, 160, 184, 1, 5); }
  if (B.msg) { const w = Math.max(140, B.msg.length * 6 + 20); box(g, VW / 2 - w / 2 | 0, 4, w, 19); textC(g, B.msg, VW / 2, 10); }
}
function drawBattleLow(g) { // touch screen: the party, then whatever menu is open
  rect(g, '#1f1230', 0, 0, BW, BH); for (let i = 0; i < 12; i++) rect(g, '#2a1840', 0, i * 16, BW, 8);
  B.heroes.forEach((u, i) => {
    const s = stats(u.h), y = 3 + i * 23, on = B.active === u, low = u.h.hp < s.hp * .3, up = isUp(u); u.shown = Math.abs(u.shown - u.h.hp) < .6 ? u.h.hp : lerp(u.shown, u.h.hp, .15);
    rect(g, INK, 3, y, 250, 22); rect(g, on ? '#fff4dc' : '#6a4c78', 4, y + 1, 248, 20); rect(g, on ? '#7c3c68' : u.fl > 0 ? '#8c3448' : '#3a1f48', 5, y + 2, 246, 18); g.save(); g.beginPath(); g.rect(5, y + 2, 22, 18); g.clip(); g.globalAlpha = up ? 1 : .4; g.drawImage(ART.hero[u.h.cls].down[0], 8, y + (on ? Math.sin(G.t * 8) > 0 ? 1 : 2 : 2)); g.restore(); g.globalAlpha = 1;
    text(g, u.name, 31, y + 7, on ? GOLD : up ? CREAM : DIM); text(g, 'HP', 78, y + 7, DIM); textR(g, Math.round(u.shown), 114, y + 7, low ? CORAL : CREAM); bar(g, 119, y + 9, 56, u.shown / s.hp, low ? CORAL : MINT); textR(g, u.h.mp, 200, y + 7, SKY); bar(g, 205, y + 9, 26, u.h.mp / s.mp, SKY); const t = u.st.focus ? ['F', CORAL] : u.st.guard ? ['G', SKY] : u.st.bless ? ['+', GOLD] : null; if (t) text(g, t[0], 240, y + 7, t[1]);
  });
  if (!topUI() && !B.quiet && !B.black) { box(g, 4, 98, 248, 90); const fs = living(B.foes); if (B.cheer) textC(g, 'You did it!', 128, 138, GOLD); else if (!B.quiet) { fs.slice(0, 4).forEach((f, i) => { text(g, f.name, 16, 110 + i * 15, CREAM); if (G.state.known[f.k]) textR(g, 'weak: ' + f.f.weak, 240, 110 + i * 15, MINT); }); if (B.acting) textC(g, 'hold A to speed up', 128, 173, DIM); } }
}
