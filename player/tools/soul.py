"""soul.py - the album The Band Comes Back: the stacked singers of stacks.py with a live soul group behind them.
  python3 soul.py [song ...]     writes ../music/<song>.mp3
  python3 soul.py check          melody notes that rub a half step against the stack"""
import sys, os, subprocess, wave; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '../../oathlight/tools')]
import numpy as np, compose as C, studio as S, stacks as K
SR = 44100; nt = C.note; voi = K.voi; lead = K.lead; CHECK = 0
C.INST.update(b3=16, tenor=66, bari=67, mute=59, scratch=28, jazz=26)
KIT = dict(kick=36, rim=37, snare=38, clap=39, hat=42, open=46, crash=49, ride=51, tamb=54, lo=45, mid=47, hi=50, bell=53)
LIB = dict(ep=('ep', 56, 112, 36), piano=('piano', 74, 92, 40), org=('b3', 44, 74, 50), bass=('bass', 64, 122, 8), gtr=('gtr', 96, 86, 40), chop=('scratch', 30, 78, 20), tpt=('trumpet', 82, 82, 50), ten=('tenor', 60, 86, 50), tbn=('trombone', 46, 86, 50), bari=('bari', 40, 84, 40), vln=('strings', 50, 88, 70), vla=('slow', 78, 80, 70), sax=('tenor', 58, 108, 60), mute=('mute', 72, 108, 60), dr=('drums', 64, 112, 24))
class Band(C.Song):
    """a Song whose players lean: sw moves the off-beat late (.5 straight, .667 a full shuffle), grid 1 = eighths, .5 = sixteenths"""
    def __init__(s, bpm, beats=4, seed=7, sw=.5, grid=1.): super().__init__(bpm, beats, seed); s.sw, s.grid, s.vox, s.voxgain = sw, grid, [], 1.05; [s.chan(k, *v) for k, v in LIB.items()]; s.ev.append((0, 0, bytes([0xC9, 8])))
    def warp(s, t): b = t // s.grid * s.grid; f = (t - b) / s.grid; return b + s.grid * (f * s.sw * 2 if f < .5 else s.sw + (f - .5) * (1 - s.sw) * 2)
    def n(s, c, t, d, p, v, jit=.008): super().n(c, s.warp(t), d, p, v, jit)
    def bend(s, part, t, semis): x = int(np.clip(8192 + semis * 4096, 0, 16383)); s.ev.append((max(0, s.warp(t)), 1, bytes([0xE0 | s.ch[part], x & 127, x >> 7])))
    def slide(s, part, t, a, b, d=.16):
        for i in range(6): s.bend(part, t + d * i / 5, a + (b - a) * i / 5)
    def drums(s, bar, bars, fill=None, late=.022, g=1, **kit):  # snare and clap sit a hair behind the beat
        c = s.ch['dr']
        for b in range(bars):
            for k, pat in kit.items():
                q = s.bb / len(pat)
                for i, h in enumerate(pat):
                    if h != '.' and not (fill and b == bars - 1 and i * q >= s.bb - 1 and k != 'kick'): C.Song.n(s, c, (s.warp((bar + b) * s.bb + i * q) if len(pat) in (2 * s.bb, 4 * s.bb) else (bar + b) * s.bb + i * q) + (late if k in ('snare', 'clap', 'rim') else 0), .2, KIT[k], (int(h) / 9) ** .8 * 118 * g, .006)
        if fill:
            t = (bar + bars) * s.bb - 1; n = len(fill.split())
            for i, k in enumerate(fill.split()):
                if k != '-': C.Song.n(s, c, t + i / n, .2, KIT[k], 84 + 26 * i / n, .005)
    def low(s, bar, V, step=2, v=92, busy=1, tri=0):  # root, a ghost of itself, then a way into the next root
        c = s.ch['bass']; R = [(q[0] - 12 if q[0] > 45 else q[0]) for q in V]
        for i, r in enumerate(R):
            t = bar * s.bb + i * step; nx = R[(i + 1) % len(R)]; s.bend('bass', t - .02, 0); far = abs(nx - r)
            if i % 4 == 0: s.slide('bass', t, -1.2, 0, .14)
            u = 2 / 3 if tri else .75; s.n(c, t, step * .5, r, v + 6)
            if busy: s.n(c, t + step / 2 + (u - .5 if step == 2 else 0), .22, r + (12 if i % 3 == 1 else 0), v - 22)
            app = nx + (1 if (i * 7 + r) % 3 == 0 else -1) if far != 1 else r + 7 if r + 7 < 55 else r - 5
            if busy or i % 2: s.n(c, t + step - .5, .4, app, v - 10)
    def comp(s, part, bar, V, pat, v=62, step=2, rng=slice(1, 5), roll=.018, up=0):
        c = s.ch[part]
        for i, q in enumerate(V):
            for b, d, a in pat[i % len(pat)]:
                for k, p in enumerate(q[rng]): s.n(c, bar * s.bb + i * step + b + k * roll, d, p + up, v + a + (4 if k == len(q[rng]) - 1 else 0), .006)
    def trem(s, part, bar, bars, depth=26, rate=1.5, mid=64):  # the stage-piano wobble, side to side
        for i in range(int(bars * s.bb * 8)): s.ev.append((bar * s.bb + i / 8, 1, bytes([0xB0 | s.ch[part], 10, int(mid + depth * np.sin(2 * np.pi * rate * i / 8 * 60 / s.bpm * 2))])))
    def organ(s, bar, V, v=60, a=60, b=100, step=2, fast=0):  # a drawbar organ through a spinning speaker
        c = s.ch['org']; last = None; T = len(V) * step
        for i, q in enumerate(V):
            for p in q[2:5]:
                if not (last and p in last): e = next((j for j in range(i, len(V)) if p not in V[j][2:5]), len(V)); s.n(c, bar * s.bb + i * step, (e - i) * step - .04, p, v)
            last = q[2:5]
        for i in range(int(T * 8)): x = i / (T * 8); hz = 6.6 if fast or x > .8 else 1.1; s.cc(c, bar * s.bb + i / 8, (a + (b - a) * x) * (1 + .13 * np.sin(2 * np.pi * hz * i / 8 * 60 / s.bpm)))
    def chops(s, bar, V, step=2, v=58):  # muted scratches on two and four
        c = s.ch['chop']
        for i, q in enumerate(V):
            t = bar * s.bb + i * step
            for b, a in (((1, 14), (1.5, -12), (1.75, -4)) if step == 2 else ((1, 8), (2, 4))):
                for k, p in enumerate(q[2:5]): s.n(c, t + b + k * .008, .1, p + 12, v + a, .004)
    def licks(s, bar, V, step=2, v=72, every=2, at=1):  # guitar answers in pairs of notes, sliding up into them
        c = s.ch['gtr']
        for i in range(at, len(V), every):
            q = sorted(set(V[i][1:])); t = bar * s.bb + i * step; a, b = q[-1], q[-3]
            for d, x, y, g in ((.5, a - 2 if a - 2 > b else a, b, -10), (.75, a, b, 0), (1.25, q[-2], q[-4] if len(q) > 3 else b, -8)): s.n(c, t + d, .5, x + (12 if x < 62 else 0), v + g); s.n(c, t + d + .01, .5, y + (12 if x < 62 else 0), v + g - 8)
    def horns(s, bar, V, pat, v=88, step=2, only=None):  # pat [(beat, length, accent)], one list per chord; a long note swells
        for i, q in enumerate(V):
            for b, d, a in pat[i % len(pat)]:
                t = bar * s.bb + i * step + b; top = q[4] + (12 if q[4] < 69 else 0)
                for part, p in (('tpt', top), ('ten', q[3] + (12 if q[3] < 60 else 0)), ('tbn', q[2])):
                    s.n(s.ch[part], t, d, p, v + a)
                    for k in range(5): x = k / 4; s.cc(s.ch[part], t + d * x * .95, 112 if d < .7 else 66 + 56 * x ** 1.4)
    def bows(s, bar, V, v=60, step=2, line=None):
        for i, q in enumerate(V):
            for p in q[2:5]: s.n(s.ch['vla'], bar * s.bb + i * step, step * 1.03, p + (12 if p < 60 else 0), v)
            for k in range(4): s.cc(s.ch['vla'], bar * s.bb + (i + k / 4) * step, 84 + 26 * np.sin(np.pi * k / 4))
        if line: s.tune('vln', bar, line, v + 16)
    def blow(s, part, bar, txt, v=92, tr=0, fall=1):  # a horn player: scoops in, shakes the long notes, lets the ends fall
        ns, _ = C.melody(txt, tr); c = s.ch[part]
        for i, (t, d, p) in enumerate(ns):
            T = bar * s.bb + t; gap = i == 0 or ns[i - 1][0] + ns[i - 1][1] < t - .01; last = i == len(ns) - 1 or ns[i + 1][0] > t + d + .01; s.n(c, T, d * (1.02 if not last else .95), p, v + (8 if d >= 1 else 0) + (4 if gap else 0), .01); s.slide(part, T, -.9 if gap else -.35 if d >= 1 else 0, 0, .15)
            for k in range(8): x = k / 7; s.cc(c, T + d * x, 84 + 36 * np.sin(np.pi * min(1, .25 + x * .7)))
            if d >= 1:
                for k in range(int((d - .5) * 16)): s.bend(part, T + .5 + k / 16, .17 * min(1, k / 8) * np.sin(2 * np.pi * 5.2 * k / 16 * 60 / s.bpm))
            if last and fall and d >= .75: s.slide(part, T + d * .95 - .2, 0, -1.6, .2)
            s.bend(part, T + d + .02, 0)
    def ending(s, bar, chord, beats=6, v=70):
        q = nt; P = [nt(p) for p in chord.split()]; t = bar * s.bb; s.n(s.ch['bass'], t, beats, P[0] - (12 if P[0] > 45 else 0), 92); C.Song.n(s, s.ch['dr'], t, 2, KIT['crash'], 74); C.Song.n(s, s.ch['dr'], t, 2, KIT['kick'], 96)
        for k, p in enumerate(P[1:]): s.n(s.ch['ep'], t + k * .09, beats, p, v); s.n(s.ch['org'], t, beats * .8, p, 50); s.n(s.ch['vla'], t, beats, p, 54)
        for k, p in enumerate(P[1:] + [x + 12 for x in P[1:]]): s.n(s.ch['piano'], t + 1 + k * .16, 3, p + 12, 44 - k)
        for k in range(12): s.cc(s.ch['org'], t + k * beats / 12, 96 - 5 * k)
