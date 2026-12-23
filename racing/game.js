/* Afterburn: flight model, rivals, race flow, camera and HUD. Units are metres and seconds. */
'use strict';
{
const $ = id => document.getElementById(id), NC = 8; let T = null, L = 1, world = null;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = matchMedia('(pointer: coarse)').matches; if (touch) document.body.classList.add('touch');
const DIFF = [{ name: 'Easy', skill: .77 }, { name: 'Medium', skill: .87 }, { name: 'Hard', skill: .96 }];
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('afterburn.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('afterburn.' + k, JSON.stringify(v)); } catch { /* private mode */ } } };
const opt = Object.assign({ car: 0, diff: 1, laps: 3, map: 0 }, store.get('opt', {}));

/* ---------- Renderer ---------- */
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); }
catch (e) { document.querySelector('.panel p').textContent = 'This browser has 3D graphics (WebGL) turned off, so the game cannot start. Try another browser or turn on hardware acceleration.'; $('start').hidden = true; $('load').hidden = true; throw e; }
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .92;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, .5, 9000);
const fx = new Particles(scene);
let dpr = Math.min(devicePixelRatio || 1, 2);
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); cam.aspect = w / h; cam.clearViewOffset();
  if (state === 'menu') { if (w > 760 || w > h) cam.setViewOffset(w, h, -w * .23, 0, w, h); else cam.setViewOffset(w, h, 0, h * .40, w, h); }
  cam.updateProjectionMatrix(); fx.mat.uniforms.h.value = h * dpr * .8;
}

/* ---------- Racers ---------- */
const cars = [];
for (let i = 0; i < NC; i++) { const me = i === NC - 1, o = me ? PODS[opt.car] : RIVALS[i]; cars.push({ i, me, name: me ? 'You' : o.name, color: o.color, spec: me ? o : PODS[0], loc: { i: 0 }, x: 0, y: 0, z: 0 }); }
const P = cars[NC - 1];
function dress(c, o) { if (c.m) { scene.remove(c.m.root); c.m.root.traverse(q => { if (q.geometry) q.geometry.dispose(); }); c.m.own.forEach(q => q.dispose()); } c.m = makePod(o, world.env); scene.add(c.m.root); }
function place(c, prog, lat) {
  T.at(prog, lat, c.loc);
  Object.assign(c, { prog, s: mod(prog, L), lat, x: c.loc.x, y: c.loc.y, z: c.loc.z, h: c.loc.h, vx: 0, vz: 0, vy: 0, v: 0, slip: 0, steer: 0, drift: 0, charge: 0, tier: 0, boost: 0, heat: 0, over: 0, dead: 0, safe: 0, nitroOn: false, off: false, pad: 0, draft: 0, air: 0, lap: 0, lapT: 0, laps: [], done: 0, ai: !c.me, latV: 0, roll: 0, pitch: 0, hit: 0, wrong: 0, brake: false, throttle: 0 });
}
function grid() { cars.forEach((c, i) => place(c, -(26 + i * 21), i % 2 ? 9 : -9)); fx.clear(); }

/* ---------- Planets are built the first time they are picked ---------- */
const built = {};
function loadMap(i) {
  const m = MAPS[i]; if (world) world.group.visible = false;
  if (!built[i]) { built[i] = buildWorld(m, renderer); scene.add(built[i].group); fontReady.then(() => built[i].sign()); }
  world = built[i]; world.group.visible = true; T = Track = world.track; L = T.len; scene.fog = world.fog; renderer.toneMappingExposure = m.exp; for (const k in m.css) document.documentElement.style.setProperty('--' + k, m.css[k]);
  cars.forEach(c => dress(c, c.me ? PODS[opt.car] : RIVALS[c.i])); drawMap();
}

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

