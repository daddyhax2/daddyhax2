/* The singer. Runs in a worker (or on the page if workers are blocked).
   Turns timed, pitched syllables into audio from the voice banks in this folder. */
const V_PH = 'aa ae ah ao aw ax ay eh er ey ih iy ow oy uh uw b ch d dh f g hh jh k l m n ng p r s t th v w y z zh sh pau'.split(' ');
const V_ID = Object.fromEntries(V_PH.map((p, i) => [p, i])), V_NP = V_PH.length, V_BANDS = 46, V_W = V_BANDS + 4, V_SR = 24000, V_HOP = 120, V_N = 1024;
const V_LEN = { b: .06, d: .055, g: .065, p: .085, t: .08, k: .085, ch: .11, jh: .09, s: .11, sh: .115, z: .09, zh: .09, f: .095, th: .09, v: .06, dh: .05, hh: .07, l: .06, r: .06, w: .06, y: .055, m: .07, n: .065, ng: .08 };
const vBanks = {};
function vBank(name) {
  if (vBanks[name]) return vBanks[name]; const s = atob(self.VOICE_DATA[name]), u = new Int8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  const n = V_NP * V_NP, off = new Int32Array(n), a = new Uint8Array(n), b = new Uint8Array(n); let o = n * 2; for (let i = 0; i < n; i++) { a[i] = u[i * 2]; b[i] = u[i * 2 + 1]; off[i] = o; o += (a[i] + b[i]) * V_W; }
  return vBanks[name] = { u, off, a, b };
}
/* in-place complex FFT, size V_N */
const vFft = (() => { const N = V_N, L = Math.log2(N), rev = new Uint16Array(N), C = new Float64Array(N / 2), S = new Float64Array(N / 2); for (let i = 0; i < N; i++) { let r = 0; for (let b = 0; b < L; b++) r |= (i >> b & 1) << (L - 1 - b); rev[i] = r; } for (let i = 0; i < N / 2; i++) { C[i] = Math.cos(2 * Math.PI * i / N); S[i] = Math.sin(2 * Math.PI * i / N); }
  return (re, im, inv) => { for (let i = 0; i < N; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } } const sg = inv ? 1 : -1;
    for (let sz = 2; sz <= N; sz *= 2) { const h = sz / 2, st = N / sz; for (let i = 0; i < N; i += sz) for (let k = 0; k < h; k++) { const wr = C[k * st], wi = sg * S[k * st], p = i + k, q = p + h, xr = re[q] * wr - im[q] * wi, xi = re[q] * wi + im[q] * wr; re[q] = re[p] - xr; im[q] = im[p] - xi; re[p] += xr; im[p] += xi; } } if (inv) for (let i = 0; i < N; i++) { re[i] /= N; im[i] /= N; } }; })();

