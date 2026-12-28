// field.js - walking around, towns, shops, the party menu, cutscenes, title and main loop.
'use strict';
const F = { map: null, id: '', px: 0, py: 0, dir: 'down', mv: null, trail: [], foes: [], npcs: [], step: 0, busy: false, cache: {}, stat: null };
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }, OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
const at = (x, y) => (F.map.rows[y] || '')[x] || ' ';
const SOLID = { world: '~^ ', town: 'tRWwFLO~ ', tower1: '# B', tower2: '# ', summit: '# ' };
const flag = k => G.state.flags[k];
function solid(x, y) { const c = at(x, y); if (SOLID[F.id].includes(c)) return true; if (c === 'C' || c === 'S') return true; if (c === 'D' && F.id === 'tower1') return !flag('gate'); if (F.id === 'summit' && y >= 3 && y <= 4 && (x === 7 || x === 8)) return true; if (F.id === 'town' && 'ISAE'.includes(c)) return true; return F.npcs.some(n => n.x === x && n.y === y); }

/* ---------- map picture ---------- */
function renderMap(id) {
  const m = MAPS[id], H = m.rows.length, W = Math.max(...m.rows.map(r => r.length)), [c, g] = mk(W * TS, H * TS), get = (x, y) => (m.rows[y] || '')[x] || (id === 'world' ? '~' : ' '); const h = (x, y, n) => ((x * 73856093 ^ y * 19349663) >>> 3) % n;
  m.W = W; m.H = H; m.water = []; m.lights = []; const wet = q => q === '~' || q === '#';
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const q = get(x, y), X = x * TS, Y = y * TS, put = t => g.drawImage(t, X, Y);
    if (!m.inside) {
      const grass = () => put(h(x, y, 5) ? TILE.grass[h(x, y, 2)] : TILE.grass[2 + h(x, y, 2)]);
      if (q === '~') { m.water.push([x, y]); const n = (a, b) => id === 'world' ? !wet(get(x + a, y + b)) : get(x + a, y + b) !== '~'; g.fillStyle = '#a8d8f8'; const S = id === 'world' ? '#eccf8a' : '#5a9a45'; for (const [a, b, r1, r2] of [[0, -1, [0, 0, 16, 2], [0, 2, 16, 1]], [0, 1, [0, 14, 16, 2], [0, 13, 16, 1]], [-1, 0, [0, 0, 2, 16], [2, 0, 1, 16]], [1, 0, [14, 0, 2, 16], [13, 0, 1, 16]]]) if (n(a, b)) { rect(g, S, X + r1[0], Y + r1[1], r1[2], r1[3]); rect(g, '#a8d8f8', X + r2[0], Y + r2[1], r2[2], r2[3]); } for (const [a, b, i, j] of [[-1, -1, 0, 0], [1, -1, 13, 0], [-1, 1, 0, 13], [1, 1, 13, 13]]) if (n(a, b) && !n(a, 0) && !n(0, b)) { rect(g, '#a8d8f8', X + i, Y + j, 3, 3); rect(g, S, X + (i ? 14 : 0), Y + (j ? 14 : 0), 2, 2); } continue; }
      if (q === '#') { put(TILE.bridge); continue; } if (q === ':') { put(TILE.sand[h(x, y, 2)]); continue; } if (q === 'f') { put(TILE.forest[h(x, y, 2)]); continue; } if (q === '^') { grass(); put(TILE.mount[h(x, y, 2)]); continue; }
      if (q === '=' || q === 'O' || q === 'T' || (q === 'D' && id === 'world')) { put(TILE.path[h(x, y, 2)]); const pa = '=#TDOISAE'; for (const [a, b, r] of [[0, -1, [0, 0, 16, 2]], [0, 1, [0, 14, 16, 2]], [-1, 0, [0, 0, 2, 16]], [1, 0, [14, 0, 2, 16]]]) if (!pa.includes(get(x + a, y + b)) && y + b < H) { rect(g, '#6fb04c', X + r[0], Y + r[1], r[2], r[3]); for (let k = 0; k < 4; k++) rect(g, '#5a9a45', X + (r[2] > 2 ? k * 4 + h(x, k, 3) : a < 0 ? 2 : 13), Y + (r[2] > 2 ? (b < 0 ? 2 : 13) : k * 4 + h(k, y, 3)), 1, 1); } if (q === 'O') put(TILE.well); if (q === 'T') put(TILE.townIcon); continue; }
      grass(); if (q === '*') put(TILE.flower[h(x, y, 2)]); if (q === 't') put(TILE.tree); if (q === 'L') { put(TILE.lamp); m.lights.push([X + 8, Y + 4, 34]); }
      if ('RWwISAE'.includes(q)) { let s = x; while ('RWwISAE'.includes(get(s - 1, y))) s--; const west = s < 12, top = y < 8, k = west ? (top ? 1 : 2) : (top ? 0 : 3); if (q === 'R') { put(TILE.roofs[k]); if (get(x, y - 1) !== 'R') rect(g, INK, X, Y, 16, 1); if (get(x - 1, y) !== 'R') rect(g, INK, X, Y, 1, 16); if (get(x + 1, y) !== 'R') rect(g, INK, X + 15, Y, 1, 16); } else { put(q === 'w' ? TILE.window : q === 'W' ? TILE.wall : TILE.door); if (get(x, y - 1) === 'R') { g.globalAlpha = .35; rect(g, INK, X, Y, 16, 3); g.globalAlpha = 1; } if (!'RWwISAE'.includes(get(x - 1, y))) rect(g, INK, X, Y, 1, 16); if (!'RWwISAE'.includes(get(x + 1, y))) rect(g, INK, X + 15, Y, 1, 16); if (q === 'w') m.lights.push([X + 8, Y + 8, 14]); } }
    } else {
      if (q === '#' || q === ' ') { if (q === ' ' && m.sky) continue; if (q === '#' && get(x, y + 1) !== '#' && get(x, y + 1) !== ' ') { put(TILE.wallFace); if (!m.sky && (x * 5 + y * 3) % 7 === 0) { rect(g, INK, X + 6, Y + 7, 4, 6); m.lights.push([X + 8, Y + 6, 40, 1]); } } else if (m.sky) { put(TILE.wallTop); rect(g, '#6a5c78', X, Y, 16, 3); rect(g, '#8c7ca4', X, Y, 16, 1); } else put(TILE.wallTop); continue; }
      put(TILE.floor[h(x, y, 7) ? h(x, y, 2) : 2]); if (get(x, y - 1) === '#') { g.globalAlpha = .4; rect(g, INK, X, Y, 16, 4); g.globalAlpha = 1; } if (q === '>') put(TILE.up); if (q === '<') put(TILE.downS); if (q === 'S') { put(TILE.spring); m.lights.push([X + 8, Y + 8, 26]); }
    }
  }
  if (id === 'town') for (const [k, x, y] of [['inn', 6, 4], ['smith', 19, 4], ['apoth', 6, 12], ['elder', 19, 12]]) g.drawImage(TILE.signs[k], x * 16, y * 16 + 1);
  return c;
}