/* ---------- Player flight ---------- */
function drive(c, I, dt) {
  if (c.dead > 0) { c.dead -= dt; if (c.dead <= 0) respawn(c); return; }
  const sp = c.spec, sinceV = Math.hypot(c.vx, c.vz); c.safe = Math.max(0, c.safe - dt);
  c.steer += (I.steer - c.steer) * Math.min(1, dt * (I.steer ? 6 : 9));
  const ground = c.air < 1.2, av = Math.abs(c.v), agility = Math.min(av / 26, 1) * lerp(1.75, .80, Math.min(av / 235, 1)) * sp.turn * Math.sign(c.v || 1);
  if (I.drift && !c.drift && ground && Math.abs(c.steer) > .22 && c.v > 50) { c.drift = Math.sign(c.steer); c.charge = 0; c.tier = 0; }
  if (c.drift && (!I.drift || c.v < 35)) release(c);
  let yaw = c.steer * agility; if (c.drift) yaw = c.drift * (.62 + .72 * c.steer * c.drift) * agility * 1.2;
  c.h -= yaw * dt * (ground ? 1 : .55);
  if (Math.abs(I.steer) < .1 && !c.drift && c.v > 40) { const d = angDiff(c.loc.h, c.h); if (Math.abs(d) < .5) c.h += d * Math.min(1, dt * 1.1); } // gentle help straightening up

  const sx = Math.sin(c.h), cz = Math.cos(c.h); let vf = c.vx * sx + c.vz * cz, vs = -c.vx * cz + c.vz * sx;
  /* Boost is free until the engines cook */
  c.over = Math.max(0, c.over - dt); c.nitroOn = I.nitro && !c.over && I.gas > 0 && c.v > 40;
  if (c.nitroOn) { c.heat += dt * .25; if (c.heat >= 1) { c.over = 2.4; c.nitroOn = false; shake = Math.max(shake, .7); say('Overheated'); Sound.hit(.8); Sound.tone(300, .9, 'sawtooth', .2, .2); } }
  else c.heat = Math.max(0, c.heat - dt * (.15 + c.draft * .14 + (c.drift ? .10 : 0) + (c.over ? .12 : 0)) * sp.cool);
  c.boost = Math.max(0, c.boost - dt); c.pad = Math.max(0, c.pad - dt);
  const push = c.nitroOn || c.boost > 0 || c.pad > 0, top = sp.vmax * (c.over ? .6 : 1) * (push ? 1.2 : 1) * (1 + c.draft * .05);
  if (vf > top) vf -= (vf - top) * dt * 1.1;
  else if (I.gas) vf += (sp.acc * I.gas * (1 - (vf / top) ** 2 * .96) + (push ? 52 : 0) + c.draft * 12) * dt * (ground ? 1 : .6);
  else vf -= Math.sign(vf) * Math.min(Math.abs(vf), (8 + av * .07) * dt);
  if (I.brake) vf = vf > 0 ? Math.max(vf - 105 * dt, -1) : Math.max(vf - 30 * dt, -26);
  if (ground) vf -= c.loc.slope * 16 * dt; if (c.drift) vf -= vf * .055 * dt;
  const was = Math.hypot(vf, vs); vs *= Math.exp(-(c.drift ? 2.2 : ground ? 6 : 2.5) * dt); if (vf > 0) vf += (Math.sqrt(Math.max(0, was * was - vs * vs)) - vf) * .88;
  c.v = vf; c.slip = vs; c.brake = I.brake > 0; c.throttle = I.gas; c.vx = sx * vf - cz * vs; c.vz = cz * vf + sx * vs; c.x += c.vx * dt; c.z += c.vz * dt;

  if (c.drift) { c.charge += dt * (.55 + .55 * Math.max(0, c.steer * c.drift)); const t = c.charge > 2.3 ? 3 : c.charge > 1.35 ? 2 : c.charge > .6 ? 1 : 0; if (t > c.tier) { c.tier = t; Sound.tone(500 + t * 220, .12, 'triangle', .25, 1.3); } }

  /* Where are we on the course? */
  const s0 = c.s; T.locate(c.x, c.z, c.loc.i, 14, c.loc); c.s = c.loc.s; let ds = c.s - s0; if (ds > L / 2) ds -= L; if (ds < -L / 2) ds += L; c.prog += ds; c.lat = c.loc.lat;
  if (Math.abs(c.lat) > WALL - 4) wall(c);
  for (const o of T.pillars) { const d = wrap(c.s - o.s), e = c.lat - o.lat; if (Math.abs(d) < o.r + 6 && Math.abs(e) < o.r + 3 && !c.dead && !c.safe) pillar(c, o, d, e); }
  for (const p of T.pads) if (c.pad < .5 && Math.abs(c.lat - p.lat) < 9.5 && Math.abs(c.s - p.s) < 19 && c.air < 4) { c.pad = 1.1; Sound.tone(260, .4, 'sawtooth', .16, 3.4); shake = Math.max(shake, .25); say('Boost!'); }

  /* Repulsors hold the pod off the ground; crests throw it into the air */
  const gy = c.loc.y; if (c.y > gy + .05) { c.vy -= 52 * dt; c.y += c.vy * dt; c.air = Math.max(0, c.y - gy); c.fly = (c.fly || 0) + dt; }
  if (c.y <= gy + .05) { if (c.vy < -16 && c.fly > .4) { shake = Math.max(shake, .45); Sound.hit(.35); dust(c, 14); } c.fly = 0; const vy = c.loc.slope * c.v * Math.cos(angDiff(c.h, c.loc.h)); c.y = gy; c.vy = vy > 0 ? vy * .98 : vy; c.air = 0; if (c.vy > 0) c.y += c.vy * dt; }
  c.acc = (Math.hypot(c.vx, c.vz) - sinceV) / dt;
}
const rnd = () => Math.random() - .5;
function dust(c, n) { for (let i = 0; i < n; i++) fx.emit(c.x + rnd() * 10, c.y + .6, c.z + rnd() * 10, c.vx * .3 + rnd() * 22, 2 + Math.random() * 6, c.vz * .3 + rnd() * 22, { color: world.map.floor[1], life: .9, s0: 2, s1: 9, a: .5 }); }
function sparks(c, x, z, n) { for (let i = 0; i < n; i++) fx.emit(x, c.y + 1, z, c.vx * .5 + rnd() * 30, 4 + Math.random() * 14, c.vz * .5 + rnd() * 30, { color: '#ffd46b', life: .45, s0: .7, s1: .1, a: 1, g: 44 }); }
function release(c) { if (c.tier) { c.boost = [0, .6, 1.15, 1.8][c.tier]; if (c.me) { say(['', 'Turbo', 'Super turbo', 'Mega turbo'][c.tier]); Sound.tone(180, .5, 'sawtooth', .18, 4); used.drift = true; } } c.drift = 0; c.charge = 0; c.tier = 0; }
function explode(c) {
  c.dead = 1.7; c.drift = c.tier = c.boost = 0; c.nitroOn = false; shake = 1.4; Sound.hit(1); Sound.tone(110, .9, 'sawtooth', .35, .25); say('Wrecked');
  for (let i = 0; i < 90; i++) fx.emit(c.x + rnd() * 7, c.y + 1 + Math.random() * 3, c.z + rnd() * 7, c.vx * .16 + rnd() * 46, Math.random() * 26, c.vz * .16 + rnd() * 46, i % 3 ? { color: ['#ff7a1e', '#ffd056', '#ff4418'][i % 3], life: .5 + Math.random() * .6, s0: 4, s1: 1, a: 1, g: 12 } : { color: '#3a3036', life: 1.3 + Math.random(), s0: 4, s1: 16, a: .6, g: -6 });
  c.vx = c.vz = c.v = c.slip = 0;
}
function respawn(c) { recover(c, 90); c.safe = 2; }
function recover(c, v) { const pr = c.prog, keep = { laps: c.laps, lap: c.lap, lapT: c.lapT, heat: Math.min(c.heat, .3) }; let lat = 0; for (const o of T.pillars) if (Math.abs(wrap(o.s - pr)) < 90 && Math.abs(o.lat) < 9) lat = o.lat > 0 ? -12 : 12; place(c, pr, lat); Object.assign(c, keep); c.vx = Math.sin(c.h) * v; c.vz = Math.cos(c.h) * v; c.v = v; camH = c.h; }
function pillar(c, o, d, e) {
  const sg = Math.sign(e) || 1, deep = o.r + 3 - Math.abs(e); if (deep > 2.4 && c.v > 95 && d < 0) { explode(c); return; }
  const rx = -Math.cos(c.loc.h), rz = Math.sin(c.loc.h); c.x += rx * sg * deep; c.z += rz * sg * deep; c.vx = c.vx * .985 + rx * sg * 10; c.vz = c.vz * .985 + rz * sg * 10; if (clock - c.hit > .16) { c.hit = clock; Sound.hit(.6); shake = Math.max(shake, .6); sparks(c, c.x - rx * sg * 3, c.z - rz * sg * 3, 10); }
}
function wall(c) {
  const W0 = WALL - 4, side = Math.sign(c.lat), rx = -Math.cos(c.loc.h), rz = Math.sin(c.loc.h), out = (c.vx * rx + c.vz * rz) * side, over = Math.abs(c.lat) - W0;
  c.x -= rx * side * over; c.z -= rz * side * over; c.lat = side * W0; if (out <= 0) return;
  if (out > 88 && !c.safe) { explode(c); return; }
  c.vx -= rx * side * out * 1.3; c.vz -= rz * side * out * 1.3; const k = 1 - clamp(out / 150, 0, .4); c.vx *= k; c.vz *= k;
  const d = angDiff(c.loc.h, c.h); if (Math.abs(d) < 1.6) c.h += d * clamp(out / 55, .04, .5);
  if (out > 7) { shake = Math.max(shake, clamp(out / 65, .15, 1)); if (clock - c.hit > .16) { Sound.hit(out / 65); c.hit = clock; } if (out > 24 && c.drift) { c.tier = 0; release(c); } }
  sparks(c, c.x + rx * side * 4, c.z + rz * side * 4, Math.min(8, 1 + out / 3));
}

