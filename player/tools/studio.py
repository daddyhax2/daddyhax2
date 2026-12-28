"""studio.py - songs outside the game: three sung ones and four instrumentals.
  SINGER_MODEL=float.onnx python3 studio.py [song ...]     writes ../music/<song>.mp3
Sampled instruments come through the Oathlight composer (../../oathlight/tools/compose.py),
voices from singer.py, drums and synths are made here."""
import sys, os, subprocess, wave; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '../../oathlight/tools')]
import numpy as np, compose as C, singer as V
SR = 44100; OUT = os.path.join(HERE, '../music'); TMP = os.environ.get('TMPDIR', '/tmp'); nt = C.note; hz = lambda p: 440 * 2 ** ((p - 69) / 12)
C.INST.update(ep=4, bass=33, upright=32, gtr=27, steel=25, vibes=11, marimba=12, kalimba=108, sax=65, warm=89, sbass=38)
class Track:
    def __init__(t, bpm, bars, beats=4, seed=1):
        t.bpm, t.bars, t.bb, t.spb = bpm, bars, beats, 60 / bpm; t.s = C.Song(bpm, beats, seed); t.n = int((bars * beats * t.spb + 4) * SR); t.bus = {k: np.zeros((t.n, 2)) for k in ('syn', 'dr', 'lead', 'back')}; t.r = np.random.default_rng(seed); t.kicks = []
    def put(t, bus, beat, y, g=1, pan=0):
        a = int(beat * t.spb * SR); o = 0
        if a < 0: o, a = -a, 0
        y = y[o:o + max(0, t.n - a)]; p = (pan + 1) * np.pi / 4; t.bus[bus][a:a + len(y), 0] += y * g * np.cos(p) * 1.41; t.bus[bus][a:a + len(y), 1] += y * g * np.sin(p) * 1.41
    # voices
    def lead(t, bar, text, tune, g=1, tr=0, takes=2, **k):
        for q in range(takes): b, y = V.sing(text, tune, t.bpm, tr=tr, seed=q, loose=.012 if q else .004, **{**dict(throat=1.04, breath=.05), **k}); t.put('lead', bar * t.bb + b, y, g * (1 if q == 0 else .42), 0 if q == 0 else (-.35, .35)[q % 2])
    def harm(t, bar, text, tune, ch, parts=(-1, -2, -3), g=.5, takes=2, tr=0, bus='back', wide=.9, **k):
        """the same words sung on other notes of the chord. ch(beat) -> pitch classes"""
        for i, pt in enumerate(parts):
            def fix(m, b, pt=pt):
                pcs = ch(b); q = m
                for _ in range(abs(pt)):
                    q += 1 if pt > 0 else -1
                    while q % 12 not in pcs or abs(q - m) < 3: q += 1 if pt > 0 else -1
                return q
            for q in range(takes):
                b, y = V.sing(text, tune, t.bpm, tr=tr, fix=fix, seed=10 * (i + 1) + q, throat=k.get('throat', 1.0) + (.1 if pt > 0 else -.03 * abs(pt)) + .03 * q, breath=k.get('breath', .12), vib=.12, loose=.018); side = (1 if (i + q) % 2 else -1) * wide * (.45 + .55 * (q + 1) / takes); t.put(bus, bar * t.bb + b, y, g, side)
    def block(t, bar, text, durs, voicing, g=.5, takes=2, parts=None, tr=0, breath=.12, wide=.9, bus='back'):
        """everyone sings the words together, each voice holding its own note of the voicing. voicing(beat) -> notes low to high
        durs: '2 2 2+2 -1' (+ keeps one syllable moving to the next chord, - rests)"""
        for i in (parts if parts is not None else range(len(voicing(0)))):
            out = []; b = 0
            for w in durs.split():
                if w[0] == '-': out.append(f'-:{w[1:]}'); b += float(w[1:]); continue
                run = []
                for d in w.split('+'): run.append(f'{NM(voicing(b)[i])}:{d}'); b += float(d)
                out.append('+'.join(run))
            low = nt(NM(voicing(0)[i])) < 52
            for q in range(takes if not low else max(1, takes - 1)):
                bb, y = V.sing(text, ' '.join(out), t.bpm, tr=tr, seed=40 + 7 * i + q, throat=(.92 if low else .97 + .03 * i) + .025 * q, breath=breath, vib=.1, loose=.02); t.put(bus, bar * t.bb + bb, y, g * (1.15 if low else 1), 0 if low else ((i + q) % 2 * 2 - 1) * wide * (.4 + .6 * (q + 1) / takes))
    # drums
    def drum(t, bar, bars, kit, swing=0, g=1):
        for b in range(bars):
            for name, pat in kit.items():
                k = 4 * t.bb / len(pat) / 4
                for i, c in enumerate(pat):
                    if c != '.':
                        at = (bar + b) * t.bb + i * k + (swing if i % 2 and k < .5 or swing and k == .5 and i % 2 else 0); v = (int(c) / 9) ** 1.3 * g * t.r.uniform(.9, 1.05); y, pan = DR[name](t.r)
                        if name.startswith('kick'): t.kicks.append(at)
                        t.put('dr', at, y, v, pan)
    # synths
    def syn(t, beat, beats, p, kind='saw', g=.2, bright=3000, a=.005, rel=.12, dec=0, det=6, voices=1, pan=0, vib=0, bus='syn', slide=0, duty=.5):
        n = int((beats * t.spb + rel) * SR); tm = np.arange(n) / SR; L = beats * t.spb; f = hz(p); H = np.arange(1, max(2, min(60, int(15000 / f)))); X = np.arange(2049) / 2048
        am = {'saw': 1 / H, 'pulse': 2 * np.sin(np.pi * H * duty) / H / 1.6, 'tri': np.where(H % 2, 1 / H ** 2 * (-1.) ** ((H - 1) // 2), 0)}[kind] / (1 + (H * f / bright) ** 4) ** .5; w = (np.cos if kind == 'pulse' else np.sin)(2 * np.pi * X[:, None] * H) @ am
        env = np.minimum(1, tm / a) * np.where(tm < L, 1, np.exp(-(tm - L) / rel * 5)) * (np.exp(-tm * dec) if dec else 1)
        for v in range(voices):
            d = (v - (voices - 1) / 2) * det / 1200; fr = f * 2 ** (d + (vib * np.sin(2 * np.pi * 5.5 * tm) * np.clip((tm - .25) / .3, 0, 1) - slide * np.exp(-tm * 25)) / 12); ph = (np.cumsum(fr) / SR + (t.r.random() if voices > 1 else 0)) % 1 * 2048; j = ph.astype(int); y = (w[j] + (w[j + 1] - w[j]) * (ph - j)) * env * g / voices ** .5; t.put(bus, beat, y, 1, pan + (0 if voices == 1 else .7 * (2 * v / (voices - 1) - 1)))
    def line(t, bar, txt, tr=0, gate=.95, **k):
        for b, d, p in C.melody(txt, tr)[0]: t.syn(bar * t.bb + b, d * gate, p, **k)
    def finish(t, name, band=1, lead=1, back=1, syn=1, dr=1, wet=(.10, .30, .06), pump=0, lofi=False, end=None, db=-15.5, echo=0):
        x = np.zeros((t.n, 2))
        if t.s.ch:
            m, w = f'{TMP}/{name}.mid', f'{TMP}/{name}_band.wav'; t.s.midi(m, 1e6, t.bars); subprocess.run(['fluidsynth', '-niq', '-F', w, '-r', '44100', '-g', '0.45', '-R', '0', '-C', '0', C.SF, m], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            with wave.open(w) as f: q = np.frombuffer(f.readframes(f.getnframes()), np.int16).reshape(-1, 2) / 32768
            q = q[:t.n]; x[:len(q)] = q
        def lev(y, r):
            e = np.sqrt(np.convolve((y ** 2).mean(1)[::64], np.ones(200) / 200, 'same')); on = e > e.max() * .12
            return y * r / np.sqrt(np.mean(e[on] ** 2)) if e.max() > 0 else y
        x = lev(x, .10 * band); s = lev(t.bus['syn'], .10 * syn); d = lev(t.bus['dr'], .085 * dr); l = lev(t.bus['lead'], .125 * lead); b = lev(t.bus['back'], .10 * back); print(name, 'levels', *(f'{k} {np.sqrt((v**2).mean()):.3f}' for k, v in dict(band=x, syn=s, drums=d, lead=l, back=b).items()))
        if pump and t.kicks:
            g = np.ones(t.n)
            for k in t.kicks: a = int(k * t.spb * SR); q = int(.32 * SR); g[a:a + q] = np.minimum(g[a:a + q], 1 - pump * (1 - np.linspace(0, 1, q)[:len(g[a:a + q])] ** .7))
            s = s * g[:, None]; x = x * g[:, None]
        if lead and l.any(): e = np.convolve(np.abs(l).max(1)[::441], np.hanning(41) / 20, 'same'); g = np.interp(np.arange(t.n), np.arange(len(e)) * 441, 1 - .25 * np.clip(e / .12, 0, 1)); x *= g[:, None]; s = s * g[:, None]; b = b * (1 - (1 - g) * .8)[:, None]
        if echo:
            for src in ([s, l] if l.any() else [s]):
                q = src.copy()
                for k in range(1, 4): a = int(k * .75 * t.spb * SR); q[a:] += src[:-a][:, ::-1 if k % 2 else 1] * echo ** k
                src[:] = q
        mix = C.hall(x + s, SR, wet[0]) + C.hall(l * .8 + b, SR, wet[1])[:t.n] + l * .2 + C.hall(d, SR, wet[2]); L = t.bars * t.bb * t.spb
        if lofi:
            f = np.fft.rfftfreq(1 << 23, 1 / SR); H = f ** 2 / (f ** 2 + 45 ** 2) / np.sqrt(1 + (f / 5200) ** 6); mix = np.stack([np.fft.irfft(np.fft.rfft(mix[:, c], 1 << 23) * H)[:t.n] for c in (0, 1)], 1); wob = np.arange(t.n) + 14 * np.sin(2 * np.pi * .55 * np.arange(t.n) / SR) + 5 * np.sin(2 * np.pi * 1.7 * np.arange(t.n) / SR); mix = np.stack([np.interp(wob, np.arange(t.n), mix[:, c]) for c in (0, 1)], 1); mix += lofi * RAIN(t.n, t.r)
        z = np.arange(t.n) / SR; mix *= np.interp(z, [0, .01, L + (end or 2.6) - 2.2, L + (end or 2.6)], [0, 1, 1, 0])[:, None]; mix = mix[:int((L + (end or 2.6)) * SR)]
        k = int(.4 * SR); e = np.array([np.mean(q ** 2) for q in np.array_split(mix, len(mix) // k)]); loud = np.sqrt(np.mean(np.sort(e)[len(e) // 2:])); mix *= 10 ** (db / 20) / loud; a = np.abs(mix); mix = np.where(a > .6, np.sign(mix) * (.6 + .37 * np.tanh((a - .6) / .37)), mix)
        env = [round(20 * np.log10(np.sqrt(np.mean(q ** 2)) + 1e-9)) for q in np.array_split(mix, 14)]; print(f'{name} {len(mix)/SR:.0f}s peak {np.abs(mix).max():.2f} curve {env}', flush=True)
        os.makedirs(OUT, exist_ok=True); w = f'{TMP}/{name}.wav'
        with wave.open(w, 'wb') as f: f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes((np.clip(mix, -1, 1) * 32767).astype('<i2').tobytes())
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w, '-c:a', 'libmp3lame', '-b:a', '160k', f'{OUT}/{name}.mp3'], check=True)
NAMES = 'c c# d d# e f f# g g# a a# b'.split(); NM = lambda p: p if isinstance(p, str) else f'{NAMES[p % 12]}{p // 12 - 1}'
def _n(r, s, lo=0, hi=20000):
    m = int(s * SR); F = np.fft.rfft(r.normal(size=m)); f = np.fft.rfftfreq(m, 1 / SR); F[(f < lo) | (f > hi)] = 0; y = np.fft.irfft(F, m); return y / (np.abs(y).max() + 1e-9)
_e = lambda s, d: np.exp(-np.arange(int(s * SR)) / SR * d)
def _k(r, f=48, s=.5, click=.25): t = np.arange(int(s * SR)) / SR; return (np.sin(2 * np.pi * (f * t + 95 * (1 - np.exp(-t * 32)) / 32)) * np.exp(-t * (3 / s)) + click * _n(r, s, 1500, 6000) * np.exp(-t * 250)) * .95 * np.minimum(1, (s - t) * 60)
DR = dict(kick=lambda r: (_k(r), 0), kick8=lambda r: (_k(r, 43, .9, .15), 0), snare=lambda r: (.6 * _n(r, .28, 900, 9000) * _e(.28, 17) + .5 * np.sin(2 * np.pi * 190 * np.arange(int(.28 * SR)) / SR) * _e(.28, 26), .05), clap=lambda r: (.6 * _n(r, .25, 900, 6000) * (_e(.25, 20) * .7 + sum(np.roll(_e(.25, 180), int(q * SR)) * (np.arange(int(.25 * SR)) > q * SR) for q in (0, .011, .023)) * .6), -.05), rim=lambda r: (.5 * np.sin(2 * np.pi * 1650 * np.arange(int(.06 * SR)) / SR) * _e(.06, 90) + .2 * _n(r, .06, 1000, 5000) * _e(.06, 120), .3), hat=lambda r: (.28 * _n(r, .07, 6500) * _e(.07, 70), .3), open=lambda r: (.24 * _n(r, .35, 6000) * _e(.35, 11), .3), shake=lambda r: (.16 * _n(r, .1, 4500, 12000) * np.hanning(int(.1 * SR)), -.45), tamb=lambda r: (.24 * _n(r, .16, 5500, 14000) * _e(.16, 26), -.4), gate=lambda r: (np.where(np.arange(int(.3 * SR)) < .22 * SR, 1, np.linspace(6.6, 0, int(.3 * SR)).clip(0, 1) * .3) * (.55 * _n(r, .3, 500, 8000) * (.45 + .55 * _e(.3, 9)) + .4 * np.sin(2 * np.pi * 175 * np.arange(int(.3 * SR)) / SR) * _e(.3, 20)), 0), tom=lambda r: (np.sin(2 * np.pi * (95 * np.arange(int(.4 * SR)) / SR + 3 * (1 - _e(.4, 18)))) * _e(.4, 8) * .8, -.2), crash=lambda r: (.3 * _n(r, 1.8, 3500) * _e(1.8, 2.6), .2), pop=lambda r: (np.sin(2 * np.pi * (420 * np.arange(int(.05 * SR)) / SR + 2 * (1 - _e(.05, 60)))) * _e(.05, 70) * .5, -.3))
def RAIN(n, r):
    out = np.zeros((n, 2))
    for c in (0, 1):
        y = _n(r, min(n / SR, 20), 900, 7000); y = np.tile(y, int(np.ceil(n / len(y))))[:n] * .02; at = r.integers(0, n - 200, int(n / SR * 14))
        for a in at: y[a:a + 60] += r.normal(size=60) * np.exp(-np.arange(60) / 9) * r.random() ** 3 * .10
        out[:, c] = y
    return out
cyc = lambda L, step: (lambda b: L[int(b // step) % len(L)])
def keys(t, part, bar, L, step, v, pat, rng=slice(1, None), hold=1.0):  # voicings played in a rhythm: pat [(beat, length, softness)]
    for i, c in enumerate(L):
        for b, d, k in pat:
            for q, p in enumerate(c.split()[rng]): t.s.n(t.s.ch[part], bar * t.bb + i * step + b + q * .012, d * hold, nt(p), v - k)
def low(t, part, bar, L, step, v, pat):
    for i, c in enumerate(L):
        for b, d, o in pat: t.s.n(t.s.ch[part], bar * t.bb + i * step + b, d, nt(c.split()[0]) + o, v)

# ---- 1. Halfway Home: a slow jam about driving back to someone -----------------------
HV = ['ab2 g3 bb3 c4 eb4', 'ab2 g3 bb3 c4 eb4', 'g2 f3 bb3 c4 d4', 'c3 g3 bb3 d4 eb4', 'f2 ab3 c4 eb4 g4', 'f2 ab3 c4 eb4 g4', 'bb2 ab3 c4 eb4 f4', 'bb2 ab3 b3 d4 g4']
HC = ['ab2 g3 c4 eb4 bb4', 'ab2 f3 bb3 d4 bb4', 'g2 g3 bb3 d4 f4', 'c3 e3 bb3 db4 ab4', 'f2 eb3 ab3 c4 g4', 'bb2 ab3 c4 d4 g4', 'eb2 g3 bb3 d4 f4', 'eb2 g3 bb3 db4 f4']
HB = ['c3 eb3 bb3 d4 g4', 'bb2 ab3 c4 db4 f4', 'ab2 g3 bb3 c4 eb4', 'g2 f3 b3 eb4 g4']
def halfway():
    t = Track(68, 58, seed=3); s = t.s; s.chan('ep', 'ep', 58, 112, 40); s.chan('bass', 'bass', 64, 118, 20); s.chan('gtr', 'gtr', 92, 74, 50); s.chan('str', 'slow', 64, 70, 60); vo = lambda L: cyc([[nt(p) for p in c.split()] for c in L], 2); up = lambda L: cyc([[nt(p) for p in c.split()[1:]] for c in L], 2); pcs = lambda L: (lambda f: lambda b: [p % 12 for p in f(b)])(vo(L))
    V1 = [('Street lights hum on the avenue', '-:.5 eb4:.5 eb4:.5 c4:1 bb3:.5 c4:.5 eb4:.5 | d4:.5 bb3:2 -:1.5'), ('Every window thinking of you', '-:.5 c4:.5 c4:.5 eb4:1 c4:.5 ab3:.5 bb3:.5 | c4:.5 bb3:1.5 -:2'), ('Phone face down in the passenger seat', '-:.5 eb4:.5 eb4:.5 g4:1 f4:.5 eb4:.5 c4:.5 | eb4:.5 d4:.5 bb3:2 -:1'), ('Still I feel your name in the beat', '-:.5 c4:.5 eb4:.5 g4:1 eb4:.5 c4:.5 bb3:.5 | c4:.5 eb4:1.5+d4:1 -:1')]
    V2 = [('Rain on the glass like a slow goodbye', '-:.5 eb4:.5 c4:.25 c4:.25 eb4:1 c4:.5 bb3:.5 c4:.5 | d4:.5 bb3:2 -:1.5'), ("I don't wanna hear it tonight", '-:.5 c4:.5 c4:.5 eb4:.5 c4:.5 g4:1 eb4:.5 | c4:.5 bb3:1.5 -:2'), ('I took the long road, I took my time', '-:.5 eb4:.5 eb4:.5 g4:.5 bb4:1 g4:1 | f4:.5 d4:.5 c4:.5 bb3:1.5 -:1'), ('Love was waiting at the last light', '-:.5 c4:.5 eb4:.5 g4:1 eb4:.5 c4:.5 bb3:.5 | c4:.5 eb4:1.5+d4:1 -:1')]
    CH = [("And I'm halfway home", '-:.5 eb4:.5 g4:.5 bb4:1 g4:.5 f4:1 | d4:1 -:3'), ('You can leave the door on the latch', '-:.5 eb4:.5 eb4:.5 g4:.5+ab4:.5 g4:.5 g4:.5 f4:.5 | eb4:.5 f4:1.5 -:2'), ("I'm halfway home", '-:1 g4:.5 bb4:1 c5:.5 bb4:1+g4:1 -:3'), ("And I'm not looking back", '-:.5 c4:.5 eb4:.5 g4:1 f4:.5 g4:1 | f4:.5+g4:1.5 -:2')]
    CH[0] = (CH[0][0], '-:.5 eb4:.5 g4:.5 bb4:1 g4:.5 f4:1+d4:1 -:3')
    def verse(bar, W, ooh):
        for i, (w, m) in enumerate(W): t.lead(bar + 2 * i, w, m)
        if ooh:
            for i in range(0, 8, 4): t.block(bar + i, 'ooh', '2+2+2+1.5', cyc([[nt(p) for p in c.split()[1:]] for c in HV[i:i + 4]], 2), .3, 2)
    def chorus(bar, big):
        for i, (w, m) in enumerate(CH): t.lead(bar + 2 * i, w, m, breath=.1, takes=3); L = HC[(i % 2) * 4:] + HC; t.harm(bar + 2 * i, w, m, pcs(L), (-1, -2) if not big else (-1, -2, -3, 1), .42, 2 if not big else 3)
        for i in (0, 4): t.block(bar + i, 'ooh', '2+2+2+1.5', up(HC), .2 + .05 * big, 2); t.block(bar + i + 1, 'halfway home', '-1.5 .5 .5 1.4', up(HC[2:4] * 2), .5, 2); t.block(bar + i + 2, 'ah', '2+2+2+1.5', up(HC[4:]), .24, 2)
    for i in (0, 4): t.block(i // 2 * 1, 'ooh', '2+2+2+1.7', up(HV[i:i + 4]), .5, 3)
    verse(4, V1, 0); chorus(12, 0); verse(20, V2, 1); chorus(28, 1)
    B = lambda b: [nt(p) for p in HB[int(b // 4) % 4].split()]
    for k in (36, 40): t.block(k, 'stay with me', '2.5 1.5 3 -1', B, .5, 3); t.block(k + 2, 'till the sun comes up', '1 .5 1.5 1 3 -1', lambda b: [nt(p) for p in HB[2 + int(b // 4) % 2].split()], .5, 3)
    t.lead(40, 'Nobody has to know', '-:1 g4:.5 bb4:.5 c5:.5 bb4:.5 g4:.5 bb4:.5 | ab4:1+f4:2 -:1'.replace('g4:.5 bb4:.5 |', 'c5:1 |'), 1, takes=2); t.lead(42, 'Nobody has to go', '-:1 eb4:.5 g4:.5 bb4:.5 g4:.5 c5:1 | b4:1+g4:2 -:1', 1, takes=2)
    chorus(44, 1); t.lead(45, 'halfway', '-:2 c5:.5 bb4:.5+g4:.5+f4:.5', .55, takes=1); t.lead(49, 'oh I', '-:1.5 bb4:.5 c5:.5+bb4:.5+g4:1', .55, takes=1)
    for k in (52, 54): t.block(k, 'halfway home', '.5 .5 1+2+2 -2', up(HC[:4]), .5, 3)
    t.lead(56, 'halfway home', '-:.5 eb4:.5 g4:.5 f4:.5+g4:3 -:3', 1, takes=2); t.block(56, 'ooh', '7', lambda b: [nt(p) for p in 'eb2 g3 bb3 d4 f4'.split()], .5, 3)
    pat = [(0, 1.4, 0), (1.5, .45, 14)]; bp = [(0, 1.2, 0), (1.5, .4, 0), (1.75, .2, 12)]
    for b, L in [(4, HV), (12, HC), (20, HV), (28, HC), (44, HC)]:
        for k in (0, 4): keys(t, 'ep', b + k, L, 2, 70, pat); low(t, 'bass', b + k, L, 2, 92, bp)
    keys(t, 'ep', 2, HV[4:], 2, 54, [(0, 1.9, 0)]); keys(t, 'ep', 40, HB, 4, 58, [(0, 3.6, 0)]); low(t, 'bass', 40, HB, 4, 84, [(0, 3.5, 0)]); keys(t, 'ep', 52, HC[:4] * 2, 2, 58, pat); low(t, 'bass', 52, HC[:4] * 2, 2, 82, bp); keys(t, 'ep', 56, ['eb2 g3 bb3 d4 f4 bb4'], 8, 60, [(0, 7, 0)]); low(t, 'bass', 56, ['eb2'], 8, 80, [(0, 7, 0)])
    for b, L in [(12, HC), (28, HC), (44, HC)]:
        for i in range(16):
            for q, k in enumerate((4, 3, 2)): s.n(s.ch['gtr'], b * 4 + i * 2 + .75 + q * .25, .3, nt(L[i % 8].split()[k]) + 12, 44)
        s.pad('str', b, [('Ab', 4), ('Gm', 4), ('Fm', 4), ('Eb', 4)] * 2 if 0 else [('G#M7', 4), ('Gm7', 4), ('Fm7', 4), ('D#M7', 4)] * 2, 67, 86, 46, 3)
    kit = {'kick8': '9.....4...7.....', 'clap': '....9.......9...', 'hat': '7.5.7.5.7.537.55'}; soft = {'kick8': '9.........6.....', 'rim': '....8.......8...', 'hat': '5...5...5...5...'}
    t.drum(4, 8, soft); t.drum(12, 8, kit); t.drum(20, 8, {**soft, 'shake': '3636363636363636'}); t.drum(28, 8, {**kit, 'shake': '3636363636363636'}); t.drum(43, 1, {'clap': '............5679'}); t.drum(44, 8, {**kit, 'shake': '3636363636363636', 'open': '..............7.'}); t.drum(52, 4, soft); t.drum(12, 1, {'crash': '6...'}); t.drum(28, 1, {'crash': '7...'}); t.drum(44, 1, {'crash': '8...'})
    t.finish('halfway', band=.95, lead=1.12, back=.95, dr=1.0, wet=(.12, .3, .05), end=3.5)

# ---- 2. Salt and Sunlight: harmony group on a beach ----------------------------------
SC = ['A', 'C#m7', 'D', 'E', 'F#m', 'D', ('Bm7', 2), ('E7', 2), 'A']; SV = ['A', 'D', 'A', 'E', 'F#m', 'D', 'Bm', 'E']
def flat(prog, tr=0):
    out = []
    for q in prog: n, l = q if isinstance(q, tuple) else (q, 4); out += [[(p + tr) % 12 for p in C.chord(n)[1]]] * int(l)
    return out
def salt():
    t = Track(124, 58, seed=5); s = t.s; s.chan('gtr', 'steel', 96, 84, 40); s.chan('bass', 'bass', 64, 116, 20); s.chan('organ', 'organ', 34, 62, 50); s.chan('piano', 'piano', 50, 92, 40); s.chan('bell', 'glock', 84, 66, 70)
    CH = [('Salt in your hair, sun on the water', 'e4:1 c#4:.5 c#4:.5 e4:2 | g#4:1 e4:.5 e4:.5 b4:.5 g#4:1.5'), ('Stay till the tide comes in', 'a4:1.5 f#4:.5 f#4:.5 a4:1.5 | b4:1 g#4:2 -:1'), ("Nobody's there, just you and the summer", 'a4:1 a4:.5 c#5:.5 a4:1.5 f#4:.5 | a4:1 f#4:.5 f#4:.5 d5:.5 a4:1.5'), ('Singing it over again', 'b4:.5 a4:.5 f#4:1 g#4:1 b4:1 | b4:.5 a4:2.5 -:1')]
    V1 = [('Woke up early, windows down', 'c#4:1 e4:.5 e4:1 c#4:1 -:.5 | f#4:1 d4:1 a3:1.5 -:.5'), ('Took the last road out of town', 'c#4:.5 c#4:.5 e4:1 a4:1.5 f#4:.5 | e4:1 b3:2 -:1'), ('Sand in my shoes and the radio loud', 'c#4:1 c#4:.5 c#4:.5 f#4:1.5 f#4:.5 | f#4:.5 a4:.5 f#4:.5 f#4:.5 d4:1.5 -:.5'), ('Never felt this found', 'd4:1 b3:1 d4:1 f#4:1 | e4:3 -:1')]
    V2 = ['Read your letter, read it twice', 'Folded up the words I liked', 'Put all of the rest in a paper boat', 'Watched it learn to float']
    def chorus(bar, tr=0, parts=(-1, -2, -3), takes=2, g=.62, half=False):
        P = flat(SC)
        for i, (w, m) in enumerate(CH[:2] if half else CH): t.lead(bar + 2 * i, w, m, tr=tr, breath=.08, vib=.14); t.harm(bar + 2 * i, w, m, lambda b, i=i: P[min(int(b) + 8 * i, 31)], parts, g, takes, tr=tr)
    def verse(bar, W, back):
        P = flat(SV)
        for i, (w, m) in enumerate(W): t.lead(bar + 2 * i, w, m, vib=.14); back and t.harm(bar + 2 * i, w, m, lambda b, i=i: P[min(int(b) + 8 * i, 31)], (1,), .34, 2)
        for i in range(4): c = P[8 * i], P[8 * i + 4]; f = lambda b, c=c: [next(p for p in range(lo, lo + 12) if p % 12 in c[int(b // 4) % 2]) for lo in (50, 55, 60)]; t.block(bar + 2 * i, 'ooh' if i % 2 else 'ah', '4+3.5', f, .27, 2)
    def dum(bar, prog, tr=0, g=.6):  # the bass singer
        P = [C.chord(q[0] if isinstance(q, tuple) else q)[2] for q in prog for _ in range(int(q[1] if isinstance(q, tuple) else 4) // 2)]
        for i in range(0, len(P), 4): ns = [NM(36 + (p + tr - 0) % 12 + (12 if (p + tr) % 12 < 4 else 0)) for p in P[i:i + 4]]; b, y = V.sing('dum dum dum dum dum dum dum dum', ' '.join(f'{n}:.9 -:.1 {n}:.8 -:.2' for n in ns), t.bpm, seed=77 + i, throat=.9, vib=0); t.put('back', bar * 4 + i * 2 + b, y, g)
    def band(bar, prog, tr=0, full=1):
        P = C.up(prog, tr); s.bass('bass', bar, P, 2, 88, [(0, 1.4, 0), (1.5, .5, 0), (2, .9, 7), (3, .9, 0)]); s.arp('gtr', bar, P, 52 + tr, [0, 2, 3, 4, 3, 2, 3, 4], .5, 58, 1.2); full and s.pad('organ', bar, P, 57, 74, 46, 3); full and s.arp('piano', bar, P, 57, [1, None, 3, None, 2, None, 3, None], .5, 44, 1)
    chorus(0, half=True, takes=3, parts=(-1, -2, -3)); dum(0, SC[:4]); beat = {'kick': '9..5..9.', 'snare': '..8...8.', 'tamb': '37373737'}
    verse(4, V1, 0); band(4, SV, full=0); t.drum(4, 8, {'kick': '9...6...', 'rim': '..7...7.', 'shake': '47474747'}, .08)
    chorus(12); band(12, SC); t.drum(12, 8, beat, .08); s.arp('bell', 12, SC, 81, [2, None, 1, None, 0, None, 1, None], .5, 48, 2)
    verse(20, [(w, m) for w, (_, m) in zip(V2, V1)], 1); band(20, SV, full=1); t.drum(20, 8, {**beat, 'kick': '9...6..5'}, .08)
    chorus(28, parts=(-1, -2, -3, 1)); band(28, SC); t.drum(28, 8, beat, .08)
    chorus(36, parts=(-1, -2, -3, 1), takes=3, g=.72); dum(36, SC, g=.75); t.drum(36, 8, {'clap': '..8...8.'}, .08); t.drum(43, 1, {'snare': '..344567'}, .08)
    chorus(44, 2, (-1, -2, -3, 1), 3); band(44, SC, 2); t.drum(44, 8, {**beat, 'open': '.......6'}, .08); s.arp('bell', 44, C.up(SC, 2), 83, [2, None, 1, None, 0, None, 1, None], .5, 52, 2); t.drum(44, 1, {'crash': '8...'})
    P = flat(SC[6:], 0); tag = [('Singing it over again', 'b4:.5 a4:.5 f#4:1 g#4:1 b4:1 | b4:.5 a4:2.5 -:1'), ('Singing it over again', 'b4:.5 a4:.5 f#4:1 g#4:1 b4:1 | b4:.5 a4:1.5+c#5:1 -:1'), ('Over again', 'g#4:1 b4:1 b4:1 a4:5')]
    for i, (w, m) in enumerate(tag): t.lead(52 + 2 * i, w, m, tr=2, vib=.14); t.harm(52 + 2 * i, w, m, (lambda b: P[min(int(b), 7)]) if i < 2 else (lambda b: P[2] if b < 3 else P[4]), (-1, -2, -3, 1), .7, 3, tr=2)
    band(52, SC[6:] * 2, 2); t.drum(52, 4, beat, .08); dum(56, [('E7', 4), 'A'], 2)
    t.finish('salt', band=.9, lead=1.0, back=1.05, dr=.85, wet=(.12, .26, .08), end=2.6)

# ---- 3. Say It Slow: voices and nothing else ------------------------------------------
YS = ['f2 c3 a3 e4 g4', 'e2 c3 bb3 d4 g4', 'd2 c3 a3 e4 f4', 'c3 g3 bb3 eb4 f4', 'bb2 f3 a3 c4 d4', 'bb2 f3 g3 db4 f4', 'a2 e3 g3 c4 e4', 'd3 f#3 c4 eb4 a4', 'g2 f3 bb3 d4 a4', 'c3 f3 bb3 d4 g4', 'f2 e3 a3 c4 g4', 'db3 f3 ab3 c4 ab4', 'gb2 f3 bb3 db4 ab4', 'c3 e3 bb3 d4 a4', 'f2 c3 g3 a3 e4', 'f2 c3 g3 a3 c4']
def slow():
    t = Track(58, 34, seed=9); X = [[nt(p) for p in c.split()] for c in YS]; at = lambda k: (lambda b: X[min(k + int(b // 2), 15)])
    A = [('Say it slow', '2 2 2+1.4 -.6'), ('Like you mean it', '2 2 2 1.4 -.6'), ('Let me go', '2 2 2+1.4 -.6'), ("And I'll come home", '2 2 2 1.6 -.4')]; B = ['Say it low', 'Like a secret', 'Let it go', 'I will keep it']
    for i, (w, d) in enumerate(A): t.block(2 * i, w, d, at(4 * i), .5, 2, parts=[(1, 2, 3), (1, 2, 3), (0, 1, 2, 3), (0, 1, 2, 3, 4)][i])
    for i, (w, d) in enumerate(A): t.block(8 + 2 * i, B[i], d, at(4 * i), .5, 3)
    L = [('I have been a long time gone', '-:1 c4:.5 c4:.5 d4:1 e4:.5 g4:.5 | a4:1+g4:.5 f4:1.5 -:1'), ('Singing to an empty room', '-:.5 d4:.5 d4:.5 f4:.5 g4:.5 f4:1 db4:.5 | c4:2+a3:1 -:1'), ('If you hear me, hum along', '-:.5 bb3:.5 d4:.5 f4:.5 g4:1 -:.5 f4:.5 | a4:.5 g4:1.5+ab4:1 -:1'), ('And I will hum to you', '-:.5 f4:.5 ab4:.5 bb4:.5 a4:1.5 g4:.5 | e4:1+g4:1+c5:1 -:1')]
    for i, (w, m) in enumerate(L): t.lead(16 + 2 * i, w, m, 1, breath=.12, takes=2); t.block(16 + 2 * i, 'ooh' if i < 2 else 'mm' if 0 else 'ah', '2+2+2+1.6', at(4 * i), .36, 3); t.block(17 + 2 * i, ['long time gone', 'empty room', 'hum along', 'hum to you'][i], '-1.5 .5 .5 1.2', lambda b, i=i: X[4 * i + 2 + int(b // 2) % 2], .3, 2, parts=(2, 3, 4))
    for i, (w, d) in enumerate(A): t.block(24 + 2 * i, w, d, at(4 * i), .55, 4, wide=1); t.block(24 + 2 * i, 'ooh', '2+2+2+1.4', lambda b, i=i: [p + 12 for p in X[4 * i + int(b // 2)][1:4]], .2, 2, breath=.3)
    for i, (w, m) in enumerate([('say it slow', '-:2.5 c5:.5 a4:.5 c5:.5+a4:1+g4:.5+f4:1 -:1.5'), ('like you mean it', '-:2.5 f4:.5 g4:.5 bb4:.5+c5:1+a4:.5 g4:1 -:1.5'), ('let me go', '-:2.5 d4:.5 f4:.5 g4:.5+a4:1+c5:1.5 -:1.5'), ("and I'll come home", '-:2.5 ab4:.5 bb4:.5 a4:.5 | g4:3 -:1')]): t.lead(24 + 2 * i, w, m, .75, breath=.12, takes=2)
    t.block(32, 'home', '7', lambda b: [nt(p) for p in 'f2 c3 a3 e4 g4'.split()], .5, 4); t.finish('slow', band=0, back=1.25, lead=1.0, wet=(.1, .42, 0), end=3.6, db=-16.5)

# ---- 4. Rooftop Rain: a beat to do nothing to ------------------------------------------
def rain():
    t = Track(76, 38, seed=12); s = t.s; s.chan('ep', 'ep', 54, 112, 40); s.chan('bass', 'upright', 64, 122, 10); s.chan('vib', 'vibes', 84, 92, 60); s.chan('piano', 'piano', 50, 84, 50); s.chan('sax', 'sax', 70, 80, 70)
    A = ['d2 f3 a3 c4 e4', 'g2 f3 a3 b3 e4', 'c3 e3 g3 b3 d4', 'a2 g3 c#4 f4 a4'.replace(' a4', '')]; B = ['f2 e3 g3 a3 c4', 'e2 g#3 d4 g4', 'a2 g3 b3 c4 e4', 'd3 f#3 c4 e4']; pat = [(0, 1.3, 0), (1.57, .4, 12), (2.5, 1.2, 6)]; bp = [(0, 1.4, 0), (1.57, .3, 12), (2.5, .9, 0), (3.57, .3, 7)]
    for b, L in [(0, A), (4, A), (8, A), (12, B), (16, B), (20, A), (24, A), (28, B), (32, A)]: keys(t, 'ep', b, L, 4, 64, pat); b and low(t, 'bass', b, L, 4, 92, bp)
    T1 = '-:.5 a4:.5 c5:.5 e5:1 d5:.5 c5:1 | b4:1.5 a4:.5 e4:2 | -:.5 g4:.5 b4:.5 d5:1 b4:.5 g4:1 | a4:.5 g4:.5 f4:1 e4:2'; T2 = '-:.5 a4:.5 c5:.5 e5:1 g5:.5 e5:1 | d5:1.5 b4:.5 a4:2 | -:.5 b4:.5 d5:.5 g5:1 e5:.5 d5:1 | c#5:1.5 a4:.5 g4:1 f4:1'; T3 = 'c5:1.5 a4:.5 g4:1 a4:1 | b4:1 g#4:1 e4:2 | e5:1.5 c5:.5 b4:1 g4:1 | f#4:1 a4:1 c5:1 e5:1'
    s.tune('vib', 4, T1, 70); s.tune('vib', 8, T2, 72); s.tune('piano', 12, T3, 62, 12); s.tune('sax', 16, T3, 70); s.tune('vib', 20, T1, 70); s.tune('sax', 24, T2, 66, -12); s.tune('piano', 28, T3, 60, 12); s.tune('vib', 28, T3, 50); s.tune('vib', 32, T1, 60); keys(t, 'ep', 36, ['d2 f3 a3 c4 e4 a4'], 8, 58, [(0, 7, 0)]); low(t, 'bass', 36, ['d2'], 8, 80, [(0, 6, 0)])
    kit = {'kick': '9......5..8.....', 'snare': '....7.......7..2', 'hat': '6.46.46.6.466.4.'}; t.drum(4, 7, kit, .07); t.drum(11, 1, {'kick': '9...', 'rim': '....6..6..6.6...'}, .07); t.drum(12, 8, {**kit, 'rim': '.......4......4.'}, .07); t.drum(20, 12, kit, .07); t.drum(32, 3, {'kick': '9.........6.....', 'rim': '....6.......6...'}, .07); t.finish('rain', band=1.1, dr=1.0, wet=(.12, .2, .05), lofi=1, end=4, db=-16)

# ---- 5. Pixel Heart: four sound channels and a lot of feelings -------------------------
def pixel():
    t = Track(150, 52, seed=21); A = ['C', 'D', 'Bm', 'Em', 'C', 'D', 'G', 'B7']; B = ['Em', 'C', 'G', 'D', 'Em', 'C', 'Am', 'B7']
    TA = 'e5:1 g5:.5 b5:1 a5:.5 g5:1 | f#5:1.5 d5:.5 a5:2 | f#5:1 b5:.5 d6:1 b5:.5 a5:1 | g5:3 -:1 | e5:1 g5:.5 b5:1 a5:.5 g5:1 | a5:1.5 b5:.5 d6:2 | b5:1 d6:.5 g6:1 f#6:.5 d6:1 | d#6:3 -:1'; TB = 'b5:1.5 g5:.5 e5:1 b5:1 | c6:1.5 b5:.5 g5:2 | d6:1.5 b5:.5 g5:1 d6:1 | e6:1 d6:1 a5:2 | g6:1.5 f#6:.5 e6:1 b5:1 | c6:1 e6:1 g6:2 | a6:1 g6:.5 e6:.5 c6:1 e6:1 | d#6:1.5 f#6:.5 b6:2'
    def bed(bar, P, bass=1, ar=1):
        for i, c in enumerate(P):
            _, pcs, r = C.chord(c); n = [p for p in range(64, 100) if p % 12 in pcs]
            for k in range(16): ar and t.syn((bar + i) * 4 + k * .25, .2, n[[0, 1, 2, 3][k % 4]], 'pulse', .09, 9000, .001, .01, duty=.125, pan=.5)
            for k in range(8): bass and t.syn((bar + i) * 4 + k * .5, .42, 36 + r + (12 if k % 4 == 3 else 0) + (12 if r < 3 else 0), 'tri', .4, 9000, .001, .01)
    def lead(bar, T, tr=0): t.line(bar, T, tr, .92, kind='pulse', g=.2, bright=9000, a=.001, rel=.02, vib=.25, duty=.25, pan=-.12); t.line(bar + .125, T, tr, .92, kind='pulse', g=.06, bright=6000, a=.001, rel=.02, duty=.25, pan=.7)
    def duo(bar, T, P):  # second voice under the tune
        F = flat(P)
        for b, d, p in C.melody(T)[0]: q = next(x for x in range(p - 3, p - 14, -1) if x % 12 in F[int(b) % 32]); t.syn(bar * 4 + b, d * .9, q, 'pulse', .1, 8000, .001, .02, duty=.5, pan=-.5)
    kit = {'kick': '9...5...9...5...', 'snare': '....8.......8...', 'hat': '4.6.4.6.4.6.4.66'}; bed(0, A[:4], 0); bed(4, A); lead(4, TA); t.drum(4, 8, {'hat': '4...4...4...4...', 'kick': '9.......9.......'}); bed(12, A); lead(12, TA); duo(12, TA, A); t.drum(12, 8, kit); bed(20, B); lead(20, TB); duo(20, TB, B); t.drum(20, 8, kit); t.drum(27, 1, {'snare': '........45566789'})
    bed(28, A[:4], 0); t.line(28, 'e5:2 b4:2 | d5:2 a4:2 | d5:2 b4:2 | b4:4', 0, .95, kind='tri', g=.35, bright=9000); bed(32, A[4:], 1); t.drum(32, 4, {'hat': '4...4...4...4...', 'kick': '9...9...9...9.99'}); lead(32, 'e5:1 g5:.5 b5:1 a5:.5 g5:1 | a5:1.5 b5:.5 d6:2 | b5:1 d6:.5 g6:1 f#6:.5 d6:1 | d#6:3 -:1'); bed(36, B); lead(36, TB); duo(36, TB, B); t.drum(36, 8, {**kit, 'open': '..............6.'}); bed(44, A[:7]); lead(44, ' '.join(TA.split('|')[:7])); duo(44, ' '.join(TA.split('|')[:7]), A); t.drum(44, 7, kit)
    for k, p in enumerate('g4 b4 d5 g5 b5 d6 g6'.split()): t.syn(51 * 4 + k * .25, .22 if k < 6 else 2, nt(p), 'pulse', .2, 9000, .001, .05, duty=.25)
    t.syn(51 * 4, 3, 43, 'tri', .4, 9000); t.finish('pixel', dr=.75, wet=(.05, 0, .02), end=1.6, db=-16)

# ---- 6. Neon Getaway: night driving -----------------------------------------------------
def neon():
    t = Track(112, 48, seed=31); P = ['a1 g3 b3 c4 e4', 'f1 a3 c4 e4 g4', 'd2 f3 a3 c4 e4', 'e2 a3 b3 e4 f4'.replace(' f4', ' g#4')]; Q = ['f1 a3 c4 e4 g4', 'g1 b3 d4 g4 a4', 'a1 c4 e4 g4 b4', 'a1 c#4 e4 g4 b4'.replace('c#4', 'c4')]
    def pad(bar, L, br): [t.syn((bar + i) * 4, 3.95, nt(p), 'saw', .075, br, .06, .4, voices=5, det=14) for i, c in enumerate(L) for p in c.split()[1:]]
    def bas(bar, L, br=700):
        for i, c in enumerate(L):
            for k in range(8): r = nt(c.split()[0]) + (12 if k in (3, 6) else 0); t.syn((bar + i) * 4 + k * .5, .42, r + 12, 'saw', .26, br * (1.25 if k % 2 == 0 else 1), .004, .05, dec=2.5); t.syn((bar + i) * 4 + k * .5, .42, r + (12 if r < 30 else 0), 'tri', .2, 500, .004, .05)
    def arp(bar, L, br, g=.08): [t.syn((bar + i) * 4 + k * .25, .2, nt(c.split()[1:][[0, 2, 1, 3][k % 4]]) + 12 + 12 * (k % 8 > 3), 'saw', g, br, .002, .06, dec=6, pan=.6 * (-1) ** k) for i, c in enumerate(L) for k in range(16)]
    M1 = 'e5:2.5 d5:.5 c5:.5 b4:.5 | c5:1.5 a4:2.5 | f5:1.5 e5:.5 d5:1 c5:1 | b4:1 g#4:1 e4:2'; M2 = 'e5:1.5 g5:.5 a5:2 | g5:1 e5:1 c5:2 | a5:1.5 g5:.5 f5:1 e5:1 | e5:1 b4:1 g#5:2'; M3 = 'c6:1.5 b5:.5 a5:1 g5:1 | b5:1.5 a5:.5 g5:1 d5:1 | e5:1 g5:1 b5:1.5 a5:.5 | a5:4'
    ld = lambda bar, T, g=.15, tr=0: t.line(bar, T, tr, .97, kind='saw', g=g, bright=3800, a=.012, rel=.12, voices=3, det=9, vib=.18, slide=.5)
    kit = {'kick': '9...9...9...9...', 'gate': '....9.......9...', 'hat': '4.6.4.6.4.6.4.6.', 'open': '..5...5...5...5.'}
    pad(0, P, 700); arp(0, P, 900, .05); pad(4, P, 1400); bas(4, P, 420); arp(4, P, 1800); t.drum(4, 4, {'kick': '9...9...9...9...', 'hat': '..5...5...5...5.'}); t.drum(7, 1, {'tom': '........7.7.8.9.'})
    for b, T in ((8, M1), (12, M2)): pad(b, P, 2200); bas(b, P); ld(b, T); t.drum(b, 4, kit)
    for b in (16, 20): pad(b, Q, 3200); bas(b, Q, 900); arp(b, Q, 3000, .07); ld(b, M3, .16); t.drum(b, 4, kit)
    t.drum(8, 1, {'crash': '8...'}); t.drum(16, 1, {'crash': '9...'}); pad(24, P, 900); arp(24, P, 1400); t.line(24, M1, -12, .97, kind='tri', g=.3, bright=3000, vib=.15, rel=.2); pad(28, P, 1600); bas(28, P, 380); arp(28, P, 2400); t.drum(28, 3, {'kick': '9...9...9...9...'}); t.drum(31, 1, {'gate': '5...5...6.6.7899'})
    for b, T in ((32, M2), (36, M3), (40, M3)): L = P if b == 32 else Q; pad(b, L, 3400); bas(b, L, 950); arp(b, L, 3200, .07); ld(b, T, .16); ld(b, T, .06, 12); t.drum(b, 4, {**kit, 'clap': '....6.......6...'}); t.drum(b, 1, {'crash': '8...'})
    pad(44, P[:2], 1400); arp(44, P[:2], 1600); pad(46, ['a1 g3 b3 c4 e4'], 900); pad(47, ['a1 g3 b3 c4 e4'], 600); t.syn(46 * 4, 7, 45, 'saw', .2, 300); t.finish('neon', syn=1.25, dr=1.05, wet=(.12, 0, .08), pump=.45, echo=.32, end=3, db=-15)

# ---- 7. Under the Ice: the level where you hold your breath -------------------------------
def ice():
    t = Track(88, 48, 3, seed=41); s = t.s; s.chan('harp', 'harp', 40, 108, 90); s.chan('cele', 'celesta', 86, 100, 90); s.chan('str', 'slow', 64, 86, 90); s.chan('oohs', 'oohs', 64, 90, 90); s.chan('cel', 'cello', 76, 96, 80); s.chan('kal', 'kalimba', 56, 96, 80); s.chan('fl', 'flute', 60, 92, 90)
    P = ['EM7', 'F#7/E', 'D#m7', 'G#m7', 'C#m7', 'F#7', 'BM7', 'B7']; Q = ['CM7', 'Bm7', 'Am7', 'D7', 'GM7', 'CM7', 'F#m7', 'B7']; T = 'b4:2 d#5:1 | c#5:2 a#4:1 | f#5:3 | d#5:2 b4:1 | g#4:1 b4:1 e5:1 | d#5:1 c#5:1 a#4:1 | b4:3 | a4:3'; U = 'e5:2 g5:1 | f#5:2 d5:1 | c5:1 e5:1 a5:1 | f#5:3 | b5:2 g5:1 | e5:2 g5:1 | a5:1 g5:.5 f#5:.5 c#5:1 | d#5:3'; pat = [0, 2, 3, 4, 5, 4]
    s.arp('harp', 0, P, 45, pat, .5, 56, 3); s.pad('str', 4, P[4:], 55, 76, 36, 3)
    for b, C1, m, w in ((8, P, T, 'cele'), (16, Q, U, 'fl'), (24, P, T, 'cele'), (32, Q, U, 'fl')): s.arp('harp', b, C1, 45, pat, .5, 58, 3); s.pad('str', b, C1, 52, 76, 48, 4); s.bass('cel', b, C1, 2, 58); s.tune(w, b, m, 74, 12 if w == 'cele' else 0)
    s.arp('kal', 24, P, 64, [0, None, 2, None, 3, 1], .5, 56, 1.5); s.pad('oohs', 24, P, 60, 76, 56, 3); s.pad('oohs', 32, Q, 60, 76, 64, 3); s.tune('cel', 32, U, 60, -24) if 0 else None; s.arp('harp', 40, P[:7], 45, pat, .5, 50, 3); s.tune('cele', 40, ' '.join(T.split('|')[:7]), 56, 12); s.pad('str', 40, P[:7], 52, 74, 36, 3); s.arp('harp', 47, ['BM7'], 47, [0, 1, 2, 3, 4, 5], .5, 46, 5)
    for b in range(0, 141, 3): t.r.random() < .55 and [t.syn(b + t.r.random() * 2 + k * .13, .1, 84 + t.r.integers(0, 14) + 3 * k, 'tri', .06, 4000, .004, .1, slide=-3, pan=t.r.uniform(-.8, .8)) for k in range(t.r.integers(2, 5))]
    t.drum(24, 16, {'pop': '5..3..', 'shake': '.2.2.2'}); t.finish('ice', syn=.3, dr=.3, wet=(.45, 0, .4), end=4, db=-17)
SONGS = dict(halfway=halfway, salt=salt, slow=slow, rain=rain, pixel=pixel, neon=neon, ice=ice)
def check(k):  # quick: do all the words fit their notes?
    bad = set(); real, fin = V.sing, Track.finish
    def dry(text, tune, bpm, **q):
        a, b = V.syllables(text), len(V.parse(tune)); a == b or bad.add(f'{k}: "{text}" has {a} syllables on {b} notes'); return 0, np.zeros(9)
    V.sing = dry; Track.finish = lambda *a, **q: None; SONGS[k](); V.sing, Track.finish = real, fin; print(k, bad or 'words fit')
if __name__ == '__main__':
    if sys.argv[1:2] == ['check']: [check(k) for k in sys.argv[2:]]; sys.exit()
    for k in sys.argv[1:] or SONGS: SONGS[k]()