/* ---------- entering maps ---------- */
function setMap(id, x, y, dir) {
  F.id = id; F.map = MAPS[id]; F.stat = F.cache[id] || (F.cache[id] = renderMap(id)); Object.assign(F, { px: x, py: y, dir, mv: null, trail: [], step: 0 }); for (let i = 0; i < 24; i++) F.trail.push([x, y, dir]);
  const S = G.state; Object.assign(S, { map: id, x, y, dir }); const dead = S.slain[id] || [];
  F.foes = (F.map.foes || []).map(([a, b, l, still], i) => ({ i, x: a, y: b, ox: a, oy: b, hx: a, hy: b, l, still, dir: pick(['left', 'right', 'up', 'down']), t: rand(.3, 1.4), al: 0, cool: 0 })).filter(f => !dead.includes(f.i));
  F.npcs = (F.map.npcs || []).map(([a, b, k, name, l, after]) => ({ x: a, y: b, k, name, l, after, dir: 'down', t: rand(1, 4) })); G.mode = 'field'; G.parts = []; Sound.music(id === 'summit' && flag('boss') ? 'dawn' : F.map.music);
}
async function travel(id, x, y, dir) { F.busy = true; Sound.fx('door'); await wipeOut(); setMap(id, x, y, dir); autosave(); wipeIn(); toast(F.map.name); await wait(180); F.busy = false; }
function autosave() { const S = G.state; if (!S) return; Object.assign(S, { x: F.px, y: F.py, dir: F.dir, map: F.id }); try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch (e) { } }
const loadSave = () => { try { const s = JSON.parse(localStorage.getItem(SAVE)); return s && s.party ? s : null; } catch (e) { return null; } };
const run = async fn => { if (F.busy) return; F.busy = true; try { await fn(); } finally { F.busy = false; } };

/* ---------- movement ---------- */
const STEP = .135;
function updateField(dt) {
  G.state.time += dt; if (F.mv) { F.mv.t += dt / STEP; if (F.mv.t >= 1) { F.mv = null; F.step++; if (arrive()) return; } }
  if (!F.mv && !F.busy) { const k = Input.order.filter(q => DIRS[q] && Input.held[q]).pop() || F.want; F.want = null; if (k) walk(k); }
  if (!F.busy) { for (const f of F.foes) roam(f, dt); for (const n of F.npcs) { n.t -= dt; if (n.t < 0) { n.t = rand(1.5, 4); n.dir = pick(['down', 'down', 'left', 'right']); } } }
}
function walk(d) {
  F.dir = d; const [dx, dy] = DIRS[d], x = F.px + dx, y = F.py + dy, foe = F.foes.find(f => f.x === x && f.y === y && !f.cool);
  if (foe) { run(() => encounter(foe, !foe.al || foe.dir === d ? 'first' : null)); return; }
  if (solid(x, y)) { if (!F.bumped || F.bumped !== d) Sound.fx('bump'); F.bumped = d; return; } F.bumped = null;
  F.trail.unshift([x, y, d]); F.trail.length = 24; F.mv = { t: 0, fx: F.px, fy: F.py }; F.px = x; F.py = y;
}
function arrive() { const d = DOORS[F.id + '@' + F.px + ',' + F.py]; if (d && !F.busy) { travel(...d); return true; } if (F.id === 'summit' && !flag('boss') && F.py <= 6 && !F.busy) { run(bossFight); return true; } return false; }
function roam(f, dt) {
  f.cool = Math.max(0, f.cool - dt); const near = Math.abs(f.x - F.px) + Math.abs(f.y - F.py), [dx, dy] = DIRS[f.dir];
  f.ox += clamp(f.x - f.ox, -dt * 5, dt * 5); f.oy += clamp(f.y - f.oy, -dt * 5, dt * 5); if (f.still) { f.dir = 'down'; if (near <= 2 && !f.al) f.al = 1; if (near > 3) f.al = 0; return; }
  const ahead = (F.px - f.x) * dx + (F.py - f.y) * dy; if (!f.cool && !f.al && (near <= 2 && ahead >= 0 || near <= 4 && ahead > 0)) { f.al = 1; f.t = .45; f.em = .6; Sound.fx('alert'); } if (f.al && near > 7) f.al = 0; f.em = Math.max(0, (f.em || 0) - dt);
  if ((f.t -= dt) > 0) return; f.t = f.al ? .34 : rand(.7, 1.8); let d; if (f.al) { const ax = F.px - f.x, ay = F.py - f.y; d = Math.abs(ax) > Math.abs(ay) ? (ax < 0 ? 'left' : 'right') : ay < 0 ? 'up' : 'down'; if (!free(f, d)) d = Math.abs(ax) > Math.abs(ay) ? (ay < 0 ? 'up' : 'down') : ax < 0 ? 'left' : 'right'; } else d = pick(Object.keys(DIRS));
  f.dir = d; const [a, b] = DIRS[d], x = f.x + a, y = f.y + b; if (x === F.px && y === F.py) { if (!f.cool) run(() => encounter(f, F.dir === d ? 'ambush' : null)); return; } if (!f.al && Math.abs(x - f.hx) + Math.abs(y - f.hy) > 4) return; if (free(f, d)) { f.x = x; f.y = y; }
}
function free(f, d) { const [a, b] = DIRS[d], x = f.x + a, y = f.y + b; return !solid(x, y) && !'TD<>'.includes(at(x, y)) && !F.foes.some(o => o !== f && o.x === x && o.y === y); }