/* ---------- Rivals (and your pod after the flag) ---------- */
function rival(c, dt) {
  const L0 = c.loc, ahead = T.at(c.s + 40 + c.v * .55, 0, tmp), skill = c.me ? .8 : DIFF[opt.diff].skill * (1.018 - c.i * .0065);
  let gap = clamp((P.prog - c.prog) / 700, -1, 1); if (c.me || P.done) gap = 0;
  let target = T.vmax[mod(L0.i + 3, T.n)] * skill * (1 + gap * (gap > 0 ? .07 : .06)) * (c.pad > 0 ? 1.12 : 1);
  let want = clamp(ahead.k * 2600, -13, 13) + Math.sin(c.prog * .0025 + c.i * 2.1) * 5 + (c.i % 3 - 1) * 4;
  for (const o of cars) { if (o === c) continue; const d = wrap(o.prog - c.prog); if (o.dead) continue; if (d > -10 && d < 70 && Math.abs(o.lat - c.lat) < 8 && (o.v < c.v + 6 || d < 22)) { want = o.lat + (o.lat > 0 ? -1 : 1) * 10.5; if (d > 0 && d < 20) target = Math.min(target, o.v + 3); } }
  for (const o of T.pillars) { const d = wrap(o.s - c.s); if (d > -12 && d < 260 && Math.abs(want - o.lat) < o.r + 7) want = o.lat + (Math.sign(want - o.lat) || (o.lat > 0 ? -1 : 1)) * (o.r + 8); }
  c.pad = Math.max(0, c.pad - dt); for (const p of T.pads) if (Math.abs(c.lat - p.lat) < 9 && Math.abs(c.s - p.s) < 18) c.pad = .9;
  want = clamp(want, -23, 23);
  const v0 = c.v; c.v += clamp(target - c.v, -90 * dt, 50 * dt * (1.15 - c.v / 330)); c.brake = target < v0 - 4; c.throttle = c.brake ? .1 : 1; c.nitroOn = c.pad > 0 || !c.me && Math.abs(L0.k) < 1 / 900 && c.v > 150 && Math.sin(c.prog * .004 + c.i) > .5; c.acc = (c.v - v0) / dt;
  c.latV += (clamp((want - c.lat) * 1.5, -27, 27) - c.latV) * Math.min(1, dt * 3.4); c.latV *= Math.min(1, c.v / 36); c.lat = clamp(c.lat + c.latV * dt, -WALL + 4, WALL - 4);
  const ds = c.v * dt / clamp(1 - L0.k * c.lat, .7, 1.4); c.prog += ds; c.s = mod(c.prog, L); T.at(c.s, c.lat, c.loc);
  c.vy -= 52 * dt; c.y = Math.max(L0.y, c.y + c.vy * dt); if (c.y <= L0.y) c.vy = L0.slope * c.v; c.air = c.y - L0.y; c.x = L0.x; c.z = L0.z; const a = c.v > 8 ? Math.atan2(c.latV, c.v) : 0; c.h = L0.h - a; c.steer += (clamp(L0.k * 130 + a * 3, -1, 1) - c.steer) * Math.min(1, dt * 6); c.slip = -L0.k * c.v * 7; c.vx = Math.sin(c.h) * c.v; c.vz = Math.cos(c.h) * c.v;
}
const tmp = {}, wrap = d => { d = mod(d, L); return d > L / 2 ? d - L : d; };
function bump() {
  for (let i = 0; i < NC; i++) for (let j = i + 1; j < NC; j++) {
    const a = cars[i], b = cars[j], ds = wrap(b.prog - a.prog), dl = b.lat - a.lat, ox = 14 - Math.abs(ds), oy = 7.6 - Math.abs(dl); if (ox <= 0 || oy <= 0 || Math.abs(a.y - b.y) > 4 || a.dead || b.dead || b.me && b.safe) continue;
    const mine = b.me && !b.ai, hard = Math.abs(a.v - b.v);
    const side = d => { const s = Math.sign(dl) || 1; if (a.ai) a.lat -= s * d * (mine ? .7 : .5); if (b.ai) b.lat += s * d * .5; else { const rx = -Math.cos(b.loc.h), rz = Math.sin(b.loc.h); b.x += rx * s * d * .4; b.z += rz * s * d * .4; b.vx += rx * s * d * 5; b.vz += rz * s * d * 5; } };
    if (oy < ox * .8) side(oy * .5);
    else { const f = ds > 0 ? a : b, l = ds > 0 ? b : a, vf = f.v, vl = l.v; if (vf > vl) { setV(f, lerp(vf, vl, .55) - 2); setV(l, lerp(vl, vf, .5) + 2); } const m = ox * .25; for (const [c, q] of [[f, -m], [l, m]]) { if (c.ai) { c.prog += q; c.s = mod(c.prog, L); } else { c.x += Math.sin(c.loc.h) * q; c.z += Math.cos(c.loc.h) * q; } } side(.06); }
    if (mine && clock - b.hit > .2) { b.hit = clock; Sound.hit(clamp(.15 + hard / 80, 0, .8)); shake = Math.max(shake, clamp(hard / 80, .12, .6)); sparks(b, (a.x + b.x) / 2, (a.z + b.z) / 2, 7); }
  }
}
function setV(c, v) { const k = c.v > 1 ? v / c.v : 1; c.v = v; if (!c.ai) { c.vx *= k; c.vz *= k; } }

