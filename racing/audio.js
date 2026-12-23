/* Redline Cove: all sound is synthesised with WebAudio. */
'use strict';
const Sound = {
  ctx: null, muted: false,
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try {
      const c = this.ctx = new AC(), gain = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
      const comp = c.createDynamicsCompressor(); comp.connect(c.destination); this.master = gain(this.muted ? 0 : .6, comp);
      this.world = gain(0, this.master);
      const buf = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const loop = (type, f, q) => { const s = c.createBufferSource(), b = c.createBiquadFilter(); s.buffer = buf; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; const g = gain(0, this.world); s.connect(b).connect(g); s.start(); return { b, g }; };
      this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = 2; this.eng = gain(.2, this.world); this.lp.connect(this.eng);
      this.osc = [['sawtooth', 1, .5], ['square', .5, .4], ['sawtooth', 1.51, .2]].map(([t, m, v]) => { const o = c.createOscillator(); o.type = t; o.connect(gain(v, this.lp)); o.start(); return { o, m }; });
      this.wind = loop('bandpass', 700, .5); this.skid = loop('bandpass', 1900, 5); this.jet = loop('lowpass', 900, 1); this.dirt = loop('lowpass', 260, 1);
    } catch (e) { this.ctx = null; }
  },
  mute(m) { this.muted = m; if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : .6, this.ctx.currentTime, .03); },
  active(on) { if (this.ctx) this.world.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, .12); },
  update(v, throttle, slip, nitro, off) {
    if (!this.ctx) return; const t = this.ctx.currentTime, set = (p, x, k = .05) => p.setTargetAtTime(x, t, k);
    const edges = [0, 16, 30, 45, 60, 75, 130]; let g = 1; while (g < 6 && v > edges[g]) g++;
    const rpm = clamp((v - edges[g - 1] * .55) / (edges[g] - edges[g - 1] * .55), .12, 1.05), f = 48 + rpm * 118 + g * 5;
    this.osc.forEach(({ o, m }) => set(o.frequency, f * m, .04)); set(this.lp.frequency, 350 + rpm * 1500 + throttle * 900); set(this.eng.gain, .1 + throttle * .1);
    set(this.wind.g.gain, (v / 90) ** 2 * .22); set(this.skid.g.gain, slip * .2); set(this.jet.g.gain, nitro ? .5 : 0, .08); set(this.dirt.g.gain, off ? .55 * Math.min(1, v / 30) : 0);
  },
  tone(f, len = .18, type = 'square', vol = .16, slide = 1) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * slide, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(this.master); o.start(); o.stop(t + len);
  },
  hit(p) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; b.type = 'lowpass'; b.frequency.value = 500 + p * 900;
    g.gain.setValueAtTime(clamp(p, .1, 1) * .7, t); g.gain.exponentialRampToValueAtTime(.001, t + .28); s.connect(b).connect(g).connect(this.master); s.start(t, Math.random()); s.stop(t + .3);
  },
  arp(list, gap = .09) { list.forEach((f, i) => setTimeout(() => this.tone(f, .22, 'triangle', .3), i * gap * 1000)); }
};