async function encounter(f, adv) {
  F.mv = null; Sound.fx('start'); Sound.music(''); flash(.5); shake(.5); autosave(); const snap = JSON.stringify(G.state); await wait(180);
  for (;;) {
    await wipeOut('battle'); const c = at(f.x, f.y), bg = F.map.inside ? F.map.bg : c === 'f' ? 'forest' : flag('boss') ? 'day' : 'field', r = await battle(f.l, { adv, bg });
    if (r === 'lose') { const again = await defeat(snap); if (again) continue; return; }
    await wipeOut(); G.mode = 'field'; B = null; Sound.music(F.map.music); if (r === 'win') { (G.state.slain[F.id] = G.state.slain[F.id] || []).push(f.i); F.foes = F.foes.filter(o => o !== f); } else { f.cool = 3; f.al = 0; } autosave(); await wipeIn(); return;
  }
}
async function defeat(snap) { // no lost progress: retry the fight, or wake up at the inn
  msg('The light goes out...'); await wait(900); const c = await ask({ x: 68, y: 60, w: 120, title: 'Defeated', cancel: false, items: [{ t: 'Retry fight' }, { t: 'Back to inn' }], kind: 'defeat' }); G.state = JSON.parse(snap); B.msg = '';
  if (c === 0) return true; await wipeOut(); B = null; healAll(); setMap('town', 5, 5, 'down'); autosave(); await wipeIn(); await say(['You wake at the inn. Someone carried you home.'], 'Innkeep'); return false;
}
const healAll = () => { for (const h of G.state.party) { const s = stats(h); h.hp = s.hp; h.mp = s.mp; } };

/* ---------- interacting ---------- */
function fieldKey(k) { if (F.busy || F.mv) return; if (k === 'b') return run(mainMenu); const [dx, dy] = DIRS[F.dir], x = F.px + dx, y = F.py + dy, c = at(x, y), key = F.id + x + ',' + y; const n = F.npcs.find(q => q.x === x && q.y === y);
  if (n) { n.dir = OPP[F.dir]; n.t = 3; return run(() => say(flag('boss') && n.after ? n.after : n.l, n.name)); }
  if (c === 'C') return run(() => openChest(x, y, key)); if (c === 'S' && F.id === 'summit') return run(async () => { healAll(); healParty(); await say('Clear water, still warm. HP and MP restored.'); autosave(); });
  if (c === 'O' && F.id === 'town') return run(() => say('A deep old well. Your reflection looks braver than you feel.')); if (F.id === 'tower1' && c === 'B') return run(() => light(x, y)); if (c === 'D' && F.id === 'tower1' && !flag('gate')) return run(() => say(['The gate has a cold ember set in it. Something here wants to be lit. Three somethings.']));
  if (F.id === 'town') { if (c === 'I') return run(inn); if (c === 'S') return run(smith); if (c === 'A') return run(apothecary); if (c === 'E') return run(elder); } if (F.id === 'summit' && flag('boss') && y <= 4) return run(() => say('The beacon burns, warm as a kitchen.')); }
const healParty = () => { Sound.fx('heal'); flash(.3, MINT); burst(F.px * 16 + 8, F.py * 16, 26, [MINT, '#fff'], { g: -120, speed: 50, world: 1 }); };
async function openChest(x, y, key) {
  if (flag(key)) return say('Empty.'); const f = F.foes.find(o => o.still); if (f && F.id === 'world' && x === 8) { if (Math.abs(f.x - x) + Math.abs(f.y - y) <= 3) return say('The ogre is watching the chest. And now it is watching you.'); }
  G.state.flags[key] = 1; const [k, n] = F.map.chests[x + ',' + y]; Sound.fx('chest'); burst(x * 16 + 8, y * 16 + 4, 22, [GOLD, '#fff', CORAL], { up: 60, world: 1 }); await wait(260);
  if (k === 'gold') { G.state.gold += n; await say('Found ' + n + ' gold!'); } else if (ITEMS[k]) { G.state.items[k] = (G.state.items[k] || 0) + n; await say('Found ' + ITEMS[k].name + ' x' + n + '!'); } else { await say('Found the ' + GEAR[k].name + '!'); if (!await giveGear(k)) { const v = GEAR[k].cost / 2; G.state.gold += v; await say('Nobody wanted it, so you\'ll sell it for ' + v + ' gold.'); } } autosave();
}
async function light(x, y) {
  const k = 'b' + x + ',' + y; if (flag(k)) return say('It burns steadily.'); G.state.flags[k] = 1; Sound.fx('ignite'); flash(.3, '#ffc04c'); shake(.2); burst(x * 16 + 8, y * 16 + 4, 30, ['#ffe27a', '#ff9a3c', '#fff'], { g: -100, world: 1 }); await wait(400);
  const n = ['2,6', '19,6', '10,16'].filter(q => flag('b' + q)).length; if (n < 3) await say(['The brazier catches. ' + (n === 1 ? 'Far off, a gate groans. Two more like this one, maybe.' : 'One left.')]); else { G.state.flags.gate = 1; shake(.8); Sound.fx('boom'); await say('All three braziers burn. Somewhere north, the gate grinds open!'); } autosave();
}
async function inn() { const lv = Math.max(...G.state.party.map(h => h.lv)), cost = 5 + lv * 5; if (flag('boss')) await say('For the folk who lit the beacon? Free. Forever.', 'Innkeep'); else { await say('A bed and hot soup is ' + cost + ' gold. Beasts wander back while you sleep, mind.', 'Innkeep'); if (await ask({ x: 176, y: 104, items: [{ t: 'Stay' }, { t: 'Leave' }], w: 72 }) !== 0) return; if (G.state.gold < cost) return say('Bit short, love. Try selling something to a slime.', 'Innkeep'); G.state.gold -= cost; } Sound.music(''); await wipeOut(); healAll(); G.state.slain = {}; Sound.fx('level'); await wait(900); Sound.music('town'); await wipeIn(); autosave(); await say('Morning! HP and MP are full, and the game is saved.', 'Innkeep'); }
const goldBox = () => { const u = push({ draw(g) { box(g, 176, 4, 76, 20); textR(g, G.state.gold + ' G', 244, 10, GOLD); } }); return u; };
async function apothecary() { await say('Tonics, dewdrops, kindle. If it glows, don\'t drink it. Unless it\'s the dewdrop.', 'Apothecary'); const gb = goldBox(), ks = Object.keys(ITEMS); let i = 0, tip = push({ draw(g) { box(g, 8, 180, 240, 24); text(g, ITEMS[ks[i]].help, 18, 188); } }); for (;;) { const r = await ask({ x: 8, y: 60, w: 160, title: 'Buy', i, on: q => i = q, items: ks.map(k => ({ t: ITEMS[k].name + ' (' + (G.state.items[k] || 0) + ')', s: ITEMS[k].cost + 'g', off: G.state.gold < ITEMS[k].cost })) }); if (r < 0) break; G.state.gold -= ITEMS[ks[r]].cost; G.state.items[ks[r]] = (G.state.items[ks[r]] || 0) + 1; Sound.fx('coin'); } drop(gb); drop(tip); autosave(); }
async function smith() {
  await say('Steel for sale. Your old gear counts for half its price.', 'Smith'); const gb = goldBox(), ks = ['sword', 'knife', 'wraps', 'rod', 'mail', 'coat', 'robe', 'sword2', 'knife2', 'wraps2', 'rod2', 'plate', 'vest', 'robe2'].filter(k => G.state.party.some(h => GEAR[k].use.includes(h.cls))); let i = 0; const tip = push({ draw(g) { const q = GEAR[ks[i]]; box(g, 8, 164, 240, 44); text(g, (q.slot === 'weapon' ? 'Attack +' : 'Defense +') + q.pow + (q.mag ? '  Magic +' + q.mag : ''), 18, 173, MINT); text(g, 'For: ' + q.use.map(c => CLASSES[c].name).join(', ').slice(0, 33), 18, 188); } });
  for (;;) { const r = await ask({ x: 8, y: 30, w: 160, vis: 9, title: 'Buy', i, on: q => i = q, items: ks.map(k => ({ t: GEAR[k].name, s: GEAR[k].cost + 'g', off: G.state.gold < GEAR[k].cost })) }); if (r < 0) break; if (await giveGear(ks[r], GEAR[ks[r]].cost)) Sound.fx('coin'); } drop(gb); drop(tip); autosave();
}
async function giveGear(k, cost = 0) {
  const q = GEAR[k], hs = G.state.party.filter(h => !q.use || q.use.includes(h.cls)); if (!hs.length) return false; const key = q.slot === 'weapon' ? 'atk' : 'def', d = h => { const a = stats(h), b = stats({ ...h, [q.slot]: k }); const e = b[key] - a[key], m = b.mag - a.mag; return (e >= 0 ? '+' : '') + e + (m ? ' M' + (m > 0 ? '+' : '') + m : ''); };
  const r = await ask({ x: 100, y: 60, w: 148, title: 'Who takes it?', kind: 'gear', items: hs.map(h => ({ t: h.name, s: h[q.slot] === k ? 'has it' : d(h), off: h[q.slot] === k, sc: d(h)[0] === '-' ? CORAL : MINT })) }); if (r < 0) return false; const h = hs[r], old = GEAR[h[q.slot]].cost / 2 | 0; h[q.slot] = k; G.state.gold += old - cost; Sound.fx('buff'); return true;
}
async function elder() {
  if (flag('boss')) return say(['Look at that light! I had started to forget its color.', 'There are three more beacons, far past the sea. But that, as they say, is another cartridge.'], 'Elder Maud');
  await say(['Four beacons hold back the Hollow night. Ours, in Emberwatch, has gone dark.', 'Something climbed the tower and ate the flame. The Lampeater. Follow the road east, cross the bridge, then go north.', 'Buy some steel first. And listen to Lyle\'s awful song, there is truth in it.'], 'Elder Maud'); if (!flag('gift')) { G.state.flags.gift = 1; G.state.gold += 60; G.state.items.tonic += 2; Sound.fx('coin'); await say('Got 60 gold and 2 Tonics!'); autosave(); }
}

