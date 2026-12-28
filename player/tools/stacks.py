"""stacks.py - the album Still Lit: five pieces grown out of the last thirty seconds of Keep the Light On,
where the band stops and only the singers are left.
  python3 stacks.py [song ...]      writes ../music/<song>.mp3
  python3 stacks.py check           lists melody notes that rub a half step against the stack
Every voice here is wordless and synthesised by voxsynth in ../../oathlight/tools/compose.py."""
import sys, os, subprocess, wave; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '../../oathlight/tools')]
import numpy as np, compose as C, studio as S
SR = 44100; nt = C.note; CHECK = 0
S.DR['snap'] = lambda r: ((.55 * S._n(r, .12, 1300, 5200) * S._e(.12, 55) + .35 * np.sin(2 * np.pi * 1950 * np.arange(int(.12 * SR)) / SR) * S._e(.12, 90)), .22)
voi = lambda L, k=0: [[nt(q) + k for q in c.split()] for c in L]
def lead(s, bar, txt, vol, vow=('u', 'a'), tr=0, **k):
    n = len(s.vox); C.sing(s, bar, txt, vol, vow, tr, **k)
    for q in s.vox[n:]: q['lead'] = 1
def third(V, step=2, lo=3):  # the nearest chord note above the tune
    def f(p, t):
        c = V[int(t // step) % len(V)]; L = [q for q in range(p + lo, p + lo + 11) if q % 12 in [v % 12 for v in c]]; return next((q for q in L if not any(abs(q - v) in (1, 13) for v in c)), L[0])
    return f
def doom(s, bar, V, vol=1.1, step=2, pat=((1.25, 0), (-.25, 0), (.4, 0), (-.1, 0))):  # the bass singer keeps time
    out = []
    for c in V:
        b = 0
        while b < step - 1e-6:
            for d, k in pat: out.append(f'{"-" if d < 0 else S.NM(c[0] + k)}:{abs(d)}'); b += abs(d)
    C.sing(s, bar, ' '.join(out), vol, ('m', 'o'), takes=2, vib=.05)
def whisper(s, bar, V, vol=.3, parts=(1, 2), step=2): C.stack(s, bar, [[p + 12 for p in c] for c in V], list(parts), vol, ('u', 'o'), takes=3, wide=1, air=.12, step=step)
def calls(s, bar, L, vol=.6, tr=0):  # little answers from the left and the right
    for i, q in enumerate(L):
        if q: lead(s, bar + i, q, vol, tr=tr, pan=(-.75, .75)[i % 2])
def final(s, bar, chord, beats=7, vol=.9): [s.vox.append(dict(line=[(bar * s.bb, beats, nt(p))], vol=vol, v=('u', 'a'), takes=4 if i else 2, wide=1 if i else .1, air=.06)) for i, p in enumerate(chord.split())]
def finish(s, name, bars, end=4, db=-16.5, snaps=None, wet=.42):
    """the same chain Keep the Light On went through, with a real ending instead of a loop"""
    if CHECK: return s
    T = bars * s.bb * 60 / s.bpm + end; n = int(T * SR); x = np.zeros((n, 2)); base = .05
    if any(o == 3 for _, o, _ in s.ev):
        m, w = f'{C.TMP}/{name}.mid', f'{C.TMP}/{name}_band.wav'; s.midi(m, 1e6, bars + 4); subprocess.run(['fluidsynth', '-niq', '-F', w, '-r', '44100', '-g', '0.45', '-R', '1', '-C', '0', C.SF, m], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        with wave.open(w) as f: q = np.frombuffer(f.readframes(f.getnframes()), np.int16).reshape(-1, 2)[:n] / 32768
        x[:len(q)] = q; base = np.sqrt(np.mean(q ** 2))
    y = C.voxsynth(s, T + 2)[:n]; x += y * base * s.voxgain / np.sqrt(np.mean(y ** 2))
    if getattr(s, 'pads', None): y = C.padsynth(s, T + 2)[:n]; x += y * base * 1.15 / np.sqrt(np.mean(y ** 2))
    x = C.hall(x, SR, wet)
    if snaps is not None: x += C.hall(snaps[:n] * np.sqrt(np.mean(x ** 2)) * 2.2, SR, .3)
    k = int(.25 * SR); e = np.array([np.mean(q ** 2) for q in np.array_split(x, len(x) // k)]); e = np.convolve(np.pad(e, 8, 'edge'), np.hanning(17) / np.hanning(17).sum(), 'valid'); g = (np.sqrt(e) / np.sqrt(e.max()) + .03) ** -.42; z = np.arange(n) / SR
    x = x * np.interp(np.arange(n), np.linspace(0, n, len(g)), np.minimum(g, 2.4))[:, None] * np.interp(z, [0, .01, T - 3, T], [0, 1, 1, 0])[:, None]
    x *= 10 ** (db / 20) / np.sqrt(np.mean(x ** 2)); a = np.abs(x); x = np.where(a > .7, np.sign(x) * (.7 + .28 * np.tanh((a - .7) / .28)), x); w = f'{C.TMP}/{name}.wav'
    with wave.open(w, 'wb') as f: f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w, '-c:a', 'libmp3lame', '-b:a', '160k', f'{S.OUT}/{name}.mp3'], check=True)
    print(f'{name} {T:.1f}s peak {np.abs(x).max():.2f} curve', [round(20 * np.log10(np.sqrt(np.mean(q ** 2)) + 1e-9)) for q in np.array_split(x, 16)], flush=True)
def singers(bpm, seed): s = C.Song(bpm, seed=seed); s.vox = []; s.voxgain = 1; return s

# ---- 1. Keep the Light On, all night: that last section, and where it goes next -------
FLOAT = '-:8 ab4:.5 bb4:.5 db5:2 -:5 f5:1.5 eb5:.5 db5:1.5 -:.5 -:8 -:4'
FLOAT2 = '-:1 f5:.5 eb5:.5 c5:1.5 -:.5 | -:4 | -:2 bb4:.5 db5:.5 eb5:.9 -:.1 | f5:2.5 -:1.5 | -:4 | ab5:1.5 f5:.5 eb5:.5 db5:1 -:.5 | -:4 | -:1 eb5:.5 f5:.5 eb5:1.5 -:.5'
ANS = ['-:2 bb4:.25 ab4:.25 gb4:.5 eb4:.9', None, '-:2 bb4:.25 ab4:.25 gb4:.5 db4:.9', '-:2 ab4:.25 bb4:.25 ab4:.5 f4:.9', None, '-:2 db5:.25 bb4:.25 g4:.5 bb4:.9', None, '-:2 eb5:.25 f5:.25 eb5:.5 c5:.9']
def allnight():
    s = singers(64, 101); V = voi(C.STACK); U = voi(C.STACK, 2)
    C.stack(s, 0, V, [1, 2, 3, 4], .9, ('u', 'a'), takes=4, wide=1); doom(s, 0, V); lead(s, 0, FLOAT, .9)
    C.stack(s, 8, V, [1, 2, 3, 4], .9, ('o', 'a'), takes=5, wide=1); doom(s, 8, V); whisper(s, 8, V); lead(s, 8, FLOAT2, .85); calls(s, 8, ANS, .5)
    C.stack(s, 16, V[:8], [0, 2, 3], .6, ('m', 'u'), takes=3, wide=.6); lead(s, 16, '|'.join(C.LEAD.split('|')[:4]), 1.2)  # almost nobody left
    C.stack(s, 20, U, [1, 2, 3, 4], 1, ('o', 'a'), takes=5, wide=1); doom(s, 20, U, 1.2); whisper(s, 20, U, .36, (1, 2, 3)); lead(s, 20, C.LEAD, 1.3, ('o', 'a'), 2); lead(s, 20, C.LEAD, .6, tr=2, wide=.7, fix=third(U)); calls(s, 20, ANS, .5, 2)
    C.stack(s, 28, U, [1, 2, 3, 4], .9, ('u', 'a'), takes=4, wide=1); doom(s, 28, U); lead(s, 28, FLOAT, .9, tr=2)
    final(s, 36, 'ab2 g3 c4 eb4 g4 bb4'); return finish(s, 'allnight', 38, 3.5)

# ---- 2. Leave It Burning: the same idea, a new set of chords ---------------------------
BURN = ['ab2 g3 c4 eb4 bb4', 'g2 f3 bb3 d4 bb4', 'c3 g3 bb3 eb4 d5', 'eb3 ab3 db4 f4 c5', 'ab2 g3 c4 eb4 c5', 'db3 f3 b3 eb4 bb4', 'g2 f3 bb3 d4 bb4', 'c3 e3 bb3 eb4 ab4', 'f2 eb3 ab3 c4 g4', 'bb2 ab3 c4 eb4 g4', 'g2 f3 bb3 d4 f4', 'gb2 f3 bb3 db4 ab4', 'f2 eb3 ab3 c4 g4', 'e2 d3 ab3 b3 f#4', 'eb3 g3 bb3 d4 f4', 'eb3 ab3 db4 f4 bb4']
BL = '-:1 eb4:.5 g4:.5 bb4:1.5 g4:.5 | d5:1.5 c5:.5 ab4:1 -:1 | -:.5 g4:.5 c5:.5 eb5:.5 f5:1.5 eb5:.5 | d5:1 bb4:1 c5:1.5 -:.5 | -:1 c5:.5 eb5:.5 g5:1 f5:.5 eb5:.5 | d5:1.5 bb4:.5 db5:1 bb4:1 | -:.5 ab4:.5 c5:.5 eb5:.5 d5:1 b4:.5 ab4:.5 | bb4:2.5 -:1.5'
BF = '-:4 | d5:2 c5:1.5 -:.5 | -:4 | -:2 e5:.5 c5:1 -:.5 | -:4 | f5:1.5 d5:.5 db5:1.5 -:.5 | -:4 | -:1 bb4:.5 d5:.5 f5:1.5 -:.5'
def burn():
    s = singers(60, 131); V = voi(BURN); U = voi(BURN, 3)
    for part, a in ((3, 0), (2, 2), (4, 4), (1, 6)): C.stack(s, a / 2, V[a:8], [part], .85, ('m', 'u'), takes=4, wide=.8)  # they come in one at a time
    C.stack(s, 2, V[4:8], [0], .8, ('m', 'u'))
    C.stack(s, 4, V, [1, 2, 3, 4], .85, ('u', 'a'), takes=4, wide=1); doom(s, 4, V); lead(s, 4, BF, .85)
    C.stack(s, 12, V, [0, 1, 2, 3, 4], .7, ('u', 'o'), takes=4, wide=.9); lead(s, 12, BL, 1.25)
    C.stack(s, 20, V[8:], [0, 1, 2, 3], .55, ('m', 'u'), takes=3, wide=.7); lead(s, 20, '|'.join(BL.split('|')[4:]), .8, wide=.6); lead(s, 20, '|'.join(BL.split('|')[4:]), .6, wide=.8, fix=third(V[8:]))
    C.stack(s, 24, U, [1, 2, 3, 4], 1, ('o', 'a'), takes=5, wide=1); doom(s, 24, U, 1.2); whisper(s, 24, U, .34, (1, 3)); lead(s, 24, BL, 1.3, ('o', 'a'), 3); lead(s, 24, BL, .6, tr=3, wide=.7, fix=third(U, lo=-9))
    C.stack(s, 32, V[8:14], [1, 2, 3, 4], .85, ('u', 'a'), takes=4, wide=1); doom(s, 32, V[8:14]); lead(s, 32, '-:2 c5:.5 eb5:.5 g5:1 | f5:1.5 d5:.5 db5:1.5 -:.5', .8); final(s, 35, 'eb3 g3 bb3 d4 f4 bb4', 8); return finish(s, 'burn', 37, 3.5)

# ---- 3. Porch Light: five people, one step, finger snaps -------------------------------
PORCH = ['a2 g#3 c#4 e4 b4', 'f#2 a3 c#4 e4 g#4', 'b2 a3 c#4 d4 f#4', 'e3 g#3 c#4 d4 f#4', 'c#3 g#3 b3 e4 g#4', 'c3 bb3 d4 e4 a4', 'b2 a3 d4 f#4 a4', 'bb2 ab3 c4 d4 g4', 'a2 g#3 c#4 e4 b4', 'a2 g3 c#4 e4 b4', 'd3 f#3 c#4 e4 a4', 'd3 a3 c4 f4 a4', 'c#3 g#3 b3 e4 g#4', 'f#2 a#3 c#4 e4 g4', 'b2 a3 c#4 d4 f#4', 'e3 a3 b3 d4 f#4']
PL = '-:1 c#5:.667 b4:.333 e5:1 c#5:1 | d5:1 c#5:.667 b4:.333 c#5:1.5 -:.5 | -:.667 e4:.333 g#4:.667 b4:.333 d5:1 bb4:1 | a4:1 f#4:1 g4:1.5 -:.5 | -:1 c#5:.667 e5:.333 g5:1 e5:1 | f#5:1 e5:.667 c#5:.333 f5:1.5 e5:.5 | e5:1 b4:1 g4:.667 a#4:.333 c#5:1 | d5:1 c#5:.667 a4:.333 b4:1.5 -:.5'
def porch():
    s = singers(72, 151); V = voi(PORCH); U = voi(PORCH, 1); sn = S.Track(72, 40, seed=4); walk = ((.9, 0), (-.1, 0), (.55, 0), (-.117, 0), (.333, 7))
    def pulse(bar, V, vol):  # short sung chords on the off beats
        for i, c in enumerate(V):
            for k in (1, 2, 3, 4): s.vox += [dict(line=[(bar * 4 + i * 2 + b, d, c[k])], vol=vol, v=('u', 'o'), takes=2, wide=1, air=.05, vib=0) for b, d in ((.667, .24), (1.0, .3), (1.667, .24))]
    snap = lambda bar, n: sn.drum(bar, n, {'snap': '.8.8'})
    snap(0, 4); doom(s, 0, V[:8], 1.1, pat=walk); C.stack(s, 2, V[4:8], [2, 3], .5, ('m', 'u'))
    snap(4, 8); doom(s, 4, V, 1.1, pat=walk); pulse(4, V, .5); C.stack(s, 4, V, [1, 3], .45, ('m', 'u')); lead(s, 4, PL, 1.15)
    C.stack(s, 12, V[8:], [0, 1, 2, 3, 4], .85, ('u', 'a'), takes=5, wide=1); lead(s, 12, '-:4 | a5:1 f#5:.667 e5:.333 f5:1.5 -:.5 | -:4 | -:1 f#5:1 e5:1.5 -:.5', .8)  # snaps stop, chords open
    snap(16, 8); doom(s, 16, U, 1.2, pat=walk); pulse(16, U, .42); C.stack(s, 16, U, [1, 2, 3, 4], .75, ('o', 'a'), takes=4, wide=1); lead(s, 16, PL, 1.25, ('o', 'a'), 1); lead(s, 16, PL, .62, tr=1, wide=.7, fix=third(U)); whisper(s, 16, U, .25, (1,))
    snap(24, 6); doom(s, 24, U[8:] + U[12:16], 1.1, pat=walk); C.stack(s, 24, U[8:] + U[12:16], [1, 2, 3, 4], .85, ('u', 'a'), takes=5, wide=1); calls(s, 24, ['-:2 g#5:.667 f5:.333 d5:.9', '-:2 f#5:.667 e5:.333 c#5:.9', '-:2 g#4:.667 b4:.333 d5:.9', '-:2 g5:.667 d5:.333 c5:.9', '-:2 g#4:.667 b4:.333 d5:.9', '-:2 g5:.667 d5:.333 c5:.9'], .6)
    final(s, 30, 'bb2 a3 d4 f4 a4 c5'); return finish(s, 'porch', 32, 3, snaps=sn.bus['dr'])

# ---- 4. The Bell Rings Twice: He Promised, with a choir of friends ---------------------
TWICE = ['bb2 f3 a3 d4 f4 c5', 'a2 e3 g3 d4 e4 c5', 'g2 d3 bb3 d4 f4 a4', 'c3 g3 bb3 f4 a4 d5', 'd3 a3 c4 e4 f4 c5', 'c#3 g3 bb3 e4 g4 a4', 'c3 g3 bb3 eb4 g4 d5', 'f2 c3 eb3 a3 d4 g4', 'bb2 f3 a3 e4 a4 e5', 'bb2 f3 ab3 db4 f4 c5', 'a2 e3 g3 c4 e4 c5', 'd3 f#3 c4 eb4 a4 c5', 'g2 d3 bb3 f4 a4 d5', 'eb3 bb3 d4 f4 g4 d5', 'c3 bb3 d4 f4 a4 d5', 'c3 g3 bb3 db4 e4 a4']
TT = 'd5:1.5 f5:.5 e5:1.5 c5:.5 | a4:1 d5:1 f5:1.5 d5:.5 | c5:1.5 a4:.5 g4:1 a4:1 | d5:1 eb5:1 d5:2 | e5:1 a5:1 ab5:1.5 f5:.5 | e5:1 c5:1 eb5:1.5 d5:.5 | d5:1.5 f5:.5 g5:1 bb5:1 | a5:1 f5:1 e5:2'
def twice():
    s = C.Song(62, seed=171); C.section(s, 'piano', 'piano2', 'cel', 'solo', 'vln', 'vla', 'low', 'horn', 'harp', 'timp', 'dr', 'cele', 'bells'); s.pads = []; s.vox = []; s.voxgain = 1.5; V = voi(TWICE)
    def chords(bar, vol, b0, b1, V=V): [s.pads.append((bar * 4 + i * 2, 2, c, vol, b0 + (b1 - b0) * i / len(V))) for i, c in enumerate(V)]
    def bow(bar, v, V=V): [s.n(s.ch['vla'], bar * 4 + i * 2, 2.06, p, v) for i, c in enumerate(V) for p in c[2:]]
    for b in (0, 2): s.n(s.ch['bells'], b, 5, nt('c5'), 66 - b * 6); s.n(s.ch['cele'], b, 4, nt('c6'), 46)  # twice
    chords(1, .85, 1800, 3000, V[:8]); C.stack(s, 1, V[:8], [2, 3], .5, ('m', 'u')); s.tune('cele', 1, '-:4 | -:2 d6:1 a5:1 | c6:3 -:1 | -:2 d6:2', 46, breathe=False)
    chords(5, .8, 2200, 3400); s.tune('piano', 5, TT, 76, breathe=False); C.stack(s, 5, V, [2, 3, 4], .6, ('m', 'u'), wide=.9)
    for i, c in enumerate(V): s.n(s.ch['piano2'], 20 + i * 2, 2, c[0], 46); s.n(s.ch['piano2'], 20 + i * 2 + 1, 1.2, c[2], 34); s.n(s.ch['piano2'], 20 + i * 2 + 1.5, 1.1, c[3], 36)
    s.roll('timp', 48, 52, 46, 14, 90); s.roll('dr', 49, 52, 49, 5, 66); s.boom(13, v=100); s.boom(17, v=92); chords(13, 1.05, 3600, 6200); s.tune('vln', 13, TT, 108); s.tune('horn', 13, TT, 86, -12); bow(13, 74); C.stack(s, 13, V, [1, 2, 3, 4, 5], 1, ('o', 'a'), takes=4, wide=1); lead(s, 13, TT, .8, tr=-12, takes=3, wide=.5)
    for i, c in enumerate(V):
        s.n(s.ch['low'], 52 + i * 2, 2, c[0], 78)
        for k in range(4): s.n(s.ch['harp'], 52 + i * 2 + k * .5, 1.2, c[1:][min(k, len(c) - 2)] + 12, 50)
    W = [c[:1] + c[2:] for c in V]; C.stack(s, 21, W, [1, 2, 3, 4], 1.25, ('u', 'a'), takes=5, wide=1); doom(s, 21, W, 1.5); lead(s, 21, '-:4 | -:4 | c5:1.5 a4:.5 g4:1 a4:.9 -:.1 | -:4 | e5:1 a5:1 ab5:1.5 f5:.5 | -:4 | d5:1.5 f5:.5 g5:1 bb5:.9 -:.1 | a5:1 f5:1 e5:1.5 -:.5', 1.15)  # the band puts everything down
    chords(29, .8, 3200, 1600, V[8:]); s.tune('cel', 29, '|'.join(TT.split('|')[4:]), 88, -12); C.stack(s, 29, V[8:], [2, 3, 4], .6, ('a', 'u'), wide=.9); s.boom(29, v=60)
    s.pads.append((132, 7, voi(['f2 c3 a3 d4 g4 c5'])[0], .8, 1600)); final(s, 33, 'f2 a3 d4 g4 c5', 7, .7); s.n(s.ch['bells'], 134, 5, nt('c5'), 56); s.n(s.ch['bells'], 136, 5, nt('c5'), 48); return finish(s, 'twice', 35, 4, -17)

# ---- 5. Taillights: Neon Getaway with the windows down and everyone singing ------------
TAIL = ['g2 a3 b3 d4 f#4', 'a2 b3 c#4 e4 f#4', 'f#2 a3 c#4 e4 a4', 'b2 a3 d4 e4 f#4', 'e2 g3 b3 d4 f#4', 'a2 g3 b3 d4 f#4', 'd3 a3 c#4 e4 f#4', 'f#2 a#3 c#4 e4 g#4']
TM = '-:1 f#4:.5 a4:.5 b4:1.5 a4:.5 | c#5:1.5 b4:.5 a4:2 | -:1 a4:.5 c#5:.5 e5:1.5 c#5:.5 | d5:1.5 c#5:.5 b4:2 | -:1 b4:.5 d5:.5 f#5:1.5 e5:.5 | e5:1 d5:1 b4:2 | c#5:1 a4:1 f#4:1 a4:1 | a#4:3 -:1'
TH = 'f#5:1.5 e5:.5 d5:1 b4:1 | c#5:1.5 e5:.5 a5:2 | a5:1.5 g#5:.5 e5:1 c#5:1 | f#5:1.5 e5:.5 d5:2 | g5:1.5 f#5:.5 d5:1 b4:1 | e5:1 f#5:1 a5:1.5 g5:.5 | f#5:1.5 e5:.5 c#5:1 a4:1 | a#4:1 c#5:1 e5:1.5 -:.5'
def tail():
    t = S.Track(104, 48, seed=61); s = t.s; s.vox = []; V = voi(TAIL); st = lambda bar, V, P, vol, vow, **k: C.stack(s, bar, V, P, vol, vow, step=4, breath=4, **k)
    if not CHECK:
        pad = lambda bar, V, br: [t.syn((bar + i) * 4, 3.95, p, 'saw', .075, br, .06, .4, voices=5, det=14) for i, c in enumerate(V) for p in c[1:]]
        def bas(bar, V, br):
            for i, c in enumerate(V):
                for k in range(8): r = c[0] + (12 if k in (3, 6) else 0); t.syn((bar + i) * 4 + k * .5, .42, r, 'saw', .26, br * (1.25 if k % 2 == 0 else 1), .004, .05, dec=2.5); t.syn((bar + i) * 4 + k * .5, .42, r - (12 if r > 42 else 0), 'tri', .22, 500, .004, .05)
        arp = lambda bar, V, br, g=.07: [t.syn((bar + i) * 4 + k * .25, .2, c[1:][[0, 2, 1, 3][k % 4]] + 12 + 12 * (k % 8 > 3), 'saw', g, br, .002, .06, dec=6, pan=.6 * (-1) ** k) for i, c in enumerate(V) for k in range(16)]
        ld = lambda bar, T, g=.15, tr=0: t.line(bar, T, tr, .97, kind='saw', g=g, bright=3800, a=.012, rel=.12, voices=3, det=9, vib=.18, slide=.5); kit = {'kick': '9...9...9...9...', 'gate': '....9.......9...', 'hat': '4.6.4.6.4.6.4.6.', 'open': '..5...5...5...5.'}
        arp(0, V[:4], 900, .05); pad(0, V[:4], 700); pad(4, V, 1300); arp(4, V, 1700, .05); bas(4, V, 420); t.drum(4, 7, {'kick': '9...9...9...9...', 'hat': '..5...5...5...5.'}); t.drum(11, 1, {'kick': '9...9...', 'tom': '........7.7.8.9.'})
        pad(12, V, 2900); bas(12, V, 850); arp(12, V, 2800); ld(12, TH); t.drum(12, 8, kit); t.drum(12, 1, {'crash': '9...'})
        t.syn(26 * 4, 8, 78, 'saw', .1, 1500, 7.5 * t.spb, .05, voices=5, det=20); t.drum(27, 1, {'gate': '5...5...6.6.7899'})
        for b in (28, 36): pad(b, V, 3300); bas(b, V, 950); arp(b, V, 3200); t.drum(b, 8, {**kit, 'clap': '....6.......6...'}); t.drum(b, 1, {'crash': '9...'})
        ld(36, TH, .15); ld(36, TH, .06, 12); pad(44, V[:2], 1100); arp(44, V[:2], 1300, .05); t.syn(46 * 4, 7, 43, 'saw', .16, 300)
    st(0, V[:4], [2, 3, 4], .7, ('m', 'u'), takes=4); st(4, V, [1, 2, 3], .55, ('m', 'u')); lead(s, 4, TM, 1.3, takes=3); st(12, V, [1, 2, 3, 4], .8, ('o', 'a'), takes=4, wide=1)
    st(20, V, [1, 2, 3, 4], 1, ('u', 'a'), takes=5, wide=1); doom(s, 20, V, 1.3, 4, ((1.4, 0), (-.1, 0), (.4, 0), (-.1, 0), (1.4, 0), (-.1, 0), (.4, 7), (-.1, 0))); lead(s, 20, '-:4 | c#5:1.5 b4:.5 a4:1.5 -:.5 | -:4 | f#5:1.5 e5:.5 d5:1.5 -:.5 | -:4 | e5:1 f#5:1 a5:1.5 -:.5 | -:4 | a#4:1 c#5:1 e5:1.5 -:.5', 1.05)  # no car, no road, just them
    for b in (28, 36): st(b, V, [1, 2, 3, 4], .9, ('o', 'a'), takes=5, wide=1); whisper(s, b, V, .3, step=4)
    lead(s, 28, TM, 1.4, ('o', 'a'), takes=3); lead(s, 28, TM, .65, wide=.7, fix=third(V, 4)); st(44, V[:2], [1, 2, 3, 4], .85, ('u', 'a'), takes=5, wide=1); final(s, 46, 'g2 a3 b3 d4 f#4', 7, .85)
    if CHECK: return s
    y = C.voxsynth(s, t.n / SR); t.bus['back'][:len(y)] += y[:t.n]; t.finish('tail', syn=1.1, dr=1.0, back=1.45, wet=(.12, .42, .08), pump=.4, echo=.28, end=3.2, db=-15.5)
SONGS = dict(allnight=allnight, burn=burn, porch=porch, twice=twice, tail=tail)
if __name__ == '__main__':
    if sys.argv[1:2] == ['check']:
        CHECK = 1
        for k, f in SONGS.items():
            s = f(); L = [(n, q.get('lead', 0)) for q in s.vox for n in q['line']]; bad = set()
            for (b, d, m), a in L:
                for (b2, d2, m2), a2 in L:
                    if a and not a2 and min(b + d, b2 + d2) - max(b, b2) >= .7 and abs(m - m2) in (1, 13): bad.add((round(b / 4, 2), S.NM(m), S.NM(m2)))
            print(k, 'range', S.NM(min(n[2] for n, _ in L)), S.NM(max(n[2] for n, _ in L)), 'singers', len(s.vox), 'rubs', sorted(bad))
        sys.exit()
    for k in sys.argv[1:] or SONGS: SONGS[k]()
