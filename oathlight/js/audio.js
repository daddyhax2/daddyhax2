// audio.js - chiptune sequencer and sound effects, all WebAudio.
'use strict';
const Sound = (() => {
  let ac, master, musicBus, sfxBus, noise, song = null, songName = '', next = [], pos = [], timer;
  const N = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
  const freq = n => { let s = N[n[0]], i = 1; if (n[1] === '#') { s++; i++; } return 440 * 2 ** ((s + (+n.slice(i) + 1) * 12 - 69) / 12); };
  // notes: "a4 2" = note + length in 16ths, written a4:2 ; "-" is a rest
  const SONGS = {
    title: { bpm: 84, t: [['triangle', .30, 'a2:8 e3:8 f2:8 c3:8 g2:8 d3:8 c3:8 g2:8 a2:8 e3:8 f2:8 c3:8 d3:8 e3:8 a2:16'], ['square', .07, 'a4:6 b4:2 c5:4 e5:4 d5:6 c5:2 a4:8 b4:6 c5:2 d5:4 g5:4 e5:16 a5:6 g5:2 e5:4 c5:4 d5:6 e5:2 f5:8 d5:4 c5:4 b4:4 g#4:4 a4:16'], ['square', .035, 'a3:2 c4:2 e4:2 c4:2 a3:2 c4:2 e4:2 c4:2 f3:2 a3:2 c4:2 a3:2 f3:2 a3:2 c4:2 a3:2 g3:2 b3:2 d4:2 b3:2 g3:2 b3:2 d4:2 b3:2 c4:2 e4:2 g4:2 e4:2 c4:2 e4:2 g4:2 e4:2']] },
    town: { bpm: 104, t: [['triangle', .28, 'c3:4 g3:4 c3:4 g3:4 f3:4 c4:4 f3:4 c4:4 a2:4 e3:4 a2:4 e3:4 g2:4 d3:4 g2:4 b2:4'], ['square', .06, 'e5:4 g5:2 e5:2 c5:6 d5:2 f5:4 a5:2 f5:2 c5:8 c5:4 e5:2 c5:2 a4:6 b4:2 d5:4 b4:2 c5:2 d5:8 e5:4 g5:2 e5:2 c6:6 b5:2 a5:4 f5:2 a5:2 g5:8 e5:4 c5:2 e5:2 a4:4 c5:4 b4:4 d5:4 c5:8'], ['square', .03, '-:2 e4:2 -:2 e4:2 -:2 e4:2 -:2 e4:2 -:2 a4:2 -:2 a4:2 -:2 a4:2 -:2 a4:2 -:2 c4:2 -:2 c4:2 -:2 c4:2 -:2 c4:2 -:2 b3:2 -:2 b3:2 -:2 d4:2 -:2 d4:2']] },
    world: { bpm: 126, t: [['triangle', .30, 'd3:3 d3:1 a3:4 d3:3 d3:1 a3:4 a#2:3 a#2:1 f3:4 a#2:3 a#2:1 f3:4 c3:3 c3:1 g3:4 c3:3 c3:1 g3:4 a2:3 a2:1 e3:4 a2:4 c#3:4'], ['square', .065, 'd5:6 e5:2 f5:4 a5:4 g5:6 f5:2 d5:8 e5:6 f5:2 g5:4 c5:4 e5:6 c#5:2 a4:8 d5:6 e5:2 f5:4 a5:4 a#5:6 a5:2 f5:8 g5:4 e5:4 c5:4 g5:4 a5:12 -:4'], ['square', .03, 'f4:2 a4:2 d4:2 a4:2 f4:2 a4:2 d4:2 a4:2 d4:2 f4:2 a#3:2 f4:2 d4:2 f4:2 a#3:2 f4:2 e4:2 g4:2 c4:2 g4:2 e4:2 g4:2 c4:2 g4:2 c#4:2 e4:2 a3:2 e4:2 c#4:2 e4:2 a3:2 e4:2'], ['noise', .05, '-:4 x:2 -:2 -:4 x:2 x:2']] },
    tower: { bpm: 76, t: [['triangle', .30, 'e2:16 f2:16 e2:16 d#2:16'], ['square', .04, 'e4:2 g4:2 b4:2 -:10 f4:2 a4:2 c5:2 -:10 e4:2 g4:2 d5:2 b4:4 -:6 d#4:2 f#4:2 b4:2 a4:4 -:6'], ['triangle', .10, '-:8 b5:2 -:14 a5:2 g5:2 -:12 -:4 e5:4 -:16']] },
    battle: { bpm: 156, t: [['triangle', .32, 'a2:2 a2:2 a3:2 a2:2 a2:2 a2:2 g3:2 a2:2 f2:2 f2:2 f3:2 f2:2 g2:2 g2:2 g3:2 g2:2 a2:2 a2:2 a3:2 a2:2 a2:2 a2:2 c3:2 b2:2 d3:2 d3:2 d2:2 d3:2 e3:2 e2:2 e3:2 e2:2'], ['square', .065, 'a4:2 c5:2 e5:4 d5:2 c5:2 b4:2 g4:2 a4:4 c5:4 b4:4 g4:4 a4:2 c5:2 e5:4 g5:2 e5:2 a5:4 f5:4 d5:4 e5:4 g#4:4 e5:2 e5:2 a5:4 g5:2 e5:2 d5:2 e5:2 f5:4 a5:4 g5:4 b5:4 a5:6 g5:2 e5:4 c5:4 d5:4 f5:4 e5:8'], ['square', .03, 'e4:2 -:2 e4:2 e4:2 -:2 e4:2 -:2 e4:2 c4:2 -:2 c4:2 c4:2 d4:2 -:2 d4:2 d4:2'], ['noise', .07, 'x:2 -:2 x:4 x:2 x:2 x:4']] },
    boss: { bpm: 168, t: [['triangle', .34, 'e2:2 e2:1 e2:1 e3:2 e2:2 f2:2 f2:1 f2:1 f3:2 f2:2 e2:2 e2:1 e2:1 e3:2 e2:2 a#2:2 a#2:2 b2:2 b2:2'], ['square', .065, 'e5:6 f5:2 e5:4 b4:4 d5:6 c5:2 b4:8 g4:4 b4:4 e5:4 g5:4 f#5:6 f5:2 d#5:8 b5:6 a5:2 g5:4 e5:4 f5:4 a5:4 g5:8 e5:2 f5:2 e5:2 d5:2 c5:4 b4:4 a#4:4 b4:4 b4:8'], ['square', .03, 'g4:1 b4:1 e4:1 b4:1 g4:1 b4:1 e4:1 b4:1 a4:1 c5:1 f4:1 c5:1 a4:1 c5:1 f4:1 c5:1'], ['noise', .08, 'x:2 x:1 x:1 x:2 x:2']] },
    win: { bpm: 132, t: [['square', .07, 'g4:1 g4:1 g4:1 g4:3 e4:3 f4:3 g4:2 f4:1 g4:6 -:2 c5:4 b4:2 a4:2 g4:4 e4:4 a4:4 g4:2 f4:2 g4:8 c5:4 b4:2 a4:2 g4:4 c5:4 d5:4 b4:4 c5:8'], ['triangle', .28, 'c3:6 a2:3 a#2:3 c3:10 f3:8 c3:8 f3:8 c3:8 f3:8 c3:8 g3:8 c3:8']] },
    dawn: { bpm: 72, t: [['triangle', .28, 'f2:8 c3:8 a2:8 e3:8 a#2:8 f3:8 c3:16'], ['square', .06, 'a4:4 c5:4 f5:8 e5:4 c5:4 a4:8 a#4:4 d5:4 f5:4 g5:4 g5:4 e5:4 c5:8 a5:6 g5:2 f5:8 e5:4 g5:4 c6:8 d6:4 c6:4 a#5:4 a5:4 g5:16'], ['square', .03, 'f4:2 a4:2 c5:2 a4:2 f4:2 a4:2 c5:2 a4:2 a3:2 c4:2 e4:2 c4:2 a3:2 c4:2 e4:2 c4:2 a#3:2 d4:2 f4:2 d4:2 a#3:2 d4:2 f4:2 d4:2 c4:2 e4:2 g4:2 e4:2 c4:2 e4:2 g4:2 e4:2']] },
  };
  for (const k in SONGS) SONGS[k].p = SONGS[k].t.map(([w, v, s]) => [w, v, s.split(' ').map(q => { const [n, l] = q.split(':'); return [n === '-' ? 0 : n === 'x' ? -1 : freq(n), +l]; })]);
  function tone(type, f, t, d, v, bus, slide) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.setValueAtTime(v, t + d * .5); g.gain.linearRampToValueAtTime(0, t + d); o.connect(g).connect(bus); o.start(t); o.stop(t + d + .02);
  }
  function hiss(t, d, v, bus, fr = 6000, type = 'highpass') { const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(); s.buffer = noise; f.type = type; f.frequency.value = fr; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(f).connect(g).connect(bus); s.start(t, Math.random()); s.stop(t + d); }
  function pump() {
    if (!song || !ac) return; const s16 = 60 / song.bpm / 4;
    song.p.forEach(([w, v, ns], i) => { let guard = 0; while (next[i] < ac.currentTime + .25 && guard++ < 64) { const [f, l] = ns[pos[i]], d = l * s16; if (f > 0) tone(w, f, next[i], d * .92, v, musicBus); else if (f < 0) hiss(next[i], .05, v, musicBus); next[i] += d; pos[i] = (pos[i] + 1) % ns.length; } });
  }
  const FX = {
    move: t => tone('square', 520, t, .04, .05, sfxBus), ok: t => { tone('square', 660, t, .05, .06, sfxBus); tone('square', 990, t + .05, .07, .06, sfxBus); }, back: t => tone('square', 330, t, .08, .06, sfxBus, 220), no: t => { tone('square', 160, t, .08, .08, sfxBus); tone('square', 130, t + .09, .1, .08, sfxBus); },
    blip: t => tone('square', 380 + Math.random() * 80, t, .025, .025, sfxBus), swing: t => hiss(t, .1, .14, sfxBus, 2500, 'bandpass'), hit: t => { hiss(t, .14, .35, sfxBus, 900, 'lowpass'); tone('square', 200, t, .1, .12, sfxBus, 60); }, crit: t => { hiss(t, .3, .5, sfxBus, 1400, 'lowpass'); tone('sawtooth', 320, t, .25, .15, sfxBus, 40); },
    hurt: t => { hiss(t, .16, .3, sfxBus, 600, 'lowpass'); tone('square', 140, t, .14, .12, sfxBus, 50); }, miss: t => hiss(t, .12, .08, sfxBus, 4000), die: t => { tone('square', 300, t, .35, .1, sfxBus, 40); hiss(t, .35, .2, sfxBus, 1500, 'bandpass'); },
    fire: t => { hiss(t, .5, .4, sfxBus, 700, 'lowpass'); tone('sawtooth', 90, t, .4, .12, sfxBus, 220); }, frost: t => { for (let i = 0; i < 6; i++) tone('triangle', 1200 + i * 260, t + i * .05, .12, .10, sfxBus); }, bolt: t => { hiss(t, .1, .5, sfxBus, 3000); tone('sawtooth', 1400, t, .3, .13, sfxBus, 60); hiss(t + .1, .4, .3, sfxBus, 500, 'lowpass'); },
    heal: t => [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, t + i * .07, .18, .16, sfxBus)), holy: t => [784, 988, 1175, 1568].forEach((f, i) => tone('square', f, t + i * .05, .3, .05, sfxBus)), buff: t => tone('square', 260, t, .35, .07, sfxBus, 780), charge: t => tone('sawtooth', 70, t, .9, .13, sfxBus, 420),
    chest: t => [392, 523, 659, 784].forEach((f, i) => tone('square', f, t + i * .08, .12, .07, sfxBus)), level: t => [523, 523, 659, 784, 1047].forEach((f, i) => tone('square', f, t + i * .09, .14, .07, sfxBus)), coin: t => { tone('square', 988, t, .06, .06, sfxBus); tone('square', 1319, t + .06, .16, .06, sfxBus); },
    door: t => { hiss(t, .25, .25, sfxBus, 400, 'lowpass'); tone('square', 110, t, .2, .06, sfxBus, 70); }, alert: t => { tone('square', 880, t, .06, .08, sfxBus); tone('square', 1175, t + .07, .1, .08, sfxBus); }, start: t => { for (let i = 0; i < 6; i++) tone('sawtooth', 200 + i * 110, t + i * .045, .06, .08, sfxBus); }, ignite: t => { hiss(t, .7, .35, sfxBus, 900, 'lowpass'); tone('triangle', 220, t, .6, .2, sfxBus, 660); }, boom: t => { hiss(t, .9, .7, sfxBus, 400, 'lowpass'); tone('square', 90, t, .7, .2, sfxBus, 25); }, bump: t => tone('square', 110, t, .04, .05, sfxBus),
  };
  const api = {
    on: true,
    unlock() { try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); musicBus = ac.createGain(); sfxBus = ac.createGain(); musicBus.gain.value = .75; musicBus.connect(master); sfxBus.connect(master); master.connect(ac.destination); noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; timer = setInterval(pump, 60); api.set(api.on); if (songName) { const n = songName; songName = ''; api.music(n); } } if (ac.state === 'suspended' && !document.hidden) ac.resume(); } catch (e) { ac = null; } },
    set(v) { api.on = v; if (master) master.gain.value = v ? .8 : 0; },
    music(n) { if (n === songName) return; songName = n; if (!ac) return; song = SONGS[n] || null; if (song) { next = song.p.map(() => ac.currentTime + .06); pos = song.p.map(() => 0); } },
    fx(n) { if (ac && api.on && ac.state === 'running' && FX[n]) FX[n](ac.currentTime); },
    pause(h) { if (ac) h ? ac.suspend() : ac.resume(); },
  };
  return api;
})();
document.addEventListener('visibilitychange', () => Sound.pause(document.hidden));