/* ---------- party menu ---------- */
function partyPanel(sel) { return push({ draw(g) { box(g, 84, 4, 168, 216); G.state.party.forEach((h, i) => { const s = stats(h), y = 12 + i * 52; if (sel && sel.i === i) { rect(g, '#6a3c6c', 88, y - 3, 160, 48); cursor(g, 90, y + 14); } g.drawImage(ART.battle[h.cls].idle, 99, y + 6); text(g, h.name, 122, y, GOLD); textR(g, CLASSES[h.cls].name, 246, y); text(g, 'Lv ' + h.lv, 122, y + 12); bar(g, 160, y + 15, 84, h.xp / xpFor(h.lv), GOLD); text(g, h.hp + '/' + s.hp, 122, y + 24); bar(g, 172, y + 26, 72, h.hp / s.hp, MINT); text(g, h.mp + '/' + s.mp, 122, y + 35, SKY); bar(g, 172, y + 37, 72, h.mp / s.mp, SKY); }); } }); }
function pickHero() { const sel = { i: 0 }, p = partyPanel(sel); return new Promise(res => { const n = G.state.party.length, u = push({ draw() { }, key(k) { if (k === 'up') { sel.i = (sel.i + n - 1) % n; Sound.fx('move'); } else if (k === 'down') { sel.i = (sel.i + 1) % n; Sound.fx('move'); } else if (k === 'a' || k === 'b') { drop(u); drop(p); Sound.fx(k === 'a' ? 'ok' : 'back'); res(k === 'a' ? G.state.party[sel.i] : null); } }, tap(x, y) { if (x < 84) return this.key('b'); sel.i = clamp((y - 9) / 52 | 0, 0, n - 1); this.key('a'); } }); }); }
async function mainMenu() {
  Sound.fx('ok'); const info = push({ draw(g) { box(g, 4, 150, 80, 70); text(g, 'Gold', 12, 158, DIM); textR(g, G.state.gold, 76, 168, GOLD); text(g, 'Time', 12, 184, DIM); const t = G.state.time | 0; textR(g, (t / 3600 | 0) + ':' + String((t / 60 | 0) % 60).padStart(2, '0'), 76, 194); } }), p = partyPanel(); let i = 0;
  for (;;) {
    i = await ask({ x: 4, y: 4, w: 80, i, rh: 14, items: ['Items', 'Skills', 'Status', 'Options', 'Save'].map(t => ({ t })) }); if (i < 0) break;
    if (i === 0) for (;;) { const ks = Object.keys(ITEMS).filter(k => G.state.items[k] > 0); if (!ks.length) { await say('The bag is empty.'); break; } const r = await ask({ x: 20, y: 30, w: 130, title: 'Use which?', items: ks.map(k => ({ t: ITEMS[k].name, s: 'x' + G.state.items[k], off: !!ITEMS[k].raise })) }); if (r < 0) break; const h = await pickHero(); if (!h) continue; const q = ITEMS[ks[r]], s = stats(h); if (q.heal ? h.hp >= s.hp : h.mp >= s.mp) { Sound.fx('no'); continue; } G.state.items[ks[r]]--; h.hp = Math.min(s.hp, h.hp + (q.heal || 0)); h.mp = Math.min(s.mp, h.mp + (q.mp || 0)); Sound.fx('heal'); }
    if (i === 1) { const h = await pickHero(); if (h) { const ks = skillsOf(h); for (;;) { const tip = { i: 0 }, t = push({ draw(g) { box(g, 8, 180, 240, 24); text(g, SKILLS[ks[tip.i]].help, 18, 188); } }), r = await ask({ x: 20, y: 40, w: 150, title: h.name, on: q => tip.i = q, items: ks.map(k => ({ t: SKILLS[k].name, s: SKILLS[k].mp + ' MP', off: !SKILLS[k].heal || SKILLS[k].mp > h.mp })) }); drop(t); if (r < 0) break; const q = SKILLS[ks[r]], one = q.who === 'ally' ? await pickHero() : null; if (q.who === 'ally' && !one) continue; h.mp -= q.mp; for (const v of one ? [one] : G.state.party) v.hp = Math.min(stats(v).hp, v.hp + Math.round(q.heal + stats(h).mag * 1.8)); Sound.fx('heal'); } } }
    if (i === 2) { const h = await pickHero(); if (h) await status(h); }
    if (i === 3) await options(); if (i === 4) { autosave(); Sound.fx('level'); await say('Saved in this browser. It also saves by itself after every fight and door.'); }
  } drop(info); drop(p);
}
function status(h) { return new Promise(res => { const s = stats(h), u = push({ draw(g) { if (!box(g, 20, 20, 216, 184, u.age)) return; const im = ART.battle[h.cls].idle; g.drawImage(im, 32, 32, im.width * 3, im.height * 3); text(g, h.name, 92, 32, GOLD); text(g, CLASSES[h.cls].name + '  Lv ' + h.lv, 92, 45); text(g, 'Next level ' + (xpFor(h.lv) - h.xp) + ' XP', 92, 58, DIM);[['Attack', s.atk], ['Magic', s.mag], ['Defense', s.def], ['Speed', s.agi]].forEach(([a, b], i) => { text(g, a, 92, 74 + i * 12); textR(g, b, 170, 74 + i * 12, MINT); bar(g, 178, 76 + i * 12, 44, Math.min(1, b / 40), MINT); }); text(g, 'Weapon', 32, 130, DIM); text(g, GEAR[h.weapon].name, 80, 130); text(g, 'Armor', 32, 142, DIM); text(g, GEAR[h.armor].name, 80, 142); text(g, 'Skills', 32, 158, DIM); CLASSES[h.cls].skills.forEach((k, i) => { const have = k[0] <= h.lv; text(g, have ? SKILLS[k[1]].name : 'at Lv ' + k[0], 80 + (i % 2) * 74, 158 + (i >> 1) * 12, have ? CREAM : DIM); }); }, key(k) { if (k === 'a' || k === 'b') { drop(u); Sound.fx('back'); res(); } } }); }); }
async function options() { let i = 0; for (;;) { i = await ask({ x: 48, y: 60, w: 160, title: 'Options', i, items: [{ t: 'Sound', s: Opt.sound ? 'on' : 'off' }, { t: 'Battle speed', s: 'x' + Opt.speed }, { t: 'Screen shake', s: Opt.shake ? 'on' : 'off' }, { t: 'Flashes', s: Opt.flash ? 'full' : 'soft' }] }); if (i < 0) return; if (i === 0) Opt.sound = !Opt.sound; if (i === 1) Opt.speed = Opt.speed === 1 ? 1.5 : Opt.speed === 1.5 ? 2 : 1; if (i === 2) Opt.shake = !Opt.shake; if (i === 3) Opt.flash = !Opt.flash; saveOpt(); } }