/* ---------- Race flow ---------- */
let state = 'menu', paused = false, clock = 0, raceT = 0, countT = 0, countN = 4, camMode = 0, shake = 0, rank = 8, used = { drift: false, nitro: false }, bestLap = null, tableT = 0;
function toMenu() {
  state = 'menu'; paused = false; $('pause').hidden = $('results').hidden = true; $('hud').classList.remove('on'); $('top').classList.remove('on'); $('touch').hidden = true; $('menu').classList.remove('out'); $('menu').inert = false; Sound.active(false);
  paintMenu(); grid(); place(P, 130, 3); P.h += .1; resize();
}
function begin() {
  Sound.start(); store.set('opt', opt); state = 'count'; paused = false; $('pause').hidden = $('results').hidden = true; $('menu').classList.add('out'); $('menu').inert = true; $('hud').classList.add('on'); $('top').classList.add('on'); $('touch').hidden = !touch;
  grid(); raceT = 0; countT = 0; countN = 4; gasAt = -9; rank = 8; camH = P.h; used = { drift: false, nitro: false }; bestLap = store.get('best.' + MAPS[opt.map].id, null); $('best').textContent = bestLap ? 'Best ' + fmt(bestLap) : ''; $('wrong').hidden = true; hint(''); resize(); Sound.active(true); if (document.activeElement !== document.body) document.activeElement?.blur();
}
function pause(p) { if (!['race', 'count'].includes(state)) return; paused = p; $('pause').hidden = !p; Sound.active(!p); if (p) { for (const k in keys) keys[k] = false; $('resume').focus(); } else document.activeElement?.blur(); }
function mute() { Sound.mute(!Sound.muted); $('wave').setAttribute('d', Sound.muted ? 'M17 9.5l5 5M22 9.5l-5 5' : 'M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11'); $('bMute').setAttribute('aria-label', Sound.muted ? 'Turn sound on' : 'Mute sound'); store.set('mute', Sound.muted); }
function reset() { if (!P.dead) recover(P, 40); }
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
  const rec = !bestLap || t < bestLap; if (rec) { bestLap = t; store.set('best.' + MAPS[opt.map].id, t); $('best').textContent = 'Best ' + fmt(t); }
  say(n === opt.laps - 1 ? 'Final lap' : (rec ? 'Best lap ' : 'Lap ') + fmt(t)); anim($('lap'), 'pop'); Sound.arp(n === opt.laps - 1 ? [523, 659, 784, 1047] : [659, 880]);
}
function finish() {
  state = 'done'; if (P.dead) respawn(P); P.ai = true; P.drift = 0; P.over = 0; P.nitroOn = false; P.latV = 0; P.want = P.lat; const t = P.laps.at(-1); let rec = !bestLap || t < bestLap; if (rec) { bestLap = t; store.set('best.' + MAPS[opt.map].id, t); }
  const pos = order().indexOf(P) + 1, mine = Math.min(...P.laps); say('Finish'); Sound.arp(pos <= 3 ? [523, 659, 784, 1047, 1319] : [523, 494, 440]); $('touch').hidden = true; $('wrong').hidden = true; hint('');
  if (pos <= 3) for (let i = 0; i < 160; i++) { const a = Math.random() * 7, r = Math.random() * 40; fx.emit(P.x + P.vx * .5 + Math.cos(a) * r, P.y + 8 + Math.random() * 20, P.z + P.vz * .5 + Math.sin(a) * r, P.vx * .6, Math.random() * 6, P.vz * .6, { color: ['#e8452c', '#ffc53d', '#fff3dc', '#1aa39a'][i % 4], life: 2.5 + Math.random(), s0: 1.1, s1: .8, a: 1, g: 5 }); }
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
  let dr = 0; for (const o of cars) if (!o.me) { const d = wrap(o.prog - P.prog); if (d > 12 && d < 95 && Math.abs(o.lat - P.lat) < 7 && P.v > 95) dr = 1; }
  P.draft += (dr - P.draft) * Math.min(1, dt * 2.5); if (P.nitroOn) used.nitro = true;
  // Someone late on the throttle can still catch the perfect start window.
  if (raceT < .25 && gasAt > clock - raceT && !P.boost && keys.u) { P.boost = 1; say('Perfect start'); }
  const back = Math.cos(angDiff(P.h, P.loc.h)) < -.3; P.wrong = back && P.v > 10 ? P.wrong + dt : 0; $('wrong').hidden = P.wrong < .8;
  const r = order().indexOf(P) + 1; if (r !== rank) { if (raceT > 1) Sound.tone(r < rank ? 740 : 300, .14, 'triangle', .22, r < rank ? 1.5 : .7); rank = r; anim($('posN'), 'pop'); }
  const D = touch ? ['Hold Boost, but let go before the heat bar fills', 'Hold Slide while you steer, let go for a turbo'] : ['Hold Shift to boost, but let go before the heat bar fills', 'Hold Space while you steer to slide, let go for a turbo'];
  hint(P.lap > 0 || raceT < 4 ? '' : !used.nitro ? D[0] : !used.drift && raceT < 40 ? D[1] : '');
}

