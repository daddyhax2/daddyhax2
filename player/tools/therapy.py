"""therapy.py - the album Group Therapy: six new slow jams in the manner of the nineties, words and all.
Each title plays on the name of a vocal group; the tunes, chords and words are new.
  SINGER_MODEL=float.onnx python3 therapy.py [song ...]     writes ../music/<song>.mp3
  python3 therapy.py check                                  do the words fit, does anything rub
  python3 therapy.py lyrics                                 the words with their times, for library.js"""
import sys, os, subprocess, wave, json; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '../../oathlight/tools')]
import numpy as np, compose as C, studio as S, stacks as K, soul as B, singer as V
SR = 44100; nt = C.note; voi = K.voi; CHECK = 0; WORDS = []
C.INST.update(fm=5, nylon=24, sbass=38, hit=55); B.LIB.pop('bari'); B.LIB.update(ep=('fm', 54, 104, 50), gtr=('nylon', 92, 100, 50), hit=('hit', 64, 84, 40))
def swing(tune, w):  # lean a melody the way the band leans
    if w == .5: return tune
    t = 0; out = []; f = lambda t: (lambda b, x: b + (x * w * 2 if x < .5 else w + (x - .5) * (1 - w) * 2))(t // 1, t % 1)
    for tok in tune.replace('|', ' ').split():
        run = []
        for q in tok.split('+'): n, d = q.split(':'); a = f(t); t += float(d); run.append(f'{n}:{f(t) - a:.4f}')
        out.append('+'.join(run))
    return ' '.join(out)
HEARD = []; LAST = {}; _sing, _put = V.sing, S.Track.put  # every sung note is written down, so the stacked voices can stay out of its way
def heard(text, tune, bpm, tr=0, fix=None, **k): P = V.parse(tune); LAST['run'] = (P[0][0][0], [(b, d, (fix(m, b) if fix else m) + tr) for r in P for b, d, m in r]); return _sing(text, tune, bpm, tr=tr, fix=fix, **k)
def placed(t, bus, beat, y, g=1, pan=0):
    if bus in ('lead', 'back') and LAST: b0, L = LAST.pop('run'); HEARD.extend((round(beat - b0 + b) if abs(beat - b0 + b - round(beat - b0 + b)) < .02 else beat - b0 + b, d, m, bus) for b, d, m in L)
    _put(t, bus, beat, y, g, pan)
V.sing, S.Track.put = heard, placed
def rubs(b, d, p, least=.3): return [m for b1, d1, m, _ in NOW if min(b + d, b1 + d1) - max(b, b1) >= least and m - p in (1, 13, -1)]
def settle(s):  # where a stacked voice sits a half step from the words, it sings the words' note instead
    global NOW; NOW = sorted(set(HEARD))
    for q in s.vox:
        if q.get('lead'): continue
        out = []
        for b, d, p in q['line']:
            t = b
            while t < b + d - .01:
                e = min(b + d, (t // 2 + 1) * 2); c = p; x = rubs(t, e - t, c)
                if x: c = next((z for z in (p + (1 if x[0] - p in (1, 13) else -1), p + 2, p - 2, p + 3, p - 3) if not rubs(t, e - t, z)), p)
                if out and out[-1][2] == c and abs(out[-1][0] + out[-1][1] - t) < .01: out[-1] = (out[-1][0], out[-1][1] + e - t, c)
                else: out.append((t, e - t, c))
                t = e
        q['line'] = out
class Jam:
    def __init__(j, bpm, bars, seed, sw=.5, grid=1., vsw=None): HEARD.clear(); j.s = B.Band(bpm, seed=seed, sw=sw, grid=grid); j.t = S.Track(bpm, bars, seed=seed); j.bars = bars; j.vsw = vsw or .5; j.sd = .0 if grid == 1 else (sw - .5) * .5
    def say(j, bar, text, tune, g=1, tr=0, note=1, takes=2, **k):
        if note: WORDS.append((bar * 240 / j.s.bpm, text))
        j.t.lead(bar, text, swing(tune, j.vsw), g, tr=tr, takes=takes, **{**dict(vib=.3, breath=.08), **k})
    def group(j, bar, text, tune, ch, parts=(-1, -2, 1), g=.5, tr=0, takes=2): j.t.harm(bar, text, swing(tune, j.vsw), lambda b: [p % 12 for p in ch[int((b + .05) // 2) % len(ch)]], parts, g, takes, tr=tr)
    def oh(j, bar, tune, word='oh', g=.75, tr=0): j.say(bar, word, tune, g, tr, 0, 1, throat=1.08, vib=.38)
    def drum(j, bar, bars, swing=None, g=1, **kit): j.t.drum(bar, bars, kit, j.sd if swing is None else swing, g)
    def chimes(j, bar, up=0):  # a hand down the wind chimes
        n = int(2.2 * SR); y = np.zeros(n); r = j.t.r; q = np.arange(n) / SR
        for i in range(26): a = i * .035; f = 2600 * 2 ** ((25 - i if not up else i) / 14); m = q >= a; y[m] += np.sin(2 * np.pi * f * (q[m] - a) + r.random() * 6) * np.exp(-(q[m] - a) * 5) * .05
        j.t.put('dr', bar * 4, y, 1, .35)
    def finish(j, name, end=4, vox=.075, lead=.13, back=.105, drums=.075, band=.1, db=-15):
        settle(j.s)
        if CHECK: return j.s
        s, t = j.s, j.t; T = j.bars * 240 / s.bpm + end; n = int(T * SR); m, w = f'{C.TMP}/{name}.mid', f'{C.TMP}/{name}_band.wav'; s.midi(m, 1e6, j.bars + 4)
        for q in s.vox: q['line'] = [(s.warp(b), s.warp(b + d) - s.warp(b), p) for b, d, p in q['line']]
        subprocess.run(['fluidsynth', '-niq', '-F', w, '-r', '44100', '-g', '0.4', '-R', '1', '-C', '0', C.SF, m], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        with wave.open(w) as f: q = np.frombuffer(f.readframes(f.getnframes()), np.int16).reshape(-1, 2)[:n] / 32768
        fit = lambda z: np.pad(z[:n], ((0, max(0, n - len(z))), (0, 0)))
        def lev(z, r): e = np.array([np.mean(q ** 2) for q in np.array_split(z, 600)]); return z * r / np.sqrt(e[e > e.max() * .1].mean()) if e.max() > 0 else z
        x = lev(fit(q), band); d = lev(fit(t.bus['dr']), drums); l = lev(fit(t.bus['lead']), lead); b = lev(fit(t.bus['back']), back); v = lev(C.voxsynth(s, T + 2)[:n], vox) if s.vox else x * 0
        def env(z): e = np.convolve(np.sqrt([np.mean(q ** 2) for q in np.array_split(z, n // 4410)]), np.hanning(9) / 4, 'same'); return np.interp(np.arange(n), np.linspace(0, n, len(e)), e)
        duck = np.clip(env(l) / .12, 0, 1)[:, None]; x *= 1 - .26 * duck; v *= 1 - .3 * duck; b *= 1 - .1 * duck; p = int(60 / s.bpm * .75 * SR); echo = np.zeros_like(l); echo[p:] = l[:-p, ::-1] * .16; echo[2 * p:] += l[:-2 * p] * .07
        x = C.hall(B.warm(x * 2) / 2, SR, .14) + C.hall(d, SR, .12) + C.hall(l + echo, SR, .22) + C.hall(b + v, SR, .34); k = int(.25 * SR); e = np.array([np.mean(q ** 2) for q in np.array_split(x, len(x) // k)]); e = np.convolve(np.pad(e, 8, 'edge'), np.hanning(17) / np.hanning(17).sum(), 'valid'); g = np.minimum((np.sqrt(e) / np.sqrt(e.max()) + .03) ** -.25, 1.8); z = np.arange(n) / SR
        x = x * np.interp(np.arange(n), np.linspace(0, n, len(g)), g)[:, None] * np.interp(z, [0, .01, T - 3, T], [0, 1, 1, 0])[:, None]; x *= 10 ** (db / 20) / np.sqrt(np.mean(x ** 2)); a = np.abs(x); x = np.where(a > .6, np.sign(x) * (.6 + .36 * np.tanh((a - .6) / .36)), x); w = f'{C.TMP}/{name}.wav'
        with wave.open(w, 'wb') as f: f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w, '-c:a', 'libmp3lame', '-b:a', '160k', f'{S.OUT}/{name}.mp3'], check=True); print(f'{name} {T:.1f}s peak {np.abs(x).max():.2f} curve', [round(20 * np.log10(np.sqrt(np.mean(q ** 2)) + 1e-9)) for q in np.array_split(x, 16)], flush=True)
SOFT, PUSH, STAB = B.SOFT, B.PUSH, B.STAB
def verse(j, bar, ch, words, tunes, stack=.0, tr=0, tri=0, busy=1, ep=SOFT, v=60, lick=1):
    s = j.s; W = [[p + tr for p in c] for c in ch] * (16 // len(ch)); s.low(bar, W, busy=busy, tri=tri); s.comp('ep', bar, W, ep, v)
    if lick: s.licks(bar, W, v=62, every=4, at=3)
    if stack: C.stack(s, bar, W, [1, 2, 3, 4], stack, ('m', 'u'))
    for i, (w, m) in enumerate(zip(words, tunes)): j.say(bar + 2 * i, w, m, tr=tr)
def chorus(j, bar, ch, words, tunes, tr=0, power=1, tri=0, horns=None, line=None, fast=0, parts=(-1, -2, 1)):
    s = j.s; W = [[p + tr for p in c] for c in ch] * (16 // len(ch)); s.low(bar, W, v=98 + 3 * power, tri=tri); s.comp('ep', bar, W, PUSH if not tri else SOFT, 62); s.organ(bar, W, 50 + 5 * power, 72 + 8 * power, 96 + 6 * power, fast=fast); s.bows(bar, W, 50 + 6 * power)
    C.stack(s, bar, W, [1, 2, 3, 4], .8 + .1 * power, ('o', 'a'), takes=4, wide=1)
    if horns: s.horns(bar, W, horns, 80 + 5 * power)
    if power > 1: s.comp('piano', bar, W, [[(0, .9, 4), (1, .8, 0)]], 58, up=12)
    for i, (w, m) in enumerate(zip(words, tunes)): j.say(bar + 2 * i, w, m, 1.05, tr); j.group(bar + 2 * i, w, m, ch[(i * 4) % len(ch):] + ch, parts, .5, tr)
def breakdown(j, bar, ch, words, tunes, tri=0, bars=8, bass=1.25):  # the band stops; the singers don't
    s = j.s; W = (ch * 4)[:bars * 2]; C.stack(s, bar, W, [1, 2, 3, 4], 1.2, ('u', 'a'), takes=5, wide=1); K.doom(s, bar, W, bass)
    for i, (w, m) in enumerate(zip(words, tunes)):
        if w: j.say(bar + 2 * i, w, m, .9, breath=.16); j.group(bar + 2 * i, w, m, ch[(i * 4) % len(ch):] + ch, (-1, -2), .34)
def close(j, bar, chord, stackc=None): j.s.ending(bar, chord); K.final(j.s, bar, stackc or chord, 6); j.chimes(bar)

# ---- 1. 1:12 in the Morning --------------------------------------------------------------
def onetwelve():
    j = Jam(68, 55, 301, .57, .5); s = j.s; VC = voi(['c3 g3 bb3 d4 eb4', 'ab2 g3 bb3 c4 eb4', 'f2 ab3 c4 eb4 g4', 'bb2 ab3 c4 d4 f4']); CC = voi(['ab2 g3 c4 eb4 bb4', 'g2 f3 bb3 d4 f4', 'c3 g3 bb3 d4 eb4', 'bb2 ab3 db4 f4 ab4', 'ab2 g3 c4 eb4 bb4', 'g2 f3 b3 eb4 g4', 'c3 g3 bb3 d4 g4', 'f2 eb3 ab3 c4 g4'])
    vt = ['-:.5 eb4:.5 eb4:.5 f4:.5 g4:1 f4:.5 eb4:.5 | c4:.5+bb3:1.5 -:2', '-:.5 c4:.5 c4:.5 eb4:.5 g4:1 eb4:.5 c4:.5 | c4:.5+d4:1.5 -:2', '-:.5 g4:.5 g4:.5 bb4:.5 c5:1 bb4:.5 g4:.5 | f4:.5+g4:1.5 -:2', '-:.5 c4:.5 eb4:.5 f4:.5 g4:1 bb4:.5 g4:.5 | f4:2.5 -:1.5']; ct = ['-:.5 eb4:.5 g4:.5 bb4:1 bb4:.25 bb4:.25 c5:1 | bb4:.5+g4:1.5 -:2', '-:.5 eb4:.5 g4:.5 ab4:.5 g4:.5 f4:.5 eb4:1 | g4:.5+f4:1.5 -:2', '-:.5 eb4:.5 g4:.5 bb4:.5 c5:.5 bb4:.5 d5:.5 eb5:.5 | bb4:2 -:2', '-:.5 c5:.5 bb4:.5 ab4:.5 g4:.5 f4:.5 g4:1 | eb4:2.5 -:1.5']
    v1 = ["City's asleep but I'm not", 'Watching the numbers turn red', "You said you'd call when you stopped", 'Now I hear rain overhead']; v2 = ['Shoes by the door where you left', 'Two empty cups in the sink', 'I could be strong and forget', "But I'm not strong like you think"]; c = ["It's one twelve in the morning", "And I'm still up with your name", "If you're awake, come on over", "Baby, I'm feeling the same"]
    k1 = dict(kick8='9.....4..86.....', snap='....8.......8...', hat='6.5.6.546.5.6.5.'); k2 = dict(kick8='9.....4..86....5', snare='....8.......8...', clap='....6.......6...', hat='6.546.546.546.54', open='..............4.')
    j.chimes(0); s.comp('ep', 0, VC * 2, SOFT, 62); s.licks(0, VC * 2, v=70, every=2); s.blow('sax', 1, '-:2 g4:.5 bb4:.5 c5:1 | eb5:1.5 d5:.5 bb4:1 g4:.75 -:.25', 86); j.drum(2, 2, snap='....8.......8...', hat='6.5.6.546.5.6.5.')
    verse(j, 4, VC, v1, vt); j.drum(4, 8, **k1); chorus(j, 12, CC, c, ct); j.drum(12, 8, **k2); j.chimes(12); verse(j, 20, VC, v2, vt, .5); j.drum(20, 8, **k1); j.oh(23, '-:2.5 g4:.25+bb4:.25+c5:.75'); j.oh(27, '-:2.5 c5:.25+bb4:.25+g4:.75', 'yeah')
    chorus(j, 28, CC, c, ct, horns=[[], [(1.25, .6, -6)], [], [(0, 1.8, -10)]]); j.drum(28, 8, **k2); j.drum(28, 1, crash='6...'); j.oh(31, '-:2 eb5:.5+c5:.5+bb4:.5+g4:.25'); breakdown(j, 36, CC, c[:2] + ['', c[3]], ct); j.drum(36, 8, snap='....8.......8...'); s.blow('sax', 40, '-:.5 g4:.5 bb4:.5 c5:.5 eb5:1 d5:.5 b4:.5 | c5:1 bb4:.5 g4:.5 c5:1.5 -:.5', 84); j.drum(43, 1, tom='........6.6.7.89')
    chorus(j, 44, CC, c, ct, 2, 2, horns=STAB, fast=1); j.drum(44, 8, **k2, tamb='....5.......5...'); j.drum(44, 1, crash='9...'); j.chimes(44, 1); [j.oh(b, m, w, .8, 2) for b, m, w in ((45, '-:2 g4:.25+bb4:.25+d5:.5+c5:.75', 'oh'), (47, '-:2 bb4:.25+c5:.25+eb5:1+c5:.25', 'yeah'), (49, '-:2 eb5:.5+d5:.25+bb4:.25+g4:.75', 'oh'))]
    close(j, 52, 'bb2 a3 d4 f4 a4', 'bb2 a3 d4 f4 a4 c5'); return j.finish('onetwelve')

# ---- 2. Like New: a live band and somebody who kept you ------------------------------------
def likenew():
    j = Jam(63, 57, 311, .58, .5); s = j.s; VC = voi(['a2 g#3 b3 c#4 e4', 'g#2 f#3 b3 d#4 g#4', 'c#3 g#3 b3 d#4 e4', 'b2 a3 c#4 e4 g#4']); CC = voi(['e2 g#3 b3 d#4 f#4', 'd3 f#3 a3 c#4 e4', 'c#3 g#3 b3 d#4 e4', 'a2 g3 c4 e4 b4', 'e2 g#3 b3 d#4 g#4', 'f#2 a3 c#4 e4 g#4', 'g2 e3 a#3 c#4 e4', 'b2 a3 c#4 e4 g#4'])
    vt = ['-:.5 e4:.5 f#4:.5 g#4:.5 b4:1 g#4:.5 f#4:.5 | e4:.5 f#4:.5+g#4:1 -:2', '-:.5 e4:.5 e4:.5 f#4:.5 g#4:1 f#4:.5 e4:.5 | c#4:.5 e4:.5+b3:1 -:2', '-:.5 g#4:.5 a4:.5 b4:.5 c#5:1 b4:.5 g#4:.5 | f#4:.5 g#4:.5+e4:1 -:2', '-:.5 e4:.5 f#4:.5 g#4:.5 b4:1 c#5:.5 b4:.5 | g#4:.5 f#4:1.5 -:2']; ct = ['-:.5 g#4:.5 b4:.5 d#5:.5 c#5:1 a4:.5 b4:.5 | g#4:.5+f#4:.5+e4:1 -:2', '-:.5 g#4:.5 b4:.5 c#5:.5 b4:.5 g#4:.5 e4:1 | e4:1+f#4:1 -:2', '-:.5 b4:.5 d#5:.5 e5:.5 c#5:1 b4:.5 a4:.5 | b4:.5+g#4:1.5 -:2', '-:.5 g#4:.5 b4:.5 c#5:.5 e5:.5 c#5:.5 a4:1 | c#5:1+b4:1 -:2']
    v1 = ['Ten years of scratches on this heart', 'You held it up into the light', "You never saw a broken part", 'You only saw what still was right']; v2 = ['Kept every ticket, every song', 'Folded away inside your coat', 'I had been thinking I was wrong', 'Then you could read me like a note']; c = ['You got me feeling like new', 'Every old corner of me', 'Nobody loves like you do', 'Hold me where no one can see']
    r1 = dict(kick='9......5..8.....', rim='....7.......7...', hat='6.45.4646.45.464'); r2 = dict(kick='9......6..8..5..', snare='....8..2.2..8..3', hat='7.45.4647.45.4.4', open='..............5.')
    s.comp('ep', 0, CC, SOFT, 62); s.low(0, CC, busy=0); s.organ(0, CC, 46, 34, 84); s.blow('sax', 0, '-:1 b4:.5 d#5:.5 e5:1 c#5:1 | b4:1.5 g#4:.5 c5:1 b4:1 | -:.5 g#4:.5 b4:.5 c#5:.5 e5:1.5 c#5:.5 | bb4:.5 c#5:.5 b4:1.5 -:1.5', 92); s.drums(1, 3, late=.03, **r1)
    verse(j, 4, VC, v1, vt); s.drums(4, 8, late=.03, fill='snare snare mid lo', **r1); chorus(j, 12, CC, c, ct); s.drums(12, 8, late=.03, **r2); s.drums(12, 1, crash='7...'); verse(j, 20, VC, v2, vt, .5); s.drums(20, 8, late=.03, fill='snare hi mid lo', **r1); s.organ(24, VC * 2, 44, 40, 92); j.oh(21, '-:2.5 g#4:.25+b4:.25+c#5:.75'); j.oh(25, '-:2.5 e5:.25+c#5:.25+b4:.75')
    chorus(j, 28, CC, c, ct, horns=STAB); s.drums(28, 8, late=.03, fill='snare snare hi mid lo lo', **r2); s.drums(28, 1, crash='8...'); s.chops(28, CC * 2); j.oh(31, '-:2 e5:.5+c#5:.25+b4:.25+g#4:.75', 'yeah'); j.oh(33, '-:2 b4:.25+c#5:.25+e5:1')
    breakdown(j, 36, CC, [c[0], '', c[2], c[3]], ct); s.blow('sax', 38, '-:.5 g#4:.5 b4:.5 c#5:.5 e5:1 c#5:1 | bb4:.5 c#5:.5 b4:1.5 -:1.5', 84); s.drums(36, 8, clap='....5.......5...'); s.drums(43, 1, fill='snare snare hi mid lo lo', kick='9...9...9...9...'); s.organ(40, CC[:8], 44, 24, 104)
    chorus(j, 44, CC, c, ct, 1, 2, horns=STAB, fast=1); s.drums(44, 8, late=.03, tamb='....6.......6...', clap='....5.......5...', **r2); s.drums(44, 1, crash='9...'); s.drums(48, 1, crash='8...'); s.chops(44, voi([' '.join(map(S.NM, q)) for q in CC], 1) * 2, v=62); [j.oh(b, m, w, .8, 1) for b, m, w in ((45, '-:2 g#4:.25+b4:.25+c#5:.25+e5:1', 'oh'), (47, '-:2 b4:.25+c#5:.25+e5:.5+c#5:.75', 'yeah'), (49, '-:2 e5:.5+d#5:.25+b4:.25+g#4:.75', 'oh'))]
    j.say(52, c[0], ct[0], .9, 1); s.low(52, [[p + 1 for p in q] for q in CC[:4]], busy=0); s.comp('ep', 52, [[p + 1 for p in q] for q in CC[:4]], SOFT, 58); s.drums(52, 2, late=.03, **r1); C.stack(s, 52, [[p + 1 for p in q] for q in CC[:4]], [1, 2, 3, 4], .8, ('u', 'a'), wide=1); close(j, 54, 'f2 a3 c4 e4 g4', 'f2 a3 c4 e4 g4 c5'); return j.finish('likenew', lead=.155, band=.09)

# ---- 3. Over the Hill for You: twelve-eight, walking through weather --------------------------
def overhill():
    j = Jam(62, 55, 321, .667, 1., .667); s = j.s; VC = voi(['f2 ab3 c4 eb4 g4', 'db3 ab3 c4 eb4 f4', 'bb2 ab3 c4 db4 f4', 'c3 bb3 db4 e4 ab4']); CC = voi(['db3 ab3 c4 f4 ab4', 'eb3 g3 db4 f4 bb4', 'c3 g3 bb3 eb4 g4', 'f2 eb3 ab3 c4 g4', 'bb2 ab3 db4 f4 c5', 'eb3 ab3 db4 f4 bb4', 'ab2 g3 c4 eb4 bb4', 'c3 bb3 e4 g4 c5'])
    vt = ['-:.5 c4:.5 f4:1 g4:.5 ab4:1 g4:.5 | f4:.5 eb4:.5 c4:1.5 -:1.5', '-:.5 c4:.5 f4:1 g4:.5 ab4:1 bb4:.5 | c5:.5 bb4:.5 ab4:1.5 -:1.5', '-:.5 c5:.5 c5:1 bb4:.5 ab4:1 g4:.5 | f4:.5 g4:.5 ab4:1+f4:.5 -:1.5', '-:.5 f4:.5 ab4:1 bb4:.5 c5:1 db5:.5 | c5:.5 bb4:.5 g4:1.5 -:1.5']; ct = ['ab4:1 c5:.5 eb5:.5 eb5:1 db5:1 | c5:.5+bb4:.5+g4:1.5 -:1.5', '-:.5 f4:.5 ab4:.5 bb4:.5 c5:.5 bb4:.5 ab4:.5 bb4:.5 | c5:2 -:2', 'ab4:1 c5:.5 eb5:.5 f5:1 eb5:1 | c5:.5+eb5:.5+c5:1.5 -:1.5', '-:.5 f4:.5 ab4:.5 bb4:.5 db5:.5 c5:.5 bb4:.5 ab4:.5 | g4:2 -:2']
    v1 = ['They said the road was washed away', 'They said the bridge had fallen in', 'I started walking anyway', 'To hear you say my name again']; v2 = ['My shoes are gone, my coat is thin', 'The wind is telling me go home', 'But I can see your window lit', "And I won't leave you there alone"]; c = ['Over the hill for you', "Through every storm I've ever seen", 'Over the hill for you', "There ain't a mountain in between"]
    k1 = dict(kick8='9.....5.8...', rim='...7.....7..', hat='6456456456 45'.replace(' ', '')); k2 = dict(kick8='9....56.8..4', snare='...8.....8.3', clap='...6.....6..', hat='745745745745', tamb='...4.....4..')
    def trip(bar, W, v): [C.Song.n(s, s.ch['piano'], bar * 4 + i * 2 + k / 3 + q * .006, .32, p + 12, v - (0 if k % 3 == 0 else 12), .006) for i, w in enumerate(W) for k in range(6) for q, p in enumerate(w[2:5])]
    up = lambda W, k: [[p + k for p in q] for q in W]
    trip(0, VC * 2, 40); s.bows(0, VC * 2, 50); s.low(2, VC, busy=0, tri=1); C.stack(s, 0, VC * 2, [2, 3, 4], .55, ('m', 'u')); j.t.drum(3, 1, dict(tom='......6.6789'), 0)
    verse(j, 4, VC, v1, vt, tri=1, lick=0); trip(4, VC * 4, 38); j.drum(4, 8, 0, **k1); chorus(j, 12, CC, c, ct, tri=1); trip(12, CC * 2, 48); j.drum(12, 8, 0, **k2); j.drum(12, 1, 0, crash='7...'); verse(j, 20, VC, v2, vt, .55, tri=1); trip(20, VC * 4, 42); j.drum(20, 8, 0, **k1); j.oh(23, '-:2.5 ab4:.25+bb4:.25+c5:.75'); j.oh(27, '-:2.5 c5:.25+db5:.25+c5:.75')
    chorus(j, 28, CC, c, ct, tri=1, horns=B.LONG); trip(28, CC * 2, 52); j.drum(28, 8, 0, **k2); j.drum(28, 1, 0, crash='8...'); j.oh(31, '-:2 c5:.5+bb4:.25+ab4:.25+g4:.75'); breakdown(j, 36, CC, c[:3] + [''], ct); j.drum(36, 6, 0, snap='...8.....8..'); s.roll('dr', 164, 176, 38, 14, 84, 1 / 3); j.drum(43, 1, 0, tom='6..6..6.7789'); s.bows(41, CC[2:8], 60)
    U = up(CC, 2); chorus(j, 44, CC, c, ct, 2, 2, tri=1, horns=[[(0, 1.8, 0)], [(0, .4, 6), (1, .4, 0), (1.5, .4, 4)]], fast=1); trip(44, U * 2, 60); j.drum(44, 8, 0, **k2); j.drum(44, 1, 0, crash='9...'); j.drum(48, 1, 0, crash='8...'); [j.oh(b, m, w, .85, 2) for b, m, w in ((45, '-:2.5 ab4:.25+c5:.25+eb5:.75', 'oh'), (47, '-:2 c5:.25+bb4:.25+c5:.5+eb5:.75', 'yeah'), (49, '-:2.5 eb5:.5+c5:.25+bb4:.5', 'oh'))]
    j.say(52, c[0], 'ab4:1 c5:.5 eb5:.5 eb5:1 db5:1 | c5:.5+bb4:.5+c5:2 -:1', .95, 2); C.stack(s, 52, U[:2], [1, 2, 3, 4], 1, ('o', 'a'), wide=1); s.low(52, U[:2], busy=0, tri=1); close(j, 53, 'g2 bb3 d4 f4 a4', 'g2 bb3 d4 f4 a4 d5'); return j.finish('overhill')

# ---- 4. Boys to Mend: a piano and five friends ---------------------------------------------
def mend():
    j = Jam(60, 51, 331, .55, .5); s = j.s; VC = voi(['bb2 f3 a3 d4 f4', 'a2 f3 c4 f4 g4', 'g2 f3 bb3 d4 a4', 'eb3 g3 bb3 d4 f4']); CC = voi(['eb3 g3 bb3 d4 g4', 'f2 eb3 a3 c4 f4', 'd3 f3 a3 c4 f4', 'g2 f3 bb3 d4 a4', 'c3 g3 bb3 d4 eb4', 'f2 eb3 a3 d4 g4', 'bb2 a3 d4 f4 a4', 'd3 f#3 c4 eb4 a4'])
    vt = ['-:.5 f4:.5 f4:.5 d4:.5 f4:1 g4:.5 a4:.5 | bb4:.5 a4:1.5 -:2', '-:.5 f4:.5 f4:.5 c4:.5 d4:1 f4:.5 d4:.5 | c4:.5+bb3:1.5 -:2', '-:.5 bb4:.5 bb4:.5 a4:.5 bb4:1 a4:.5 f4:.5 | g4:.5 a4:.5+f4:1 -:2', '-:.5 d4:.5 f4:.5 g4:.5 a4:1 g4:.5 f4:.5 | d4:.5+f4:1.5 -:2']; ct = ['-:.5 bb4:.5 d5:1 c5:.5 a4:.5 c5:1 | d5:.5+c5:.5+a4:1 -:2', '-:.5 g4:.5 bb4:.5 d5:.5 c5:.5 a4:.5 g4:.5 a4:.5 | d5:1+a4:1 -:2', '-:.5 bb4:.5 d5:1 c5:.5 c5:.5 eb5:1 | d5:.5+c5:.5+a4:1 -:2', '-:.5 g4:.5 bb4:.5 eb5:.5 d5:.5 c5:.5 a4:.5 g4:.5 | f4:2 -:2']
    v1 = ['We were just kids out on the stairs', 'Singing to brick and to snow', 'Nobody taught us how to care', 'Somebody should let us know']; v2 = ['Now we are men who never call', 'Heavy stones inside each coat', "I've got a crack in every wall", "I've got a lump in my throat"]; c = ["We're only boys to mend", 'Broken in all the same places', 'Come sit with me, my friend', 'Tears look the same on all faces']
    pn = [[(0, 1.9, 4), (.5, .4, -14), (1, .9, -6), (1.5, .4, -14)]]; k2 = dict(kick8='9......5..8.....', snare='....7.......7...', hat='6.5.6.5.6.5.6.54')
    C.stack(s, 0, CC[4:], [0, 1, 2, 3, 4], .9, ('u', 'a'), takes=4, wide=1); j.say(0, c[0], '-:.5 bb4:.5 d5:1 c5:.5 a4:.5 c5:1 | d5:.5+c5:.5+a4:.5 -:2.5', .8, note=0, breath=.16)
    def pv(bar, words, stack): W = VC * 4; s.comp('piano', bar, W, pn, 58, up=0); s.low(bar, W, busy=0, v=80); [j.say(bar + 2 * i, w, m) for i, (w, m) in enumerate(zip(words, vt))]; stack and C.stack(s, bar, W, [1, 2, 3, 4], stack, ('m', 'u'))
    pv(2, v1, 0); C.stack(s, 6, VC * 2, [2, 3, 4], .45, ('m', 'u')); s.comp('piano', 10, CC * 2, pn, 62); s.low(10, CC * 2, busy=0); s.bows(10, CC * 2, 52); C.stack(s, 10, CC * 2, [1, 2, 3, 4], .8, ('u', 'a'), takes=4, wide=1)
    for i in range(4): j.say(10 + 2 * i, c[i], ct[i]); j.group(10 + 2 * i, c[i], ct[i], CC[(i * 4) % 8:] + CC, (-1, -2), .45)
    j.drum(17, 1, tom='............6.78'); pv(18, v2, .5); s.bows(18, VC * 4, 44); j.drum(18, 8, kick8='9.........7.....', rim='....6.......6...', hat='5...5...5...5...'); s.comp('piano', 26, CC * 2, pn, 64); chorus(j, 26, CC, c, ct); j.drum(26, 8, **k2); j.drum(26, 1, crash='7...'); j.oh(29, '-:2 d5:.25+c5:.25+a4:.5+f4:.75'); j.oh(23, '-:2.5 bb4:.25+a4:.25+f4:.75')
    breakdown(j, 34, CC, c, ct, bass=1.1); j.drum(41, 1, tom='6...6...6.6.7789')
    chorus(j, 42, CC, c, ct, 2, 2, horns=[[(0, 1.8, -4)]], fast=1); j.drum(42, 8, **k2, clap='....6.......6...', tamb='....5.......5...'); j.drum(42, 1, crash='9...'); j.drum(46, 1, crash='8...'); j.chimes(42, 1); [j.oh(b, m, w, .85, 2) for b, m, w in ((43, '-:2 d5:.25+c5:.25+d5:.25+f4:.75', 'oh'), (45, '-:2 a4:.25+c5:.25+d5:1', 'yeah'), (47, '-:2 d5:.5+c5:.25+a4:.25+f4:.75', 'oh'))]
    close(j, 50, 'c3 g3 b3 e4 g4', 'c3 g3 b3 e4 g4 d5'); return j.finish('mend', 6)

# ---- 5. Out of Fashion: new jack swing with a grudge -------------------------------------------
def fashion():
    j = Jam(104, 65, 341, .63, .5); s = j.s; VC = voi(['e2 g3 b3 d4 f#4', 'e2 g3 b3 d4 f#4', 'a2 g3 b3 c#4 f#4', 'b2 a3 d#4 g4 b4']); CC = voi(['c3 g3 b3 d4 e4', 'd3 f#3 a3 c4 e4', 'b2 a3 d4 f#4 a4', 'e2 g3 b3 d4 g4', 'c3 g3 b3 e4 g4', 'f#2 a3 d4 e4 a4', 'g2 f#3 b3 d4 a4', 'b2 a3 d#4 g4 b4'])
    vt = ['-:.5 e4:.5 g4:.5 a4:.5 b4:.5 a4:.5 g4:.5 a4:.5 | b4:1 -:3', '-:1 b4:.5 a4:.5 g4:.5 a4:.5 g4:.5 e4:.5 | f#4:1 -:3', '-:.5 b4:.5 b4:.5 a4:.5 b4:.5 d5:.5 b4:.5 a4:.5 | b4:.5+g4:.5 -:3', '-:1 e4:.5 g4:.5 a4:.5 b4:.5 a4:.5 g4:.5 | b4:1.5 -:2.5']; ct = ['-:.5 b4:.5 d5:1 b4:.5 a4:.5 d5:1 | b4:1.5 -:2.5', '-:1 g4:.5 b4:.5 a4:.5 g4:.5 a4:.5 b4:.5 | b4:2 -:2', '-:.5 b4:.5 e5:1 d5:.5 b4:.5 d5:1 | b4:.5+a4:1 -:2.5', '-:1 g4:.5 b4:.5 d5:.5 b4:.5 a4:.5 g4:.5 | g4:2 -:2']
    v1 = ['You changed your number, changed your hair', 'Changed all your friends on the way', "Now you come back like I'd still care", 'What did you want me to say']; v2 = ['I learned to dance all by myself', 'I learned to sleep through the night', 'Put all your letters on the shelf', "Turns out I'm doing all right"]; c = ['You went out of fashion', 'And I went out on the town', 'Baby, keep on passing', "I'm not turning back around"]
    k1 = dict(kick='9..6..5...8..5..', gate='....9.......9...', hat='6.565.566.565.56', shake='2424242424242424'); k2 = dict(clap='....7.......7...', open='......4.......4.', **k1); EP = [[(0, .3, 6), (.75, .3, 0)], [(.25, .3, 0), (1, .3, 4), (1.75, .2, -6)]]; hit = lambda bar, b=0, v=92: [s.n(s.ch['hit'], bar * 4 + b, .4, p, v) for p in (52, 64)]
    j.drum(0, 4, **k1); [hit(b, x) for b, x in ((0, 0), (0, 1.5), (2, 0), (2, 1.5), (3, 2), (3, 3))]; s.low(2, VC, v=102); s.comp('ep', 2, VC, EP, 66); s.chops(0, VC * 2, v=64); j.oh(3, '-:1 e5:.25+d5:.25+b4:1', 'hey')
    def rap(bar, words, st): verse(j, bar, VC, words, vt, st, ep=EP, v=64, lick=0); s.chops(bar, VC * 4, v=60); [j.group(bar + 2 * i + 1, w, m, VC, (1, -1), .5) for i, (w, m) in enumerate((('changed your hair', '-:1.5 b4:.5 b4:.5 d5:1') if words is v1 else ('all by myself', '-:1.5 b4:.5 b4:.25 d5:.25 b4:1'), ('on the way', '-:2 b4:.5 a4:.5 b4:1') if words is v1 else ('through the night', '-:2 b4:.5 a4:.5 b4:1')))]
    rap(4, v1, 0); j.drum(4, 8, **k1); j.drum(11, 1, tom='........7.7.8.89'); chorus(j, 12, CC, c, ct, horns=STAB); s.chops(12, CC * 2); j.drum(12, 8, **k2); hit(12); hit(16); rap(20, v2, .5); j.drum(20, 8, **k1); hit(20); j.drum(27, 1, tom='........7.7.8.89'); chorus(j, 28, CC, c, ct, horns=STAB); s.chops(28, CC * 2); j.drum(28, 8, **k2); hit(28); hit(32); j.oh(31, '-:2 e5:.5+d5:.25+b4:.25+a4:.75', 'yeah')
    W = VC * 4; j.drum(36, 8, **k1); s.low(36, W[:8], v=104); s.comp('ep', 36, W[:8], EP, 66); s.blow('sax', 36, 'e5:1 d5:.5 b4:.5 a4:.5 b4:.5 g4:1 | -:.5 e4:.5 g4:.5 a4:.5 b4:.5 d5:.5 b4:1 | e5:.5 g5:.5 e5:.5 d5:.5 b4:1 a4:.5 g4:.5 | a4:.5 c#5:.5 e5:1 d#5:.5 b4:.5 g4:1', 100)  # eight bars to dance to
    s.low(40, W[:8], v=104); s.comp('ep', 40, W[:8], EP, 66); s.chops(40, W[:8], v=66); s.blow('sax', 40, 'g5:1.5 e5:.5 d5:.5 e5:.5 b4:1 | c#5:.5 e5:.5 f#5:1 d#5:.5 f#5:.5 b4:1 | e5:.5 d5:.5 b4:.5 d5:.5 e5:.5 g5:.5 e5:1 | f#5:1 e5:.5 c#5:.5 b4:1.5 -:.5', 102); hit(36); hit(40)
    breakdown(j, 44, CC, c, ct, bars=8); j.drum(44, 8, snap='....8.......8...', clap='....4.......4...'); j.drum(51, 1, tom='6.6.6.6.77778899'); [chorus(j, b, CC if b == 52 else CC, c, ct, 1, 2, horns=STAB, fast=1) for b in (52,)]; s.chops(52, [[p + 1 for p in q] for q in CC] * 2, v=66); j.drum(52, 8, **k2, tamb='4.4.6.4.4.4.6.4.'); j.drum(52, 1, crash='9...'); hit(52, 0, 100); hit(56, 0, 100)
    [j.oh(b, m, w, .8, 1) for b, m, w in ((53, '-:2 e5:.25+d5:.25+b4:.5+d5:.75', 'hey'), (55, '-:2 b4:.25+d5:.25+e5:1', 'yeah'), (57, '-:2 e5:.5+d5:.25+b4:.25+a4:.75', 'oh'))]; U = [[p + 1 for p in q] for q in CC[:4]]; j.say(60, c[0], ct[0], 1, 1); j.group(60, c[0], ct[0], CC, tr=1); s.low(60, U); s.comp('ep', 60, U, EP, 62); j.drum(60, 2, **k1); hit(62, 0, 104); close(j, 62, 'db3 ab3 c4 eb4 f4', 'db3 ab3 c4 eb4 f4 c5'); return j.finish('fashion', 3.5, drums=.085)

# ---- 6. Smooth Edges: the last one, with everybody -----------------------------------------
def edges():
    j = Jam(64, 63, 351, .56, .5); s = j.s; VC = voi(['ab2 g3 c4 eb4 g4', 'f2 ab3 c4 eb4 g4', 'db3 ab3 c4 eb4 f4', 'eb3 ab3 db4 f4 bb4']); CC = voi(['ab2 c4 eb4 g4 bb4', 'c3 bb3 e4 g4 bb4', 'f2 ab3 c4 eb4 ab4', 'eb3 gb3 bb3 db4 f4', 'db3 ab3 c4 f4 ab4', 'db3 ab3 bb3 e4 ab4', 'c3 ab3 eb4 g4 bb4', 'eb3 ab3 db4 f4 bb4'])
    vt = ['-:.5 eb4:.5 eb4:.5 g4:.5 ab4:1 g4:.5 eb4:.5 | f4:.5 g4:.5+eb4:1 -:2', '-:.5 c4:.5 eb4:.5 g4:.5 ab4:1 bb4:.5 ab4:.5 | g4:.5 f4:1.5 -:2', '-:.5 bb4:.5 bb4:.5 g4:.5 c5:1 bb4:.5 ab4:.5 | g4:.5 f4:.5+eb4:1 -:2', '-:.5 c4:.5 eb4:.5 g4:.5 ab4:1 c5:.5 bb4:.5 | ab4:.5 bb4:1.5 -:2']; ct = ['-:.5 g4:.5 c5:.5 eb5:.5 c5:1 bb4:1 | c5:.5+ab4:1.5 -:2', '-:.5 ab4:.5 c5:.5 ab4:.5 bb4:.5 ab4:.5 e4:.5 ab4:.5 | bb4:2 -:2', '-:.5 g4:.5 c5:.5 eb5:.5 e5:1 c5:1 | c5:.5+eb5:.5+db5:.5+bb4:.5 -:2', '-:.5 ab4:.5 c5:.5 db5:.5 bb4:.5 ab4:.5 bb4:.5 b4:.5 | c5:2 -:2']
    v1 = ['I was a wall, I was a blade', 'I cut the hands that reached for me', 'You never ran, you never strayed', 'You only held me patiently']; v2 = ['I built a house with no front door', 'You found a window in the rain', "I don't know what I fought you for", "I'll never make you fight again"]; c = ['You smoothed out every edge', 'You loved the anger out of me', "I'm making you a pledge", "I'll be as soft as I can be"]
    k1 = dict(kick8='9..5......8.....', snap='....8.......8...', hat='6.5.6.546.5.6456'); k2 = dict(kick8='9..5...5..8..5..', snare='....8.......8..2', clap='....6.......6...', hat='6.546.546.546.54', open='..............4.')
    s.comp('piano', 0, VC * 2, [[(0, 1.8, 4), (1, .9, -8)]], 60, up=12); s.licks(0, VC * 2, v=76, every=2); s.bows(2, VC, 46); j.chimes(0); j.oh(2, '-:1 c5:.5+bb4:.5+g4:.5+ab4:.5+g4:.9', 'oh', .7); j.drum(3, 1, tom='............6.78')
    verse(j, 4, VC, v1, vt); j.drum(4, 8, **k1); chorus(j, 12, CC, c, ct); j.drum(12, 8, **k2); j.drum(12, 1, crash='7...'); verse(j, 20, VC, v2, vt, .55); s.bows(20, VC * 4, 44); j.drum(20, 8, **k1); j.oh(21, '-:2.5 eb5:.25+c5:.25+bb4:.75'); j.oh(25, '-:2.5 g4:.25+bb4:.25+c5:.75')
    chorus(j, 28, CC, c, ct, horns=[[], [(1.25, .6, -4)], [], [(0, 1.8, -8)]]); j.drum(28, 8, **k2); j.drum(28, 1, crash='8...'); j.oh(31, '-:2 eb5:.5+c5:.25+bb4:.25+ab4:.75', 'yeah'); breakdown(j, 36, CC, c, ct); j.drum(36, 8, snap='....8.......8...'); s.organ(40, CC, 44, 20, 106); s.roll('dr', 168, 176, 38, 12, 80); j.drum(43, 1, tom='6...6...6.6.7789')
    chorus(j, 44, CC, c, ct, 1, 2, horns=STAB, fast=1); j.drum(44, 8, **k2, tamb='....5.......5...'); j.drum(44, 1, crash='9...'); j.drum(51, 1, tom='........6.6.7789'); chorus(j, 52, CC, c, ct, 2, 3, horns=[[(0, 1.8, 2)], [(0, .4, 6), (.75, .9, 2)]], fast=1, parts=(-1, -2, -3, 1)); j.drum(52, 8, **k2, tamb='5.3.6.3.5.3.6.3.'); j.drum(52, 1, crash='9...'); j.drum(56, 1, crash='9...'); j.chimes(52, 1)  # up a step, then up another
    [j.oh(b, m, w, .85, k) for b, m, w, k in ((45, '-:2 c5:.25+bb4:.25+c5:.25+eb5:1', 'oh', 1), (49, '-:2 eb5:.5+db5:.25+bb4:.25+ab4:.75', 'yeah', 1), (53, '-:2 bb4:.25+c5:.25+eb5:1.25', 'oh', 2), (55, '-:2 c5:.25+eb5:.25+f5:.5+eb5:.75', 'yeah', 2), (57, '-:2 eb5:.5+c5:.25+bb4:.25+g4:.75', 'oh', 2))]
    close(j, 60, 'bb2 a3 d4 f4 a4', 'bb2 a3 d4 f4 a4 c5'); return j.finish('edges', 1)
SONGS = dict(onetwelve=onetwelve, likenew=likenew, overhill=overhill, mend=mend, fashion=fashion, edges=edges)
if __name__ == '__main__':
    if sys.argv[1:2] in (['check'], ['lyrics']):
        CHECK = 1; bad = set(); H = {}; out = {}
        def _sing(text, tune, bpm, **q):
            a = H.setdefault(text, V.syllables(text)); P = V.parse(tune); a == len(P) or bad.add(f'"{text}" has {a} syllables on {len(P)} notes'); return P[0][0][0], np.zeros(9)
        for k, f in SONGS.items():
            WORDS.clear(); bad.clear(); s = f(); rub = set(); st = [n for q in s.vox for n in q['line']]
            for b, d, m, bus in set(HEARD):
                for b2, d2, m2 in st:
                    if min(b + d, b2 + d2) - max(b, b2) >= .7 and m - m2 in (1, 13, -1): rub.add((round(b / 4, 1), bus, S.NM(m), S.NM(m2)))
            L = [n[2] for n in HEARD if n[3] == 'lead']; out[k] = [[round(t + .2, 2), w[0].upper() + w[1:]] for t, w in sorted(WORDS)]
            if sys.argv[1] == 'check': print(k, sorted(bad) or 'words fit', 'lead', S.NM(min(L)), S.NM(max(L)), 'length', round(s.bpm and 240 / s.bpm, 2), 'rubs', sorted(rub))
        if sys.argv[1] == 'lyrics': print(json.dumps(out))
        sys.exit()
    for k in sys.argv[1:] or SONGS: SONGS[k]()