/* ---------- the boss and the ending ---------- */
async function bossFight() {
  Sound.music(''); await wait(300); shake(.4); Sound.fx('charge'); await say(['Wings as wide as a barn unfold across the dead beacon. In its belly, a stolen flame still flickers.']); await say('...hhhungry. So little light left. And here you are, carrying ssso much of it.', 'Lampeater'); autosave(); const snap = JSON.stringify(G.state);
  for (;;) { flash(.6); Sound.fx('start'); await wipeOut('battle'); const r = await battle(['lampeater'], { bg: 'summit' }); if (r === 'lose') { if (await defeat(snap)) continue; return; } break; }
  await wipeOut(); G.mode = 'field'; B = null; G.state.flags.boss = 1; F.lit = 0; F.px = 7; F.py = 6; F.dir = 'up'; F.trail = F.trail.map((_, i) => [[7, 6], [8, 7], [7, 7], [6, 7]][Math.min(i, 3)].concat('up')); await wipeIn(); await say('The swallowed flame drifts down into the cold beacon...'); await wait(400);
  Sound.fx('ignite'); await wait(300); Sound.fx('boom'); shake(1); flash(1, '#fff09c'); Sound.music('dawn'); tween(F, { lit: 1 }, 2600, 'out'); for (let i = 0; i < 14; i++) { burst(8 * 16, 3 * 16, 22, ['#fff09c', '#ffc04c', '#fff', '#ff9a3c'], { g: -70, speed: 120, world: 1, life: 2 }); await wait(170); }
  autosave(); await say(['Emberwatch burns again. Down in Brindle, one window lights up. Then another. Then all of them.']); await ending();
}
function ending() { const S = G.state, t = S.time | 0; return new Promise(res => { const u = push({ draw(g) { const k = Math.min(.8, u.age / 1200); g.globalAlpha = Math.round(k * 8) / 8; rect(g, INK, 0, 0, VW, VH); g.globalAlpha = 1; if (u.age < 900) return; bigText(g, 'DAWN', 128, 26, 4, '#fff4c8', '#ff8a5c'); textC(g, 'The first beacon is lit.', 128, 78); S.party.forEach((h, i) => { const y = 124 + (Math.sin(G.t * 6 + i) > .3 ? -3 : 0), im = ART.battle[h.cls].cast; g.drawImage(im, 40 + i * 46, y - 20, im.width * 1.5 | 0, im.height * 1.5 | 0); textC(g, h.name, 52 + i * 46, 150, GOLD); textC(g, 'Lv ' + h.lv, 52 + i * 46, 162); }); textC(g, 'Time ' + (t / 60 | 0) + 'm ' + t % 60 + 's     Gold ' + S.gold, 128, 184); if (u.age > 2200) textC(g, 'Three beacons to go. Press A', 128, 204, Math.sin(G.t * 4) > 0 ? CREAM : DIM); }, key(k) { if (k === 'a' && u.age > 2200) { drop(u); res(); } } }); }); }