/* ---------- Drawing pods, effects and camera ---------- */
function pose(c, dt) {
  const m = c.m, still = state === 'menu' || state === 'count', b = c.nitroOn || c.boost > 0 || c.pad > 0; if (still) c.throttle = state === 'count' && c.me ? inp.gas * .9 + .1 : .25;
  const rollT = clamp(c.steer * Math.min(1, c.v / 120), -1, 1) * (c.drift ? .52 : .36), pitchT = -Math.atan(c.loc.slope) * Math.cos(angDiff(c.h, c.loc.h)) * (c.air > 1 ? 0 : 1) + (c.air > 1 ? clamp(-c.vy / Math.max(60, c.v), -.3, .3) : 0) + clamp((c.acc || 0) / 100, -1, 1) * -.035;
  c.roll += (rollT - c.roll) * Math.min(1, dt * 6); c.pitch += (pitchT - c.pitch) * Math.min(1, dt * 8);
  m.root.position.set(c.x, c.y + 1.75, c.z); m.root.rotation.set(c.pitch, c.h - c.drift * .12, c.roll); animatePod(m, c, clock, dt, b);
  if (still || paused || c.dead) return;
  const near = c.me || Math.hypot(c.x - P.x, c.z - P.z) < 320; if (!near) return; const sx = Math.sin(c.h), cz = Math.cos(c.h), gap = m.o.gap;
  if (c.v > 45 && c.air < 3 && Math.random() < dt * (c.me ? 60 : 26)) { const e = Math.random() < .5 ? -1 : 1; fx.emit(c.x + cz * e * gap - sx * 6 + rnd() * 2, c.y + .5, c.z - sx * e * gap - cz * 6 + rnd() * 2, c.vx * .35 + rnd() * 9, 1.5 + Math.random() * 4, c.vz * .35 + rnd() * 9, { color: world.map.floor[1], life: 1.1, s0: 1.5, s1: 9, a: .26 }); }
  if (c.me && c.tier && Math.random() < dt * 90) fx.emit(c.x - cz * c.drift * -4, c.y + .8, c.z + sx * c.drift * -4, c.vx * .7 + rnd() * 20, 4 + Math.random() * 10, c.vz * .7 + rnd() * 20, { color: ['', '#9fe8ff', '#ffb52e', '#ff5ad0'][c.tier], life: .4, s0: 1, s1: .2, a: 1, g: 30 });
  if (c.over > 0 && Math.random() < dt * 60) { const e = Math.random() < .5 ? -1 : 1; fx.emit(c.x + cz * e * gap + sx * 3, c.y + 3, c.z - sx * e * gap + cz * 3, c.vx * .5 + rnd() * 5, 5, c.vz * .5 + rnd() * 5, Math.random() < .4 ? { color: '#ff7a1e', life: .35, s0: 1.8, s1: .4, a: 1 } : { color: '#2c252a', life: 1, s0: 1.5, s1: 8, a: .55 }); }
}

