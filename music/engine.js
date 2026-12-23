/* Sound engine: every sound is synthesised here, nothing is sampled.
   A Rig is one mixer (channel strips, reverb, delay, master) on one audio context,
   so live playback and file export run exactly the same code. */
const mtof = m => 440 * 2 ** ((m - 69) / 12);
const cutHz = x => 60 * 2 ** (x * 8.3);           // knob 0..1 -> 60 Hz..19 kHz
const volGain = v => v * v * 1.3;

const SYNTH_BASE = { o1: 'sawtooth', o2: 'sine', mx: 0, st: 12, det: 8, uni: 1, nz: 0, a: .005, d: .3, s: .6, r: .2,
  cut: .85, res: 1, env: 0, fd: .25, vib: 0, fm: 0, fr: 2, pd: 0, drv: 0, g: 1 };
const PRESETS = {
  Bass: {
    'Round bass': { o1: 'triangle', o2: 'sine', mx: .5, st: 0, d: .6, s: .5, r: .12, cut: .5, g: 1.15 },
    'Upright bass': { o1: 'triangle', fm: .5, fr: 1, d: .55, s: .15, r: .15, fd: .12, cut: .5, g: 1.25 },
    '808 bass': { o1: 'sine', pd: .5, d: 1.6, s: .45, r: .14, drv: .45, cut: .55, g: 1.25 },
    'Sub bass': { o1: 'sine', o2: 'triangle', mx: .25, st: 0, a: .01, s: .9, r: .1, cut: .45, g: .75 },
    'Synth bass': { o1: 'sawtooth', o2: 'square', mx: .5, st: -12, d: .25, s: .45, r: .08, cut: .42, res: 3, env: .35, fd: .16, g: .8 },
    'Reese bass': { o1: 'sawtooth', uni: 3, det: 24, o2: 'sine', mx: .7, st: -12, s: .9, r: .1, cut: .42, res: 2, drv: .25, g: .75 },
    'Chip bass': { o1: 'triangle', d: .2, s: .8, r: .03, cut: .8, g: 1.1 },
    'Growl bass': { o1: 'square', o2: 'sawtooth', mx: .8, st: 0, uni: 2, det: 14, s: .7, r: .08, cut: .46, res: 4, env: .3, fd: .1, drv: .5, g: .6 },
    'Acid bass': { o1: 'sawtooth', d: .2, s: .4, r: .06, cut: .34, res: 11, env: .55, fd: .14, drv: .3, g: .7 },
    'FM bass': { o1: 'sine', fm: 1.2, fr: 1, fd: .2, d: .4, s: .5, r: .08, cut: .7, g: 1 },
    'Slap bass': { o1: 'sawtooth', o2: 'sine', mx: .8, st: 0, fm: .3, fr: 3, d: .3, s: .2, r: .07, cut: .42, env: .5, fd: .06, g: .9 } },
  Keys: {
    'Electric piano': { o1: 'sine', fm: .7, fr: 2, fd: .5, d: 1.5, s: .12, r: .4, o2: 'sine', mx: .12, st: 24, cut: .8, g: .9 },
    'Soft keys': { o1: 'triangle', o2: 'sine', mx: .4, st: 12, a: .01, d: .9, s: .25, r: .3, cut: .62, g: .85 },
    'Piano': { o1: 'triangle', o2: 'sawtooth', mx: .1, st: 0, d: 1.1, s: .06, r: .3, cut: .62, env: .28, fd: .3, g: .95 },
    'Organ': { o1: 'sine', o2: 'sine', mx: .6, st: 19, a: .01, s: .95, r: .06, vib: .15, cut: .8, g: .6 },
    'House stab': { o1: 'sawtooth', o2: 'square', mx: .4, st: 0, uni: 2, det: 12, d: .22, s: .12, r: .12, cut: .52, env: .3, fd: .14, res: 2, g: .65 },
    'Clav': { o1: 'pulse', d: .3, s: .1, r: .05, cut: .5, env: .35, fd: .08, res: 3, g: 1.6 },
    'Harpsichord': { o1: 'pulse', o2: 'sawtooth', mx: .4, st: 12, d: .7, s: 0, r: .15, cut: .82, g: 1.1 },
    'Accordion': { o1: 'square', o2: 'sawtooth', mx: .5, st: 12, uni: 2, det: 11, a: .04, s: .9, r: .08, cut: .6, vib: .1, g: .42 },
    'Toy piano': { o1: 'triangle', fm: .5, fr: 7, fd: .08, d: .5, s: 0, r: .3, cut: .9, g: 1.05 } },
  Mallets: {
    'Vibraphone': { o1: 'sine', o2: 'sine', mx: .18, st: 24, d: 1.6, s: .02, r: .6, cut: .9, g: 1 },
    'Marimba': { o1: 'sine', fm: .6, fr: 4, fd: .06, d: .4, s: 0, r: .2, cut: .85, g: 1.15 },
    'Music box': { o1: 'sine', fm: .35, fr: 5.4, fd: .12, d: 1.1, s: 0, r: .6, cut: .95, g: .85 },
    'Kalimba': { o1: 'triangle', fm: .4, fr: 6, fd: .04, d: .6, s: 0, r: .25, cut: .7, g: 1.1 },
    'Bell': { o1: 'sine', fm: 1.1, fr: 2.76, fd: .7, d: 2, s: 0, r: 1, cut: .9, g: .75 },
    'Glockenspiel': { o1: 'sine', o2: 'sine', mx: .3, st: 31, fm: .2, fr: 4, fd: .1, d: 1.2, s: 0, r: .8, cut: 1, g: .85 },
    'Steel drum': { o1: 'sine', fm: .7, fr: 2.02, fd: .18, d: .5, s: .05, r: .3, vib: .2, cut: .8, g: 1.05 } },
  Plucks: {
    'Harp': { o1: 'triangle', o2: 'sine', mx: .3, st: 12, d: .9, s: 0, r: .5, cut: .72, g: .95 },
    'Synth pluck': { o1: 'sawtooth', uni: 2, det: 10, d: .22, s: .05, r: .2, cut: .42, env: .45, fd: .12, res: 3, g: .8 },
    'Chip arp': { o1: 'pulse', d: .1, s: .35, r: .02, cut: .95, g: 1.7 },
    'Guitar pluck': { o1: 'sawtooth', o2: 'triangle', mx: .6, st: 0, d: .5, s: .03, r: .25, cut: .4, env: .35, fd: .1, g: .85 },
    'Koto': { o1: 'sawtooth', o2: 'triangle', mx: .5, st: 0, pd: .03, d: .7, s: 0, r: .3, cut: .5, env: .45, fd: .07, res: 2, g: .85 },
    'Banjo': { o1: 'pulse', o2: 'triangle', mx: .7, st: 0, d: .25, s: 0, r: .12, cut: .62, env: .3, fd: .05, g: 1.3 },
    'Laser': { o1: 'square', pd: .8, d: .18, s: .1, r: .06, cut: .8, g: .5 } },
  Leads: {
    'Flute': { o1: 'triangle', o2: 'sine', mx: .3, st: 12, nz: .05, a: .06, d: .2, s: .85, r: .18, vib: .35, cut: .7, g: .8 },
    'Soft lead': { o1: 'triangle', o2: 'sawtooth', mx: .15, st: 0, a: .02, s: .8, r: .2, vib: .25, cut: .62, g: .85 },
    'Saw lead': { o1: 'sawtooth', uni: 3, det: 14, a: .01, s: .75, r: .18, vib: .2, cut: .72, env: .1, g: .55 },
    'Chip lead': { o1: 'pulse', a: .003, d: .15, s: .6, r: .04, vib: .25, cut: .95, g: 1.7 },
    'Square lead': { o1: 'square', o2: 'square', mx: .3, st: 12, a: .005, s: .6, r: .1, vib: .2, cut: .68, g: .45 },
    'Trap bell': { o1: 'sine', fm: .9, fr: 3.5, fd: .3, d: .9, s: .02, r: .5, cut: .85, g: .85 },
    'Brass': { o1: 'sawtooth', uni: 3, det: 9, a: .04, d: .3, s: .75, r: .15, cut: .48, env: .25, fd: .3, g: .65 },
    'Whistle': { o1: 'sine', nz: .02, a: .04, s: .9, r: .12, vib: .4, cut: .9, g: .9 },
    'Pan flute': { o1: 'sine', o2: 'triangle', mx: .3, st: 0, nz: .14, a: .03, d: .2, s: .7, r: .2, vib: .2, cut: .66, g: .9 },
    'Clarinet': { o1: 'square', a: .03, s: .85, r: .12, vib: .12, cut: .52, g: .6 },
    'Theremin': { o1: 'sine', o2: 'sine', mx: .15, st: 12, a: .1, s: .95, r: .3, vib: .9, cut: .85, g: .85 },
    'Hoover': { o1: 'sawtooth', uni: 5, det: 38, o2: 'square', mx: .4, st: -12, a: .01, s: .85, r: .15, cut: .66, res: 2, pd: .06, g: .42 } },
  Pads: {
    'Warm pad': { o1: 'sawtooth', uni: 3, det: 12, a: .7, d: .5, s: .9, r: 1.2, cut: .45, g: .5 },
    'Glass pad': { o1: 'triangle', fm: .25, fr: 3, fd: 2, o2: 'sine', mx: .3, st: 12, a: .5, s: .85, r: 1.4, cut: .7, g: .6 },
    'Strings': { o1: 'sawtooth', uni: 3, det: 15, a: .25, s: .9, r: .6, vib: .15, cut: .56, g: .48 },
    'Supersaw': { o1: 'sawtooth', uni: 5, det: 20, a: .01, s: .85, r: .25, cut: .72, g: .48 },
    'Choir': { o1: 'triangle', uni: 3, det: 16, nz: .03, a: .4, s: .9, r: .9, vib: .3, cut: .5, g: .7 },
    'Dream pad': { o1: 'triangle', uni: 3, det: 22, o2: 'sine', mx: .4, st: 19, a: .6, s: .9, r: 1.6, vib: .15, cut: .62, g: .6 },
    'Dark pad': { o1: 'sawtooth', uni: 3, det: 18, o2: 'square', mx: .3, st: -12, a: .5, s: .9, r: 1, cut: .33, res: 3, g: .62 },
    'Air pad': { o1: 'sine', uni: 3, det: 14, nz: .1, a: .5, s: .9, r: 1.4, cut: .72, g: .75 },
    'Chip pad': { o1: 'pulse', uni: 2, det: 10, a: .08, s: .8, r: .2, vib: .3, cut: .6, g: 1.2 } }
};
const DRUMS = {
  'Punch kick': { ty: 'kick', tune: 0, dec: .45, tone: .5 }, 'Soft kick': { ty: 'kick', tune: 0, dec: .3, tone: .1 },
  'Deep kick': { ty: 'kick', tune: -4, dec: .75, tone: .35 }, 'Hard kick': { ty: 'kick', tune: 3, dec: .35, tone: .95 },
  'Snare': { ty: 'snare', tune: 0, dec: .45, tone: .5 }, 'Lo-fi snare': { ty: 'snare', tune: -3, dec: .35, tone: .2 },
  'Big snare': { ty: 'snare', tune: -2, dec: .85, tone: .6 }, 'Clap': { ty: 'clap', tune: 0, dec: .45, tone: .5 },
  'Rimshot': { ty: 'rim', tune: 0, dec: .3, tone: .5 }, 'Closed hat': { ty: 'hat', tune: 0, dec: .2, tone: .6 },
  'Soft hat': { ty: 'hat', tune: -3, dec: .18, tone: .25 }, 'Open hat': { ty: 'hat', tune: 0, dec: .85, tone: .6 },
  'Shaker': { ty: 'shaker', tune: 0, dec: .35, tone: .5 }, 'Tom': { ty: 'tom', tune: 0, dec: .5, tone: .4 },
  'Cowbell': { ty: 'bell', tune: 0, dec: .4, tone: .5 }, 'Woodblock': { ty: 'rim', tune: 6, dec: .5, tone: .3 }, 'Snap': { ty: 'clap', tune: 6, dec: .06, tone: .9 }, 'Tambourine': { ty: 'shaker', tune: 5, dec: .8, tone: 1 },
  'Bongo': { ty: 'tom', tune: 13, dec: .18, tone: .8 }, 'Zap': { ty: 'kick', tune: 19, dec: .16, tone: 1 }, 'Trash snare': { ty: 'snare', tune: 5, dec: .25, tone: 1 }, 'Chip noise': { ty: 'chip', tune: 0, dec: .3, tone: .6 },
  'Crash': { ty: 'crash', tune: 0, dec: .7, tone: .5 }, 'Riser': { ty: 'riser', tune: 0, dec: .5, tone: .5 }
};
const DRUM_GAIN = { kick: 1, snare: 3, clap: 4.2, rim: 3.8, hat: 3.3, shaker: 3.4, tom: 1.3, bell: 1.4, chip: 2.8, crash: 2.6, riser: 1.4 };
const findPreset = n => { for (const g in PRESETS) if (PRESETS[g][n]) return PRESETS[g][n]; };
const soundOf = n => DRUMS[n] ? { ...DRUMS[n], drv: 0 } : { ...SYNTH_BASE, ...findPreset(n) };

