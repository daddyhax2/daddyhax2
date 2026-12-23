/* Afterburn: all sound is synthesised with WebAudio. */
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
      const trem = c.createGain(), lfo = this.lfo = c.createOscillator(), depth = gain(.45, trem.gain); trem.gain.value = .6; lfo.type = 'square'; lfo.connect(depth); lfo.start(); this.lp.disconnect(); this.lp.connect(trem).connect(this.eng);
      this.osc = [['sawtooth', 1, .5], ['sawtooth', 1.02, .45], ['square', .5, .35]].map(([t, m, v]) => { const o = c.createOscillator(); o.type = t; o.connect(gain(v, this.lp)); o.start(); return { o, m }; });
      this.wind = loop('bandpass', 700, .5); this.skid = loop('bandpass', 1900, 5); this.jet = loop('lowpass', 900, 1); this.pass = loop('bandpass', 500, 1.2); this.whine = c.createOscillator(); this.whine.type = 'triangle'; this.whineG = gain(0, this.world); this.whine.connect(this.whineG); this.whine.start();
    } catch (e) { this.ctx = null; }
  },
  mute(m) { this.muted = m; if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : .6, this.ctx.currentTime, .03); },
  active(on) { if (this.ctx) this.world.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, .12); },
  update(v, throttle, slip, boost, near, rel) {
    if (!this.ctx) return; const t = this.ctx.currentTime, set = (p, x, k = .05) => p.setTargetAtTime(x, t, k), r = clamp(v / 230, 0, 1.3), f = 52 + r * 88 + (boost ? 24 : 0) + throttle * 10;
    this.osc.forEach(({ o, m }) => set(o.frequency, f * m, .07)); set(this.lfo.frequency, 13 + r * 34, .1); set(this.lp.frequency, 300 + r * 1300 + throttle * 700 + (boost ? 900 : 0)); set(this.eng.gain, .13 + throttle * .13);
    set(this.whine.frequency, 380 + r * 1500, .12); set(this.whineG.gain, .008 + r * .022); set(this.wind.g.gain, r * r * .2); set(this.skid.g.gain, slip * .1); set(this.jet.g.gain, boost ? .6 : throttle * .1, .08);
    set(this.pass.g.gain, 1.1 * Math.max(0, 1 - near / 90) ** 2); set(this.pass.b.frequency, clamp(520 + rel * 4, 200, 1200), .1);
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
