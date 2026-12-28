"""singer.py - turns lyrics + a melody into a sung voice.
A neural voice says the line, the model's own timing tells us where every sound falls,
then each vowel is stretched onto its note and re-pitched (WORLD vocoder).
Voice: en_US-joe-medium (Piper), CC0, from the npm package "vowel-lab-voices-float".
  needs: pip install piper-tts onnx onnxruntime pyworld numpy ; SINGER_MODEL=path/to/float.onnx
"""
import os, warnings, hashlib, pickle; warnings.filterwarnings('ignore')
import numpy as np
SR, HOP, FP = 22050, 256, 5.0
VOW = set('aæɑɐɒəɚɜɝɛeiɪoɔuʊʌᵻ'); GLIDE = {('a', 'ɪ'), ('e', 'ɪ'), ('o', 'ʊ'), ('a', 'ʊ'), ('ɔ', 'ɪ'), ('ɔ', 'ː')}
MARK = set('ˈˌː'); VOICED = set('mnŋlɹwjðvbdɡzʒɾ'); N = dict(c=0, d=2, e=4, f=5, g=7, a=9, b=11); _s = None
CACHE = os.path.join(os.environ.get('TMPDIR', '/tmp'), 'singer_cache')
def note(s):
    i = 1
    while s[i] in '#b': i += 1
    return N[s[0]] + 12 * (int(s[i:]) + 1) + s[1:i].count('#') - s[1:i].count('b')
def _model():
    global _s
    if _s is None:
        import onnx, onnxruntime as ort; m = onnx.load(os.environ['SINGER_MODEL']); m.graph.output.append(onnx.helper.make_tensor_value_info('/Ceil_output_0', onnx.TensorProto.FLOAT, None))
        o = ort.SessionOptions(); o.intra_op_num_threads = 1; _s = ort.InferenceSession(m.SerializeToString(), o)
    return _s