const streaks = (() => {
  const n = 80, p = new Float32Array(n * 6), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xfff3dc, transparent: true, opacity: 0, depthWrite: false, fog: false })); m.frustumCulled = false; cam.add(m); scene.add(cam);
  const s = Array.from({ length: n }, () => { const a = Math.random() * 7, r = 6 + Math.random() * 14; return { x: Math.cos(a) * r, y: Math.sin(a) * r * .8 + .4, z: -Math.random() * 160 }; });
  return (v, dt) => { const k = calm ? 0 : smooth(140, 285, v); m.material.opacity = k * .5; m.visible = k > .01; if (!m.visible) return; s.forEach((q, i) => { q.z += v * 1.5 * dt; if (q.z > 0) q.z -= 160; p.set([q.x, q.y, q.z, q.x, q.y, q.z - 4 - v * .06], i * 6); }); g.attributes.position.needsUpdate = true; };
})();
let camH = 0, camSl = 0, cave = 0, fov = 62, orbit = .6; const look = new THREE.Vector3(), want = new THREE.Vector3();
function camera(dt) {
  shake = Math.max(0, shake - dt * 2.4); let f = 62;
  const tun = T.inTunnel(P.s) && state !== 'menu' ? 1 : 0; cave += (tun - cave) * Math.min(1, dt * 3); world.hemi.intensity = world.map.hemi[2] * (1 - cave * .42);
  if (state === 'menu' || state === 'done' && !$('results').hidden) {
    orbit += dt * .16; const tall = innerWidth < innerHeight, r = tall ? 46 : 30, a = P.h + Math.sin(orbit) * .5 + .62; f = 42;
    if (state === 'menu') { want.set(P.x + Math.sin(a) * r, P.y + 5.2 + Math.sin(orbit * .7) * 1.4, P.z + Math.cos(a) * r); look.set(P.x, P.y + 1.9, P.z); }
    else { want.set(P.x + Math.sin(P.h + .5) * 27, P.y + 7, P.z + Math.cos(P.h + .5) * 27); look.set(P.x, P.y + 2, P.z); }
    cam.position.copy(want);
  } else {
    const mv = P.v > 20 && !P.ai ? Math.atan2(P.vx, P.vz) : P.h, goal = P.h + angDiff(mv, P.h) * .5; camH += angDiff(goal, camH) * (1 - Math.exp(-dt * 7));
    camSl += ((P.air > .6 ? clamp(P.vy / Math.max(80, P.v), -.18, .12) : clamp(P.loc.slope, -.2, .2)) - camSl) * Math.min(1, dt * 5); const v = Math.max(0, P.v), push = P.nitroOn || P.boost > 0 || P.pad > 0; f = 62 + (calm ? 0 : v / 230 * 22 + (push ? 13 : 0)); if (innerWidth < innerHeight) f += 14;
    const inside = camMode === 2, [d, h, a] = [[15.6 + v * .012 + (push ? 1.5 : 0), 5.6, 3], [26 + v * .02, 9.5, 3], [3.6, 3.95, 3.1]][camMode], dir = inside ? P.h : camH, sx = Math.sin(dir), cz = Math.cos(dir);
    cam.position.set(P.x - sx * d, P.y + h + (inside ? 0 : camSl * -d * .55), P.z - cz * d); look.set(P.x + sx * 26, P.y + a + camSl * 22, P.z + cz * 26);
    if (!calm) { const j = shake * .8 + (v > 150 ? (v - 150) * .0006 : 0); cam.position.x += rnd() * j; cam.position.y += rnd() * j; }
  }
  P.m.root.visible = !P.dead && !(P.safe > 0 && Math.floor(clock * 12) % 2); 
  cam.lookAt(look); if (state === 'race' && !calm) cam.rotateZ(-P.roll * (camMode === 2 ? .7 : .28));
  fov += (f - fov) * Math.min(1, dt * (state === 'menu' ? 30 : 5)); if (Math.abs(cam.fov - fov) > .01) { cam.fov = fov; cam.updateProjectionMatrix(); }
  streaks(state === 'race' ? P.v + (P.nitroOn || P.boost ? 30 : 0) : 0, dt);
  world.sun.target.position.set(P.x, P.y, P.z); world.sun.position.copy(world.sun.target.position).addScaledVector(world.sunDir, 350);
}

