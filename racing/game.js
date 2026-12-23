/* Redline Cove: driving model, rivals, race flow, camera and HUD. Units are metres and seconds. */
'use strict';
{
const $ = id => document.getElementById(id), T = Track, L = Track.len, NC = 8;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = matchMedia('(pointer: coarse)').matches; if (touch) document.body.classList.add('touch');
const DIFF = [{ name: 'Easy', skill: .80 }, { name: 'Medium', skill: .89 }, { name: 'Hard', skill: .97 }];
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('redline.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('redline.' + k, JSON.stringify(v)); } catch { /* private mode */ } } };
const opt = Object.assign({ car: 0, diff: 1, laps: 3 }, store.get('opt', {}));

/* ---------- Renderer ---------- */
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); }
catch (e) { document.querySelector('.panel p').textContent = 'This browser has 3D graphics (WebGL) turned off, so the game cannot start. Try another browser or turn on hardware acceleration.'; $('start').hidden = true; throw e; }
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .92;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, .2, 5200);
const world = buildWorld(scene, renderer), fx = new Particles(scene), skids = new Skids(scene);
let dpr = Math.min(devicePixelRatio || 1, 2);
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); cam.aspect = w / h; cam.clearViewOffset();
  if (state === 'menu') { if (w > 760 || w > h) cam.setViewOffset(w, h, -w * .21, 0, w, h); else cam.setViewOffset(w, h, 0, h * .27, w, h); }
  cam.updateProjectionMatrix(); fx.mat.uniforms.h.value = h * dpr * .8;
}

/* ---------- Cars ---------- */
const cars = [];
for (let i = 0; i < NC; i++) {
  const me = i === NC - 1, r = RIVALS[i], c = { i, me, name: me ? 'You' : r[0], color: me ? CARS[0].color : r[1], spec: CARS[0], loc: { i: 0 } };
  c.m = makeCar(c.color, me ? CARS[0].stripe : r[2], world.env); scene.add(c.m.root); cars.push(c);
}
const P = cars[NC - 1];
function place(c, prog, lat) {
  T.at(prog, lat, c.loc);
  Object.assign(c, { prog, s: mod(prog, L), lat, x: c.loc.x, y: c.loc.y, z: c.loc.z, h: c.loc.h, vx: 0, vz: 0, vy: 0, v: 0, slip: 0, steer: 0, drift: 0, charge: 0, tier: 0, boost: 0, nitro: .35, nitroOn: false, off: false, pad: 0, draft: 0, air: 0, lap: 0, lapT: 0, laps: [], done: 0, ai: !c.me, latV: 0, want: lat, roll: 0, pitch: 0, spin: 0, hit: 0, wrong: 0, brake: false });
}
function grid() { const slots = cars.map((c, i) => i); slots.forEach((c, i) => place(cars[c], -(12 + i * 9), i % 2 ? 4 : -4)); fx.clear(); skids.clear(); }

/* ---------- Input ---------- */
const keys = {}, tap = {}, inp = { steer: 0, gas: 0, brake: 0, drift: false, nitro: false };
const MAP = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', Space: 'j', ShiftLeft: 'n', ShiftRight: 'n' };
let gasAt = -9;
addEventListener('keydown', e => {
  if (e.ctrlKey && !MAP[e.code] || e.metaKey || e.altKey) return;
  const k = MAP[e.code];
  if (k && state !== 'menu' && $('results').hidden && !paused) { if (k === 'u' && !keys.u) gasAt = clock; keys[k] = true; e.preventDefault(); }
  if (e.repeat) return;
  if (e.code === 'KeyM') mute(); if (state === 'menu') return;
  if (e.code === 'KeyP' || e.code === 'Escape') pause(!paused);
  if (e.code === 'KeyC') camMode = (camMode + 1) % 3;
  if (e.code === 'KeyR' && state === 'race') reset();
});
addEventListener('keyup', e => { const k = MAP[e.code]; if (k) keys[k] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; for (const k in tap) tap[k] = false; if (state === 'race') pause(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'race') pause(true); });
for (const [id, k] of [['tL', 'l'], ['tR', 'r'], ['tB', 'd'], ['tN', 'n'], ['tD', 'j']]) {
  const b = $(id), set = v => e => { e.preventDefault(); tap[k] = v; b.classList.toggle('on', v); };
  b.addEventListener('pointerdown', set(true)); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, set(false)); b.addEventListener('contextmenu', e => e.preventDefault());
}
let padStart = false;
function readInput() {
  const on = k => !!(keys[k] || tap[k]);
  inp.steer = (on('r') ? 1 : 0) - (on('l') ? 1 : 0); inp.brake = on('d') ? 1 : 0; inp.gas = on('u') || touch && !on('d') ? 1 : 0; inp.drift = on('j'); inp.nitro = on('n');
  let g; try { g = [...navigator.getGamepads()].find(Boolean); } catch { /* blocked */ }
  if (g) {
    const b = i => g.buttons[i]?.value || 0, ax = g.axes[0] || 0; if (Math.abs(ax) > .12) inp.steer = clamp(ax * 1.15, -1, 1); if (b(14)) inp.steer = -1; if (b(15)) inp.steer = 1;
    const gas = Math.max(b(7), b(0)); if (gas > .1) { if (!inp.gas && !inp.padGas) gasAt = clock; inp.gas = Math.max(inp.gas, gas); } inp.padGas = gas > .1; inp.brake = Math.max(inp.brake, b(6)); inp.drift ||= b(5) > .3 || b(2) > .3; inp.nitro ||= b(1) > .3 || b(4) > .3;
    if (b(9) && !padStart) state === 'menu' ? begin() : pause(!paused); padStart = !!b(9);
  }
}

