/* Rules of the night. The rising water is the only resource: cameras and the closed door both slow the pumps. */
{
const $ = q => document.querySelector(q), W = World, INFO = MAP_INFO, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), rnd = (a, b) => a + Math.random() * (b - a), play = Sound.play;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('lowtide.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('lowtide.' + k, JSON.stringify(v)); } catch { } } };
const NAMES = { pinch: 'Pinch', dottie: 'Dottie', fathom: 'Old Fathom', inkwell: 'Maestro Inkwell' };
const NIGHTS = {
  1: { len: 120, on: { pinch: 1 }, rate: 1, title: 'Night 1', text: ['New keeper: the sea comes up through the floor at night and the pumps push it back. They are weak. Raise the cameras or shut the door and they get weaker.', 'Pinch walks. Nobody winds him up. Find him on the cameras, and when he is in your doorway, drop the door until he gives up. Odile'], keys: [['Space', 'raise or lower the cameras'], ['1 to 9', 'switch camera, or click the map'], ['A', 'drop or lift the door'], ['Mouse', 'look around the office']] },
  2: { len: 140, on: { pinch: 1.25, fathom: 1.15 }, rate: 1.06, title: 'Night 2', text: ['The diving suit is off its stand. I have looked inside it and there is only water.', 'Fathom was keeper here before me. He still has his key, so the door means nothing to him. He hates the camera strobe. Find him and flash him before he gets to the west passage. Odile'], keys: [['F', 'fire the strobe while you are watching a camera'], ['Tip', 'he starts in the dry dock, camera 7']] },
  3: { len: 160, on: { pinch: 1.45, fathom: 1.1, dottie: 1.3 }, rate: 1.03, title: 'Night 3', text: ['Dottie does not use doors. She drops into the touch pool and swims round to your window.', 'If you hear tapping, turn the lamp off and sit still in the dark. She only wants what is lit. Odile'], keys: [['F', 'office lamp on or off, with the cameras down'], ['Tip', 'the light on her stalk shows when she is still there']] },
  4: { len: 180, on: { pinch: 1.6, fathom: 1.25, dottie: 1.4, inkwell: 1.4 }, rate: .99, title: 'Night 4', text: ['The Maestro has worked out the pipes. When the grate above you rattles he is already halfway in. Hold the steam valve open until he lets go.', 'I counted the coats in your office tonight. I only ever hung up one. Odile'], keys: [['E', 'hold to blast steam through the ceiling pipe'], ['Tip', 'he comes through the pump room, camera 8']] },
  5: { len: Infinity, on: { pinch: 1.1, fathom: .9, dottie: .9, inkwell: .9 }, rate: 1, title: 'Endless tide', text: ['No low tide tonight. They all know where you are, and they get quicker every minute.'], keys: [['Goal', 'last as long as you can']] } };
const OUTRO = ['', 'The water slides back under the door. On camera 2, Pinch is on his pedestal, still dripping.', 'Fathom is on his stand by sunrise. There is a wet boot print beside your chair, facing you.', 'The window has nine fingerprints on it. All of them are on your side.', 'The tide goes out and does not come back. The show is over. On the keepers’ board, somebody has filled in the last frame, and it is a very good likeness.'];
const DEATHS = { pinch: ['Pinched', 'He was standing in the doorway. Drop the door when you hear pounding feet, and keep it down until he leaves.'], fathom: ['Relieved of duty', 'Old Fathom has a key, so the door cannot stop him. Strobe him on camera before he crosses the west passage.'], dottie: ['Lights out', 'She came for the lamp. When she taps on the window, switch it off and wait in the dark.'], inkwell: ['Final movement', 'He came down the pipe. When the grate rattles, hold the steam valve until he lets go.'], drown: ['High tide', 'The water reached the ceiling. Lower the cameras and lift the door whenever you can, so the pumps catch up.'] };
const BIO = { pinch: ['The crooner of the Tidepool Revue. One claw for the microphone, one for the crowd. Comes to your door.', 'c2'], dottie: ['Leading lady. Lost an eye in 1961 and never missed a show. Comes to your window for the light.', 'c2'], fathom: ['Not built for the Revue. The suit belonged to a keeper. Comes straight through, because he has a key.', 'c7'], inkwell: ['Conductor, eight encores a night. Learned the plumbing by touch. Comes down your ceiling pipe.', 'c2'] };

const S = window.State = { view: 'c2', mode: 'load', title: true, cast: {}, water: .06, flip: 0, up: false, cam: 'c2', yaw: 0, pitch: 0, lamp: true, door: false, shake: 0, stat: .1, dread: 0, flash: 0, dark: 0, dawn: 0, crack: 0, strobe: 0, spin: 0, show: 'pinch', showAnim: 'idle', gentle: store.get('gentle', false), pound: 0 };
let unlocked = store.get('night', 1), best = store.get('best', 0), night = 1, time = 0, aim = [0, 0], strobeCd = 0, capT = 0, spook = 20, dripT = 1, stepT = 0, paused = false, hint = {};
const cap = (s, d = 3.6) => { const c = $('#cap'); c.textContent = s; c.classList.add('on'); capT = d; };
const show = id => { for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id; };

/* ---------- menus ---------- */
function menu() {
  S.mode = 'title'; S.title = true; S.view = 'c2'; S.up = false; S.flip = 0; S.dark = 0; S.dawn = 0; S.water = .06; S.jump = null; S.crack = 0; S.dread = .15; S.blackout = null; document.body.classList.remove('up'); $('#hud').hidden = $('#feed').hidden = true; for (const n in NAMES) S.cast[n] = { on: true, at: n === 'fathom' ? 'c7' : 'c2' }; show('title'); Sound.quiet();
  const items = [[unlocked > 1 ? 'Continue' : 'Start the first night', unlocked > 4 ? 'Night 4' : `Night ${unlocked}`, () => brief(Math.min(4, unlocked))]]; if (unlocked > 1) items.push(['New game', '', () => brief(1)]);
  items.push(['Endless tide', unlocked > 4 ? (best ? `Best ${fmt(best)}` : 'New') : 'Finish night 4', unlocked > 4 ? () => brief(5) : null], ['Meet the performers', '', gallery]);
  $('#menu').replaceChildren(...items.map(([a, b, f]) => { const e = document.createElement('button'), s = document.createElement('small'); e.textContent = a; s.textContent = b; e.append(s); e.disabled = !f; e.onclick = () => { Sound.start(); play('click'); f?.(); }; return e; }));
}
function brief(n) { night = n; const N = NIGHTS[n], a = $('#note'); a.querySelector('h2').textContent = N.title; a.querySelector('div').replaceChildren(...N.text.map(t => Object.assign(document.createElement('p'), { textContent: t }))); a.querySelector('ul').replaceChildren(...N.keys.map(([k, t]) => { const l = document.createElement('li'); l.append(Object.assign(document.createElement('kbd'), { textContent: k }), t); return l; })); show('note'); S.mode = 'note'; a.querySelector('.go').focus(); }
function gallery() { S.mode = 'cast'; S.view = 'cast'; S.title = false; S.spin = 0; show('cast'); const mk = (box, list, cur, f) => $(box).replaceChildren(...list.map(([id, t]) => { const b = document.createElement('button'); b.textContent = t; b.className = id === cur ? 'on' : ''; b.onclick = () => { f(id); gallery(); }; return b; }));
  mk('#castWho', Object.entries(NAMES), S.show, id => { S.show = id; S.showAnim = 'idle'; play('click'); }); mk('#castAnim', [['idle', 'Idle'], ['walk', 'Walk'], ['lean', 'Stalk'], ['scare', 'Scare']], S.showAnim, id => { S.showAnim = id; if (id === 'scare') play('scare', S.show); }); $('#cast h2').textContent = NAMES[S.show]; $('#cast p').textContent = BIO[S.show][0] + ' Drag to turn.'; }

/* ---------- a night ---------- */
const ROUTES = { pinch: () => ['c2', 'c1', 'c4', ...(Math.random() < .4 ? ['c9', 'c6'] : []), 'c9', 'door'], fathom: () => ['c7', 'c8', 'c9', 'enter'], dottie: () => ['c2', 'c1', 'c3', 'window'], inkwell: () => ['c2', 'c5', 'c8', 'pipe'] };
const PACE = { pinch: [6.5, 11], fathom: [10, 15], dottie: [9, 14], inkwell: [9, 14] };
function begin() {
  const N = NIGHTS[night]; Object.assign(S, { mode: 'play', title: false, view: 'office', up: false, flip: 0, door: false, lamp: true, water: .1, dark: 1, dawn: 0, crack: 0, jump: null, steam: false, steamK: 0, dread: 0, flash: 0, strobe: 0, stat: 0, blackout: null, cam: 'c2', pound: 0 }); time = 0; strobeCd = 0; spook = rnd(14, 22); hint = {}; paused = false;
  for (const n in NAMES) { const a = S.cast[n] = { n, on: !!N.on[n] || n !== 'fathom', ai: N.on[n] || 0, i: 0, at: n === 'fathom' ? 'c7' : 'c2', in: 0, t: 0, walk: 0 }; if (n === 'fathom') a.on = true; if (a.ai) { a.route = ROUTES[n](); a.t = rnd(...PACE[n]) + ({ pinch: 3, fathom: 6, dottie: 12, inkwell: 20 })[n] * (night === 5 ? .5 : 1); } }
  show(null); $('#hud').hidden = false; $('#feed').hidden = true; document.body.classList.remove('up'); $('#hNight').textContent = N.title; $('#bSteam').hidden = night < 4; $('#bLamp').hidden = night < 3; $('#bStrobe').hidden = night < 2; Sound.level('room', .5); refresh(); cap(night === 1 ? 'Press Space to raise the cameras.' : 'The show has started.', 5);
}
const setback = (a, i, t) => { a.i = i; a.at = a.route[i]; a.in = 0; a.lit = 0; a.t = t; };
const speed = () => 1 + (night === 5 ? time / 150 : time / NIGHTS[night].len * .45);
const panOf = x => clamp((x - S.yaw) * .9, -1, 1);
function advance(a) {
  const from = a.at; a.i++; const to = a.route[a.i]; a.stare = Math.random() < .5;
  if (S.up && (from === S.cam || to === S.cam)) { S.blackout = S.cam; S.stat = 1; a.walk = 0; setTimeout(() => S.blackout = null, 900); play('cam'); }
  a.at = to; a.t = rnd(...PACE[a.n]) / a.ai / speed(); const far = { c1: .12, c4: .3, c6: .3, c9: .65, c8: .25, c3: .15, c5: .15 }[to] || 0;
  if (a.n === 'pinch' && far) play('steps', panOf(-1.3), far); if (a.n === 'fathom') play('steps', panOf(-1.3), far * .8);
  if (to === 'c3') { play('splash', 0, .25); }
  if (to === 'door') { a.t = clamp(4.6 / speed() ** .5, 2.8, 5); a.pounds = 0; play('steps', panOf(-1.3), .9); cap('Heavy steps, right outside the door.'); }
  if (to === 'window') { a.t = 6.5; a.dark = 0; a.in = 0; play('splash', panOf(0), .5); play('groan', panOf(0)); cap('Something is swimming up to the window.'); }
  if (to === 'pipe') { a.in = 0; play('pipe', panOf(0)); cap('The grate above you is rattling.'); }
  if (to === 'enter') scare('fathom');
}
function think(a, dt) {
  if (!a.ai) return; a.walk = Math.max(0, a.walk - dt);
  if (a.at === 'door') {
    a.t -= dt;
    if (S.door) { a.shut = (a.shut || 0) + dt; a.pt = (a.pt ?? .5) - dt; if (a.pt < 0) { a.pt = rnd(.7, 1.4); S.pound = .25; S.shake = Math.max(S.shake, .25); play('pound', panOf(-1.3)); } if (a.shut > 5.2) { a.shut = 0; a.route = ROUTES.pinch(); setback(a, 1, rnd(7, 11) / speed()); play('steps', panOf(-1.3), .4); cap('The steps move away.'); } }
    else if (a.t <= 0) scare('pinch'); return;
  }
  if (a.at === 'window') {
    a.in += dt / 2.6; if (a.in < 1) return; a.tp = (a.tp ?? .2) - dt; if (a.tp < 0) { a.tp = rnd(2, 3.2); play('tap', panOf(0)); }
    if (S.lamp) { a.lit = (a.lit || 0) + dt; S.crack = Math.max(S.crack, clamp(a.lit / 6.5)); if (a.lit > 6.5) { play('crack'); scare('dottie'); } } else { a.dark += dt; if (a.dark > 4.2) { a.dark = 0; a.route = ROUTES.dottie(); setback(a, 1, rnd(12, 18) / speed()); play('splash', panOf(0), .3); cap('The orange light sinks away.'); } } return;
  }
  if (a.at === 'pipe') { a.in += (S.steam ? -dt * .75 : dt / (11 / Math.sqrt(speed()))); a.pt = (a.pt ?? 2) - dt; if (a.pt < 0) { a.pt = rnd(1.6, 2.6); play('pipe', panOf(0)); } if (a.in >= 1) scare('inkwell'); else if (a.in < -.12) { a.route = ROUTES.inkwell(); setback(a, 1, rnd(12, 18) / speed()); cap('The pipe goes quiet.'); } a.inn = 0; return; }
  if (a.stun > 0) { a.stun -= dt; return; } a.t -= dt; if (a.n === 'fathom' && a.at === 'c9' && !a.warn && a.t < 5) { a.warn = 1; play('steps', panOf(-1.3), .7); cap('A key scrapes in the lock. Fathom is in the west passage.'); } if (a.t <= 0) { a.warn = 0; advance(a); }
}
function scare(who) { if (S.jump) return; S.jump = { who, t: 0 }; S.view = 'office'; S.up = false; S.flip = 0; S.pitch = 0; document.body.classList.remove('up'); $('#feed').hidden = true; $('#hud').hidden = true; S.shake = 1.4; S.flash = .5; S.dread = 1; Sound.quiet(); play('scare', who); S.mode = 'jump'; }
function over(why) { S.mode = 'over'; S.jump = null; S.dark = 1; Sound.quiet(); $('#hud').hidden = $('#feed').hidden = true; if (night === 5 && time > best) store.set('best', best = Math.floor(time)); const e = $('#end'); e.className = 'screen dead'; show('end'); e.querySelector('h2').textContent = DEATHS[why][0]; e.querySelector('p').textContent = (night === 5 ? `You lasted ${fmt(time)}. ` : '') + DEATHS[why][1]; buttons(['Try again', begin], ['Menu', menu]); }
function win() { S.mode = 'win'; Sound.quiet(); play('dawn'); S.up = false; $('#feed').hidden = $('#hud').hidden = true; document.body.classList.remove('up'); S.view = 'office'; S.flip = 0; S.lamp = true; S.door = false; for (const n in S.cast) S.cast[n].at = 'gone'; unlocked = Math.max(unlocked, night + 1); store.set('night', unlocked);
  setTimeout(() => { if (S.mode !== 'win') return; const e = $('#end'); e.className = 'screen'; show('end'); e.querySelector('h2').textContent = night === 4 ? 'The tide is out' : 'Low tide'; e.querySelector('p').textContent = OUTRO[night]; buttons(...(night < 4 ? [[`Go to night ${night + 1}`, () => brief(night + 1)]] : [['Endless tide', () => brief(5)]]), ['Menu', menu]); }, 3000); }
function buttons(...l) { $('#end .row').replaceChildren(...l.map(([t, f]) => Object.assign(document.createElement('button'), { textContent: t, onclick: () => { play('click'); f(); } }))); $('#end .row button').focus(); }
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/* ---------- controls ---------- */
function flip() { if (S.mode !== 'play' || paused) return; S.up = !S.up; play(S.up ? 'flipUp' : 'flipDown'); if (S.up) { S.steam = false; } else { S.view = 'office'; S.flip = 1; $('#feed').hidden = true; document.body.classList.remove('up'); Sound.level('feed', 0); } refresh(); }
function toCam(id) { if (S.mode !== 'play' || !INFO.rooms[id]) return; if (S.view !== 'office') { S.stat = .9; play('cam'); S.view = id; } S.cam = id; refresh(); }
function door() { if (S.mode !== 'play' || paused || S.up) return; S.door = !S.door; play(S.door ? 'slam' : 'lift', panOf(-1.3)); refresh(); }
function lamp() { if (S.mode !== 'play' || paused || S.up || night < 3) return; S.lamp = !S.lamp; play('click'); refresh(); }
function strobe() { if (S.mode !== 'play' || paused || S.view === 'office' || strobeCd > 0 || night < 2) return; strobeCd = 3.2; S.strobe = 1; S.strobeRoom = S.cam; S.water += .012; play('strobe'); const f = S.cast.fathom; if (f.ai && f.at === S.cam && f.at !== 'c7') { S.stat = 1; setback(f, Math.max(0, f.i - 2), rnd(7, 10) / speed()); f.stun = 5; f.warn = 0; cap('Fathom flinches and stumbles back.'); } else if (f.ai && f.at === S.cam) { f.t = Math.max(f.t, 8); cap('He stays on his stand. For now.'); } else for (const n of ['pinch', 'dottie', 'inkwell']) if (S.cast[n].at === S.cam) { S.cast[n].stare = true; cap(`${NAMES[n]} does not mind the light.`); break; } refresh(); }
const steam = v => { if (S.mode === 'play' && !paused && !S.up && night >= 4) { if (v !== S.steam) Sound.level('steam', v ? .3 : 0); S.steam = v; refresh(); } };
function refresh() { const l = (id, t, on) => { const b = $(id); b.querySelector('span').textContent = t; b.classList.toggle('on', !!on); }; l('#bDoor', S.door ? 'Lift door' : 'Drop door', S.door); l('#bLamp', S.lamp ? 'Lamp off' : 'Lamp on', !S.lamp); l('#bSteam', 'Hold for steam', S.steam); l('#bCam', S.up ? 'Lower cameras' : 'Raise cameras'); $('#fName b').textContent = INFO.rooms[S.cam].name; $('#fName span').textContent = `Camera ${S.cam[1]}`; document.querySelectorAll('#pins button').forEach(b => b.classList.toggle('on', b.dataset.id === S.cam)); }
function pause(v) { if (S.mode !== 'play') return; paused = v; show(v ? 'pause' : null); if (v) Sound.quiet(); else { Sound.level('room', .5); if (S.view !== 'office') Sound.level('feed', .16); } }
addEventListener('keydown', e => { if (e.repeat) { if (e.code === 'Space') e.preventDefault(); return; } const k = e.code; if (k === 'Escape' || k === 'KeyP') { pause(!paused); return; } if (S.mode !== 'play' || paused) return; if (k === 'Space') { e.preventDefault(); document.activeElement?.blur(); flip(); } else if (k === 'KeyA') door(); else if (k === 'KeyF') S.up ? strobe() : lamp(); else if (k === 'KeyE') steam(true); else if (/^(Digit|Numpad)[1-9]$/.test(k)) toCam('c' + k.slice(-1)); });
addEventListener('keyup', e => { if (e.code === 'KeyE') steam(false); }); addEventListener('blur', () => { steam(false); pause(true); });
addEventListener('pointermove', e => { const x = e.clientX / innerWidth * 2 - 1, y = e.clientY / innerHeight * 2 - 1; aim = [Math.sign(x) * Math.abs(x) ** 1.35, y]; if (S.mode === 'cast' && e.buttons) S.spin += e.movementX * .01; });
$('#bDoor').onclick = door; $('#bLamp').onclick = lamp; $('#bCam').onclick = flip; $('#bStrobe').onclick = strobe; $('#bSteam').onpointerdown = () => steam(true); addEventListener('pointerup', () => steam(false));
$('#pGo').onclick = () => pause(false); $('#pQuit').onclick = () => { paused = false; menu(); }; $('#note .go').onclick = () => { Sound.start(); play('click'); begin(); }; $('#castBack').onclick = () => { play('click'); menu(); };
$('#vol').value = store.get('vol', .8); Sound.volume(+$('#vol').value); $('#vol').oninput = e => { Sound.volume(+e.target.value); store.set('vol', +e.target.value); }; $('#gentle').checked = S.gentle; $('#gentle').onchange = e => { S.gentle = e.target.checked; store.set('gentle', S.gentle); };
// pins sit on the Blender floor plan render: 39 m across, centred on (-11.5, 5.8)
const pin = (x, y) => `left:${((x + 11.5) / 39 + .5) * 100}%;top:${(.5 - (y - 5.8) / 39) * 100}%`;
$('#pins').innerHTML = Object.values(INFO.plan).map(b => `<i style="${pin(b[0], b[3])};width:${(b[1] - b[0]) / .39}%;height:${(b[3] - b[2]) / .39}%"></i>`).join('') + Object.entries(INFO.plan).map(([id, b]) => { const s = pin((b[0] + b[1]) / 2, (b[2] + b[3]) / 2); return id === 'office' ? `<span style="${s}">You</span>` : `<button data-id="${id}" style="${s}" title="${INFO.rooms[id].name}">${id[1]}</button>`; }).join(''); $('#pins').onclick = e => e.target.dataset.id && toCam(e.target.dataset.id);

/* ---------- loop ---------- */
function step(dt) {
  if (S.mode === 'play' && !paused) {
    time += dt; const N = NIGHTS[night]; S.dark = Math.max(0, S.dark - dt * 1.2); strobeCd -= dt;
    // the flip: monitor rises for a third of a second, then the feed takes over
    if (S.up && S.view === 'office') { S.flip = Math.min(1, S.flip + dt / .34); if (S.flip >= 1) { S.view = S.cam; S.stat = 1; $('#feed').hidden = false; document.body.classList.add('up'); Sound.level('feed', .16); refresh(); } } else if (!S.up) S.flip = Math.max(0, S.flip - dt / .28);
    const up = S.view !== 'office', rate = (.0052 + (up ? .0125 : 0) + (S.door ? .021 : 0)) * N.rate * (night === 5 ? speed() ** .4 : 1) - (up || S.door ? 0 : .0122); S.water = clamp(S.water + rate * dt, .02, 1.02); if (S.water >= 1) { play('drown'); S.mode = 'drown'; S.up = false; S.view = 'office'; $('#feed').hidden = $('#hud').hidden = true; document.body.classList.remove('up'); S.t0 = 0; Sound.quiet(); return; }
    $('#gFill').style.height = S.water * 100 + '%'; $('#gRate').textContent = rate > .015 ? 'Rising fast' : rate > 0 ? 'Rising' : 'Pumping out'; $('#gauge').classList.toggle('bad', S.water > .7); $('#hTime').textContent = night === 5 ? `Survived ${fmt(time)}` : `Low tide in ${fmt(Math.max(0, N.len - time))}`; $('#bStrobe').disabled = strobeCd > 0; $('#bStrobe span').textContent = strobeCd > 0 ? 'Charging' : 'Fire strobe'; $('#noSig').hidden = S.blackout !== S.cam;
    if (S.water > .6 && !hint.w) { hint.w = 1; cap('The water is at your ribs. Cameras down, door up, let the pumps work.', 5); }
    for (const n in NAMES) { think(S.cast[n], dt); if (S.mode !== 'play') return; }
    const near = (S.cast.pinch.at === 'door' ? .8 : 0) + (S.cast.dottie.at === 'window' ? .6 : 0) + (S.cast.inkwell.at === 'pipe' ? .3 + S.cast.inkwell.in * .6 : 0) + (S.cast.fathom.ai && S.cast.fathom.at === 'c9' ? .5 : 0) + clamp((S.water - .6) * 2); S.dread = clamp(near); Sound.level('dread', S.dread * .28); Sound.level('water', .03 + S.water * .16); Sound.level('hum', S.cast.dottie.at === 'window' ? .1 : 0);
    // the building talks to itself
    if ((dripT -= dt) < 0) { dripT = rnd(.6, 3.5); play('drip', rnd(-1, 1)); } if ((spook -= dt) < 0) { spook = rnd(16, 32); const e = Math.floor(rnd(0, 6)); if (e === 0) { play('box'); cap('Faintly, the Revue music starts and stops.'); } else if (e === 1) { play('ring'); cap('The phone is ringing. It is not plugged in.'); } else if (e === 2) play('groan', rnd(-1, 1)); else if (e === 3) play('pound', rnd(.4, 1)); else if (e === 4) { play('steps', rnd(.3, 1), .16); } else { play('pipe', rnd(-1, 1)); } }
    if (time >= N.len) win();
  } else if (S.mode === 'jump') { S.jump.t += dt; S.shake = Math.max(S.shake, S.jump.t < 1.2 ? .9 : 0); S.flash = Math.max(0, S.flash - dt * 4); if (S.jump.t > 1.45) over(S.jump.who); return void tail(dt); }
  else if (S.mode === 'drown') { S.t0 += dt; S.water = Math.min(1.25, S.water + dt * .12); S.lamp = S.t0 < .8; S.dark = clamp((S.t0 - 1.6) / 1.6); if (S.t0 > 3.3) over('drown'); }
  else if (S.mode === 'win') { S.water = Math.max(.02, S.water - dt * .35); S.dawn = Math.min(1, S.dawn + dt * .35); S.dread = 0; }
  else if (S.mode === 'title') { if (Math.random() < dt * .25) S.stat = .8; for (const n in S.cast) S.cast[n].stare = Math.sin(performance.now() / 5000 + n.length) > .55; }
  tail(dt);
}
function tail(dt) { if (S.jump == null && S.mode !== 'jump') { const g = S.mode === 'drown' ? [0, -.8] : aim; S.yaw += (g[0] * 1.32 - S.yaw) * (1 - Math.exp(-dt * 7)); S.pitch += (clamp(-g[1] * .55, -.32, .62) - S.pitch) * (1 - Math.exp(-dt * 7)); } S.shake = Math.max(0, S.shake - dt * 1.8); S.stat = Math.max(S.view === 'office' ? 0 : S.blackout === S.cam ? 1 : .055, S.stat - dt * 2.6); S.strobe = Math.max(0, S.strobe - dt * 3.4); S.flash = Math.max(0, S.flash - dt * 3); S.pound = Math.max(0, S.pound - dt); S.steamK = clamp((S.steamK || 0) + (S.steam ? dt : -dt * 2)); $('#bSteam i').style.width = S.steamK * 100 + '%'; if (capT > 0 && (capT -= dt) <= 0) $('#cap').classList.remove('on'); }
let last = 0, slow = 0, fc = 0;
function frame(ms) { requestAnimationFrame(frame); const raw = (ms - last) / 1000; last = ms; if (paused) return; const dt = Math.min(.05, raw); step(dt); W.update(S, dt, ms / 1000);
  // drop the resolution if the computer cannot keep up
  fc++; if (raw > .028) slow++; if (fc === 120) { if (slow > 70 && W.scale > .55) { W.scale -= .15; W.resize(); } fc = slow = 0; } }
window.Game = { begin, brief, scare, over, menu, step, S, set night(n) { night = n; }, set time(t) { time = t; }, get time() { return time; }, advance };
W.load($('#gl'), k => { const p = Math.round(k * 100); $('#loadBar').style.width = p + '%'; $('#loadTxt').textContent = `Filling the tanks, ${p}%`; }).then(() => { menu(); $('#load').classList.add('off'); requestAnimationFrame(frame); }).catch(e => { $('#loadTxt').textContent = 'This game needs WebGL 2. Try another browser, or turn on hardware acceleration.'; console.error(e); });
}