def warm(x, g=1.35): return np.tanh(x * g) / np.tanh(g)
def finish(s, name, bars, end=4, db=-15.5, vox=1.0):
    if CHECK: return s
    T = bars * s.bb * 60 / s.bpm + end; n = int(T * SR); m, w = f'{C.TMP}/{name}.mid', f'{C.TMP}/{name}_band.wav'; s.midi(m, 1e6, bars + 4)
    for q in s.vox: q['line'] = [(s.warp(b), s.warp(b + d) - s.warp(b), p) for b, d, p in q['line']]
    subprocess.run(['fluidsynth', '-niq', '-F', w, '-r', '44100', '-g', '0.4', '-R', '1', '-C', '0', C.SF, m], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    with wave.open(w) as f: q = np.frombuffer(f.readframes(f.getnframes()), np.int16).reshape(-1, 2)[:n] / 32768
    x = np.zeros((n, 2)); x[:len(q)] = q; loud = lambda z: (lambda e: np.sqrt(e[e > e.max() * .1].mean()))(np.array([np.mean(q ** 2) for q in np.array_split(z, 400)])); y = C.voxsynth(s, T + 2)[:n]; y *= .1 * vox / loud(y); x *= .1 / loud(x)
    e = np.array([np.mean(q ** 2) for q in np.array_split(y, n // 4410)]); e = np.convolve(np.sqrt(e), np.hanning(9) / 4, 'same'); duck = 1 - .2 * np.clip(e / .1, 0, 1); x *= np.interp(np.arange(n), np.linspace(0, n, len(e)), duck)[:, None]  # the band makes room when they sing
    x = C.hall(warm(x * 2) / 2, SR, .13) + C.hall(y, SR, .38); k = int(.25 * SR); e = np.array([np.mean(q ** 2) for q in np.array_split(x, len(x) // k)]); e = np.convolve(np.pad(e, 8, 'edge'), np.hanning(17) / np.hanning(17).sum(), 'valid'); g = np.minimum((np.sqrt(e) / np.sqrt(e.max()) + .03) ** -.3, 2); z = np.arange(n) / SR
    x = x * np.interp(np.arange(n), np.linspace(0, n, len(g)), g)[:, None] * np.interp(z, [0, .01, T - 3, T], [0, 1, 1, 0])[:, None]; x *= 10 ** (db / 20) / np.sqrt(np.mean(x ** 2)); a = np.abs(x); x = np.where(a > .6, np.sign(x) * (.6 + .36 * np.tanh((a - .6) / .36)), x); w = f'{C.TMP}/{name}.wav'
    with wave.open(w, 'wb') as f: f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w, '-c:a', 'libmp3lame', '-b:a', '160k', f'{S.OUT}/{name}.mp3'], check=True)
    print(f'{name} {T:.1f}s peak {np.abs(x).max():.2f} curve', [round(20 * np.log10(np.sqrt(np.mean(q ** 2)) + 1e-9)) for q in np.array_split(x, 16)], flush=True)
SOFT = [[(0, 1.4, 0), (1.5, .4, -10)], [(0, .9, -2), (1.25, .6, -8)]]; PUSH = [[(0, .7, 4), (.75, .5, -8), (1.5, .4, -4)], [(0, 1.1, 2), (1.25, .2, -12), (1.5, .4, -2)]]
STAB = [[(0, .3, 6), (.75, .2, -6)], [(1.5, .3, 4)], [], [(.5, 1.4, -4)]]; LONG = [[(0, 1.9, -12)]]
def adlib(s, bar, L, vol=.75, tr=0): [lead(s, bar + i, q, vol, ('a', 'a') if i % 2 else ('o', 'a'), tr, pan=(.35, -.35)[i % 2], vib=.34, takes=1, air=.12) for i, q in enumerate(L) if q]

# ---- 1. Keep the Light On, full band ---------------------------------------------------
RUN = [None, '-:2 f5:.25 eb5:.25 db5:.25 bb4:.25 ab4:.75 -:.25', None, '-:2 ab4:.25 bb4:.25 db5:.25 eb5:.25 f5:.75 -:.25', None, '-:2 bb4:.25 db5:.25 eb5:.5 g5:.75 -:.25', None, '-:1.5 f5:.25 eb5:.25 c5:.5 eb5:.25 f5:.75 -:.5']
def lightband():
    s = Band(66, seed=201, sw=.58, grid=.5); V = voi(C.STACK); U = voi(C.STACK, 2); s.trem('ep', 0, 42, 24, 1.2, 60)
    pocket = dict(kick='9......5..8.....', hat='6.45.4646.45.464'); full = dict(kick='9......6..8..5..', snare='....8..2.2..8..3', hat='7.45.4647.45.4.4', open='..............5.', tamb='....5.......5...')
    s.comp('ep', 0, V[8:], SOFT, 60); s.organ(0, V[8:], 48, 30, 84); s.licks(0, V[8:], v=66); s.low(2, V[12:], busy=0); C.stack(s, 1, V[10:], [2, 3], .5, ('m', 'u')); s.drums(3, 1, fill='rim - snare hi', hat='6...6...6...6...')
    s.drums(4, 8, rim='....7.......7...', fill='snare snare mid lo', **pocket); s.low(4, V); s.comp('ep', 4, V, SOFT, 62); s.licks(4, V, v=62, every=4, at=3); C.stack(s, 4, V, [1, 2, 3, 4], .5, ('m', 'u')); lead(s, 4, C.LEAD, 1.5, vib=.3); s.organ(8, V[8:], 46, 40, 88)
    s.drums(12, 8, fill='snare hi mid lo', **full); s.drums(12, 1, crash='8...'); s.low(12, V, v=98); s.comp('ep', 12, V, PUSH, 64); s.chops(12, V); s.organ(12, V, 54, 74, 92); s.horns(12, V, STAB, 80); s.bows(12, V, 54, line='f5:4 | -:4 | db5:2 eb5:2 | c5:2 b4:2 | bb4:2 db5:2 | f5:2 e5:2 | f5:4 | eb5:4'); C.stack(s, 12, V, [1, 2, 3, 4], .85, ('o', 'a'), takes=4, wide=1); lead(s, 12, K.FLOAT2, 1.25, ('o', 'a'), vib=.32); K.calls(s, 12, K.ANS, .6)
    C.stack(s, 20, V, [1, 2, 3, 4], 1, ('u', 'a'), takes=5, wide=1); K.doom(s, 20, V, 1.3); lead(s, 20, K.FLOAT, 1.1); s.organ(24, V[8:], 44, 24, 96); s.drums(20, 8, snare='....3.......3...'.replace('3', '.'), rim='....6.......6...'); s.drums(27, 1, fill='snare snare hi mid lo lo', kick='9...9...9...9...'); s.drums(26, 2, clap='....5.......5...')
    s.drums(28, 8, fill='snare hi mid lo', ride='7.4.7.4.7.4.7.4.', **{**full, 'hat': '....5.......5...', 'clap': '....5.......6...'}); s.drums(28, 1, crash='9...'); s.drums(32, 1, crash='7...'); s.low(28, U, v=102); s.comp('ep', 28, U, PUSH, 66); s.comp('piano', 28, U, [[(0, .5, 0), (.5, .4, -12), (1, .5, -4), (1.5, .4, -10)]], 52, up=12); s.chops(28, U, v=62); s.organ(28, U, 60, 88, 108, fast=1); s.horns(28, U, STAB, 90); s.bows(28, U, 62, line='g5:4 | -:4 | eb5:2 f5:2 | d5:2 c#5:2 | c5:2 eb5:2 | g5:2 f#5:2 | g5:4 | f5:4'); C.stack(s, 28, U, [1, 2, 3, 4], .95, ('o', 'a'), takes=5, wide=1); lead(s, 28, C.LEAD, 1.5, ('o', 'a'), 2, vib=.34); lead(s, 28, C.LEAD, .7, tr=2, wide=.7, fix=K.third(U)); adlib(s, 28, RUN, .7, 2)
    s.drums(36, 4, fill='- - rim -', rim='....7.......7...', **pocket); s.low(36, U[8:]); s.comp('ep', 36, U[8:], SOFT, 60); s.organ(36, U[8:], 46, 80, 50); C.stack(s, 36, U[8:], [1, 2, 3, 4], .7, ('u', 'a'), wide=1); s.blow('sax', 36, '-:1 g4:.5 bb4:.5 b4:1.5 bb4:.5 | g4:.5 f4:.5 eb4:1.5 -:.5 g4:.5 bb4:.5 | d5:.75 eb5:.25 d5:.5 c5:.5 bb4:1 g4:.5 bb4:.5 | b4:1 bb4:.5 g4:.5 f4:1.5 -:.5', 96)
    s.ending(40, 'ab2 g3 c4 eb4 bb4'); K.final(s, 40, 'ab2 g3 c4 eb4 g4 bb4', 6, .9); return finish(s, 'lightband', 41.5, 4)

# ---- 2. Leave It Burning, full band: twelve-eight, last dance ----------------------------
def burnband():
    s = Band(58, seed=211, sw=.667); V = voi(K.BURN); U = voi(K.BURN, 3); H = V[8:]; s.trem('ep', 0, 40, 22, 1.1, 60)
    tri = [[(0, .35, 2), (.333, .3, -14), (.667, .3, -10), (1, .35, -4), (1.333, .3, -14), (1.667, .3, -10)]]
    def trip(bar, V, v, part='piano', up=12):  # triplet chords, every beat; placed past the shuffle, so played straight
        c = s.ch[part]; [C.Song.n(s, c, bar * 4 + i * 2 + k / 3 + j * .006, .32, p + up, v - (0 if k % 3 == 0 else 12), .006) for i, q in enumerate(V) for k in range(6) for j, p in enumerate(q[2:5])]
    slow = dict(kick='9....4.5....', hat='7456457456 45'.replace(' ', '')); big = dict(kick='9....56....4', snare='...8..2..8.3', ride='745745745745', tamb='...4.....4..')
    s.organ(0, H[:4], 50, 40, 84); s.blow('sax', 0, '-:1 c5:.5 eb5:.5 g5:1 f5:.5 eb5:.5 | d5:1.5 bb4:.5 g4:1.5 -:.5', 92, -12); s.comp('ep', 0, H[:4], SOFT, 56); s.low(0, H[:4], busy=0, tri=1); s.drums(1, 1, fill='rim - rim', hat='6..5..6..5..')
    s.drums(2, 8, rim='...7.....7..', fill='snare mid lo', **slow); s.low(2, V, tri=1); trip(2, V, 44, 'ep', 0); s.licks(2, V, v=60, every=4, at=3); C.stack(s, 2, V, [1, 2, 3, 4], .5, ('m', 'u')); lead(s, 2, K.BL, 1.5, vib=.34); s.organ(6, H, 46, 40, 92)
    s.drums(10, 8, fill='snare hi mid lo lo lo', **big); s.drums(10, 1, crash='8...'); s.low(10, V, v=98, tri=1); trip(10, V, 56); s.comp('ep', 10, V, SOFT, 62); s.organ(10, V, 56, 80, 98); s.horns(10, V, [[(0, 1.8, -10)], [(0, .4, 2), (1, .5, -2)]], 80); s.bows(10, V, 58, line='g5:2 f5:2 | d5:2 f5:2 | g5:2 ab5:2 | bb5:2 ab5:2 | g5:4 | f5:2 f5:2 | g5:2 f#5:2 | f5:2 ab5:2'); C.stack(s, 10, V, [1, 2, 3, 4], .9, ('o', 'a'), takes=5, wide=1); lead(s, 10, K.BF, 1.2, ('o', 'a'), vib=.34); adlib(s, 10, ['-:1.5 g5:.5 f5:.5 eb5:.5 c5:.75 -:.25', None, '-:1 c5:.5 eb5:.5 f5:1 eb5:.75 -:.25', None, '-:1 eb5:.5 g5:.5 ab5:.5 g5:.5 f5:.75 -:.25'], .75)
    C.stack(s, 18, H, [1, 2, 3, 4], 1, ('u', 'a'), takes=5, wide=1); K.doom(s, 18, H, 1.35); s.blow('sax', 18, '-:1 c5:.5 eb5:.5 g5:1 f5:.5 eb5:.5 | d5:1.5 f5:.5 db5:1 bb4:1 | -:.5 ab4:.5 c5:.5 eb5:.5 f#5:1 d5:.5 b4:.5 | bb4:.5 d5:.5 f5:1.5 g5:.5 f5:.5 bb4:.5', 96, -12); s.drums(21, 1, fill='snare snare snare hi mid lo', kick='9..9..9..9..')  # only singers and one horn
    s.drums(22, 8, fill='snare hi mid lo lo lo', clap='...5.....5..', **big); s.drums(22, 1, crash='9...'); s.drums(26, 1, crash='8...'); s.low(22, U, v=102, tri=1); trip(22, U, 62); s.comp('ep', 22, U, SOFT, 64); s.organ(22, U, 62, 92, 112, fast=1); s.horns(22, U, [[(0, 1.8, -4)], [(0, .4, 6), (1, .4, 0), (1.5, .4, 4)]], 90); s.bows(22, U, 64, line='bb5:4 | f5:2 ab5:2 | bb5:2 b5:2 | db6:4 | bb5:4 | ab5:4 | bb5:2 a5:2 | ab5:4'); C.stack(s, 22, U, [1, 2, 3, 4], 1, ('o', 'a'), takes=5, wide=1); lead(s, 22, K.BL, 1.55, ('o', 'a'), 3, vib=.36); lead(s, 22, K.BL, .7, tr=3, wide=.7, fix=K.third(U, lo=-9))
    E = V[8:14]; s.drums(30, 3, rim='...7.....7..', **slow); s.low(30, E, tri=1); trip(30, E, 40, 'ep', 0); s.organ(30, E, 48, 84, 56); C.stack(s, 30, E, [1, 2, 3, 4], .8, ('u', 'a'), wide=1); lead(s, 30, '-:2 c5:.5 eb5:.5 g5:1 | f5:1.5 d5:.5 db5:1.5 -:.5 | -:2 f#5:1 d5:.75 -:.25', 1.05, vib=.34)
    s.ending(33, 'eb3 g3 bb3 d4 f4'); K.final(s, 33, 'eb3 g3 bb3 d4 f4 bb4', 6); s.blow('sax', 33, '-:2 g4:.5 bb4:.5 d5:.5 f5:2.5', 78, -12, 0); return finish(s, 'burnband', 34.5, 4)

# ---- 3. Porch Light, full band: a shuffle with hand claps --------------------------------
def porchband():
    s = Band(88, seed=221, sw=.667); V = voi(K.PORCH); U = voi(K.PORCH, 1); H = V[8:]; s.trem('ep', 0, 44, 18, 1.4, 58); beat = dict(kick='9..5.49..5..', snare='...8..2..8.2', hat='7.57.57.57.5', clap='...6.....6..'); tail = U[8:14]
    piano = [[(.5, .3, 4), (1, .4, -4), (1.5, .3, 4)], [(.5, .3, 2), (1.5, .3, 6)]]; brass = [[], [(.5, .25, 4), (1, .25, -4), (1.5, .4, 6)], [(0, .25, 4)], [(0, 1.7, -8)]]
    s.drums(0, 4, clap='...7.....7..', fill='snare snare snare'); s.drums(2, 2, kick='9..5..9..5..', hat='6.56.56.56.5'); s.low(0, V[:8], tri=1); s.comp('ep', 2, V[4:8], PUSH, 58); s.licks(0, V[:8], v=70); s.horns(3, V[6:8], [[(0, .3, 0)], [(0, 1.7, -4)]], 84)
    s.drums(4, 8, fill='snare hi lo', **beat); s.low(4, V, v=98, tri=1); s.comp('piano', 4, V, piano, 56, up=12); s.comp('ep', 4, V, SOFT, 54); s.chops(4, V, v=52); C.stack(s, 4, V, [1, 2, 3, 4], .5, ('u', 'o')); lead(s, 4, K.PL, 1.45, ('o', 'a'), vib=.28)
    s.drums(12, 8, fill='snare snare hi mid lo lo', tamb='5.35.35.35.3', **beat); s.drums(12, 1, crash='8...'); s.low(12, V, v=100, tri=1); s.comp('piano', 12, V, piano, 60, up=12); s.organ(12, V, 56, 78, 96); s.chops(12, V); s.horns(12, V, brass, 88); C.stack(s, 12, V, [1, 2, 3, 4], .85, ('o', 'a'), takes=4, wide=1); K.calls(s, 12, ['-:2 g#5:.667 e5:.333 c#5:.9', None, '-:2 a4:.667 bb4:.333 d5:.9', '-:2 g5:.667 d5:.333 c5:.9', '-:2 g5:.667 e5:.333 c#5:.9', '-:2 f5:.667 d5:.333 c5:.9', '-:2 g5:.667 e5:.333 c#5:.9', '-:2 f#5:.667 d5:.333 b4:.9'], .8)
    s.drums(20, 4, clap='...8.....8..', fill='snare snare snare'); C.stack(s, 20, H, [1, 2, 3, 4], 1, ('u', 'a'), takes=5, wide=1); K.doom(s, 20, H, 1.3, pat=((.9, 0), (-.1, 0), (.5, 0), (-.167, 0), (.333, 7))); s.blow('mute', 20, '-:1 c#5:.5 e5:.5 g5:1 e5:1 | f#5:1 e5:.5 c#5:.5 f5:1.5 -:.5 | e5:.5 g#5:.5 e5:.5 b4:.5 g4:.5 a#4:.5 c#5:1 | d5:.5 f#5:.5 a5:1 b5:1 a5:.5 f#5:.5', 92)  # the band claps for the singers
    s.drums(24, 8, fill='snare snare hi mid lo lo', tamb='6.46.46.46.4', **beat); s.drums(24, 1, crash='9...'); s.drums(28, 1, crash='8...'); s.low(24, U, v=104, tri=1); s.comp('piano', 24, U, piano, 64, up=12); s.organ(24, U, 60, 90, 110, fast=1); s.chops(24, U, v=62); s.horns(24, U, brass, 94); s.bows(24, U, 56); C.stack(s, 24, U, [1, 2, 3, 4], .9, ('o', 'a'), takes=5, wide=1); lead(s, 24, K.PL, 1.5, ('o', 'a'), 1, vib=.32); lead(s, 24, K.PL, .7, tr=1, wide=.7, fix=K.third(U))
    s.drums(32, 3, **beat); s.low(32, tail, tri=1); s.comp('piano', 32, tail, piano, 58, up=12); s.organ(32, tail, 56, 96, 80); s.licks(32, tail, v=72); C.stack(s, 32, tail, [1, 2, 3, 4], .85, ('u', 'a'), takes=4, wide=1); s.horns(34, tail[4:], [[(0, .3, 4)], [(0, 1.8, 0)]], 90); s.ending(35, 'bb2 a3 d4 f4 a4'); K.final(s, 35, 'bb2 a3 d4 f4 a4 c5', 6); return finish(s, 'porchband', 36.5, 4)

# ---- 4. Carry Me Slow: a gospel waltz ----------------------------------------------------
CARRY = ['f2 a3 c4 e4 g4', 'a2 g3 c#4 e4 a4', 'd3 a3 c4 f4 a4', 'c3 g3 bb3 eb4 g4', 'bb2 a3 d4 f4 a4', 'b2 ab3 d4 f4 ab4', 'c3 a3 c4 f4 a4', 'd3 f#3 c4 eb4 a4', 'g2 f3 bb3 d4 a4', 'a2 f3 c4 f4 a4', 'bb2 a3 c4 d4 f4', 'c3 bb3 d4 f4 a4', 'f2 a3 c4 f4 a4', 'bb2 ab3 db4 f4 g4', 'f2 a3 c4 f4 a4', 'c3 bb3 d4 f4 g4']
CT = '-:1 a4:1 c5:1 | e5:1.5 c#5:.5 a4:1 | d5:2 -:.5 c5:.5 | bb4:1 g4:1 eb5:1 | d5:1.5 c5:.5 a4:1 | b4:1 d5:1 f5:1 | a5:1.5 f5:.5 c5:1 | eb5:1 d5:.5 c5:.5 a4:1 | a4:1 d5:1 f5:1 | c5:1.5 a4:.5 f4:1 | d5:1 c5:.5 a4:.5 f4:1 | g4:1 a4:1 c5:1 | a4:2 c5:1 | db5:1.5 bb4:.5 g4:1 | a4:1.5 f4:1 -:.5 | -:3'
def carry():
    s = Band(92, 3, seed=231, sw=.62); V = voi(CARRY); U = voi(CARRY, 1); st = lambda bar, V, vol, vow, **k: C.stack(s, bar, V, [1, 2, 3, 4], vol, vow, step=3, breath=4, **k)
    pn = [[(0, .9, 4), (1, .4, -8), (1.5, .4, -12), (2, .8, -4)], [(0, 1.4, 2), (1.5, .4, -10), (2, .4, -6), (2.5, .4, -10)]]; brush = dict(kick='9.....', rim='..6.5.', hat='6.5.54'); big = dict(kick='9....5', snare='....8.', ride='7.5.54', tamb='..5.5.', clap='....6.')
    s.organ(0, V[12:], 54, 50, 90, 3); s.comp('piano', 0, V[12:], pn, 54, 3); s.low(2, V[14:], 3, busy=0); C.stack(s, 0, V[12:], [2, 3], .5, ('m', 'u'), step=3)
    s.drums(4, 16, fill='snare mid lo', **brush); s.low(4, V, 3, 88); s.comp('piano', 4, V, pn, 54, 3); s.organ(4, V, 48, 44, 88, 3); st(4, V, .5, ('m', 'u')); lead(s, 4, CT, 1.5, vib=.34)
    s.drums(20, 16, fill='snare hi mid lo', **big); s.drums(20, 1, crash='8..'); s.low(20, V, 3, 98); s.comp('piano', 20, V, pn, 62, 3, up=12); s.organ(20, V, 58, 82, 104, 3); s.bows(20, V, 58, 3); s.horns(20, V, [[], [(0, 2.6, -10)], [], [(1, .4, 0), (2, .6, 4)]], 84, 3); st(20, V, .95, ('o', 'a'), takes=5, wide=1)
    for b, q in ((21, '-:1 e5:.5 g5:.5 e5:.9'), (23, '-:.5 eb5:.5 f5:.5 eb5:.5 bb4:.9'), (25, '-:1 f5:.5 ab5:.5 f5:.9'), (27, '-:.5 a5:.5 f#5:.5 eb5:.5 c5:.9'), (29, '-:1 f5:.5 a5:.5 c6:.9'), (31, '-:.5 c5:.5 d5:.5 f5:.5 a5:.9'), (33, '-:1 f5:.5 db5:.5 bb4:.9'), (35, '-:1 d5:.5 f5:.5 g5:.9')): lead(s, b, q, 1.2, ('o', 'a'), vib=.36, takes=1, air=.12)  # the choir holds, she answers
    st(36, V[:12], 1, ('u', 'a'), takes=5, wide=1); K.doom(s, 36, V[:12], 1.35, 3, ((1.3, 0), (-.2, 0), (.4, 0), (-.1, 0), (.8, 0), (-.2, 0))); s.drums(36, 12, clap='..5.7.'); s.drums(44, 4, kick='9.....', fill='snare snare hi mid lo lo'); lead(s, 36, '|'.join(CT.split('|')[:12]), 1.1, vib=.34); s.organ(44, V[8:12], 46, 30, 104, 3)
    s.drums(48, 16, fill='snare hi mid lo', **big); s.drums(48, 1, crash='9..'); s.drums(56, 1, crash='8..'); s.low(48, U, 3, 102); s.comp('piano', 48, U, pn, 66, 3, up=12); s.organ(48, U, 64, 96, 114, 3, fast=1); s.bows(48, U, 64, 3); s.horns(48, U, [[(0, 2.6, -8)], [(0, 1.4, 0), (2, .6, 4)]], 90, 3); st(48, U, 1, ('o', 'a'), takes=5, wide=1); lead(s, 48, CT, 1.55, ('o', 'a'), 1, vib=.36); lead(s, 48, CT, .7, tr=1, wide=.7, fix=K.third(U, 3))
    E = U[12:]; s.drums(64, 3, **brush); s.organ(64, E[:3], 54, 90, 70, 3); s.comp('piano', 64, E[:3], pn, 54, 3); s.low(64, E[:3], 3, busy=0); st(64, E[:3], .8, ('u', 'a'), wide=1); lead(s, 64, '-:1 c#5:1 a#4:1 | d5:1.5 b4:.5 g#4:1 | a#4:2.5 -:.5', 1.05); s.ending(67, 'f#2 a#3 c#4 f4 g#4'); K.final(s, 67, 'f#2 a#3 c#4 f4 g#4 c#5', 6); return finish(s, 'carry', 69, 4)

# ---- 5. Stay for Breakfast: late drums, early morning --------------------------------------
STAY = ['e2 g3 b3 d4 f#4', 'a2 g3 b3 c#4 f#4', 'd3 f#3 a3 c#4 e4', 'b2 a3 d#4 g4 b4', 'e2 g3 d4 f#4 b4', 'g2 f3 bb3 d4 a4', 'f#2 e3 a3 c#4 e4', 'f2 eb3 a3 d4 g4']; BRK = ['c3 g3 b3 e4 g4', 'b2 a3 d4 f#4 a4', 'a2 g3 c4 e4 b4', 'd3 a3 c4 e4 g4', 'g2 f#3 b3 d4 a4', 'f#2 e3 a#3 d4 g4', 'b2 a3 d4 f#4 a4', 'b2 a3 d#4 f#4 c5']
ST = '-:.5 b4:.5 d5:.75 b4:.25 g4:.5 b4:.5 f#4:1 | a4:1.5 f#4:.5 g4:1 d#5:1 | e5:1 d5:.5 b4:.5 d5:1 a4:1 | a4:.5 c#5:.5 e5:.75 c#5:.25 d5:1 a4:.5 g4:.5'; SB = 'g5:1.5 e5:.5 f#5:1 d5:1 | e5:1.5 c5:.5 g4:1 a4:1 | d5:1 f#5:1 g5:1 e5:1 | f#5:1.5 d5:.5 c5:1 d#5:.75 -:.25'
def stay():
    s = Band(82, seed=241, sw=.6, grid=.5); V = voi(STAY); B = voi(BRK); s.trem('ep', 0, 54, 28, 1.6, 60)
    dilla = dict(kick='9..5...5.68.....', snare='....8..2....8.2.', hat='7.5.6.5.7.5.6.54', late=.034); EPS = [[(0, .5, 4), (.75, .9, -6)], [(.25, .4, -4), (1, .8, 2)], [(0, 1.2, 2), (1.5, .3, -10)], [(.5, .4, 0), (1.25, .6, -4)]]
    s.comp('ep', 0, V, EPS, 64); s.licks(0, V, v=62, every=4, at=3); s.drums(2, 2, hat='6.4.6.4.6.4.6.4.', rim='....6.......6...', fill='snare - snare mid'); C.stack(s, 2, V[4:], [2, 3], .45, ('m', 'u'))
    for b in (4, 8): s.drums(b, 4, fill='snare snare - lo' if b == 8 else None, **dilla); s.low(b, V, v=98); s.comp('ep', b, V, EPS, 62); C.stack(s, b, V, [1, 2, 3, 4], .5 if b == 4 else .65, ('m', 'u') if b == 4 else ('u', 'o')); lead(s, b, ST, 1.45, vib=.3); s.chops(b, V, v=50)
    lead(s, 8, ST, .65, wide=.6, fix=K.third(V))
    s.drums(12, 8, fill='snare hi mid lo', tamb='....5.......5...', **dilla); s.drums(12, 1, crash='7...')
    for b in (12, 16): s.low(b, B, v=100); s.comp('ep', b, B, EPS, 64); s.organ(b, B, 54, 66, 96); s.bows(b, B, 56); s.horns(b, B, [[(0, 1.8, -10)], [], [(.5, .3, 2), (1, .9, 0)], []], 82); C.stack(s, b, B, [1, 2, 3, 4], .9, ('o', 'a'), takes=5, wide=1)
    lead(s, 12, SB, 1.3, ('o', 'a'), vib=.34); lead(s, 16, SB, 1.3, ('o', 'a'), vib=.34); adlib(s, 16, [None, '-:2 b4:.25 c5:.25 e5:.5 a5:.75 -:.25', None, '-:2 a5:.25 f#5:.25 d#5:.5 c5:.75 -:.25'], .8)
    s.drums(20, 8, fill='snare - hi lo', **dilla); s.blow('mute', 20, '-:1 b4:.25 d5:.25 e5:.5 f#5:1.25 e5:.25 d5:.5 | c#5:.5 e5:.5 a4:1 -:.5 g5:.5 d#5:.5 b4:.5 | d5:.5 e5:.5 f#5:1 f5:.5 d5:.5 bb4:1 | -:.5 a4:.25 c#5:.25 e5:1 d5:.5 a4:.5 g4:1', 94); s.blow('mute', 24, 'e5:.5 g5:.5 b5:1 a5:.5 f#5:.5 e5:1 | f#5:.75 e5:.25 c#5:1 -:.5 d#5:.5 g5:.5 b5:.5 | b5:1 a5:.5 f#5:.5 bb5:1 a5:.5 f5:.5 | e5:1.5 c#5:.5 d5:.5 eb5:.5 a4:1', 98)
    for b in (20, 24): s.low(b, V, v=100); s.comp('ep', b, V, EPS, 64); s.chops(b, V, v=54); C.stack(s, b, V, [1, 2, 3], .5, ('m', 'u'))
    s.organ(24, V, 50, 40, 92); W = V + B
    C.stack(s, 28, W, [1, 2, 3, 4], 1, ('u', 'a'), takes=5, wide=1); K.doom(s, 28, W, 1.35); s.drums(28, 8, rim='....6.......6...'); s.drums(35, 1, fill='snare snare hi mid lo lo', kick='9...9...9...9...'); lead(s, 28, '-:4 | -:2 g4:1 d#5:.75 -:.25 | e5:1.5 d5:.5 d5:1 a4:.75 -:.25 | -:4', 1.15, vib=.32); lead(s, 32, SB, 1.1, vib=.34); s.organ(34, B[4:], 46, 30, 104)  # everyone stops to listen
    for b in (36, 40): s.drums(b, 4, fill='snare hi mid lo', tamb='5.3.5.3.5.3.5.3.', clap='....6.......6...', **dilla); s.drums(b, 1, crash='9...'); s.low(b, B, v=104); s.comp('ep', b, B, EPS, 66); s.comp('piano', b, B, PUSH, 50, up=12); s.organ(b, B, 60, 90, 110, fast=1); s.chops(b, B, v=60); s.bows(b, B, 62); s.horns(b, B, STAB, 90); C.stack(s, b, B, [1, 2, 3, 4], 1, ('o', 'a'), takes=5, wide=1); lead(s, b, SB, 1.45, ('o', 'a'), vib=.36); lead(s, b, SB, .65, wide=.7, fix=K.third(B, lo=-9))
    adlib(s, 36, ['-:2.5 a5:.25 f#5:.25 d5:.75 -:.25', None, '-:2 d5:.25 e5:.25 g5:.5 bb5:.75 -:.25', None, None, '-:2 e5:.25 g5:.25 a5:.5 e5:.75 -:.25'], .7)
    s.drums(44, 4, **dilla); s.low(44, V, v=94); s.comp('ep', 44, V, EPS, 60); s.licks(44, V, v=66); C.stack(s, 44, V, [1, 2, 3, 4], .75, ('u', 'a'), wide=1); lead(s, 44, ST, 1.1, vib=.3); s.ending(48, 'e2 g3 b3 d4 f#4'); K.final(s, 48, 'e2 g3 b3 d4 f#4 b4', 6); return finish(s, 'stay', 49.5, 4)
SONGS = dict(lightband=lightband, burnband=burnband, porchband=porchband, carry=carry, stay=stay)
if __name__ == '__main__':
    if sys.argv[1:2] == ['check']:
        CHECK = 1
        for k, f in SONGS.items():
            s = f(); L = [(n, q.get('lead', 0)) for q in s.vox for n in q['line']]; bad = {}
            for (b, d, m), a in L:
                if a:
                    for (b2, d2, m2), a2 in L:
                        if not a2 and min(b + d, b2 + d2) - max(b, b2) >= .7 and m - m2 in (1, 13, -1): bad[(round(b / s.bb, 2), S.NM(m), S.NM(m2))] = 1
            inv = {v: q for q, v in s.ch.items()}; N = [(t, m[0] & 15, m[1]) for t, o, m in s.ev if o == 3]; on = {}; bb = []
            for t, o, m in sorted(s.ev, key=lambda e: (e[0], e[1])):  # solo horns and high strings against the held stack
                if o == 3: on[m[0] & 15, m[1]] = t
                elif o == 2 and inv.get(m[0] & 15) in ('sax', 'mute', 'vln'):
                    a = on.get((m[0] & 15, m[1]), t)
                    for (b2, d2, m2), l2 in L:
                        if not l2 and min(t, b2 + d2) - max(a, b2) >= .7 and m[1] - m2 in (1, 13, -1): bb.append((round(a / s.bb, 1), inv[m[0] & 15], S.NM(m[1]), S.NM(m2)))
            print('   solo rubs', sorted(set(bb)))
            print(k, 'range', S.NM(min(n[2] for n, _ in L)), S.NM(max(n[2] for n, _ in L)), 'voices', len(s.vox), 'band notes', sum(o == 3 for _, o, _ in s.ev), 'rubs', sorted(bad))
        sys.exit()
    for k in sys.argv[1:] or SONGS: SONGS[k]()