/* ---------- title and party creation ---------- */
async function title() {
  G.mode = 'title'; Sound.music('title'); const s = loadSave(); let r; do { r = await ask({ x: 78, y: 152, w: 100, cancel: false, kind: 'title', items: [{ t: 'Continue', off: !s }, { t: 'New game' }, { t: 'Options' }], i: s ? 0 : 1 }); if (r === 2) await options(); } while (r === 2);
  if (r === 0) { await wipeOut(); G.state = s; setMap(s.map, s.x, s.y, s.dir); await wipeIn(); toast(F.map.name); F.busy = false; return; }
  const cls = await createParty(); if (!cls) return title(); await newGame(cls);
}
async function newGame(cls) {
  const n = {}; G.state = { party: cls.map(c => newHero(c, CLASSES[c].names[n[c] = (n[c] ?? -1) + 1])), gold: 80, items: { tonic: 3, ether: 1, kindle: 1 }, flags: {}, slain: {}, known: {}, time: 0 }; F.busy = true; await wipeOut(); setMap('town', 11, 14, 'up'); await wipeIn();
  await say(['Three nights ago, the beacon in Emberwatch tower went out.', 'Now it is always dusk, monsters walk the roads, and Brindle has sent for you. All four of you.']); await say('Elder Maud lives in the house with the purple roof, just east. Press A to talk and open doors, B for the menu.'); F.busy = false; autosave(); toast('Brindle');
}
function createParty() {
  const ks = Object.keys(CLASSES), c = ['knight', 'rogue', 'cleric', 'mage']; let slot = 0, hop = 0; G.mode = 'create';
  return new Promise(res => { const u = push({ tick(dt) { hop = Math.max(0, hop - dt * 5); }, draw(g) {
    rect(g, '#2a1838', 0, 0, VW, VH); for (let i = 0; i < 40; i++) rect(g, '#4a2a58', (i * 53 + G.t * 6) % 264 - 4 | 0, i * 37 % 224, 2, 2); textC(g, 'Who takes the oath?', 128, 10, GOLD);
    c.forEach((k, i) => { const x = 8 + i * 61, on = i === slot; box(g, x, 24, 57, 76); if (on) { rect(g, '#6a3c6c', x + 3, 27, 51, 70); g.fillStyle = GOLD; for (let q = 0; q < 4; q++) { g.fillRect(x + 6 + q, 58 - q, 1, q * 2 + 1); g.fillRect(x + 50 - q, 58 - q, 1, q * 2 + 1); } } const im = ART.battle[k][on ? (Math.sin(G.t * 5) > 0 ? 'ready' : 'idle') : i < slot ? 'cast' : 'idle'], H = on ? hop : 0; g.drawImage(im, x + 12 - H * 4 | 0, 32 - Math.sin(H * 3.1) * 8 | 0, 32 + H * 8 | 0, im.height * 2 | 0); textC(g, CLASSES[k].name.slice(0, 9), x + 29, 86, on ? '#fff' : CREAM); });
    const k = c[Math.min(3, slot)], q = CLASSES[k]; box(g, 8, 106, 240, 90); text(g, q.name, 18, 114, GOLD); q.desc.forEach((l, i) => text(g, l, 18, 129 + i * 12)); text(g, 'Learns ' + q.skills.map(s => SKILLS[s[1]].name).slice(0, 2).join(', '), 18, 168, MINT); text(g, q.skills.length > 2 ? 'then ' + q.skills.slice(2).map(s => SKILLS[s[1]].name).join(', ') : '', 18, 180, DIM);[['HP', q.hp[0] / 40], ['ATK', q.atk[0] / 9], ['MAG', q.mag[0] / 9], ['DEF', q.def[0] / 6], ['SPD', q.agi[0] / 11]].forEach(([n, v], i) => { text(g, n, 170, 114 + i * 13); bar(g, 194, 117 + i * 13, 46, v, [MINT, CORAL, SKY, GOLD, '#e8a0e0'][i]); }); textC(g, '< > change    A confirm    B back', 128, 206, DIM);
  }, key(k) { const i = ks.indexOf(c[slot]); if (k === 'left' || k === 'right') { c[slot] = ks[(i + (k === 'left' ? 5 : 1)) % 6]; hop = 1; Sound.fx('move'); } else if (k === 'a') { Sound.fx('ok'); if (++slot > 3) { drop(u); res(c); } } else if (k === 'b') { Sound.fx('back'); if (--slot < 0) { drop(u); res(null); } } }, tap(x, y) { if (y > 24 && y < 100) { const i = clamp((x - 8) / 61 | 0, 0, 3); if (i !== slot) { slot = i; Sound.fx('move'); } else this.key((x - 8) % 61 < 28 ? 'left' : 'right'); } else if (y > 100) this.key('a'); } }); });
}
function drawTitle(g) {
  g.drawImage(ART.bg.summit, 0, 0, VW, 152, 0, 0, VW, 200); rect(g, '#1a1030', 0, 150, VW, 74); for (let i = 0; i < 9; i++) { const h = 14 + (i * 37 % 20); rect(g, '#120a22', i * 32 - 8, 150 - h, 34, h + 4); }
  const p = .5 + Math.sin(G.t * 1.6) * .5; for (let i = 5; i > 0; i--) { g.globalAlpha = .07 + p * .03; g.fillStyle = '#ffc04c'; const r = i * 15 + p * 5; for (let y = -r; y < r; y += 3) { const w = Math.sqrt(r * r - y * y) / 3 | 0; g.fillRect(128 - w * 3, 88 + y, w * 6, 3); } } g.globalAlpha = 1; g.drawImage(TILE.tower, 0, 0, 16, 34, 112, 90, 32, 68); g.drawImage(TILE['flame' + ((G.t * 8 | 0) % 3)], 0, 0, 16, 12, 112, 72, 32, 24); if (Math.random() < .3) burst(128, 80, 1, ['#ffe27a', '#ff9a3c'], { g: -60, speed: 25, life: 2.5 }); drawParts(g);
  bigText(g, 'OATHLIGHT', 128, 18 + Math.sin(G.t * 1.5) * 2 | 0, 4, '#fff4c8', '#ff7a5c'); textC(g, 'Four beacons. One long night.', 128, 60, CREAM); textC(g, 'demo chapter 1', 128, 208, DIM);
}