/* notes [{t,dur,m,on:[..],nu:'ae',co:[..],v,to}] -> phone segments with real times. The vowel lands on the beat. */
function vTimeline(notes) {
  const seg = [], sum = (a, k) => a.reduce((s, p) => s + V_LEN[p] * k, 0);
  notes.forEach((n, i) => {
    const pv = notes[i - 1], nx = notes[i + 1], room = pv ? n.t - pv.t : 1, on = sum(n.on, 1), k = on ? Math.min(1, room * .5 / on) : 1, st = n.t - on * k;
    let last = seg.at(-1), pe = last ? last.e : 0; if (last && (st - pe > .05)) seg.push({ p: 'pau', s: pe, e: st, n: i });
    let x = st; for (const p of n.on) { const d = V_LEN[p] * k; seg.push({ p, s: x, e: x + d, n: i }); x += d; }
    let end = n.t + n.dur; if (nx) { const no = sum(nx.on, 1), r = nx.t - n.t, nk = no ? Math.min(1, r * .5 / no) : 1, lim = nx.t - no * nk; if (end > lim - .05) end = lim; }
    end = Math.max(end, n.t + .04); const co = sum(n.co, 1.05), ck = co ? Math.min(1, (end - n.t) * .5 / co) : 1; const ve = end - co * ck; seg.push({ p: n.nu, s: n.t, e: ve, n: i }); x = ve; for (const p of n.co) { const d = V_LEN[p] * 1.05 * ck; seg.push({ p, s: x, e: x + d, n: i }); x += d; }
  });
  const f = seg[0], l = seg.at(-1); seg.unshift({ p: 'pau', s: f.s - .06, e: f.s, n: 0 }); seg.push({ p: 'pau', s: l.e, e: l.e + .12, n: notes.length - 1 }); return seg;
}
/* o: bank, shift (voice size), breath, vib, glide, bright, whisper, robot, seed. Returns samples plus the time of sample 0 */
function vSing(notes, o) {
  if (!notes.length) return { pcm: new Float32Array(1), t0: 0, seg: [] };
  const B = vBank(o.bank), seg = vTimeline(notes), t0 = seg[0].s, T = seg.at(-1).e - t0, F = Math.ceil(T * V_SR / V_HOP) + 1, out = new Float32Array(F * V_HOP + V_N), N = V_N, H = N / 2;
  let sd = o.seed || 1; const rnd = () => { sd = sd * 1664525 + 1013904223 >>> 0; return sd / 4294967296; };
  // where each output bin reads from in the bank, after resizing the voice
  const bi = new Uint8Array(H + 1), bf = new Float64Array(H + 1), ab = new Float64Array(H + 1), ext = new Float64Array(H + 1), tilt = new Float64Array(H + 1), mt = 1127 * Math.log(1 + 8000 / 700);
  for (let k = 0; k <= H; k++) { const f = k * V_SR / N, g = f / o.shift, c = Math.min(g, 7700), x = 1127 * Math.log(1 + c / 700) / mt * (V_BANDS - 1); bi[k] = Math.min(V_BANDS - 2, x | 0); bf[k] = x - bi[k]; ab[k] = c < 500 ? 0 : c < 2000 ? (c - 500) / 1500 : c < 4500 ? 1 + (c - 2000) / 2500 : c < 7000 ? 2 + (c - 4500) / 2500 : 3; ext[k] = g > 7700 ? (7700 - g) / 1000 * 4 : 0; tilt[k] = f > 700 ? Math.log2(f / 700) * o.bright : 0; if (f < 90) tilt[k] -= 24; }
  // pitch line in semitones
  const pit = new Float64Array(F), amp = new Float64Array(F); { let ni = 0, y = notes[0].m - (o.robot ? 0 : 1.5), dr = 0; const tc = Math.max(.004, o.glide * .11);
    for (let i = 0; i < F; i++) { const t = t0 + i * V_HOP / V_SR; while (ni < notes.length - 1 && t >= notes[ni + 1].t - .045) { ni++; if (notes[ni].t - (notes[ni - 1].t + notes[ni - 1].dur) > .15 && !o.robot) y = notes[ni].m - 1.2; } const n = notes[ni], q = Math.max(0, Math.min(1, (t - n.t) / n.dur)), tg = n.m + (n.to || 0) * q; if (o.robot) y = tg; else y += (tg - y) * (1 - Math.exp(-V_HOP / V_SR / tc));
      dr += (rnd() - .5) * .03 - dr * .02; const vt = t - n.t - .22, vd = vt > 0 && n.dur > .35 ? Math.min(1, vt / .3) * o.vib * .75 : 0; pit[i] = y + (o.robot ? 0 : dr + vd * Math.sin(2 * Math.PI * 5.6 * t)); amp[i] = n.v * (n.dur > .5 && q > .75 ? 1 - (q - .75) * 1.1 : 1); } }
  const e = new Float64Array(V_W), lr = new Float64Array(N), li = new Float64Array(N), hr = new Float64Array(H + 1), hi = new Float64Array(H + 1), nr = new Float64Array(N), nm = new Float64Array(N); let si = 0, next = 0; const U = B.u;
  const take = (pi, part, x, w) => { // add w * frame x (0..1 through that half) of a transition
    const cnt = part ? B.b[pi] : B.a[pi], base = B.off[pi] + (part ? B.a[pi] * V_W : 0), z = Math.max(0, Math.min(1, x)) * (cnt - 1), j = z | 0, f = z - j, p = base + j * V_W, q = j < cnt - 1 ? p + V_W : p; for (let k = 0; k < V_W; k++) e[k] += w * (U[p + k] * (1 - f) + U[q + k] * f); };
  for (let i = 0; i < F; i++) {
    const t = t0 + i * V_HOP / V_SR; while (si < seg.length - 1 && t >= seg[si].e) si++; const g = seg[si], pv = seg[si - 1], nx = seg[si + 1], id = V_ID[g.p]; e.fill(0);
    const pa = pv && V_ID[pv.p] * V_NP + id, pb = nx && id * V_NP + V_ID[nx.p]; const da = pv ? B.b[pa] * .005 : 0, db = nx ? B.a[pb] * .005 : 0, D = g.e - g.s, u = t - g.s;
    if (!pv) take(pb, 0, u / D, 1); else if (!nx) take(pa, 1, u / D, 1);
    else { const hold = Math.max(D * .12, id < 16 ? D - da - db : 0), sc = (D - hold) / (da + db), A = da * sc; if (u < A) take(pa, 1, u / A, 1); else if (u < A + hold) { const w = (u - A) / hold; take(pa, 1, 1, 1 - w); take(pb, 0, 0, w); } else take(pb, 0, (u - A - hold) / Math.max(1e-4, D - A - hold), 1); }
    // spectrum -> minimum-phase response, voiced part and breath part
    const jit = o.robot ? 0 : (rnd() - .5) * .5; for (let k = 0; k <= H; k++) { const b = bi[k], v = ((e[b] * (1 - bf[k]) + e[b + 1] * bf[k]) * .75 + ext[k] + tilt[k] + jit) * .115129; lr[k] = v; li[k] = 0; if (k && k < H) { lr[N - k] = v; li[N - k] = 0; } }
    vFft(lr, li, true); for (let k = 1; k < H; k++) { lr[k] *= 2; lr[N - k] = 0; } li.fill(0); vFft(lr, li, false);
    for (let k = 0; k < N; k++) { nr[k] = k < 240 ? (rnd() + rnd() + rnd() - 1.5) * 2 * Math.sin(Math.PI * (k + .5) / 240) : 0; nm[k] = 0; } vFft(nr, nm, false);
    for (let k = 0; k <= H; k++) { const m = Math.exp(lr[k]), c = m * Math.cos(li[k]), s = m * Math.sin(li[k]); let a = ab[k], j = Math.min(2, a | 0); a = Math.max(0, Math.min(1, (e[V_BANDS + j] * (1 - a + j) + e[V_BANDS + j + 1] * (a - j)) / 127)); a = o.whisper ? 1 : o.robot && a < .6 ? a * .3 : Math.min(1, a + o.breath * (.1 + .35 * k / H)); const v = Math.sqrt(1 - a * a), nR = (c * nr[k] - s * nm[k]) * a, nI = (c * nm[k] + s * nr[k]) * a, vR = c * v, vI = s * v; hr[k] = 0; // pack two real signals in one transform
      lr[k] = vR - nI; li[k] = vI + nR; if (k && k < H) { lr[N - k] = vR + nI; li[N - k] = -vI + nR; } else { li[k] = nR; lr[k] = vR; } }
    vFft(lr, li, true); const G = amp[i], at = i * V_HOP; for (let k = 0; k < 720; k++) out[at + k] += li[k] * G * (o.whisper ? .55 : 1);
    if (!o.whisper) { const P = V_SR / (440 * 2 ** ((pit[i] - 69) / 12)); if (next < at) next = at; while (next < at + V_HOP) { const j = next | 0, f = next - j, a = Math.sqrt(P) * G; let p = 0; for (let k = 0; k < 900; k++) { const x = lr[k] * (k > 700 ? (900 - k) / 200 : 1); out[j + k] += a * (x * (1 - f) + p * f); p = x; } next += P; } }
  }
  return { pcm: out, t0, seg: seg.map(s => [s.p, s.s, s.e]) };
}
/* several voices mixed to stereo: parts [{notes,o,pan,g,delay}] */
function vMix(parts) {
  const r = parts.map(p => ({ ...vSing(p.notes, p.o), p })).filter(x => x.pcm.length > 1); if (!r.length) return { t0: 0, L: new Float32Array(1), R: new Float32Array(1), seg: [] };
  const t0 = Math.min(...r.map(x => x.t0 + (x.p.delay || 0))), end = Math.max(...r.map(x => x.t0 + (x.p.delay || 0) + x.pcm.length / V_SR)), n = Math.ceil((end - t0) * V_SR) + 2, L = new Float32Array(n), R = new Float32Array(n);
  for (const x of r) { const o = Math.round((x.t0 + (x.p.delay || 0) - t0) * V_SR), a = (x.p.pan || 0) * .25 * Math.PI + .25 * Math.PI, gl = Math.cos(a) * 1.41 * x.p.g, gr = Math.sin(a) * 1.41 * x.p.g; for (let i = 0; i < x.pcm.length && o + i < n; i++) { L[o + i] += x.pcm[i] * gl; R[o + i] += x.pcm[i] * gr; } }
  return { t0, L, R, seg: r[0].seg };
}
if (typeof document === 'undefined' && typeof importScripts === 'function') onmessage = e => { const { id, parts } = e.data; try { parts.forEach(p => { if (!self.VOICE_DATA?.[p.o.bank]) importScripts(p.o.bank + '.js'); }); const r = vMix(parts); postMessage({ id, ...r }, [r.L.buffer, r.R.buffer]); } catch (err) { postMessage({ id, err: String(err) }); } };