class Rig {
  constructor(ctx, song) {
    this.ctx = ctx; this.strips = new Map(); this.song = song;
    const g = v => { const n = ctx.createGain(); n.gain.value = v; return n; };
    this.sum = g(.8);
    this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 20000;
    this.hp = ctx.createBiquadFilter(); this.hp.type = 'highpass'; this.hp.frequency.value = 10;
    const glue = ctx.createDynamicsCompressor(); glue.threshold.value = -16; glue.ratio.value = 2.5; glue.attack.value = .012; glue.release.value = .18; glue.knee.value = 12;
    this.rlp = ctx.createBiquadFilter(); this.rlp.type = 'lowpass'; this.rlp.frequency.value = 20000; this.crush = ctx.createWaveShaper(); this.rk = 0;
    this.out = g(.9);
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -4; lim.ratio.value = 20; lim.attack.value = .001; lim.release.value = .08; lim.knee.value = 0;
    this.an = ctx.createAnalyser(); this.an.fftSize = 1024; this.an.smoothingTimeConstant = .8;
    this.sum.connect(this.lp).connect(this.hp).connect(this.crush).connect(this.rlp).connect(glue).connect(this.out).connect(lim).connect(this.an).connect(ctx.destination);
    // reverb
    const n = ctx.sampleRate * 2.8 | 0, ir = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const k = i / n; y += (Math.random() * 2 - 1 - y) * (.75 - .6 * k); d[i] = y * (1 - k) ** 3; } }
    const cv = ctx.createConvolver(); cv.buffer = ir; this.rev = g(1); const rhp = ctx.createBiquadFilter(); rhp.type = 'highpass'; rhp.frequency.value = 180;
    this.rev.connect(rhp).connect(cv).connect(g(1.1)).connect(this.sum);
    // tempo-synced delay, bouncing left/right
    this.dly = g(1); this.dl = ctx.createDelay(2); this.dr = ctx.createDelay(2); this.fb = g(.42);
    const df = ctx.createBiquadFilter(); df.type = 'lowpass'; df.frequency.value = 3200;
    const pl = ctx.createStereoPanner(), pr = ctx.createStereoPanner(); pl.pan.value = -.6; pr.pan.value = .6;
    this.dly.connect(df).connect(this.dl); this.dl.connect(pl).connect(this.sum); this.dl.connect(this.dr); this.dr.connect(pr).connect(this.sum); this.dr.connect(this.fb).connect(this.dl);
    // shared noise and vinyl crackle
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); { const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const vb = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), vd = vb.getChannelData(0);
    for (let i = 0; i < vd.length; i++) vd[i] = (Math.random() * 2 - 1) * .012;
    for (let k = 0; k < 70; k++) { const at = Math.random() * (vd.length - 200) | 0, a = .1 + Math.random() ** 3 * .7; for (let i = 0; i < 60; i++) vd[at + i] += (Math.random() * 2 - 1) * a * Math.exp(-i / 9); }
    this.vin = g(0); const vs = ctx.createBufferSource(); vs.buffer = vb; vs.loop = true; vs.connect(this.vin).connect(this.sum); vs.start();
    this.vinOn = false;
    const re = new Float32Array(32), im = new Float32Array(32); for (let i = 1; i < 32; i++) im[i] = 2 / (i * Math.PI) * Math.sin(i * Math.PI * .25);
    this.pulse = ctx.createPeriodicWave(re, im);
    this.sync(song, true);
  }
  strip(T) {
    let s = this.strips.get(T.id); if (s) return s;
    const c = this.ctx; s = { in: c.createGain(), drv: c.createWaveShaper(), post: c.createGain(), cut: c.createBiquadFilter(), duck: c.createGain(), pan: c.createStereoPanner(), vol: c.createGain(), rev: c.createGain(), dly: c.createGain(), an: c.createAnalyser(), k: -1 };
    s.cut.type = 'lowpass'; s.an.fftSize = 256; s.vol.gain.value = 0;
    s.in.connect(s.drv).connect(s.post).connect(s.cut).connect(s.duck).connect(s.pan).connect(s.vol).connect(this.sum);
    s.vol.connect(s.an); s.vol.connect(s.rev).connect(this.rev); s.vol.connect(s.dly).connect(this.dly);
    this.strips.set(T.id, s); this.syncTrack(T, true); return s;
  }
  set(p, v, now) { if (now) p.value = v; else p.setTargetAtTime(v, this.ctx.currentTime, .015); }
  syncTrack(T, now) {
    const s = this.strips.get(T.id); if (!s) return this.strip(T);
    const solo = this.song.tracks.some(t => t.solo) || this.song.vox?.tr.solo, on = !T.mute && (!solo || T.solo);
    this.set(s.vol.gain, on ? volGain(T.vol) : 0, now); this.set(s.pan.pan, T.pan, now);
    this.set(s.rev.gain, T.rev, now); this.set(s.dly.gain, T.dly * .8, now); this.set(s.cut.frequency, cutHz(T.cut), now);
    const k = T.p.drv || 0;
    if (s.k !== k) { s.k = k; if (k < .01) { s.drv.curve = null; s.post.gain.value = 1; } else { const a = 1 + k * 14, cu = new Float32Array(1025); for (let i = 0; i < 1025; i++) cu[i] = Math.tanh((i / 512 - 1) * a); s.drv.curve = cu; s.post.gain.value = T.kind === 'drum' ? 1 / (1 + k * .6) : .17 / Math.tanh(.24 * a); } }
  }
  sync(song, now) {
    this.song = song; const M = song.master;
    for (const [id, s] of this.strips) if (id !== 'vox' && !song.tracks.some(t => t.id === id)) { s.vol.disconnect(); this.strips.delete(id); }
    song.tracks.forEach(T => this.syncTrack(T, now)); if (song.vox) this.syncTrack(song.vox.tr, now);
    this.set(this.out.gain, volGain(M.vol), now);
    const rt = M.retro || 0; this.set(this.rlp.frequency, rt < .02 ? 20000 : 16000 * 2 ** (-rt * 2.6), now); // retro: fewer bits and less treble, like old sound chips
    if (rt !== this.rk) { this.rk = rt; if (rt < .02) this.crush.curve = null; else { const N = 4097, q = 2 ** (9.5 - rt * 5), cu = new Float32Array(N); for (let i = 0; i < N; i++) cu[i] = Math.round((i / (N - 1) * 2 - 1) * q) / q; this.crush.curve = cu; } }
    const f = M.filter; // DJ filter: left cuts highs, right cuts lows
    this.set(this.lp.frequency, f < -.02 ? cutHz(1 + f * .8) : 20000, now); this.set(this.hp.frequency, f > .02 ? 20 * 2 ** (f * 7) : 10, now);
    const b = 60 / song.bpm; this.set(this.dl.delayTime, Math.min(1.9, b * .75), now); this.set(this.dr.delayTime, Math.min(1.9, b * .75), now);
    this.set(this.vin.gain, this.vinOn ? M.crackle * .5 : 0, now);
  }
  /* sung lines: started a beat early because consonants come before the beat; late starts skip in */
  vox(song, abs, t, S) {
    const f = this.voxOn ||= new Map(); if (abs === 0) f.clear();
    for (const c of song.vox.clips) { const a = c.bar * 16; if (f.has(c.id) || abs < a - 6 || abs >= a + c.bars * 16) continue; const r = Vox.get(song, c); if (!r) continue;
      const at = t + (a - abs) * S + r.t0, now = this.ctx.currentTime, src = this.ctx.createBufferSource(), late = Math.max(0, now + .005 - at); if (late > r.b.duration) continue; src.buffer = r.b; const g = this.ctx.createGain(); g.gain.value = 1.5; src.connect(g).connect(this.strip(song.vox.tr).in); src.start(at + late, late); f.set(c.id, { src, g, t: at - r.t0, end: at + r.b.duration, seg: r.seg }); }
  }
  voxStop(id) { for (const [k, v] of this.voxOn || []) if (id == null || k === id) { v.g.gain.setTargetAtTime(0, this.ctx.currentTime, .01); try { v.src.stop(this.ctx.currentTime + .08); } catch (e) { /* already over */ } this.voxOn.delete(k); } }
  crackle(on) { this.vinOn = on; this.sync(this.song); }
  /* one note; dur null = hold until the returned function is called */
  note(T, t, m, dur, v) {
    const c = this.ctx, st = this.strip(T);
    if (T.kind === 'drum') { this.drum(T, st, t, dur || .5, v); if (T.role === 'kick') this.duckAll(t, v); return () => {}; }
    const p = T.p, f = mtof(m), amp = c.createGain(), flt = c.createBiquadFilter(), src = [], pk = .24 * p.g * v;
    flt.type = 'lowpass'; flt.Q.value = p.res; const base = Math.min(19000, cutHz(p.cut));
    if (p.env > .01) { flt.frequency.setValueAtTime(Math.min(19500, base * 2 ** (p.env * 6 * (.5 + v / 2))), t); flt.frequency.setTargetAtTime(base, t + .005, p.fd / 2.5); } else flt.frequency.value = base;
    flt.connect(amp).connect(st.in);
    const osc = (ty, fr, det, lv, dest) => {
      const o = c.createOscillator(); if (ty === 'pulse') o.setPeriodicWave(this.pulse); else o.type = ty; o.frequency.value = fr; o.detune.value = det;
      if (p.pd > .01) { o.frequency.setValueAtTime(fr * (1 + p.pd * 3), t); o.frequency.exponentialRampToValueAtTime(fr, t + .06); }
      if (lv !== 1) { const g = c.createGain(); g.gain.value = lv; o.connect(g).connect(dest); } else o.connect(dest); src.push(o); return o;
    };
    const main = [], U = Math.round(p.uni);
    if (U > 1) { const L = c.createStereoPanner(), R = c.createStereoPanner(); L.pan.value = -.7; R.pan.value = .7; L.connect(flt); R.connect(flt); for (let i = 0; i < U; i++) main.push(osc(p.o1, f, (i / (U - 1) * 2 - 1) * p.det, 1.25 / Math.sqrt(U), i % 2 ? R : L)); }
    else main.push(osc(p.o1, f, 0, 1, flt));
    if (p.mx > .01) main.push(osc(p.o2, f * 2 ** (p.st / 12), 3, p.mx, flt));
    if (p.fm > .01) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * p.fr; g.gain.setValueAtTime(p.fm * f * 1.6 * (.4 + .6 * v), t); g.gain.setTargetAtTime(p.fm * f * .12, t, p.fd / 2); o.connect(g); g.connect(main[0].frequency); src.push(o); }
    if (p.vib > .01) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = 5.3; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(p.vib * 40, t + .35); o.connect(g); main.forEach(x => g.connect(x.detune)); src.push(o); }
    if (p.nz > .005) { const n = c.createBufferSource(), g = c.createGain(); n.buffer = this.noise; n.loop = true; g.gain.value = p.nz * 2; n.connect(g).connect(flt); src.push(n); }
    const A = Math.max(.002, p.a);
    amp.gain.setValueAtTime(0, t); amp.gain.linearRampToValueAtTime(pk, t + A); amp.gain.setTargetAtTime(pk * p.s, t + A, Math.max(.01, p.d / 2.5));
    src.forEach(o => o.start(t)); let done = false;
    const rel = at => { if (done) return; done = true; const e = Math.max(at, t + A + .001), k = Math.max(.006, p.r / 3); amp.gain.setTargetAtTime(0, e, k); src.forEach(o => o.stop(e + k * 7)); };
    src[0].onended = () => { amp.disconnect(); flt.disconnect(); };
    if (dur != null) rel(t + dur); return rel;
  }
  duckAll(t, v) {
    const a = this.song.master.pump * v; if (a < .02) return;
    for (const T of this.song.tracks) { if (T.kind === 'drum') continue; const g = this.strip(T).duck.gain; g.setTargetAtTime(1 - a * .85, t, .006); g.setTargetAtTime(1, t + .05, .085); }
  }
  drum(T, st, t, dur, v) {
    const c = this.ctx, p = T.p, tn = 2 ** (p.tune / 12), D = p.dec, B = p.tone; v *= DRUM_GAIN[p.ty];
    const env = (g, pk, dec, at = t) => { g.gain.setValueAtTime(pk, at); g.gain.exponentialRampToValueAtTime(.0004, at + dec); };
    const nz = (ty, fr, q, pk, dec, at = t) => { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = ty; f.frequency.value = Math.min(19000, fr); f.Q.value = q; g.gain.value = 0; env(g, pk, dec, at); s.connect(f).connect(g).connect(st.in); s.start(at, Math.random() * 1.2, dec + .05); return { f, g }; };
    const ton = (ty, f0, f1, sw, pk, dec) => { const o = c.createOscillator(), g = c.createGain(); o.type = ty; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + sw); env(g, pk, dec); o.connect(g).connect(st.in); o.start(t); o.stop(t + dec + .03); };
    switch (p.ty) {
      case 'kick': ton('sine', (150 + B * 90) * tn, 47 * tn, .07 + D * .06, .95 * v, .14 + D * .55); if (B > .05) nz('highpass', 2500, .7, .28 * B * v, .018); break;
      case 'snare': ton('triangle', 240 * tn, 165 * tn, .05, .42 * v, .1 + D * .1); nz('highpass', 900 + B * 1800, .6, .5 * v, .07 + D * .32); break;
      case 'clap': [0, .011, .023].forEach(o => nz('bandpass', (1100 + B * 900) * tn, 1.4, .75 * v, .02, t + o)); nz('bandpass', (1100 + B * 900) * tn, 1.1, .75 * v, .08 + D * .3, t + .032); break;
      case 'rim': ton('triangle', 820 * tn, 780 * tn, .02, .4 * v, .03 + D * .06); nz('bandpass', 2600 * tn, 3, .35 * v, .02 + D * .04); break;
      case 'hat': nz('highpass', (6000 + B * 3500) * tn, .8, .34 * v, .025 + D * D * .5); break;
      case 'shaker': { const x = nz('bandpass', (5200 + B * 3000) * tn, 1.2, .3 * v, .05 + D * .16); x.g.gain.cancelScheduledValues(t); x.g.gain.setValueAtTime(.001, t); x.g.gain.linearRampToValueAtTime(.32 * v, t + .02); x.g.gain.exponentialRampToValueAtTime(.0004, t + .05 + D * .16); break; }
      case 'tom': ton('sine', 210 * tn, 95 * tn, .14, .75 * v, .18 + D * .45); nz('lowpass', 1200, .5, .15 * B * v, .05); break;
      case 'bell': ton('square', 562 * tn, 562 * tn, 0, .16 * v, .06 + D * .4); ton('square', 845 * tn, 845 * tn, 0, .13 * v, .06 + D * .35); break;
      case 'chip': { const s = nz('lowpass', (1500 + B * 12000) * tn, .4, .34 * v, .03 + D * .3); s.f.Q.value = 0; break; }
      case 'crash': nz('highpass', (3500 + B * 3000) * tn, .5, .3 * v, .6 + D * 2.4); nz('bandpass', 6200 * tn, 2, .16 * v, .4 + D * 1.6); break;
      case 'riser': { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; f.type = 'bandpass'; f.Q.value = 1 + B * 5; f.frequency.setValueAtTime(300 * tn, t); f.frequency.exponentialRampToValueAtTime(8500 * tn, t + dur); g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(.32 * v, t + dur * .97); g.gain.linearRampToValueAtTime(0, t + dur); s.connect(f).connect(g).connect(st.in); s.start(t); s.stop(t + dur + .02); }
    }
  }
}

