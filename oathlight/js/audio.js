// audio.js - plays the orchestral score and makes the sound effects.
'use strict';
const Sound = (() => {
  let inside = false, ac, master, musicBus, sfxBus, noise, songName = '';
  // the score lives in ../music (made by tools/compose.py). Each file: intro, then a section that loops between these two times.
  const LOOP = {
    oath: [2, 100.823537], promise: [2, 98.000000], dawn: [2, 103.052630], town: [2, 66.285714], world: [2, 68.206893], tower: [2, 70.571429],
    battle: [2, 62.759501], boss: [2, 66.000000], kept: [2, 55.333333], win: [6.0678, 38.610159], hollow: [2, 40.400000], hearth: [2, 103.052630],
    maud: [2, 70.571429], vow: [2, 130.000000], empty: [2, 117.862063], letters: [2, 107.000000], lantern: [2, 92.810816], lullaby: [2, 67.454535],
    climb: [2, 95.333333], vigil: [2, 78.800000], road: [2, 93.428571], fallen: [2, 73.111111], bell: [2, 118.363628], light: [2, 122.000000] };
  const bufs = new Map(); let now = null, low, ear, want = 0;
  const RESUME = new Set(['town', 'world', 'road', 'tower', 'climb', 'vigil']), spot = {}; // map music picks up where it left off after a shop or a fight
  function mark(s) { if (!s || !s.src || !RESUME.has(s.n)) return; const [a, b] = LOOP[s.n]; let p = s.off + ac.currentTime - s.t0; if (p > b) p = a + (p - a) % (b - a); spot[s.n] = [p, Date.now()]; }
  async function load(n) {
    if (bufs.has(n)) { const p = bufs.get(n); bufs.delete(n); bufs.set(n, p); return p; }
    const p = fetch('music/' + n + '.mp3').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(d => ac.decodeAudioData(d)).catch(() => null); bufs.set(n, p); while (bufs.size > 4) bufs.delete(bufs.keys().next().value); return p;
  }
  const VOL = .9;
  function fadeOut(s, t) { if (!s) return; if (s.el) { const e = s.el; let v = e.volume; const id = setInterval(() => { v -= .06; if (v <= 0) { e.pause(); clearInterval(id); } else e.volume = v; }, t * 60); return; } s.g.gain.cancelScheduledValues(ac.currentTime); s.g.gain.setTargetAtTime(0, ac.currentTime, t / 3); s.src.stop(ac.currentTime + t * 2); }
  async function play(n, fade) {
    const id = ++want, old = now; now = null; mark(old); fadeOut(old, fade); if (!n) return; const buf = await load(n); if (id !== want) return; const [a, b] = LOOP[n];
    if (buf) { const src = ac.createBufferSource(), g = ac.createGain(); src.buffer = buf; src.loop = true; src.loopStart = a; src.loopEnd = b; g.gain.setValueAtTime(0, ac.currentTime); g.gain.linearRampToValueAtTime(VOL, ac.currentTime + (old ? Math.min(fade, .8) : .05)); src.connect(g).connect(low); const q = RESUME.has(n) && spot[n], off = q && Date.now() - q[1] < 240000 ? q[0] : 0; src.start(0, off); now = { src, g, n, off, t0: ac.currentTime }; }
    else { const el = new Audio('music/' + n + '.mp3'); el.volume = api.on ? .7 : 0; el.ontimeupdate = () => { if (el.currentTime >= b) el.currentTime -= b - a; }; el.play().catch(() => { }); now = { el }; } // opened straight from disk, fetch is not allowed
  }
  function tone(type, f, t, d, v, bus, slide) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.setValueAtTime(v, t + d * .5); g.gain.linearRampToValueAtTime(0, t + d); o.connect(g).connect(bus); o.start(t); o.stop(t + d + .02);
  }
  function hiss(t, d, v, bus, fr = 6000, type = 'highpass') { const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(); s.buffer = noise; f.type = type; f.frequency.value = fr; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(f).connect(g).connect(bus); s.start(t, Math.random()); s.stop(t + d); }
  const FX = {
    move: t => tone('square', 520, t, .04, .05, sfxBus), ok: t => { tone('square', 660, t, .05, .06, sfxBus); tone('square', 990, t + .05, .07, .06, sfxBus); }, back: t => tone('square', 330, t, .08, .06, sfxBus, 220), no: t => { tone('square', 160, t, .08, .08, sfxBus); tone('square', 130, t + .09, .1, .08, sfxBus); },
    blip: (t, p = 380) => tone('triangle', p * (.92 + Math.random() * .2), t, .045, .09, sfxBus), swing: t => hiss(t, .1, .14, sfxBus, 2500, 'bandpass'), hit: t => { hiss(t, .14, .35, sfxBus, 900, 'lowpass'); tone('square', 200, t, .1, .12, sfxBus, 60); }, crit: t => { hiss(t, .3, .5, sfxBus, 1400, 'lowpass'); tone('sawtooth', 320, t, .25, .15, sfxBus, 40); },
    hurt: t => { hiss(t, .16, .3, sfxBus, 600, 'lowpass'); tone('square', 140, t, .14, .12, sfxBus, 50); }, miss: t => hiss(t, .12, .08, sfxBus, 4000), die: t => { tone('square', 300, t, .35, .1, sfxBus, 40); hiss(t, .35, .2, sfxBus, 1500, 'bandpass'); },
    fire: t => { hiss(t, .5, .4, sfxBus, 700, 'lowpass'); tone('sawtooth', 90, t, .4, .12, sfxBus, 220); }, frost: t => { for (let i = 0; i < 6; i++) tone('triangle', 1200 + i * 260, t + i * .05, .12, .10, sfxBus); }, bolt: t => { hiss(t, .1, .5, sfxBus, 3000); tone('sawtooth', 1400, t, .3, .13, sfxBus, 60); hiss(t + .1, .4, .3, sfxBus, 500, 'lowpass'); },
    heal: t => [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, t + i * .07, .18, .16, sfxBus)), holy: t => [784, 988, 1175, 1568].forEach((f, i) => tone('square', f, t + i * .05, .3, .05, sfxBus)), buff: t => tone('square', 260, t, .35, .07, sfxBus, 780), charge: t => tone('sawtooth', 70, t, .9, .13, sfxBus, 420),
    chest: t => [392, 523, 659, 784].forEach((f, i) => tone('square', f, t + i * .08, .12, .07, sfxBus)), level: t => [523, 523, 659, 784, 1047].forEach((f, i) => tone('square', f, t + i * .09, .14, .07, sfxBus)), coin: t => { tone('square', 988, t, .06, .06, sfxBus); tone('square', 1319, t + .06, .16, .06, sfxBus); },
    door: t => { hiss(t, .25, .25, sfxBus, 400, 'lowpass'); tone('square', 110, t, .2, .06, sfxBus, 70); }, alert: t => { tone('square', 880, t, .06, .08, sfxBus); tone('square', 1175, t + .07, .1, .08, sfxBus); }, start: t => { for (let i = 0; i < 6; i++) tone('sawtooth', 200 + i * 110, t + i * .045, .06, .08, sfxBus); }, ignite: t => { hiss(t, .7, .35, sfxBus, 900, 'lowpass'); tone('triangle', 220, t, .6, .2, sfxBus, 660); }, boom: t => { hiss(t, .9, .7, sfxBus, 400, 'lowpass'); tone('square', 90, t, .7, .2, sfxBus, 25); }, bell: t => [[880, .5], [1318, .28], [2217, .16], [2960, .08]].forEach(([f, v], i) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.setValueAtTime(v * .5, t); g.gain.exponentialRampToValueAtTime(.001, t + 2.6 - i * .5); o.connect(g).connect(sfxBus); o.start(t); o.stop(t + 2.7); }), wing: t => hiss(t, .4, .3, sfxBus, 260, 'lowpass'), roar: t => { tone('sawtooth', 160, t, 1.1, .14, sfxBus, 55); tone('sawtooth', 167, t, 1.1, .12, sfxBus, 48); hiss(t, 1, .35, sfxBus, 700, 'bandpass'); }, page: t => hiss(t, .18, .12, sfxBus, 3500), cut: t => { hiss(t, .22, .3, sfxBus, 5000); tone('square', 700, t, .2, .06, sfxBus, 1500); }, step: t => hiss(t, .03, .03, sfxBus, 900, 'lowpass'),
    bump: t => tone('square', 110, t, .04, .05, sfxBus),
  };
  const api = {
    on: true,
    unlock() { try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); musicBus = ac.createGain(); sfxBus = ac.createGain(); low = ac.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 20000; low.connect(musicBus); musicBus.gain.value = .8; musicBus.connect(master); ear = ac.createAnalyser(); ear.fftSize = 512; ear.smoothingTimeConstant = .82; low.connect(ear); sfxBus.connect(master); master.connect(ac.destination); noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; api.set(api.on); if (songName) { play(songName, .1); api.indoors(inside); } } if (ac.state === 'suspended' && !document.hidden) ac.resume(); } catch (e) { ac = null; } },
    set(v) { api.on = v; if (master) master.gain.value = v ? .8 : 0; if (now && now.el) now.el.volume = v ? .7 : 0; },
    music(n = '', fade = 1.2) { if (n === songName) return; songName = n; if (ac) play(n, fade); },
    indoors(v) { inside = v; if (ac) low.frequency.setTargetAtTime(v ? 900 : 20000, ac.currentTime, .25); }, // the same tune, heard through a wall
    warm(...n) { if (ac) n.forEach(load); },
    fx(n, p) { if (ac && api.on && ac.state === 'running' && FX[n]) FX[n](ac.currentTime, p); },
    spectrum() { if (!ear) return []; const d = new Uint8Array(ear.frequencyBinCount); ear.getByteFrequencyData(d); return d; },
    pause(h) { if (ac) { h ? ac.suspend() : ac.resume(); if (now && now.el) h ? now.el.pause() : now.el.play().catch(() => { }); } },
  };
  return api;
})();
document.addEventListener('visibilitychange', () => Sound.pause(document.hidden));
