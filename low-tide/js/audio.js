/* Every sound is synthesised here. No samples, no borrowed music. */
{
let ac, out, amb = {}, vol = .8;
const A = window.Sound = { on: false };
const osc = (type, f, t, len, g, dst, f2) => { const o = ac.createOscillator(), v = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + len); v.gain.setValueAtTime(.0001, t); v.gain.linearRampToValueAtTime(g, t + Math.min(.02, len / 4)); v.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(v).connect(dst || out); o.start(t); o.stop(t + len + .05); return o; };
let nb; const noise = (t, len, g, type, f, q = 1, dst, f2) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = nb; s.loop = true; b.type = type; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + len); b.Q.value = q; v.gain.setValueAtTime(.0001, t); v.gain.linearRampToValueAtTime(g, t + Math.min(.015, len / 4)); v.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(b).connect(v).connect(dst || out); s.start(t, Math.random()); s.stop(t + len + .05); };
const pan = p => { const n = ac.createStereoPanner(); n.pan.value = Math.max(-1, Math.min(1, p)); n.connect(out); return n; };
A.start = () => {
  if (ac) { ac.resume(); return; }
  ac = new (window.AudioContext || webkitAudioContext)(); const lim = ac.createDynamicsCompressor(); lim.threshold.value = -12; lim.ratio.value = 8; A.master = ac.createGain(); A.master.gain.value = vol; lim.connect(A.master).connect(ac.destination);
  out = ac.createGain(); out.connect(lim); const dl = ac.createConvolver(), ir = ac.createBuffer(2, ac.sampleRate * 2.4, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3.2); } dl.buffer = ir; const wet = ac.createGain(); wet.gain.value = .3; out.connect(dl).connect(wet).connect(lim);
  nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const loop = (name, make) => { const g = ac.createGain(); g.gain.value = 0; g.connect(lim); make(g); amb[name] = g; };
  const N = (g, type, f, q, v = 1) => { const s = ac.createBufferSource(); s.buffer = nb; s.loop = true; const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const k = ac.createGain(); k.gain.value = v; s.connect(b).connect(k).connect(g); s.start(); return b; };
  const O = (g, type, f, v) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; const k = ac.createGain(); k.gain.value = v; o.connect(k).connect(g); o.start(); return o; };
  const lfo = (param, f, a) => { const o = ac.createOscillator(), k = ac.createGain(); o.frequency.value = f; k.gain.value = a; o.connect(k).connect(param); o.start(); };
  loop('room', g => { N(g, 'lowpass', 140, .7, 1.1); O(g, 'sine', 41, .3); O(g, 'sine', 43.4, .25); lfo(N(g, 'bandpass', 520, 6, .12).frequency, .07, 260); });
  loop('feed', g => { N(g, 'highpass', 3800, .5, .2); O(g, 'sawtooth', 60, .06); O(g, 'square', 1030, .006); });
  loop('water', g => { lfo(N(g, 'bandpass', 620, 1.6, 1).frequency, .6, 330); N(g, 'lowpass', 300, 1, .8); });
  loop('dread', g => { [58, 61.5, 87, 92.4, 123].forEach((f, i) => lfo(O(g, 'sawtooth', f, .07).frequency, .1 + i * .07, 1.5)); });
  loop('steam', g => N(g, 'highpass', 2200, .7, 1)); loop('hum', g => { [174.6, 207.7, 261.6].forEach((f, i) => lfo(O(g, 'triangle', f, .12).frequency, 4 + i * .4, 3)); });
  A.on = true;
};
A.volume = v => { vol = v; if (A.master) A.master.gain.setTargetAtTime(v, ac.currentTime, .05); };
A.level = (n, v) => { if (A.on) amb[n].gain.setTargetAtTime(v, ac.currentTime, .12); };
A.quiet = () => { for (const n in amb) A.level(n, 0); };
const F = {
  click: t => { noise(t, .04, .4, 'bandpass', 2400, 2); osc('square', 190, t, .04, .12); },
  flipUp: t => { noise(t, .26, .5, 'bandpass', 500, 1.2, null, 2600); osc('sawtooth', 70, t + .22, .12, .3); noise(t + .24, .35, .28, 'highpass', 2600); osc('sine', 9000, t + .25, .3, .04, null, 14000); },
  flipDown: t => { osc('sine', 5200, t, .12, .06, null, 200); noise(t, .22, .42, 'bandpass', 2400, 1.2, null, 380); osc('triangle', 95, t + .18, .12, .4); },
  cam: t => { noise(t, .16, .35, 'highpass', 1800); osc('square', 880, t, .05, .07); },
  slam: (t, p) => { const d = pan(p); osc('sine', 82, t + .12, .7, 1, d, 32); noise(t + .12, .45, .9, 'lowpass', 900, 1, d, 120); [311, 467, 743].forEach(f => osc('triangle', f, t + .12, .9, .1, d)); noise(t, .14, .4, 'bandpass', 900, 3, d); },
  lift: (t, p) => { const d = pan(p); for (let i = 0; i < 7; i++) noise(t + i * .06, .05, .3, 'bandpass', 700 + i * 60, 5, d); },
  pound: (t, p) => { const d = pan(p); osc('sine', 105, t, .32, 1, d, 40); noise(t, .16, .7, 'lowpass', 600, 1, d); osc('triangle', 288, t, .5, .16, d); },
  steps: (t, p, g = .5) => { const d = pan(p); for (let i = 0; i < 4; i++) { const q = t + i * .42; osc('sine', 88 - (i % 2) * 14, q, .2, g, d, 38); noise(q, .09, g * .5, 'bandpass', 1500 + (i % 2) * 400, 3, d); } },
  splash: (t, p, g = .5) => { const d = pan(p); for (let i = 0; i < 3; i++) noise(t + i * .55, .4, g, 'bandpass', 900 - i * 120, 1, d, 250); },
  tap: (t, p) => { const d = pan(p); [0, .22, .44].forEach(q => { osc('sine', 1900, t + q, .09, .4, d, 1250); noise(t + q, .03, .3, 'highpass', 3000, 1, d); }); },
  pipe: (t, p) => { const d = pan(p); for (let i = 0; i < 6; i++) { const q = t + i * .13 + Math.random() * .08; osc('triangle', 240 + Math.random() * 260, q, .35, .2, d); noise(q, .06, .2, 'bandpass', 1300, 6, d); } },
  strobe: t => { osc('sawtooth', 2400, t, .09, .2, null, 120); noise(t, .22, .7, 'highpass', 1200); osc('sine', 3000, t + .1, 1.1, .035, null, 7800); },
  drip: (t, p) => osc('sine', 900 + Math.random() * 700, t, .11, .1, pan(p), 1900),
  groan: (t, p) => { const d = pan(p); osc('sawtooth', 62, t, 2.2, .16, d, 41); noise(t, 2, .1, 'bandpass', 190, 9, d, 90); },
  box: t => { const s = [0, 3, 7, 10, 12, 15, 19]; let q = t; for (let i = 0; i < 9; i++) { const f = 523 * 2 ** ((s[(i * 5 + (i >> 1)) % 7] - (i > 6 ? 1 : 0)) / 12); osc('sine', f, q, 1.1, .08); osc('sine', f * 4.02, q, .3, .018); q += .28 + i * .035; } },
  ring: t => { for (let k = 0; k < 2; k++) for (let i = 0; i < 14; i++) osc('triangle', i % 2 ? 1180 : 940, t + k * 1.5 + i * .055, .06, .09, null); },
  crack: t => { noise(t, .5, .9, 'highpass', 2500); for (let i = 0; i < 9; i++) osc('triangle', 1400 + Math.random() * 4200, t + Math.random() * .4, .3, .12); },
  dawn: t => { [261.6, 329.6, 392, 523.3, 659.3].forEach((f, i) => { osc('triangle', f, t + i * .24, 3.2, .16); osc('sine', f / 2, t + i * .24, 3.2, .12); }); },
  drown: t => { noise(t, 3, .9, 'lowpass', 1300, 1, null, 80); for (let i = 0; i < 16; i++) osc('sine', 180 + Math.random() * 300, t + i * .16, .16, .2, null, 700); },
  scare: (t, who) => { // a metal shriek with a different voice for each performer
    const f = { pinch: 410, dottie: 620, fathom: 170, inkwell: 300 }[who] || 400, d = ac.createWaveShaper(), c = new Float32Array(512); for (let i = 0; i < 512; i++) c[i] = Math.tanh((i / 256 - 1) * 7); d.curve = c; const g = ac.createGain(); g.gain.value = .55; d.connect(g).connect(out);
    for (const [m, v] of [[1, .5], [1.06, .5], [1.51, .35], [2.13, .3], [.5, .5]]) { const o = osc('sawtooth', f * m, t, 1.45, v, d, f * m * (who === 'fathom' ? .55 : 1.7)), l = ac.createOscillator(), k = ac.createGain(); l.frequency.value = 27 + m * 9; k.gain.value = f * .22; l.connect(k).connect(o.frequency); l.start(t); l.stop(t + 1.5); }
    noise(t, 1.35, .9, 'bandpass', 1900, .6, d, 700); osc('sine', 120, t, .7, 1, null, 28); }
};
A.play = (n, ...a) => { if (A.on) F[n](ac.currentTime + .005, ...a); };
}