const PAT = 64; // sixteenth steps in a pattern (4 bars)
/* fire everything that starts inside one sixteenth step */
function playStep(rig, song, slot, step, t, only, onHit) {
  const S = 60 / song.bpm / 4, sw = step % 2 ? S * song.swing : 0;
  const vx = only == null && song.vox?.on && song.vox.clips.length ? song.vox : null, bar = slot * 4 + (step >> 4), hush = vx && vx.room && !vx.tr.mute && vx.clips.some(c => bar >= c.bar && bar < c.bar + c.bars);
  if (vx) rig.vox(song, slot * PAT + step, t, S);
  for (const T of song.tracks) {
    if (hush && T.role === 'lead') continue;
    const pi = only != null ? only : song.arr.cells[T.id]?.[slot] ?? -1; if (pi < 0 || !song.pats[pi]) continue;
    for (const N of song.pats[pi].n[T.id] || []) if (Math.floor(N[0]) === step) { const at = t + sw + (N[0] % 1) * S; rig.note(T, at, N[1], N[2] * S * .97, N[3]); onHit && onHit(T, at, N); }
  }
}
const slotCount = song => song.arr.sec.length;

/* whole song -> AudioBuffer. loop=true renders twice and keeps the second pass so tails wrap round */
async function renderSong(song, loop, onProgress) {
  const sr = 44100, S = 60 / song.bpm / 4, one = slotCount(song) * PAT * S, passes = loop ? 2 : 1, len = one * passes + (loop ? 0 : 3);
  const ctx = new OfflineAudioContext(2, Math.ceil(len * sr), sr), rig = new Rig(ctx, song); rig.vinOn = true; rig.sync(song, true);
  // Notes are added one bar at a time while the render is paused: a context holding every note at once is many times slower.
  const bars = slotCount(song) * 4 * passes, B = 16 * S, bar = b => { const x = b % (slotCount(song) * 4); for (let s = 0; s < 16; s++) playStep(rig, song, x >> 2, (x % 4) * 16 + s, b * B + s * S); };
  let q = .25;
  if (ctx.suspend) { bar(0); for (let b = 1; b < bars; b++) ctx.suspend(b * B - .05).then(() => { bar(b); if (b / bars >= q) { onProgress(q); q += .25; } ctx.resume(); }); }
  else for (let b = 0; b < bars; b++) bar(b);
  const buf = await ctx.startRendering(); const a = loop ? Math.round(one * sr) : 0, z = loop ? Math.round(one * 2 * sr) : buf.length;
  return { sr, L: buf.getChannelData(0).subarray(a, z), R: buf.getChannelData(1).subarray(a, z) };
}
function toWav({ sr, L, R }) {
  const n = L.length, b = new ArrayBuffer(44 + n * 4), d = new DataView(b), w = (o, s) => { for (let i = 0; i < s.length; i++) d.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); d.setUint32(4, 36 + n * 4, true); w(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 2, true); d.setUint32(24, sr, true); d.setUint32(28, sr * 4, true); d.setUint16(32, 4, true); d.setUint16(34, 16, true); w(36, 'data'); d.setUint32(40, n * 4, true);
  const o = new Int16Array(b, 44); for (let i = 0; i < n; i++) { o[i * 2] = Math.max(-1, Math.min(1, L[i])) * 32767; o[i * 2 + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; }
  return new Blob([b], { type: 'audio/wav' });
}
async function toMp3({ sr, L, R }, onProgress) {
  if (!window.lamejs) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/lamejs@1.2.1/lame.min.js'; s.onload = ok; s.onerror = () => no(new Error('The MP3 encoder could not load. Try WAV.')); document.head.appendChild(s); });
  const enc = new lamejs.Mp3Encoder(2, sr, 192), out = [], B = 1152, i16 = a => { const o = new Int16Array(a.length); for (let i = 0; i < a.length; i++) o[i] = Math.max(-1, Math.min(1, a[i])) * 32767; return o; };
  let q = .25; for (let i = 0; i < L.length; i += B) { const e = enc.encodeBuffer(i16(L.subarray(i, i + B)), i16(R.subarray(i, i + B))); if (e.length) out.push(new Uint8Array(e)); if (i / L.length >= q) { onProgress(q); q += .25; await new Promise(r => setTimeout(r)); } }
  const e = enc.flush(); if (e.length) out.push(new Uint8Array(e)); return new Blob(out, { type: 'audio/mpeg' });
}
function toMidi(song) {
  const TPS = 120, vl = n => { const o = [n & 127]; while (n >>= 7) o.unshift(n & 127 | 128); return o; }, str = s => [...s].map(c => c.charCodeAt(0) & 127), u32 = n => [n >>> 24, n >> 16 & 255, n >> 8 & 255, n & 255];
  const chunk = d => [...str('MTrk'), ...u32(d.length), ...d], us = Math.round(6e7 / song.bpm), out = [chunk([0, 255, 81, 3, us >> 16 & 255, us >> 8 & 255, us & 255, 0, 255, 47, 0])];
  const GM = { kick: 36, snare: 38, clap: 39, rim: 37, hat: 42, shaker: 70, tom: 45, bell: 56, chip: 38, crash: 49, riser: 55 }; let ch = 0;
  song.tracks.forEach(T => {
    const drum = T.kind === 'drum'; let C = 9; if (!drum) { C = ch % 15; if (C >= 9) C++; ch++; }
    const ev = []; (song.arr.cells[T.id] || []).forEach((pi, sl) => (pi < 0 ? [] : song.pats[pi]?.n[T.id] || []).forEach(([s, n, l, v]) => { const at = Math.round(((sl * PAT) + s + (Math.floor(s) % 2 ? song.swing : 0)) * TPS), k = drum ? GM[T.p.ty] : n; ev.push([at, 1, [144 | C, k, Math.max(1, Math.min(127, v * 110 | 0))]], [at + Math.max(20, l * TPS * .95 | 0), 0, [128 | C, k, 0]]); }));
    ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const nm = str(T.name).slice(0, 60), d = [0, 255, 3, nm.length, ...nm]; let last = 0; for (const [t, , b] of ev) { d.push(...vl(t - last), ...b); last = t; } d.push(0, 255, 47, 0); out.push(chunk(d));
  });
  if (song.vox?.clips.length) { // the sung line, with its syllables as lyrics
    const ev = [], d = [0, 255, 3, 5, ...str('Voice')]; for (const c of song.vox.clips) for (const n of c.notes) { const at = Math.round((c.bar * 16 + n.s) * TPS), k = Math.max(0, Math.min(127, Math.round(n.n))), tx = str(n.tx + (n.wi ? '' : '-')).slice(0, 60); ev.push([at, 1, [255, 5, tx.length, ...tx]], [at, 2, [144 | 15, k, 100]], [at + Math.max(20, n.l * TPS * .95 | 0), 0, [128 | 15, k, 0]]); }
    ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]); let last = 0; for (const [t, , b] of ev) { d.push(...vl(t - last), ...b); last = t; } d.push(0, 255, 47, 0); out.push(chunk(d)); }
  return new Blob([new Uint8Array([...str('MThd'), 0, 0, 0, 6, 0, 1, 0, out.length, TPS * 4 >> 8, TPS * 4 & 255, ...out.flat()])], { type: 'audio/midi' });
}