/* ---------- Player driving ---------- */
function drive(c, I, dt) {
  const sp = c.spec, sinceV = Math.hypot(c.vx, c.vz);
  c.steer += (I.steer - c.steer) * Math.min(1, dt * (I.steer ? 7 : 11));
  const ground = c.air <= 0, av = Math.abs(c.v), agility = Math.min(av / 11, 1) * lerp(1.75, .60, Math.min(av / 90, 1)) * sp.turn * Math.sign(c.v || 1);
  if (I.drift && !c.drift && ground && Math.abs(c.steer) > .22 && c.v > 19) { c.drift = Math.sign(c.steer); c.charge = 0; c.tier = 0; }
  if (c.drift && (!I.drift || c.v < 13)) release(c);
  let yaw = c.steer * agility;
  if (c.drift) yaw = c.drift * (.62 + .72 * c.steer * c.drift) * agility * 1.22;
  c.h -= yaw * dt * (ground ? 1 : .35);
  if (Math.abs(I.steer) < .1 && !c.drift && c.v > 15) { const d = angDiff(c.loc.h, c.h); if (Math.abs(d) < .5) c.h += d * Math.min(1, dt * .9); } // gentle help straightening up

  const sx = Math.sin(c.h), cz = Math.cos(c.h); let vf = c.vx * sx + c.vz * cz, vs = -c.vx * cz + c.vz * sx;
  c.off = Math.abs(c.lat) > KERB + .4; c.nitroOn = I.nitro && c.nitro > 0 && I.gas > 0 && ground;
  if (c.nitroOn) c.nitro = Math.max(0, c.nitro - dt * .36);
  c.boost = Math.max(0, c.boost - dt); c.pad = Math.max(0, c.pad - dt);
  const push = c.nitroOn || c.boost > 0 || c.pad > 0, top = sp.vmax * (c.off && !push ? .6 : 1) * (push ? 1.2 : 1) * (1 + c.draft * .05);
  if (ground) {
    if (vf > top) vf -= (vf - top) * dt * (c.off ? 1.9 : 1.1);
    else if (I.gas) vf += (sp.acc * I.gas * (1 - (vf / top) ** 2 * .96) + (push ? 22 : 0) + c.draft * 5) * dt;
    else vf -= Math.sign(vf) * Math.min(Math.abs(vf), (3.5 + av * .06) * dt);
    if (I.brake) vf = vf > 0 ? Math.max(vf - 46 * dt, -1) : Math.max(vf - 14 * dt, -14);
    vf -= c.loc.slope * 7 * dt; if (c.drift) vf -= vf * .055 * dt;
    const was = Math.hypot(vf, vs); vs *= Math.exp(-(c.drift ? 2.5 : c.off ? 5 : 9) * dt); if (vf > 0) vf += (Math.sqrt(Math.max(0, was * was - vs * vs)) - vf) * .88;
  }
  c.v = vf; c.slip = vs; c.brake = I.brake > 0; c.vx = sx * vf - cz * vs; c.vz = cz * vf + sx * vs; c.x += c.vx * dt; c.z += c.vz * dt;

  if (c.drift) {
    c.charge += dt * (.55 + .55 * Math.max(0, c.steer * c.drift)); c.nitro = Math.min(1, c.nitro + dt * .13);
    const t = c.charge > 2.3 ? 3 : c.charge > 1.35 ? 2 : c.charge > .6 ? 1 : 0; if (t > c.tier) { c.tier = t; Sound.tone(500 + t * 220, .12, 'triangle', .25, 1.3); }
  }

  /* Where are we on the circuit? */
  const s0 = c.s; T.locate(c.x, c.z, c.loc.i, 14, c.loc); c.s = c.loc.s; let ds = c.s - s0; if (ds > L / 2) ds -= L; if (ds < -L / 2) ds += L; c.prog += ds; c.lat = c.loc.lat;
  if (Math.abs(c.lat) > WALL) wall(c);
  for (const p of T.pads) if (c.pad < .5 && Math.abs(c.lat - p.lat) < 3.6 && Math.abs(c.s - p.s) < 6.5) { c.pad = .95; Sound.tone(260, .4, 'sawtooth', .16, 3.4); shake = Math.max(shake, .25); say('Boost!'); }

  /* Height, with a little air over crests */
  const gy = c.loc.y; if (c.y > gy + .04) { c.vy -= 24 * dt; c.y += c.vy * dt; c.air = Math.max(0, c.y - gy); }
  if (c.y <= gy + .04) { if (c.vy < -7) { shake = Math.max(shake, .3); Sound.hit(.25); } const vy = c.loc.slope * c.v * Math.cos(angDiff(c.h, c.loc.h)); c.y = gy; c.vy = vy > 0 ? vy * .98 : vy; c.air = 0; if (c.vy > 0) c.y += c.vy * dt; }
  c.acc = (Math.hypot(c.vx, c.vz) - sinceV) / dt;
}
function release(c) { if (c.tier) { c.boost = [0, .55, 1.05, 1.7][c.tier]; if (c.me) { say(['', 'Turbo', 'Super turbo', 'Mega turbo'][c.tier]); Sound.tone(180, .5, 'sawtooth', .18, 4); used.drift = true; } } c.drift = 0; c.charge = 0; c.tier = 0; }
function wall(c) {
  const side = Math.sign(c.lat), rx = -Math.cos(c.loc.h), rz = Math.sin(c.loc.h), out = (c.vx * rx + c.vz * rz) * side, over = Math.abs(c.lat) - WALL;
  c.x -= rx * side * over; c.z -= rz * side * over; c.lat = side * WALL;
  if (out > 0) {
    c.vx -= rx * side * out * 1.35; c.vz -= rz * side * out * 1.35; const k = 1 - clamp(out / 60, 0, .4); c.vx *= k; c.vz *= k;
    const d = angDiff(c.loc.h, c.h); if (Math.abs(d) < 1.6) c.h += d * clamp(out / 22, .04, .5);
    if (out > 3) { shake = Math.max(shake, clamp(out / 26, .15, 1)); if (clock - c.hit > .16) { Sound.hit(out / 26); c.hit = clock; } if (out > 9 && c.drift) { c.tier = 0; release(c); } }
    for (let i = 0; i < Math.min(8, 1 + out); i++) fx.emit(c.x + rx * side, c.y + .5, c.z + rz * side, c.vx * .4 + (Math.random() - .5) * 9, 2 + Math.random() * 5, c.vz * .4 + (Math.random() - .5) * 9, { color: '#ffd46b', life: .4, s0: .22, s1: .05, a: 1, g: 18 });
  }
}