def speak(text, seed=0, slow=1.35):
    """-> phones [(symbol, start s, end s)], world features"""
    key = hashlib.md5(f'{text}|{seed}|{slow}|4'.encode()).hexdigest(); os.makedirs(CACHE, exist_ok=True); path = f'{CACHE}/{key}.pkl'
    if os.path.exists(path): return pickle.load(open(path, 'rb'))
    import onnxruntime as ort, pyworld as pw
    from piper_tts.phoneme_ids import DEFAULT_PHONEME_ID_MAP as M; from piper_tts.phonemize_espeak import EspeakPhonemizer
    ort.set_seed(seed + 1); ph = [p for s in EspeakPhonemizer().phonemize('en-us', text) for p in s if p in M]; ids = [1, 0]; own = [-1, -1]
    for i, p in enumerate(ph): ids += [M[p][0], 0]; own += [i, i]
    ids.append(2); own.append(len(ph)); s = _model()
    wav, dur = s.run(['output', '/Ceil_output_0'], {'input': np.array([ids], np.int64), 'input_lengths': np.array([len(ids)], np.int64), 'scales': np.array([.45, slow, .5], np.float32)})
    t = np.concatenate([[0], np.cumsum(dur.ravel())]) * HOP / SR; own = np.array(own); out = [(p, t[np.where(own == i)[0][0]], t[np.where(own == i)[0][-1] + 1]) for i, p in enumerate(ph)]
    x = np.concatenate([wav.ravel().astype(np.float64), np.zeros(SR // 5)]); f0, tm = pw.harvest(x, SR, f0_floor=60, f0_ceil=320, frame_period=FP); f0 = pw.stonemask(x, f0, tm, SR); on = np.zeros(len(f0), bool)
    for p, a, b in out: on[int(a * 1000 / FP):int(b * 1000 / FP) + 1] = p in VOICED or p in VOW or p == 'ː' or (p in MARK and on[max(0, int(a * 1000 / FP) - 1)])
    k = np.where(f0 > 0)[0]; med = np.median(f0[k]); f0 = np.where((f0 > med * 1.7) | (f0 < med * .55), 0, f0); k = np.where(f0 > 0)[0]; full = np.interp(np.arange(len(f0)), k, f0[k]); f0 = np.where(on, full, 0)  # creaky or not, voiced sounds stay voiced
    sp = pw.cheaptrick(x, f0, tm, SR); ap = pw.d4c(x, f0, tm, SR, threshold=0.0); cap = np.interp(np.arange(ap.shape[1]) * SR / 2 / (ap.shape[1] - 1), [0, 1500, 4000, 8000], [.02, .08, .4, .9]); ap = np.where(on[:, None], np.minimum(ap, cap), ap)
    r = (out, f0, sp.astype(np.float32), ap.astype(np.float32)); pickle.dump(r, open(path, 'wb')); return r
def nuclei(ph):
    """-> [(first phone, last phone)] of each syllable's vowel"""
    out = []; i = 0
    while i < len(ph):
        if ph[i][0] in VOW:
            j = i
            if j + 1 < len(ph) and (ph[j][0], ph[j + 1][0]) in GLIDE: j += 1
            while j + 1 < len(ph) and ph[j + 1][0] == 'ː': j += 1
            out.append((i, j)); i = j + 1
        else: i += 1
    return out
def syllables(text): return len(nuclei(speak(text)[0]))
def parse(tune):
    """'a4:1 b4:.5+c5:.5 -:1' -> syllables [[(start, beats, midi), ...]] ; + is a run on one syllable"""
    t = 0; out = []
    for w in tune.replace('|', ' ').split():
        run = []
        for q in w.split('+'):
            n, d = q.split(':'); d = float(d)
            if n != '-': run.append((t, d, note(n)))
            t += d
        if run: out.append(run)
    return out
def smooth(x, k):
    k = max(1, int(k)); w = np.hanning(2 * k + 1); return np.convolve(np.pad(x, k, 'edge'), w / w.sum(), 'valid')
def sing(text, tune, bpm, tr=0, seed=0, throat=1.0, breath=.0, vib=.22, loose=.012, fix=None):
    """-> (start in beats, mono float audio at 44.1k). throat > 1 is a smaller, brighter singer."""
    import pyworld as pw
    r = np.random.default_rng(seed * 977 + 13); ph, f0, sp, ap = speak(text, seed % 3); nu = nuclei(ph); sy = parse(tune); spb = 60 / bpm
    assert len(nu) == len(sy), f'{text!r}: {len(nu)} syllables sung on {len(sy)} notes: ' + ' '.join(''.join(p[0] for p in ph[a:b + 1]) for a, b in nu)
    b0 = sy[0][0][0]; lead = .35; at = lambda b: (b - b0) * spb + lead; S = []; T = []  # matching points: time in the spoken take, time in the song
    def pt(s, t):
        if T and t <= T[-1] + .004: t = T[-1] + .004
        S.append(s); T.append(t)
    first = next(p for p in ph if p[0] not in MARK and p[0] != ' '); pre = min(.3, ph[nu[0][0]][1] - first[1])
    pt(max(0, first[1] - .04), lead - pre - .04); late = [r.normal() * loose for _ in sy]; late[0] = 0
    for k, ((a, b), run) in enumerate(zip(nu, sy)):
        vs, ve = ph[a][1], ph[b][2]; ts = at(run[0][0]) + late[k]; te = at(run[-1][0] + run[-1][1]); nxt = sy[k + 1][0][0] if k + 1 < len(sy) else None; gap = nxt is None or (at(nxt) - te) > .12
        ne = ph[nu[k + 1][0]][1] if nxt is not None else next((p[1] for p in ph[b + 1:] if p[0] in '.?!,'), ph[-1][2]); cons = max(0, ne - ve)  # the consonants after this vowel
        pt(vs, ts); room = te - ts
        if gap: tail = min(cons, .22); end = te - min(.06, room * .2); 
        else: tail = min(cons, .16 + .1 * min(1, room), room * .5); end = at(nxt) + (late[k + 1] if k + 1 < len(late) else 0) - tail
        D, L = max(.03, end - ts), ve - vs; h = min(.05, L * .3, D * .3); g = min(.11, L * .45, D * .4)
        pt(vs + h, ts + h); two = any(ph[i][0] in 'ɪʊ' for i in range(a + 1, b + 1)); hold = vs + max(h + .01, (L - g) * (.62 if two else .8 if nxt is not None else .5)); pt(hold, end - g); pt(ve, end)
        if gap:
            wb = next((p[1] for p in ph[b + 1:] if p[0] in ' .,?!'), ne) if nxt is not None else ne; wb = min(max(wb, ve), ne); pt(wb, end + min(wb - ve, .2)); 
            if nxt is not None: pt(min(wb + .001, ne), max(end + .22, at(nxt) - min(.2, ne - wb) - .02)) if ne > wb + .01 else None
    n = int((T[-1] + .25) * 1000 / FP); tt = np.arange(n) * FP / 1000; src = np.interp(tt, T, S); src[tt > T[-1]] = S[-1]
    fr = np.clip(src * 1000 / FP + smooth(r.normal(size=n) * 5, 9), 0, len(f0) - 2); i = fr.astype(int); w = (fr - i)[:, None]; P = np.exp((1 - w) * np.log(sp[i]) + w * np.log(sp[i + 1])); A = (1 - w) * ap[i] + w * ap[i + 1]
    pit = np.full(n, np.nan); amp = np.zeros(n); vb = np.zeros(n); vow = np.zeros(n)
    for k, run in enumerate(sy):
        for j, (b, d, m) in enumerate(run):
            a, e = int((at(b) + (late[k] if j == 0 else 0)) * 1000 / FP), int(at(b + d) * 1000 / FP); a = max(0, a); m = (fix(m, b) if fix else m) + tr; pit[a - 14 if j == 0 and a > 14 else a:] = m; amp[a:e] = 1
            if d * spb > .45: vb[a:e] = np.clip((tt[a:e] - tt[a] - .28) / .5, 0, 1)
        a = int(at(run[0][0]) * 1000 / FP); e = int(at(run[-1][0] + run[-1][1]) * 1000 / FP); vow[max(0, a):max(0, e - 14)] = 1
        if k == 0 or at(run[0][0]) - at(sy[k - 1][-1][0] + sy[k - 1][-1][1]) > .12: pit[max(0, a - 6):a + 12] -= np.linspace(.9, 0, 18)[:len(pit[max(0, a - 6):a + 12])]  # scoop into a phrase
    pit = np.where(np.isnan(pit), pit[~np.isnan(pit)][0], pit); pit = smooth(pit, 7) + smooth(r.normal(size=n) * .9, 22) + r.normal() * .03; rate = 5.3 + r.normal() * .25; pit += vib * vb * np.sin(2 * np.pi * rate * tt + r.random() * 6)
    voiced = (f0[np.clip(np.round(fr).astype(int), 0, len(f0) - 1)] > 0) | (vow > 0) & (P[:, :90].sum(1) > np.median(P[:, :90].sum(1)) * .02); F = np.where(voiced, 440 * 2 ** ((pit - 69) / 12), 0)
    if throat != 1: q = np.clip(np.arange(P.shape[1]) / throat, 0, P.shape[1] - 1); j = q.astype(int); j2 = np.minimum(j + 1, P.shape[1] - 1); z = q - j; P = P[:, j] * (1 - z) + P[:, j2] * z; A = A[:, j] * (1 - z) + A[:, j2] * z
    fq = np.linspace(0, 1, A.shape[1]); A = np.clip(A + breath * fq ** .6 * (1 - A), 1e-6, 1 - 1e-6)
    e = 10 * np.log10(P.sum(1) + 1e-12); ref = np.percentile(e, 80); slow = np.where(vow > 0, np.maximum(e, ref - 34), np.maximum(e, ref - 10)); slow = smooth(slow, 24); P *= 10 ** ((ref - slow) * np.where(smooth(vow, 10) > .5, .85, .5) / 10)[:, None]; P *= (1 + .12 * vb * np.sin(2 * np.pi * rate * tt))[:, None]
    fade = np.interp(tt, [0, .02, T[-1] - .02, T[-1] + .12], [0, 1, 1, 0]); y = pw.synthesize(F.astype(np.float64), P.astype(np.float64).copy(order='C'), A.astype(np.float64).copy(order='C'), SR, FP) ; y *= np.interp(np.arange(len(y)) / SR, tt, fade)
    M = 1 << int(np.ceil(np.log2(len(y)))); Y = np.fft.rfft(y, M); f = np.fft.rfftfreq(M, 1 / SR); Y *= f ** 2 / (f ** 2 + 110 ** 2) * (1 + .7 / (1 + ((f - 3200) / 1500) ** 2)); Z = np.zeros(M + 1, complex); Z[:len(Y)] = Y; y = np.fft.irfft(Z, 2 * M)[:2 * len(y)] * 2
    y /= np.sqrt(np.mean(y[np.abs(y) > np.abs(y).max() * .05] ** 2)) + 1e-9; return b0 - lead / spb, np.tanh(y * .32) * .8