/* ---------- HUD ---------- */
const arcP = (r, a, b) => { const q = t => `${(125 + r * Math.cos(t)).toFixed(1)} ${(122 + r * Math.sin(t)).toFixed(1)}`; return `M${q(a)}A${r} ${r} 0 ${b - a > Math.PI ? 1 : 0} 1 ${q(b)}`; }, A0 = Math.PI * .80, A1 = Math.PI * 2.20;
$('trk').setAttribute('d', arcP(100, A0, A1)); $('arc').setAttribute('d', arcP(100, A0, A1)); $('ntrk').setAttribute('d', arcP(78, A0, A1)); $('nit').setAttribute('d', arcP(78, A0, A1));
for (const e of ['arc', 'nit']) $(e).setAttribute('pathLength', 1);
const mapBg = document.createElement('canvas'); mapBg.width = mapBg.height = 340; const mg = mapBg.getContext('2d'), mx = $('map').getContext('2d');
let M = null;
function drawMap() {
  mg.clearRect(0, 0, 340, 340); const css = world.map.css; M = (() => { const a = Math.min(...T.x), b = Math.max(...T.x), c = Math.min(...T.z), d = Math.max(...T.z), k = 300 / Math.max(b - a, d - c); return (x, z) => [170 + (x - (a + b) / 2) * k, 170 + (z - (c + d) / 2) * k]; })();
mg.lineJoin = 'round'; for (const [w, c] of [[20, css.deep], [9, css.cream]]) { mg.beginPath(); for (let i = 0; i < T.n; i += 3) mg.lineTo(...M(T.x[i], T.z[i])); mg.closePath(); mg.lineWidth = w; mg.strokeStyle = c; mg.stroke(); } { const [x, y] = M(T.x[0], T.z[0]); mg.fillStyle = css.red; mg.fillRect(x - 3, y - 13, 6, 26); }
}
const last = {}; const put = (id, v) => { if (last[id] !== v) { last[id] = v; $(id).textContent = v; } };
function hud() {
  if (state === 'menu') return;
  const kmh = Math.round(Math.hypot(P.vx, P.vz) * 3.6), a = clamp(kmh / 1050, 0, 1); put('kmh', kmh); $('arc').style.strokeDasharray = `${a} 2`; $('arc').style.stroke = a > .82 ? 'var(--red)' : 'var(--sun)'; $('nit').style.strokeDasharray = `${P.over ? 1 : P.heat} 2`; $('nit').style.stroke = P.over || P.heat > .75 ? '#ff4a2c' : P.heat > .45 ? '#ffb02e' : '#8fe3ff'; put('heat', P.over ? 'Cooling' : 'Heat'); $('dial').classList.toggle('hot', P.heat > .75 && P.nitroOn || P.over > 0);
  put('posN', rank); put('posS', ord(rank)); put('lap', `Lap ${clamp(P.lap + 1, 1, opt.laps)}/${opt.laps}`); put('clock', fmt(P.done || raceT)); $('flash').style.opacity = P.nitroOn && !calm ? .45 : 0;
  mx.clearRect(0, 0, 340, 340); mx.drawImage(mapBg, 0, 0); for (const c of cars) { const [x, y] = M(c.x, c.z); mx.beginPath(); mx.arc(x, y, c.me ? 13 : 8, 0, 7); mx.fillStyle = c.color; mx.fill(); mx.lineWidth = c.me ? 5 : 2.5; mx.strokeStyle = c.me ? '#fff' : '#1b1416'; mx.stroke(); }
}