/* ---------- Rivals (and your car after the flag) ---------- */
function rival(c, dt) {
  const L0 = c.loc, ahead = T.at(c.s + 14 + c.v * .55, 0, tmp), skill = c.me ? .8 : DIFF[opt.diff].skill * (1.018 - c.i * .0065);
  let gap = clamp((P.prog - c.prog) / 260, -1, 1); if (c.me || P.done) gap = 0;
  let target = T.vmax[mod(L0.i + 3, T.n)] * skill * (1 + gap * (gap > 0 ? .07 : .06)) * (c.pad > 0 ? 1.12 : 1);
  let want = clamp(ahead.k * 900, -6.5, 6.5) + Math.sin(c.prog * .006 + c.i * 2.1) * 2.2 + (c.i % 3 - 1) * 1.6;
  for (const o of cars) { if (o === c) continue; const d = wrap(o.prog - c.prog); if (d > -3 && d < 22 && Math.abs(o.lat - c.lat) < 2.7 && (o.v < c.v + 3 || d < 7)) { want = o.lat + (o.lat > 0 ? -1 : 1) * 3.6; if (d > 0 && d < 7) target = Math.min(target, o.v + 1); } }
  c.pad = Math.max(0, c.pad - dt); for (const p of T.pads) if (Math.abs(c.lat - p.lat) < 3 && Math.abs(c.s - p.s) < 5) c.pad = .8;
  want = clamp(want, -9.4, 9.4);
  const v0 = c.v; c.v += clamp(target - c.v, -38 * dt, 17.5 * dt * (1.15 - c.v / 125)); c.brake = target < v0 - 1.5; c.acc = (c.v - v0) / dt;
  c.latV += (clamp((want - c.lat) * .9, -5.5, 5.5) - c.latV) * Math.min(1, dt * 3.2); c.latV *= Math.min(1, c.v / 14); c.lat = clamp(c.lat + c.latV * dt, -WALL, WALL);
  const ds = c.v * dt / clamp(1 - L0.k * c.lat, .7, 1.4); c.prog += ds; c.s = mod(c.prog, L); T.at(c.s, c.lat, c.loc);
  c.x = L0.x; c.y = L0.y; c.z = L0.z; const a = c.v > 3 ? Math.atan2(c.latV, c.v) : 0; c.h = L0.h - a; c.steer = clamp(L0.k * 45 + a * 2, -1, 1); c.slip = -L0.k * c.v * 2.2; c.vx = Math.sin(c.h) * c.v; c.vz = Math.cos(c.h) * c.v; c.air = 0;
}
const tmp = {}, wrap = d => { d = mod(d, L); return d > L / 2 ? d - L : d; };
function bump() {
  for (let i = 0; i < NC; i++) for (let j = i + 1; j < NC; j++) {
    const a = cars[i], b = cars[j], ds = wrap(b.prog - a.prog), dl = b.lat - a.lat, ox = 4.5 - Math.abs(ds), oy = 2.05 - Math.abs(dl); if (ox <= 0 || oy <= 0 || Math.abs(a.y - b.y) > 1.6) continue;
    const mine = b.me && !b.ai, hard = Math.abs(a.v - b.v);
    const side = d => { const s = Math.sign(dl) || 1; if (a.ai) a.lat -= s * d * (mine ? .7 : .5); if (b.ai) b.lat += s * d * .5; else { const rx = -Math.cos(b.loc.h), rz = Math.sin(b.loc.h); b.x += rx * s * d * .4; b.z += rz * s * d * .4; b.vx += rx * s * d * 5; b.vz += rz * s * d * 5; } };
    if (oy < ox * .8) side(oy);
    else { const f = ds > 0 ? a : b, l = ds > 0 ? b : a, vf = f.v, vl = l.v; if (vf > vl) { setV(f, lerp(vf, vl, .55) - 1); setV(l, lerp(vl, vf, .5) + 1); } const m = ox * .5; for (const [c, q] of [[f, -m], [l, m]]) { if (c.ai) { c.prog += q; c.s = mod(c.prog, L); } else { c.x += Math.sin(c.loc.h) * q; c.z += Math.cos(c.loc.h) * q; } } side(.06); }
    if (mine && clock - b.hit > .2) { b.hit = clock; Sound.hit(clamp(.15 + hard / 30, 0, .8)); shake = Math.max(shake, clamp(hard / 30, .12, .6)); for (let q = 0; q < 6; q++) fx.emit((a.x + b.x) / 2, b.y + .6, (a.z + b.z) / 2, b.vx * .7 + (Math.random() - .5) * 10, 2 + Math.random() * 4, b.vz * .7 + (Math.random() - .5) * 10, { color: '#ffd46b', life: .35, s0: .2, s1: .05, a: 1, g: 16 }); }
  }
}
function setV(c, v) { const k = c.v > 1 ? v / c.v : 1; c.v = v; if (!c.ai) { c.vx *= k; c.vz *= k; } }