/* ---------- drawing the field ---------- */
const [lit, lg] = mk(VW, VH);
function drawField(g, dt) {
  const m = F.map, k = F.mv ? F.mv.t : 1, X = lerp(F.mv ? F.mv.fx : F.px, F.px, k) * TS, Y = lerp(F.mv ? F.mv.fy : F.py, F.py, k) * TS, mw = m.W * TS, mh = m.H * TS, cx = Math.round(mw < VW ? (mw - VW) / 2 : clamp(X - 120, 0, mw - VW)), cy = Math.round(mh < VH ? (mh - VH) / 2 : clamp(Y - 104, 0, mh - VH)), S = G.state;
  rect(g, m.sky ? '#140e2c' : m.inside ? '#2a2038' : F.id === 'world' ? '#3a78c8' : INK, 0, 0, VW, VH); if (m.sky) { const d = F.lit ?? (flag('boss') ? 1 : 0); for (let i = 0; i < 10; i++) rect(g, ['#140e2c', '#170f31', '#1c1238', '#21163f', '#281a48', '#331f52', '#42265a', '#542e62', '#683468', '#7c3868'][i], 0, i * 23, VW, 23); for (let i = 0; i < 46; i++) if (Math.sin(G.t * 2 + i * 5) > -.6) rect(g, i % 3 ? '#a890d0' : '#fff', i * 97 % 256, i * 61 % 170, 1, 1); if (d) { g.globalAlpha = d * .85; g.drawImage(ART.bg.field, 0, 0, VW, 34, 0, 0, VW, VH); g.globalAlpha = 1; } }
  const wf = TILE.water[(G.t * 3 | 0) % 4]; for (const [x, y] of m.water) { const a = x * TS - cx, b = y * TS - cy; if (a > -16 && a < VW && b > -16 && b < VH) g.drawImage(wf, a, b); } g.drawImage(F.stat, -cx, -cy);
  const fl = i => TILE['flame' + ((G.t * 9 + i | 0) % 3)], ds = [], add = (y, f) => ds.push([y, f]), lights = [];
  for (const [x, y, r, fire] of m.lights) { lights.push([x - cx, y - cy, r]); if (fire) g.drawImage(fl(x), x - 8 - cx, y - 5 - cy); }
  m.rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const q = r[x], a = x * TS - cx, b = y * TS - cy; if (a < -32 || a > VW + 16 || b < -32 || b > VH + 32) continue; if (q === 'C') add(y * 16, () => { g.globalAlpha = .25; rect(g, INK, a, b + 13, 16, 3); g.globalAlpha = 1; g.drawImage(TILE.chest[flag(F.id + x + ',' + y) ? 1 : 0], a, b); }); if (F.id === 'world' && q === 'D') add(y * 16, () => { g.drawImage(TILE.tower, a, b - 18); if (flag('boss')) { g.drawImage(fl(1), a, b - 28); if (Math.random() < .2) burst(x * 16 + 8, y * 16 - 22, 1, ['#ffe27a', '#ff9a3c'], { g: -50, speed: 20, world: 1 }); } }); if (F.id === 'tower1' && q === 'B') { const on = flag('b' + x + ',' + y); if (on) lights.push([a + 8, b + 4, 46]); add(y * 16, () => { g.drawImage(TILE.brazier, a, b); if (on) g.drawImage(fl(x), a, b - 6); }); } if (F.id === 'tower1' && q === 'D' && !flag('gate')) g.drawImage(TILE.gate, a, b); if (q === 'S' && F.id === 'summit' && Math.random() < .08) burst(x * 16 + 8, y * 16 + 6, 1, [MINT, '#fff'], { g: -50, speed: 15, world: 1 }); } });
  if (F.id === 'summit') { const a = 7 * 16 - cx, b = 3 * 16 - cy, on = F.lit ?? (flag('boss') ? 1 : 0); add(64, () => { g.drawImage(TILE.beacon, a, b); if (on) { const s = on * 2.6; g.drawImage(fl(0), a + 16 - 8 * s | 0, b + 14 - 12 * s | 0, 16 * s | 0, 12 * s | 0); if (Math.random() < .4) burst(128, 56, 1, ['#ffe27a', '#ff9a3c'], { g: -60, speed: 30, world: 1, life: 2 }); } if (!flag('boss')) { const im = ART.monS.lampeater, w = im.width * (1 + Math.sin(G.t * 4) * .05); g.drawImage(im, a + 16 - w / 2 | 0, b - 22 + Math.sin(G.t * 2) * 2 | 0, w | 0, im.height); } }); if (on) lights.push([a + 16, b + 10, 200 * on]); }
  const guy = (a, x, y, d, mv, ph) => { const im = a[d][mv ? 1 + ((G.t * 8 + ph | 0) % 2) : 0]; g.globalAlpha = .28; rect(g, INK, x + 2, y + 12, 12, 4); g.globalAlpha = 1; g.drawImage(im, x, y - 5 - (mv && (G.t * 8 + ph | 0) % 2 ? 1 : 0)); };
  S.party.slice().reverse().forEach((h, r) => { const i = 3 - r, t = F.trail[i], p = F.trail[i + 1], q = F.mv ? k : 1, x = lerp(p[0], t[0], q) * 16, y = lerp(p[1], t[1], q) * 16, w = F.mv && (p[0] !== t[0] || p[1] !== t[1]); if (i && t[0] === F.px && t[1] === F.py && !F.mv) return; add(y + (3 - i) * .1, () => { guy(ART.hero[h.cls], Math.round(x - cx), Math.round(y - cy), i ? t[2] : F.dir, w, i); if (F.id === 'world' && at(t[0], t[1]) === 'f') { const X2 = Math.round(x - cx), Y2 = Math.round(y - cy); g.globalAlpha = .85; rect(g, '#2c7a4c', X2 + 1, Y2 + 10, 14, 6); rect(g, '#46985a', X2 + 2, Y2 + 9, 4, 2); rect(g, '#46985a', X2 + 9, Y2 + 9, 4, 2); g.globalAlpha = 1; } }); });
  for (const n of F.npcs) add(n.y * 16, () => guy(ART.npc[n.k], n.x * 16 - cx, n.y * 16 - cy, n.dir, 0, 0));
  for (const f of F.foes) add(f.oy * 16, () => { const im = ART.monS[f.l[0]], x = f.ox * 16 + 8 - cx, y = f.oy * 16 + 15 - cy, b = f.l[0] === 'bat' ? -6 + Math.sin(G.t * 8 + f.i) * 2 : 0, q = Math.abs(Math.sin(G.t * (f.al ? 9 : 4) + f.i)), h = im.height * (1 - q * .1), w = im.width * (1 + q * .06), flip = f.dir === 'right'; g.globalAlpha = .28; rect(g, INK, x - 6 | 0, y - 2 | 0, 12, 3); g.globalAlpha = f.cool ? .5 : 1; g.save(); g.translate(Math.round(x), Math.round(y - h + b)); if (flip) g.scale(-1, 1); g.drawImage(im, Math.round(-w / 2), 0, Math.round(w), Math.round(h)); g.restore(); g.globalAlpha = 1; if (f.em > 0) { const e = y - h - 12 - Math.sin(Math.min(1, (.6 - f.em) * 6) * 1.57) * 4 | 0; rect(g, INK, x - 3 | 0, e - 1, 6, 12); rect(g, CORAL, x - 2 | 0, e, 4, 6); rect(g, CORAL, x - 2 | 0, e + 7, 4, 3); } });
  ds.sort((a, b) => a[0] - b[0]).forEach(d => d[1]()); drawParts(g, cx, cy);
  const day = flag('boss'), amb = m.dark ? .9 : m.sky ? .35 * (1 - (F.lit ?? (day ? 1 : 0))) : m.inside ? .5 : day ? 0 : .34;
  if (amb > .01) { lg.globalCompositeOperation = 'source-over'; lg.clearRect(0, 0, VW, VH); lg.globalAlpha = amb; lg.fillStyle = m.inside ? '#0e0820' : '#2c1c5c'; lg.fillRect(0, 0, VW, VH); lg.globalCompositeOperation = 'destination-out'; if (m.inside) lights.push([X - cx + 8, Y - cy + 6, m.dark ? 52 : 44]); lg.globalAlpha = m.inside ? .4 : .2; lg.fillStyle = '#000'; for (const [x, y, r] of lights) for (const s of [1, .78, .55]) { const R2 = r * s + Math.sin(G.t * 6 + x) * 1.2; for (let j = -R2; j < R2; j += 2) { const w = Math.round(Math.sqrt(Math.max(0, R2 * R2 - j * j)) / 2) * 2; lg.fillRect(Math.round(x - w), Math.round(y + j), w * 2, 2); } } lg.globalAlpha = 1; g.drawImage(lit, 0, 0); g.globalCompositeOperation = 'lighter'; g.globalAlpha = m.inside ? .07 : .2; g.fillStyle = '#ff9a3c'; for (const [x, y, r] of lights) for (let j = -r * .6; j < r * .6; j += 2) { const w = Math.round(Math.sqrt(Math.max(0, r * r * .36 - j * j)) / 2) * 2; g.fillRect(Math.round(x - w), Math.round(y + j), w * 2, 2); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
}

/* ---------- main loop ---------- */
const view = document.getElementById('view'), out = view.getContext('2d'), [buf, bg2] = mk(VW, VH); out.imageSmoothingEnabled = false;
let lastT = 0;
function frame(t) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (t - lastT) / 1000 || 0); lastT = t;
  const fast = G.mode === 'battle' && B && B.acting && (Input.held.a || Input.held.b) ? 2.5 : 1;
  for (let i = 0; i < G.turbo; i++) { step(dt * fast); if (G.mode === 'field') updateField(dt); }
  const g = bg2; if (G.mode === 'title') drawTitle(g); else if (G.mode === 'field') drawField(g, dt); else if (G.mode === 'battle' && B) { drawBattle(g, dt * fast * G.turbo); }
  out.fillStyle = INK; out.fillRect(0, 0, VW, VH); const q = G.trauma ** 2 * 9; out.drawImage(buf, Math.round(Math.sin(G.t * 61) * q), Math.round(Math.sin(G.t * 83) * q * .8));
  if (G.mode === 'battle' && B) drawBattleUI(out); for (const u of [...G.ui]) u.draw(out);
  if (G.flash > .01) { out.globalAlpha = Math.min(.85, G.flash); out.fillStyle = G.flashC; out.fillRect(0, 0, VW, VH); out.globalAlpha = 1; } drawWipe(out);
}
// touch and mouse
view.addEventListener('pointerdown', e => { const r = view.getBoundingClientRect(); tapAt((e.clientX - r.left) / r.width * VW, (e.clientY - r.top) / r.height * VH); });
const pad = document.getElementById('pad'); let padDir = null;
const padAt = e => { const r = pad.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; if (Math.hypot(x, y) < r.width * .1) return padDir; return Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : y < 0 ? 'up' : 'down'; };
const setPad = d => { if (d === padDir) return; if (padDir) hold(padDir, false); padDir = d; pad.dataset.d = d || ''; if (d) { hold(d, true); press(d); } };
pad.addEventListener('pointerdown', e => { e.preventDefault(); pad.setPointerCapture(e.pointerId); setPad(padAt(e)); }); pad.addEventListener('pointermove', e => { if (padDir) setPad(padAt(e)); }); for (const n of ['pointerup', 'pointercancel']) pad.addEventListener(n, () => setPad(null));
for (const [id, k] of [['btnA', 'a'], ['btnB', 'b']]) { const b = document.getElementById(id); b.addEventListener('pointerdown', e => { e.preventDefault(); b.classList.add('on'); hold(k, true); press(k); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => { b.classList.remove('on'); hold(k, false); }); b.addEventListener('contextmenu', e => e.preventDefault()); }

async function start(data) {
  buildArt(); requestAnimationFrame(frame); const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => G.state ? { s: loadSave() || G.state } : {});
  if (data && data.s && data.s.party) { G.state = data.s; setMap(data.s.map, data.s.x, data.s.y, data.s.dir); toast('Picked up where you left off', 2200); } else await title();
}
const hotApi = window.claude && window.claude.hot; if (hotApi && hotApi.ready) hotApi.ready(d => start(d)); else start(hotApi && hotApi.data);