/* ---------- Menu ---------- */
const outline = m => { const p = layoutCurve(m).getPoints(90), k = 1 / 48; return `<svg viewBox="-32 -28 64 60" aria-hidden="true"><path d="M${p.map(q => (q.x * k).toFixed(1) + ' ' + (q.z * k).toFixed(1)).join('L')}Z"/></svg>`; };
function paintMenu() {
  const c = PODS[opt.car]; $('cars').innerHTML = PODS.map((c, i) => `<button id="car-${c.id}" aria-pressed="${i === opt.car}" style="--c:${c.color};--ci:#fff">${c.name}</button>`).join('');
  $('note').textContent = c.note; if (!$('stats').children.length) $('stats').innerHTML = ['Top speed', 'Launch', 'Grip'].map(n => `<span>${n}</span><i><b></b></i>`).join(''); [...$('stats').querySelectorAll('b')].forEach((b, i) => { b.style.width = c.bars[i] * 10 + '%'; });
  $('diff').innerHTML = DIFF.map((d, i) => `<button id="d-${i}" aria-pressed="${i === opt.diff}">${d.name}</button>`).join(''); $('laps').innerHTML = [1, 3, 5].map(n => `<button id="l-${n}" aria-pressed="${n === opt.laps}">${n} lap${n > 1 ? 's' : ''}</button>`).join('');
  $('maps').innerHTML = MAPS.map((m, i) => `<button id="m-${m.id}" aria-pressed="${i === opt.map}" style="--c:${m.css.red};--g:${m.css.deep2}">${outline(m)}<span>${m.name}</span></button>`).join(''); $('mapNote').textContent = MAPS[opt.map].note + (store.get('best.' + MAPS[opt.map].id, 0) ? `. Best lap ${fmt(store.get('best.' + MAPS[opt.map].id, 0))}` : '');
  P.spec = c; P.color = c.color; if (world && P.m?.o !== c) dress(P, c);
}
const pick = (box, key, vals) => $(box).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; opt[key] = vals[[...$(box).children].indexOf(b)]; store.set('opt', opt); const id = b.id; paintMenu(); $(id).focus({ preventScroll: true }); Sound.start(); Sound.tone(620, .08, 'triangle', .2, 1.3); if (key === 'car') P.pitch = -.2; if (key === 'map') openMap(); });
function openMap() { const go = () => { loadMap(opt.map); toMenu(); $('load').hidden = true; }; if (built[opt.map]) return go(); $('load').hidden = false; $('loadT').textContent = `Building ${MAPS[opt.map].name}`; setTimeout(go, 60); }
pick('cars', 'car', [0, 1, 2]); pick('maps', 'map', [0, 1, 2]); pick('diff', 'diff', [0, 1, 2]); pick('laps', 'laps', [1, 3, 5]);
for (const [id, f] of [['start', begin], ['restart', begin], ['again', begin], ['quit', toMenu], ['toMenu', toMenu], ['resume', () => pause(false)], ['bPause', () => pause(!paused)], ['bMute', () => { mute(); $('bMute').blur(); }]]) $(id).addEventListener('click', f);
if (touch) $('keys').textContent = 'Your pod flies forward by itself. Steer with your left thumb, slide and boost with your right.';
if (store.get('mute', false)) mute();

/* ---------- Main loop ---------- */
let prev = 0, slow = 0, frames = 0;
function frame(now) {
  requestAnimationFrame(frame); const real = (now - prev) / 1000; prev = now; const dt = clamp(real, 0, .05); if (!prev || !dt) return;
  readInput(); if (!paused) { step(dt); for (const c of cars) pose(c, dt); fx.update(dt); if (state === 'done' && !$('results').hidden && (tableT += dt) > .5) { tableT = 0; table(false); } }
  if (!paused) camera(dt); for (const f of world.tick) f(now / 1000, cam); hud(); let rv = 0, rd = 1e9; for (const c of cars) if (!c.me) { const d = Math.hypot(c.x - P.x, c.z - P.z); if (d < rd) { rd = d; rv = c.v - P.v * Math.cos(angDiff(c.h, P.h)); } } Sound.update(Math.max(0, P.v), inp.gas, clamp((Math.abs(P.slip) - 12) / 50, 0, 1), P.nitroOn || P.boost > 0 || P.pad > 0, rd, rv);
  // Drop resolution, then shadows, on machines that cannot keep up.
  if (!document.hidden && real < .5) { slow += real; if (++frames === 90) { const fps = 90 / slow; if (fps < 45 && dpr > .75) { dpr = Math.max(.75, dpr * .8); resize(); } else if (fps < 28 && world.sun.castShadow) world.sun.castShadow = false; frames = slow = 0; } }
  renderer.render(scene, cam);
}
// Signs are lettered once the display font has arrived, or after a short wait.
const fontReady = Promise.race([document.fonts?.load('italic 800 100px "Barlow Condensed"'), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
paintMenu(); addEventListener('resize', () => world && resize()); $('loadT').textContent = `Building ${MAPS[opt.map].name}`;
setTimeout(() => { loadMap(opt.map); toMenu(); $('load').hidden = true; requestAnimationFrame(frame); }, 60);
window.afterburn = { cars, P, inp, opt, step, drive, begin, get state() { return state; }, get raceT() { return raceT; }, set camMode(v) { camMode = v; }, get T() { return T; }, openMap }; // handy for tinkering in the console
}