/* ---------- Race flow ---------- */
let state = 'menu', paused = false, clock = 0, raceT = 0, countT = 0, countN = 4, camMode = 0, shake = 0, rank = 8, used = { drift: false, nitro: false, draft: false }, bestLap = null, tableT = 0;
function toMenu() {
  state = 'menu'; paused = false; $('pause').hidden = $('results').hidden = true; $('hud').classList.remove('on'); $('top').classList.remove('on'); $('touch').hidden = true; $('menu').classList.remove('out'); $('menu').inert = false; Sound.active(false);
  grid(); place(P, 74, 1.5); P.h += .1; resize();
}
function begin() {
  Sound.start(); store.set('opt', opt); state = 'count'; paused = false; $('pause').hidden = $('results').hidden = true; $('menu').classList.add('out'); $('menu').inert = true; $('hud').classList.add('on'); $('top').classList.add('on'); $('touch').hidden = !touch;
  grid(); raceT = 0; countT = 0; countN = 4; gasAt = -9; rank = 8; camH = P.h; used = { drift: false, nitro: false, draft: false }; bestLap = store.get('best', null); $('best').textContent = bestLap ? 'Best ' + fmt(bestLap) : ''; $('wrong').hidden = true; hint(''); resize(); Sound.active(true); document.activeElement?.blur();
}
function pause(p) { if (!['race', 'count'].includes(state)) return; paused = p; $('pause').hidden = !p; Sound.active(!p); if (p) { for (const k in keys) keys[k] = false; $('resume').focus(); } else document.activeElement?.blur(); }
function mute() { Sound.mute(!Sound.muted); $('wave').setAttribute('d', Sound.muted ? 'M17 9.5l5 5M22 9.5l-5 5' : 'M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11'); $('bMute').setAttribute('aria-label', Sound.muted ? 'Turn sound on' : 'Mute sound'); store.set('mute', Sound.muted); }
function reset() { const pr = P.prog, keep = { laps: P.laps, lap: P.lap, lapT: P.lapT, nitro: P.nitro }; place(P, pr, 0); Object.assign(P, keep); P.vx = Math.sin(P.h) * 12; P.vz = Math.cos(P.h) * 12; P.v = 12; camH = P.h; skids.lift(); }
const fmt = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`, ord = n => ['th', 'st', 'nd', 'rd'][n < 4 ? n : 0];
function anim(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
function say(t) { $('msg').textContent = t; anim($('msg'), 'show'); }
function hint(t) { if (t) $('hint').textContent = t; $('hint').classList.toggle('show', !!t); }
const order = () => [...cars].sort((a, b) => (a.done && b.done) ? a.done - b.done : a.done ? -1 : b.done ? 1 : b.prog - a.prog);

function laps(c) {
  const n = Math.floor(c.prog / L); if (c.done || n < c.lap + 1) return;
  // lap counts completed laps; crossing the line from the grid is prog 0, which is still lap 0
  c.lap = n; const t = raceT - c.lapT; c.lapT = raceT; c.laps.push(t);
  if (n >= opt.laps) { c.done = raceT; if (c.me) finish(); return; }
  if (!c.me) return;
  const rec = !bestLap || t < bestLap; if (rec) { bestLap = t; store.set('best', t); $('best').textContent = 'Best ' + fmt(t); }
  say(n === opt.laps - 1 ? 'Final lap' : (rec ? 'Best lap ' : 'Lap ') + fmt(t)); anim($('lap'), 'pop'); Sound.arp(n === opt.laps - 1 ? [523, 659, 784, 1047] : [659, 880]);
}
function finish() {
  state = 'done'; P.ai = true; P.drift = 0; P.nitroOn = false; P.latV = 0; P.want = P.lat; const t = P.laps.at(-1); let rec = !bestLap || t < bestLap; if (rec) { bestLap = t; store.set('best', t); }
  const pos = order().indexOf(P) + 1, mine = Math.min(...P.laps); say('Finish'); Sound.arp(pos <= 3 ? [523, 659, 784, 1047, 1319] : [523, 494, 440]); $('touch').hidden = true; $('wrong').hidden = true; hint('');
  if (pos <= 3) for (let i = 0; i < 160; i++) { const a = Math.random() * 7, r = Math.random() * 13; fx.emit(P.x + P.vx * .5 + Math.cos(a) * r, P.y + 5 + Math.random() * 7, P.z + P.vz * .5 + Math.sin(a) * r, P.vx * .5, Math.random() * 3, P.vz * .5, { color: ['#e8452c', '#ffc53d', '#fff3dc', '#1aa39a'][i % 4], life: 2.5 + Math.random(), s0: .4, s1: .3, a: 1, g: 2.4 }); }
  setTimeout(() => {
    if (state !== 'done') return; $('hud').classList.remove('on'); $('top').classList.remove('on'); $('rTitle').textContent = pos === 1 ? 'You won!' : `You finished ${pos}${ord(pos)}`;
    $('sum').innerHTML = `<div><b>${fmt(P.done)}</b>Race time</div><div class="${mine <= bestLap + 1e-6 ? 'rec' : ''}"><b>${fmt(mine)}</b>${mine <= bestLap + 1e-6 ? 'New lap record' : 'Fastest lap'}</div><div><b>${fmt(bestLap)}</b>Your record lap</div>`;
    table(true); $('results').hidden = false; $('again').focus(); Sound.active(false);
  }, 2300);
}
function table(first) { $('table').innerHTML = order().map((c, i) => `<li class="${c.me ? 'me' : ''}" style="--c:${c.color};animation-delay:${first ? .25 + i * .06 : 0}s;${first ? '' : 'animation:none'}">${i + 1}<i></i>${c.name}<span>${c.done ? fmt(c.done) : 'Still racing'}</span></li>`).join(''); }

/* ---------- Simulation step ---------- */
function step(dt) {
  clock += dt;
  if (state === 'count') {
    countT += dt; const n = 4 - Math.floor(countT / .95);
    if (n < countN) { countN = n; if (n > 0) { $('count').textContent = n; anim($('count'), 'show'); Sound.tone(440, .22); } else { $('count').textContent = 'Go!'; anim($('count'), 'show'); Sound.tone(880, .5); state = 'race'; if (clock - gasAt < .42 && keys.u) { P.boost = 1; setTimeout(() => say('Perfect start'), 700); } } }
    P.v = 0; return;
  }
  if (state === 'menu') return;
  raceT += dt;
  const sub = Math.ceil(dt / .0112), h = dt / sub;
  for (let q = 0; q < sub; q++) { for (const c of cars) c.ai ? rival(c, h) : drive(c, inp, h); bump(); }
  for (const c of cars) laps(c);
  if (state !== 'race') return;
  let dr = 0; for (const o of cars) if (!o.me) { const d = wrap(o.prog - P.prog); if (d > 5 && d < 32 && Math.abs(o.lat - P.lat) < 2.4 && P.v > 35) dr = 1; }
  P.draft += (dr - P.draft) * Math.min(1, dt * 2.5); if (dr) { P.nitro = Math.min(1, P.nitro + dt * .1); used.draft = true; } if (P.nitroOn) used.nitro = true;
  // Someone late on the throttle can still catch the perfect start window.
  if (raceT < .25 && gasAt > clock - raceT && !P.boost && keys.u) { P.boost = 1; say('Perfect start'); }
  const back = Math.cos(angDiff(P.h, P.loc.h)) < -.3; P.wrong = back && P.v > 4 ? P.wrong + dt : 0; $('wrong').hidden = P.wrong < .8;
  const r = order().indexOf(P) + 1; if (r !== rank) { if (raceT > 1) Sound.tone(r < rank ? 740 : 300, .14, 'triangle', .22, r < rank ? 1.5 : .7); rank = r; anim($('posN'), 'pop'); }
  const D = touch ? ['Hold Drift while you steer, let go for a turbo', 'Hold Nitro to use the blue bar'] : ['Hold Space while you steer to drift, let go for a turbo', 'Hold Shift to burn nitro'];
  hint(P.lap > 0 || raceT < 4 ? '' : !used.drift && raceT < 26 ? D[0] : !used.nitro && P.nitro > .3 ? D[1] : '');
}

/* ---------- Drawing cars, effects and camera ---------- */
function pose(c, dt) {
  const m = c.m, still = state === 'menu' || state === 'count';
  const vis = c.drift ? -c.drift * .10 : 0, rollT = clamp(c.steer * c.v / 90, -1, 1) * (c.drift ? .10 : .065), pitchT = clamp((c.acc || 0) / 40, -1, 1) * -.03;
  c.roll += (rollT - c.roll) * Math.min(1, dt * 8); c.pitch += (pitchT - c.pitch) * Math.min(1, dt * 7);
  m.root.position.set(c.x, c.y + .02, c.z); m.root.rotation.set(-Math.atan(c.loc.slope) * Math.cos(angDiff(c.h, c.loc.h)), c.h + vis, 0);
  const rumble = still ? Math.sin(clock * 60 + c.i) * .002 : Math.sin(clock * 47 + c.i) * Math.min(.012, c.v * .0002) * (c.off ? 5 : 1); m.tilt.rotation.set(c.pitch, 0, c.roll); m.tilt.position.y = rumble;
  c.spin += c.v / .37 * dt; m.wheels.forEach((w, i) => { w.w.rotation.x = c.spin; if (i < 2) w.pivot.rotation.y = -c.steer * .42 + (c.drift ? c.drift * .3 : 0); });
  m.tailMat.emissiveIntensity = c.brake ? 4 : .7;
  const burn = c.nitroOn || c.boost > 0 || c.pad > 0; for (const f of m.flames) { f.visible = burn; if (burn) { f.scale.set(1, 1, .9 + Math.random() * 1.1); f.material.color.set(c.nitroOn ? 0x8fdcff : 0xffa040); } }
  if (still || paused) return;
  const R = () => Math.random() - .5, sx = Math.sin(c.h), cz = Math.cos(c.h), smoke = c.me && (c.drift || Math.abs(c.slip) > 6 || c.brake && c.v > 30) && !c.air;
  if (c.me) {
    for (let w = 0; w < 2; w++) {
      const o = w ? .93 : -.93, x = c.x - sx * 1.4 + cz * o, z = c.z - cz * 1.4 - sx * o;
      if (smoke) skids.add(w, x, c.y + .07, z, cz, -sx);
      if ((smoke || c.off && c.v > 12) && Math.random() < dt * 55) fx.emit(x + R() * .4, c.y + .25, z + R() * .4, c.vx * .22 + R() * 3, .8 + Math.random() * 1.6, c.vz * .22 + R() * 3, c.off ? { color: '#d9b278', life: .8, s0: .6, s1: 3.4, a: .5 } : { color: '#efe6da', life: .75, s0: .5, s1: 3, a: .34 });
      if (c.tier && Math.random() < dt * 90) fx.emit(x, c.y + .15, z, c.vx * .6 + R() * 7, 2 + Math.random() * 4, c.vz * .6 + R() * 7, { color: ['', '#9fe8ff', '#ffb52e', '#ff5ad0'][c.tier], life: .32, s0: .28, s1: .06, a: 1, g: 14 });
    }
    if (!smoke) skids.lift();
  } else if (Math.abs(c.slip) > 5.5 && Math.random() < dt * 14) fx.emit(c.x - sx * 1.6, c.y + .3, c.z - cz * 1.6, c.vx * .2, 1, c.vz * .2, { color: '#efe6da', life: .6, s0: .5, s1: 2.4, a: .2 });
}

const streaks = (() => {
  const n = 80, p = new Float32Array(n * 6), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xfff3dc, transparent: true, opacity: 0, depthWrite: false, fog: false })); m.frustumCulled = false; cam.add(m); scene.add(cam);
  const s = Array.from({ length: n }, () => { const a = Math.random() * 7, r = 2.6 + Math.random() * 5; return { x: Math.cos(a) * r, y: Math.sin(a) * r * .8 + .4, z: -Math.random() * 60 }; });
  return (v, dt) => { const k = calm ? 0 : smooth(58, 108, v); m.material.opacity = k * .5; m.visible = k > .01; if (!m.visible) return; s.forEach((q, i) => { q.z += v * 1.5 * dt; if (q.z > 0) q.z -= 60; p.set([q.x, q.y, q.z, q.x, q.y, q.z - 1.5 - v * .035], i * 6); }); g.attributes.position.needsUpdate = true; };
})();
let camH = 0, fov = 62, orbit = .6; const look = new THREE.Vector3(), want = new THREE.Vector3();
function camera(dt) {
  shake = Math.max(0, shake - dt * 2.4); let f = 62;
  if (state === 'menu' || state === 'done' && !$('results').hidden) {
    orbit += dt * .16; const r = innerWidth < innerHeight ? 13 : 7.2, a = P.h + Math.sin(orbit) * 1.05 + .15; f = 42;
    if (state === 'menu') { want.set(P.x + Math.sin(a) * r, P.y + 1.75 + Math.sin(orbit * .7) * .4, P.z + Math.cos(a) * r); look.set(P.x, P.y + .65, P.z); }
    else { want.set(P.x + Math.sin(P.h + .5) * 11, P.y + 3, P.z + Math.cos(P.h + .5) * 11); look.set(P.x, P.y + .8, P.z); }
    cam.position.copy(want);
  } else {
    const mv = P.v > 8 && !P.ai ? Math.atan2(P.vx, P.vz) : P.h, goal = P.h + angDiff(mv, P.h) * .55; camH += angDiff(goal, camH) * (1 - Math.exp(-dt * 8));
    const v = Math.max(0, P.v), push = P.nitroOn || P.boost > 0 || P.pad > 0; f = 60 + (calm ? 0 : v / 90 * 20 + (push ? 11 : 0)); if (innerWidth < innerHeight) f += 14;
    const [d, h, a] = [[6.1 + v * .012 + (push ? .7 : 0), 2.35, 1.15], [9.5 + v * .02, 4.1, 1.2], [-.55, 1.16, 1.1]][camMode], sx = Math.sin(camMode === 2 ? P.h : camH), cz = Math.cos(camMode === 2 ? P.h : camH);
    cam.position.set(P.x - sx * d, P.y + h + (camMode === 2 ? 0 : P.loc.slope * -d * .5), P.z - cz * d); look.set(P.x + sx * 9, P.y + a + P.loc.slope * 7, P.z + cz * 9);
    if (!calm) { const j = shake * .35 + (v > 60 ? (v - 60) * .0004 : 0) + (P.off ? v * .0008 : 0); cam.position.x += (Math.random() - .5) * j; cam.position.y += (Math.random() - .5) * j; }
  }
  P.m.root.visible = !(camMode === 2 && ['race', 'count'].includes(state));
  cam.lookAt(look); if (state === 'race' && !calm) cam.rotateZ(-P.roll * .35);
  fov += (f - fov) * Math.min(1, dt * (state === 'menu' ? 30 : 5)); if (Math.abs(cam.fov - fov) > .01) { cam.fov = fov; cam.updateProjectionMatrix(); }
  streaks(state === 'race' ? P.v + (P.nitroOn || P.boost ? 14 : 0) : 0, dt);
  world.sun.target.position.set(P.x, P.y, P.z); world.sun.position.copy(world.sun.target.position).addScaledVector(SUN, 220);
}

/* ---------- HUD ---------- */
const arcP = (r, a, b) => { const q = t => `${(125 + r * Math.cos(t)).toFixed(1)} ${(122 + r * Math.sin(t)).toFixed(1)}`; return `M${q(a)}A${r} ${r} 0 ${b - a > Math.PI ? 1 : 0} 1 ${q(b)}`; }, A0 = Math.PI * .80, A1 = Math.PI * 2.20;
$('trk').setAttribute('d', arcP(100, A0, A1)); $('arc').setAttribute('d', arcP(100, A0, A1)); $('ntrk').setAttribute('d', arcP(78, A0, A1)); $('nit').setAttribute('d', arcP(78, A0, A1));
for (const e of ['arc', 'nit']) $(e).setAttribute('pathLength', 1);
const mapBg = document.createElement('canvas'); mapBg.width = mapBg.height = 340; const mg = mapBg.getContext('2d'), mx = $('map').getContext('2d');
const M = (() => { const a = Math.min(...T.x), b = Math.max(...T.x), c = Math.min(...T.z), d = Math.max(...T.z), k = 300 / Math.max(b - a, d - c); return (x, z) => [170 + (x - (a + b) / 2) * k, 170 + (z - (c + d) / 2) * k]; })();
mg.lineJoin = 'round'; for (const [w, c] of [[20, 'rgba(11,58,67,.8)'], [9, '#fff3dc']]) { mg.beginPath(); for (let i = 0; i < T.n; i += 3) mg.lineTo(...M(T.x[i], T.z[i])); mg.closePath(); mg.lineWidth = w; mg.strokeStyle = c; mg.stroke(); } { const [x, y] = M(T.x[0], T.z[0]); mg.fillStyle = '#e8452c'; mg.fillRect(x - 3, y - 13, 6, 26); }
const last = {}; const put = (id, v) => { if (last[id] !== v) { last[id] = v; $(id).textContent = v; } };
function hud() {
  if (state === 'menu') return;
  const kmh = Math.round(Math.hypot(P.vx, P.vz) * 3.6), a = clamp(kmh / 390, 0, 1); put('kmh', kmh); $('arc').style.strokeDasharray = `${a} 2`; $('arc').style.stroke = a > .78 ? '#e8452c' : '#ffc53d'; $('nit').style.strokeDasharray = `${P.nitro} 2`; $('nit').style.stroke = P.nitroOn ? '#fff' : '#9fe8ff';
  put('posN', rank); put('posS', ord(rank)); put('lap', `Lap ${clamp(P.lap + 1, 1, opt.laps)}/${opt.laps}`); put('clock', fmt(P.done || raceT)); $('flash').style.opacity = P.nitroOn && !calm ? .45 : 0;
  mx.clearRect(0, 0, 340, 340); mx.drawImage(mapBg, 0, 0); for (const c of cars) { const [x, y] = M(c.x, c.z); mx.beginPath(); mx.arc(x, y, c.me ? 13 : 8, 0, 7); mx.fillStyle = c.color; mx.fill(); mx.lineWidth = c.me ? 5 : 2.5; mx.strokeStyle = c.me ? '#fff' : '#0b3a43'; mx.stroke(); }
}

/* ---------- Menu ---------- */
function paintMenu() {
  const c = CARS[opt.car]; $('cars').innerHTML = CARS.map((c, i) => `<button id="car-${c.id}" aria-pressed="${i === opt.car}" style="--c:${c.color};--ci:${i === 2 ? '#17323a' : '#fff'}">${c.name}</button>`).join('');
  $('note').textContent = c.note; if (!$('stats').children.length) $('stats').innerHTML = ['Top speed', 'Launch', 'Grip'].map(n => `<span>${n}</span><i><b></b></i>`).join(''); [...$('stats').querySelectorAll('b')].forEach((b, i) => { b.style.width = c.bars[i] * 10 + '%'; });
  $('diff').innerHTML = DIFF.map((d, i) => `<button id="d-${i}" aria-pressed="${i === opt.diff}">${d.name}</button>`).join(''); $('laps').innerHTML = [1, 3, 5].map(n => `<button id="l-${n}" aria-pressed="${n === opt.laps}">${n} lap${n > 1 ? 's' : ''}</button>`).join('');
  P.spec = c; P.color = c.color; P.m.paint.color.set(c.color); P.m.trim.color.set(c.stripe);
}
const pick = (box, key, vals) => $(box).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; opt[key] = vals[[...$(box).children].indexOf(b)]; store.set('opt', opt); const id = b.id; paintMenu(); $(id).focus({ preventScroll: true }); Sound.start(); Sound.tone(620, .08, 'triangle', .2, 1.3); if (key === 'car') P.pitch = -.12; });
pick('cars', 'car', [0, 1, 2]); pick('diff', 'diff', [0, 1, 2]); pick('laps', 'laps', [1, 3, 5]);
for (const [id, f] of [['start', begin], ['restart', begin], ['again', begin], ['quit', toMenu], ['toMenu', toMenu], ['resume', () => pause(false)], ['bPause', () => pause(!paused)], ['bMute', () => { mute(); $('bMute').blur(); }]]) $(id).addEventListener('click', f);
if (touch) $('keys').textContent = 'Your car accelerates by itself. Steer with your left thumb, drift and nitro with your right.';
if (store.get('mute', false)) mute();

/* ---------- Main loop ---------- */
let prev = 0, slow = 0, frames = 0;
function frame(now) {
  requestAnimationFrame(frame); const real = (now - prev) / 1000; prev = now; const dt = clamp(real, 0, .05); if (!prev || !dt) return;
  readInput(); if (!paused) { step(dt); for (const c of cars) pose(c, dt); fx.update(dt); if (state === 'done' && !$('results').hidden && (tableT += dt) > .5) { tableT = 0; table(false); } }
  if (!paused) camera(dt); for (const f of world.tick) f(now / 1000, cam); hud(); Sound.update(Math.max(0, P.v), inp.gas, clamp((Math.abs(P.slip) - 3) / 14, 0, 1), P.nitroOn || P.boost > 0 || P.pad > 0, P.off);
  // Drop resolution, then shadows, on machines that cannot keep up.
  if (!document.hidden && real < .5) { slow += real; if (++frames === 90) { const fps = 90 / slow; if (fps < 45 && dpr > .75) { dpr = Math.max(.75, dpr * .8); resize(); } else if (fps < 28 && world.sun.castShadow) world.sun.castShadow = false; frames = slow = 0; } }
  renderer.render(scene, cam);
}
paintMenu(); toMenu(); addEventListener('resize', resize);
// Draw sign lettering once the display font has arrived, or after a short wait.
Promise.race([document.fonts?.load('italic 800 100px "Barlow Condensed"'), new Promise(r => setTimeout(r, 2500))]).catch(() => {}).then(() => { world.gantry(); world.billboards(); });
requestAnimationFrame(frame);
window.redline = { cars, P, inp, opt, step, drive, begin, get state() { return state; }, get raceT() { return raceT; }, set camMode(v) { camMode = v; } }; // handy for tinkering in the console
}
