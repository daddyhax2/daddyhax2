"""compose.py - the Oathlight score. Writes MIDI, plays it through a sampled orchestra
(MuseScore General soundfont, MIT/CC0), adds a concert hall, saves loopable MP3s.
  python3 compose.py [track ...]      needs: fluidsynth, ffmpeg, numpy, musescore-general-soundfont
"""
import sys, struct, subprocess, random, json, os, wave
import numpy as np
SF = '/usr/share/sounds/sf3/MuseScore_General_Full.sf3'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'music'); TMP = os.environ.get('TMPDIR', '/tmp')
NOTE = dict(c=0, d=2, e=4, f=5, g=7, a=9, b=11)
QUAL = {'': (0, 4, 7), 'm': (0, 3, 7), '7': (0, 4, 7, 10), 'm7': (0, 3, 7, 10), 'M7': (0, 4, 7, 11), 'add9': (0, 4, 7, 14), 'madd9': (0, 3, 7, 14), 'sus4': (0, 5, 7), 'sus2': (0, 2, 7), 'dim': (0, 3, 6), 'm6': (0, 3, 7, 9), 'M9': (0, 4, 7, 11, 14)}
def pc(s):
    v = NOTE[s[0].lower()]
    for c in s[1:]: v += 1 if c == '#' else -1
    return v % 12
def note(s):
    i = 1
    while s[i] in '#b': i += 1
    v = NOTE[s[0].lower()] + (12 * (int(s[i:]) + 1)) + s[1:i].count('#') - s[1:i].count('b'); return v
def chord(s):
    body, _, bass = s.partition('/'); i = 2 if len(body) > 1 and body[1] in '#b' else 1
    root = pc(body[:i]); return root, [(root + q) % 12 for q in QUAL[body[i:]]], pc(bass) if bass else root
def melody(s, tr=0):  # "a4:2 -:1 d5:1.5"
    t = 0; out = []
    for w in s.replace('|', ' ').split():
        n, d = w.split(':'); d = float(d)
        if n != '-': out.append((t, d, note(n) + tr))
        t += d
    return out, t
INST = dict(piano=0, celesta=8, glock=9, box=10, bells=14, harp=46, violin=40, cello=42, trem=44, pizz=45, timp=47, strings=48, slow=49, choir=52, oohs=53, trumpet=56, trombone=57, horn=60, brass=61, oboe=68, flute=73, taiko=116, harpsi=6, guitar=24, clar=71, organ=19)
class Song:
    def __init__(s, bpm, beats=4, seed=7): s.bpm, s.bb, s.ev, s.ch, s.r = bpm, beats, [], {}, random.Random(seed)
    def chan(s, part, inst, pan=64, vol=100, rev=60):
        if part not in s.ch:
            c = 9 if inst == 'drums' else [i for i in range(16) if i != 9][len([1 for v in s.ch.values() if v != 9])]; s.ch[part] = c
            if inst != 'drums': s.ev.append((0, 0, bytes([0xC0 | c, INST[inst]])))
            for cc, v in ((7, vol), (10, pan), (91, rev), (11, 110)): s.ev.append((0, 1, bytes([0xB0 | c, cc, v])))
        return s.ch[part]
    def n(s, c, t, d, p, v, jit=.012):
        if c == s.ch.get('piano') or c == s.ch.get('piano2'): v += 18
        t = max(0, t + s.r.uniform(-jit, jit)); v = int(max(1, min(127, v + s.r.uniform(-5, 5)))); s.ev += [(t, 3, bytes([0x90 | c, p, v])), (t + max(.05, d), 2, bytes([0x80 | c, p, 0]))]
    def cc(s, c, t, v): s.ev.append((t, 1, bytes([0xB0 | c, 11, int(max(1, min(127, v)))])))
    def swell(s, part, t0, t1, a, b):  # loudness ramp
        c = s.ch[part]; k = max(2, int((t1 - t0) * 4))
        for i in range(k + 1): s.cc(c, t0 + (t1 - t0) * i / k, a + (b - a) * i / k)
    def tune(s, part, bar, txt, v=90, tr=0, legato=1.03, breathe=True):
        c = s.ch[part]; ns, _ = melody(txt, tr); t0 = bar * s.bb
        for t, d, p in ns:
            acc = 6 if (t % s.bb) == 0 else 0; s.n(c, t0 + t, d * legato, p, v + acc)
            if breathe and d >= 2:
                for i in range(9): x = i / 8; s.cc(c, t0 + t + d * x, 100 + 24 * np.sin(np.pi * min(1, x * 1.15)))
            elif breathe: s.cc(c, t0 + t, 104)
    def pad(s, part, bar, prog, lo, hi, v=62, voices=4, swell=True, hold=1.02):
        c = s.ch[part]; last = None; t = bar * s.bb
        for q in prog:
            name, ln = (q if isinstance(q, tuple) else (q, s.bb)); _, pcs, _ = chord(name); cand = [p for p in range(lo, hi + 1) if p % 12 in pcs]
            if last is None: step = max(1, len(cand) // voices); cur = cand[::step][:voices]
            else:
                cur = []
                for l in last:
                    b = min((x for x in cand if x not in cur), key=lambda x: abs(x - l), default=None)
                    if b is not None: cur.append(b)
                miss = [x for x in pcs[:3] if x not in [y % 12 for y in cur]]
                if miss and cur:
                    dup = [y for y in cur if [z % 12 for z in cur].count(y % 12) > 1] or [cur[-1]]; b = min((x for x in cand if x % 12 == miss[0] and x not in cur), key=lambda x: abs(x - dup[0]), default=dup[0]); cur[cur.index(dup[0])] = b
            for p in sorted(cur): s.n(c, t, ln * hold, p, v)
            if swell:
                for i in range(7): x = i / 6; s.cc(c, t + ln * x, 88 + 24 * np.sin(np.pi * x))
            last = cur; t += ln
    def bass(s, part, bar, prog, octave=2, v=78, rhythm=None):
        c = s.ch[part]; t = bar * s.bb
        for q in prog:
            name, ln = (q if isinstance(q, tuple) else (q, s.bb)); b = chord(name)[2] + 12 * (octave + 1); b -= 12 if b > 12 * (octave + 1) + 8 else 0
            for (o, d, k) in (rhythm or [(0, ln, 0)]):
                if o < ln: s.n(c, t + o, min(d, ln - o) * .98, b + k, v)
            t += ln
    def arp(s, part, bar, prog, lo, pat, step=.5, v=62, ring=1.5):
        c = s.ch[part]; t = bar * s.bb
        for q in prog:
            name, ln = (q if isinstance(q, tuple) else (q, s.bb)); _, pcs, _ = chord(name); notes = [p for p in range(lo, lo + 40) if p % 12 in pcs]; i = 0
            while i * step < ln - 1e-6:
                k = pat[i % len(pat)]
                if k is not None: s.n(c, t + i * step, step * ring, notes[min(k, len(notes) - 1)], v + (8 if i == 0 else 0))
                i += 1
            t += ln
    def hits(s, part, bar, bars, pat, notes, v=100):  # pat: string of 16ths, digits = loudness
        c = s.ch[part]
        for b in range(bars):
            for i, q in enumerate(pat):
                if q != '.':
                    for p in notes: s.n(c, (bar + b) * s.bb + i * .25, .3, p, v * int(q) / 9, .006)
    def roll(s, part, t0, t1, p, a, b, step=.125):
        c = s.ch[part]; k = int((t1 - t0) / step)
        for i in range(k): s.n(c, t0 + i * step, step, p, a + (b - a) * i / k, .004)
    def boom(s, bar, beat=0, v=112):  # the big orchestral hit: drum, cymbal, low brass
        t = bar * s.bb + beat
        if 'timp' in s.ch: s.n(s.ch['timp'], t, 2, 38, v)
        if 'taiko' in s.ch: s.n(s.ch['taiko'], t, 2, 36, v)
        if 'dr' in s.ch: s.n(s.ch['dr'], t, 3, 49, v * .75); s.n(s.ch['dr'], t, 1, 35, v)
    def midi(s, path, intro, length):
        """intro + loop played twice, so that reverb and note tails wrap round"""
        ev = list(s.ev); L = length * s.bb; I = intro * s.bb
        ev += [(t + L, o, m) for t, o, m in s.ev if t >= I - .05 and not (t == 0 and o in (0, 1))]
        ev.sort(key=lambda e: (e[0], e[1])); trk = bytearray(b'\x00\xff\x51\x03' + int(60e6 / s.bpm).to_bytes(3, 'big')); last = 0
        for t, _, m in ev:
            k = int(t * 480); d = max(0, k - last); last = max(last, k); b = [d & 127]; d >>= 7
            while d: b.append(d & 127 | 128); d >>= 7
            trk += bytes(reversed(b)) + m
        trk += b'\x00\xff\x2f\x00'; open(path, 'wb').write(b'MThd' + struct.pack('>IHHH', 6, 0, 1, 480) + b'MTrk' + struct.pack('>I', len(trk)) + trk)
def section(s, *names):
    lib = dict(piano=('piano', 60, 127, 50), piano2=('piano', 60, 122, 50), vln=('strings', 46, 122, 60), vla=('slow', 60, 96, 60), cel=('cello', 84, 90, 55), low=('strings', 82, 108, 50), choir=('choir', 64, 112, 90), oohs=('oohs', 64, 96, 90), horn=('horn', 40, 98, 75), brass=('brass', 76, 98, 65), tpt=('trumpet', 72, 88, 70), tbn=('trombone', 88, 100, 60), harp=('harp', 34, 92, 60), flute=('flute', 58, 104, 65), oboe=('oboe', 70, 96, 65), solo=('violin', 52, 112, 65), pizz=('pizz', 70, 124, 50), trem=('trem', 50, 96, 60), spic=('strings', 44, 127, 35), spic2=('strings', 84, 127, 35), glock=('glock', 40, 124, 70), cele=('celesta', 44, 122, 70), bells=('bells', 64, 90, 80), timp=('timp', 74, 116, 60), taiko=('taiko', 60, 106, 55), dr=('drums', 64, 116, 45), guitar=('guitar', 52, 104, 50), clar=('clar', 66, 100, 60), organ=('organ', 64, 70, 80))
    for k in names: s.chan(k, *lib[k])

# ---- the Promise theme -------------------------------------------------------------
TA = 'f#5:3 e5:.5 d5:.5 | e5:2 c#5:1 a4:1 | a4:1 c#5:1 e5:1.5 c#5:.5 | d5:3 b4:.5 c#5:.5 | d5:1.5 e5:.5 g5:2 | f#5:1.5 e5:.5 c#5:2 | b4:1 d5:1 f#5:1 a5:1 | b5:1.5 a5:.5 e5:2'
CA = ['GM7', 'A/G', 'F#m7', 'Bm', 'Em7', 'F#m7', 'GM9', ('Asus4', 2), ('A', 2)]
TB = 'd6:2 c#6:1 b5:1 | b5:1.5 a5:.5 d5:2 | a5:1.5 g5:.5 f#5:1 d5:1 | e5:3 f#5:.5 g5:.5 | f#5:1.5 b5:.5 b5:1 c#6:1 | d6:1.5 c#6:.5 a5:2 | g5:1 f#5:1 e5:1 c#5:1 | d5:4'
CB = ['Bm', 'G', 'D/F#', 'A', 'Bm', 'G', ('Em7', 2), ('A7', 2), 'Dadd9']
COUNTER = 'b3:2 d4:2 | c#4:2 e4:2 | c#4:3 e4:1 | f#4:2 d4:2 | g4:2 e4:1 d4:1 | c#4:2 a3:2 | b3:2 d4:2 | d4:2 c#4:2'
COUNTB = 'f#4:2 b3:2 | d4:2 g3:2 | a3:2 d4:2 | c#4:2 e4:2 | d4:2 f#4:2 | g4:2 d4:2 | e4:2 c#4:2 | f#4:4'
PIA = [0, 2, 4, 5, 6, 5, 4, 2]
def up(prog, k):  # transpose chord names
    N = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']; out = []
    for q in prog:
        name, ln = q if isinstance(q, tuple) else (q, None); a, _, b = name.partition('/'); i = 2 if len(a) > 1 and a[1] in '#b' else 1; m = N[(pc(a[:i]) + k) % 12] + a[i:] + ('/' + N[(pc(b) + k) % 12] if b else ''); out.append((m, ln) if ln else m)
    return out

def oath():  # title and prologue: one piano, then everyone
    s = Song(68); section(s, 'piano', 'piano2', 'vln', 'vla', 'low', 'cel', 'choir', 'horn', 'harp', 'timp', 'dr', 'solo')
    s.tune('piano', 0, TA, 78, breathe=False); s.arp('piano2', 0, CA, 43, PIA, .5, 48, 2.2); s.pad('vla', 4, CA[4:], 55, 74, 38)
    s.tune('solo', 8, TA, 84); s.arp('piano2', 8, CA, 43, PIA, .5, 52, 2); s.pad('vla', 8, CA, 55, 76, 54); s.bass('low', 8, CA, 2, 60); s.tune('cel', 8, COUNTER, 68); s.arp('harp', 12, CA[4:], 55, [0, 1, 2, 3, 4, 5, 6, 7], .5, 50)
    s.roll('dr', 62, 64, 49, 8, 70); s.roll('timp', 62, 64, 45, 30, 92); s.boom(16, v=104)
    s.tune('vln', 16, TB, 104); s.tune('horn', 16, TB, 78, -12); s.pad('vla', 16, CB, 55, 78, 76, 5); s.pad('choir', 16, CB, 57, 76, 74); s.bass('low', 16, CB, 1, 88); s.bass('cel', 16, CB, 2, 80); s.arp('harp', 16, CB, 50, [0, 2, 4, 6, 7, 6, 4, 2], .5, 66); s.arp('piano2', 16, CB, 38, PIA, .5, 62, 2); s.boom(20, v=86)
    s.tune('piano', 24, 'f#5:3 e5:.5 d5:.5 | e5:2 c#5:1 a4:1 | b4:1 d5:1 f#5:2 | e5:4', 66, breathe=False); s.arp('piano2', 24, ['GM7', 'A/G', 'Em7', 'Asus4'], 43, PIA, .5, 44, 2.2); s.pad('vla', 24, ['GM7', 'A/G', 'Em7', 'Asus4'], 55, 74, 42)
    return s, 0, 28
def promise():  # the quiet, awful, beautiful scene
    s = Song(60, seed=3); section(s, 'piano', 'piano2', 'solo', 'vla', 'cel', 'low', 'oohs', 'harp')
    c1 = ['GM7', 'A/G', 'F#m7', 'Bm', 'Em7', 'D/F#', 'GM7', 'Asus4']
    s.tune('piano', 0, 'f#5:3 e5:.5 d5:.5 | e5:4 | a4:1 c#5:1 e5:2 | d5:4 | d5:1.5 e5:.5 g5:2 | f#5:4 | b4:1 d5:1 f#5:2 | e5:4', 62, breathe=False); s.arp('piano2', 0, c1, 43, [0, 2, 4, None, 5, None, 4, None], .5, 40, 3)
    s.tune('cel', 8, TA, 86, -12); s.arp('piano2', 8, CA, 43, PIA, .5, 44, 2.4); s.pad('vla', 8, CA, 55, 74, 44); s.bass('low', 8, CA, 2, 46)
    s.tune('solo', 16, TB, 90); s.pad('vla', 16, CB, 55, 76, 62, 5); s.pad('oohs', 16, CB, 60, 76, 58); s.tune('cel', 16, COUNTB, 74); s.bass('low', 16, CB, 1, 66); s.arp('harp', 16, CB, 50, [0, 2, 4, 6, 7, 6, 4, 2], .5, 48); s.arp('piano2', 16, CB, 38, PIA, .5, 46, 2)
    return s, 0, 24
def dawn():  # everything the promise was for
    s = Song(76, seed=5); section(s, 'vln', 'vla', 'low', 'cel', 'choir', 'horn', 'brass', 'harp', 'timp', 'taiko', 'dr', 'flute', 'glock', 'piano2')
    b = ['GM7', 'A/G', ('Em7', 4), ('Asus4', 2), ('A', 2)]; s.tune('flute', 0, 'f#5:3 e5:.5 d5:.5 | e5:4 | b4:1 d5:1 g5:1 b5:1 | a5:4', 74); s.pad('vla', 0, b, 55, 78, 58); s.arp('harp', 0, b, 50, [0, 1, 2, 3, 4, 5, 6, 7], .5, 60); s.bass('low', 0, b, 2, 60); s.roll('timp', 12, 16, 45, 14, 104); s.roll('dr', 13, 16, 49, 6, 88)
    def full(bar, T, C, tr, v):
        C = up(C, tr); s.tune('vln', bar, T, v, tr); s.tune('horn', bar, T, v - 14, tr - 12); s.tune('flute', bar, T, v - 26, tr); s.pad('vla', bar, C, 55, 80, 82, 5); s.pad('choir', bar, C, 57, 78, 88); s.pad('brass', bar, C, 46, 66, 66); s.bass('low', bar, C, 1, 96); s.bass('cel', bar, C, 2, 88); s.arp('harp', bar, C, 50, [0, 2, 4, 6, 8, 6, 4, 2], .5, 70); s.arp('piano2', bar, C, 38, PIA, .5, 66, 2); s.boom(bar, v=118); s.boom(bar + 4, v=106)
        s.hits('timp', bar, 8, '9.......5...6.5.', [38 + tr], 88)
    full(4, TB, CB, 0, 108); full(12, TA, CA, 0, 104); s.roll('timp', 78, 80, 47, 30, 112); s.roll('dr', 78, 80, 49, 10, 92); full(20, TB, CB, 2, 114)
    e = up(['GM7', 'A/G', 'F#m7', 'Asus4'], 0); s.tune('flute', 28, 'f#5:3 e5:.5 d5:.5 | e5:4 | a4:1 c#5:1 e5:2 | d5:4', 66); s.pad('vla', 28, e, 55, 76, 50); s.arp('harp', 28, e, 50, [0, 1, 2, 3, 4, 5, 6, 7], .5, 54); s.tune('glock', 28, '-:2 a5:1 d6:1 | -:4 | -:2 e6:1 a5:1 | -:4', 50)
    return s, 0, 32
def town():  # waltz: the same tune, but it slept well
    s = Song(112, 3, 11); section(s, 'flute', 'oboe', 'harp', 'pizz', 'vla', 'cel', 'clar', 'glock', 'vln', 'guitar')
    C1 = ['D', 'A/C#', 'Bm7', 'F#m', 'G', 'D/F#', 'Em7', 'A7'] ; C2 = ['G', 'A', 'F#m7', 'Bm', 'Em7', 'A7', 'D', 'D']
    m1 = 'f#5:2 e5:.5 d5:.5 | e5:2 a4:1 | b4:1 d5:1 f#5:1 | e5:1.5 d5:.5 c#5:1 | b4:1 d5:1 g5:1 | f#5:2 d5:1 | e5:1 f#5:.5 g5:.5 b5:1 | a5:3'; m2 = 'b5:2 a5:.5 g5:.5 | a5:1.5 g5:.5 e5:1 | c#5:1 e5:1 a5:1 | f#5:2 d5:1 | g5:1 f#5:1 e5:1 | c#5:1 e5:1 g5:1 | f#5:1 d5:1 a4:1 | d5:3'
    def acc(bar, C, v=54):
        for i, q in enumerate(C): s.bass('pizz', bar + i, [q], 2, v + 14, [(0, .8, 0)]); s.pad('guitar', bar + i, [(q, 3)], 50, 66, v - 6, 3, False, .3)
        s.arp('harp', bar, C, 50, [0, 2, 3, 4, 3, 2], .5, v)
    acc(0, C1); acc(8, C2); acc(16, C1); acc(24, C2); acc(32, C2[:4] + ['Em7', 'A7', 'D', 'A7'])
    s.tune('flute', 0, m1, 88); s.tune('flute', 8, m2, 90); s.tune('oboe', 16, m1, 86); s.tune('clar', 16, 'd4:3 | c#4:3 | d4:2 b3:1 | a3:3 | b3:2 d4:1 | a3:3 | g3:2 b3:1 | c#4:3', 66); s.tune('vln', 24, m2, 74); s.pad('vla', 8, C2, 55, 72, 40, 3); s.pad('vla', 16, C1, 55, 72, 44, 3); s.pad('vla', 24, C2, 55, 74, 54); s.tune('cel', 24, 'g3:3 | a3:3 | f#3:3 | b3:2 a3:1 | g3:3 | e3:3 | a3:2 f#3:1 | d3:3', 72)
    s.tune('glock', 24, '-:3 | -:1 e6:1 a6:1 | -:3 | -:1 d6:1 f#6:1 | -:3 | -:3 | -:1 a6:1 f#6:1 | -:3', 44); s.tune('flute', 32, 'b5:3 | a5:3 | c#5:1 e5:2 | d5:3 | g5:1.5 f#5:.5 e5:1 | e5:3 | d5:3 | -:3', 76); s.pad('vla', 32, C2[:4] + ['Em7', 'A7', 'D', 'A7'], 55, 72, 44, 3)
    return s, 0, 40
def world():
    s = Song(116, seed=13); section(s, 'horn', 'vln', 'spic', 'spic2', 'low', 'vla', 'timp', 'dr', 'brass', 'flute', 'harp', 'choir')
    A = ['Bm', 'G', 'D', 'A', 'Bm', 'G', 'Em', 'F#']; B = ['G', 'A', 'F#m', 'Bm', 'G', 'A', 'D', 'F#']
    ma = 'b4:1.5 c#5:.5 d5:1 f#5:1 | e5:1.5 d5:.5 b4:2 | a4:1.5 d5:.5 f#5:1 a5:1 | e5:3 -:1 | f#5:1.5 e5:.5 d5:1 b4:1 | b5:1.5 a5:.5 g5:2 | g5:1 f#5:1 e5:1 d5:1 | c#5:3 -:1'; mb = 'b5:1.5 a5:.5 g5:1 d5:1 | a5:1.5 g5:.5 e5:2 | a5:1 c#6:1 a5:1 f#5:1 | b5:3 a5:.5 b5:.5 | d6:1.5 c#6:.5 b5:1 g5:1 | c#6:1.5 b5:.5 a5:2 | f#5:1 a5:1 d6:2 | c#6:3 -:1'
    ost = [2, 2, 3, 2, 4, 3, 2, 3]
    for b, C in ((0, A), (8, A), (16, B), (24, A)): s.arp('spic', b, C, 50, ost, .5, 66, .55); s.bass('spic2', b, C, 2, 76, [(0, .45, 0), (.5, .3, 0), (1.5, .3, 0), (2, .45, 0), (3, .3, 0), (3.5, .3, 7)]); s.bass('low', b, C, 1, 66); s.hits('dr', b, 8, '7...4.4.7...4445', [38], 52); s.hits('timp', b, 8, '8.......6.....5.', [35], 80)
    s.tune('horn', 0, ma, 96); s.pad('vla', 0, A, 57, 76, 48); s.tune('horn', 8, ma, 96); s.tune('vln', 8, ma, 88, 12); s.pad('vla', 8, A, 57, 76, 58); s.pad('brass', 12, A[4:], 46, 64, 58)
    s.boom(16, v=100); s.tune('vln', 16, mb, 102); s.tune('horn', 16, mb, 80, -12); s.pad('vla', 16, B, 57, 78, 70, 5); s.pad('choir', 16, B, 57, 74, 66); s.arp('harp', 16, B, 50, [0, 2, 4, 6, 7, 6, 4, 2], .5, 62)
    s.tune('flute', 24, ma, 84, 12); s.pad('vla', 24, A, 57, 76, 52); s.roll('dr', 126, 128, 49, 6, 60)
    return s, 0, 32
def tower():
    s = Song(56, seed=17); section(s, 'choir', 'low', 'trem', 'piano', 'cel', 'bells', 'timp', 'oohs', 'cele')
    C = ['Bm', 'Bm', 'G', 'F#', 'Bm', 'Em', 'C', 'F#sus4', 'Bm', 'A', 'G', 'F#m', 'Em', 'Bm', 'C', 'F#']
    s.bass('low', 0, C, 1, 72); s.pad('choir', 0, C, 50, 66, 52, 3); s.pad('trem', 4, C[4:8], 62, 78, 38, 3); s.pad('trem', 12, C[12:], 62, 80, 46, 3)
    s.tune('piano', 0, '-:1 f#5:1 d5:1 b4:1 | -:4 | -:1 b5:1 a5:1 d5:1 | c#5:4 | -:1 f#5:1 d5:1 b4:1 | -:2 g5:1 e5:1 | -:1 e5:1 g5:1 c6:1 | b5:4', 58, breathe=False)
    s.tune('cel', 8, 'f#4:3 e4:.5 d4:.5 | e4:2 c#4:1 a3:1 | d4:3 b3:1 | c#4:4 | b3:1.5 d4:.5 g4:2 | f#4:4 | e4:2 g4:2 | f#4:4', 82); s.tune('cele', 8, '-:2 f#6:.5 d6:.5 b5:1 | -:4 | -:4 | -:2 a5:.5 c#6:.5 f#6:1 | -:4 | -:2 d6:.5 b5:.5 f#5:1 | -:4 | -:4', 44)
    for b in (0, 4, 8, 12): s.n(s.ch['timp'], b * 4, 3, 35, 62); s.n(s.ch['bells'], b * 4, 4, 59, 46)
    return s, 0, 16
def battle():
    s = Song(158, seed=19); section(s, 'spic', 'spic2', 'low', 'vln', 'horn', 'brass', 'tpt', 'timp', 'taiko', 'dr', 'vla', 'choir')
    A = ['Em', 'C', 'D', 'Bm', 'Em', 'C', 'Am', 'B']; B = ['C', 'D', 'Bm', 'Em', 'Am', 'D', 'C', 'B']
    ma = 'e5:1.5 f#5:.5 g5:1 b5:1 | a5:1.5 g5:.5 e5:2 | f#5:1.5 g5:.5 a5:1 d5:1 | f#5:3 d5:1 | e5:1.5 f#5:.5 g5:1 b5:1 | c6:1.5 b5:.5 g5:2 | a5:1 c6:1 b5:1 a5:1 | f#5:2 d#5:2'; mb = 'g5:3 f#5:.5 e5:.5 | f#5:2 a5:2 | d5:1 f#5:1 b5:1.5 a5:.5 | g5:3 e5:1 | c6:2 b5:1 a5:1 | a5:1.5 b5:.5 f#5:2 | e5:1 g5:1 c6:2 | b5:4'
    chug = [(i * .5, .32, k) for i, k in enumerate([0, 0, 12, 0, 0, 12, 0, 7])]
    def drive(b, C, v): s.bass('spic2', b, C, 2, v, chug); s.bass('low', b, C, 1, v - 14); s.arp('spic', b, C, 55, [3, 4, 5, 4, 3, 5, 4, 5], .5, v - 12, .5); s.hits('taiko', b, 8, '9..5..7.9..5.6.6', [40], 92); s.hits('dr', b, 8, '....7.......7..3', [38], 74); s.hits('dr', b, 8, '9.....6.8.......', [35], 90); s.hits('timp', b, 8, '9.......7...5.5.', [40], 88)
    s.boom(0, v=116); s.hits('brass', 0, 2, '9.....9...9.....', [52, 59, 64, 67], 96); drive(0, ['Em'] * 4 + ['C', 'C', 'B', 'B'], 88); s.hits('brass', 4, 2, '9.....9...9.....', [48, 55, 60, 64], 90); s.hits('brass', 6, 2, '9.....9...9.....', [47, 54, 59, 63], 98)
    drive(8, A, 90); s.tune('horn', 8, ma, 104); s.tune('vln', 8, ma, 86); s.pad('vla', 8, A, 55, 74, 50, 3); drive(16, A, 94); s.boom(16); s.tune('vln', 16, ma, 106, 12); s.tune('tpt', 16, ma, 84); s.pad('brass', 16, A, 46, 66, 70)
    s.boom(24); drive(24, B, 88); s.tune('vln', 24, mb, 108); s.tune('horn', 24, mb, 92, -12); s.pad('vla', 24, B, 55, 78, 74, 5); s.pad('choir', 24, B, 55, 74, 80)
    drive(32, ['Am', 'Am', 'Em', 'Em', 'C', 'C', 'B', 'B'], 86); s.arp('vln', 32, ['Am', 'Am', 'Em', 'Em', 'C', 'C', 'B', 'B'], 64, [0, 1, 2, 3, 2, 1, 2, 3], .25 * 2, 84, .6); s.hits('brass', 38, 2, '9.....9...9.9.9.', [47, 54, 59, 63], 98); s.roll('dr', 156, 160, 49, 6, 88)
    return s, 0, 40
def boss():  # the theme, eaten
    s = Song(150, seed=23); section(s, 'spic', 'spic2', 'low', 'choir', 'horn', 'brass', 'tbn', 'timp', 'taiko', 'dr', 'trem', 'vln', 'organ', 'bells')
    A = ['Bm', 'Bm', 'G', 'G', 'Em', 'Em', 'F#', 'F#']; B = ['Bm', 'C', 'Bm', 'C', 'Em', 'G', 'F#sus4', 'F#']
    chug = [(i * .5, .3, k) for i, k in enumerate([0, 0, 1, 0, 0, 0, 3, 1])]; ch2 = [(i * .5, .3, 0) for i in (0, 1, 2, 3, 5, 6, 7)]
    def drive(b, C, v, r): s.bass('spic2', b, C, 2, v, r); s.bass('low', b, C, 1, v - 8, [(0, 4, 0)]); s.hits('taiko', b, 8, '9..9..6.9..9.6.6', [38], 104); s.hits('timp', b, 8, '9.....7.8.......', [35], 100); s.hits('dr', b, 8, '....8.......8...', [38], 80); s.hits('dr', b, 8, '9..9....9..9....', [35], 96)
    s.boom(0, v=124); drive(0, ['Bm'] * 8, 90, chug); s.pad('organ', 0, ['Bm', 'Bm', 'C', 'C', 'Bm', 'Bm', 'F#', 'F#'], 47, 66, 66); s.hits('brass', 0, 8, '9...........6.6.', [47, 54, 59], 94); s.n(s.ch['bells'], 0, 4, 59, 90); s.n(s.ch['bells'], 16, 4, 54, 90)
    choir = 'f#5:3 e5:.5 d5:.5 | c#5:4 | d5:1 e5:1 g5:2 | f#5:4 | g5:3 f#5:.5 e5:.5 | b4:4 | c#5:1 e5:1 f#5:1 a#5:1 | f#5:4'
    drive(8, A, 94, ch2); s.boom(8); s.tune('choir', 8, choir, 112); s.tune('choir', 8, choir, 98, -12); s.pad('trem', 8, A, 59, 78, 66); s.pad('tbn', 8, A, 42, 60, 72, 3)
    drive(16, A, 96, ch2); s.tune('horn', 16, choir, 108, -12); s.tune('vln', 16, choir, 98); s.arp('spic', 16, A, 54, [0, 1, 2, 3, 4, 3, 2, 1], .5, 82, .5); s.pad('brass', 16, A, 46, 64, 74)
    s.boom(24, v=122); drive(24, B, 96, chug); s.tune('choir', 24, 'b4:2 d5:2 | e5:3 c5:1 | b4:2 f#5:2 | g5:4 | g5:2 b5:2 | b5:1.5 a5:.5 g5:2 | f#5:4 | a#5:4', 116); s.pad('brass', 24, B, 47, 66, 88); s.pad('organ', 24, B, 47, 66, 62); s.arp('spic', 24, B, 54, [4, 3, 2, 1, 4, 3, 2, 1], .5, 84, .5); s.pad('trem', 24, B, 62, 80, 72)
    drive(32, ['Em', 'Em', 'Bm', 'Bm', 'G', 'G', 'F#', 'F#'], 90, chug); s.hits('brass', 32, 8, '9.....9.....8...', [47, 54], 98); s.hits('tbn', 32, 8, '9.....9.....8...', [35, 42], 98); s.roll('timp', 156, 160, 42, 40, 118); s.roll('dr', 157, 160, 49, 8, 92)
    return s, 0, 40
def kept():  # second half of the boss: you understand now
    s = Song(144, seed=29); section(s, 'spic', 'spic2', 'low', 'vln', 'horn', 'choir', 'brass', 'timp', 'taiko', 'dr', 'vla', 'harp', 'solo', 'piano2')
    def big(T):  # theme at half speed over a full-speed orchestra
        return ' '.join(w if w == '|' else w.split(':')[0] + ':' + str(float(w.split(':')[1]) * 2) for w in T.split())
    dbl = lambda C: [(q[0], q[1] * 2) if isinstance(q, tuple) else (q, 8) for q in C]; chug = [(i * .5, .32, k) for i, k in enumerate([0, 0, 7, 0, 0, 7, 0, 12] * 2)]
    a, b = dbl(CA), dbl(CB)
    for bar, C, v in ((0, a, 80), (16, b, 94)): s.bass('spic2', bar, C, 2, v, chug); s.bass('low', bar, C, 1, v); s.arp('spic', bar, C, 54, [2, 3, 4, 3, 5, 4, 3, 4], .5, v - 8, .5); s.hits('taiko', bar, 16, '9..5..7.9..5.5.5', [40], v); s.hits('dr', bar, 16, '....7.......7...', [38], v - 26); s.hits('dr', bar, 16, '9.....6.8.......', [35], v - 8); s.arp('harp', bar, C, 50, [0, 2, 4, 6, 7, 6, 4, 2], .5, 60)
    s.boom(0, v=118); s.tune('solo', 0, big(TA), 104); s.tune('horn', 0, big(COUNTER), 82); s.pad('vla', 0, a, 55, 76, 62); s.arp('piano2', 0, a, 38, PIA, .5, 58, 1.6); s.roll('dr', 60, 64, 49, 6, 92); s.roll('timp', 60, 64, 45, 30, 112)
    for k in (16, 20, 24, 28): s.boom(k, v=120 if k == 16 else 104)
    s.tune('vln', 16, big(TB), 114); s.tune('horn', 16, big(TB), 100, -12); s.pad('choir', 16, b, 57, 78, 100, 5); s.pad('vla', 16, b, 55, 79, 80, 5); s.pad('brass', 16, b, 46, 66, 80); s.hits('timp', 16, 16, '9.......6...5.5.', [38], 90)
    return s, 0, 32
def win():
    s = Song(118, seed=31); section(s, 'brass', 'tpt', 'horn', 'timp', 'dr', 'vln', 'harp', 'pizz', 'flute', 'vla', 'low')
    s.tune('tpt', 0, 'a4:.33 a4:.33 a4:.34 d5:1.5 c#5:.5 e5:1 | f#5:1 e5:.5 f#5:.5 a5:2', 104, breathe=False); s.tune('horn', 0, 'f#4:.33 f#4:.33 f#4:.34 b4:1.5 a4:.5 c#5:1 | d5:1 c#5:.5 d5:.5 f#5:2', 96, breathe=False); s.pad('brass', 0, [('D', 1), ('G', 2), ('A', 1), ('D', 4)], 46, 66, 90, swell=False); s.boom(0, 1, 100); s.boom(1, 2, 96); s.roll('timp', 6, 8, 38, 80, 50); s.pad('vla', 0, [('D', 1), ('G', 2), ('A', 1), ('D', 4)], 57, 78, 80)
    C = ['GM7', 'A', 'F#m7', 'Bm', 'Em7', 'A', 'D', 'D']
    for b in (2, 10): s.bass('pizz', b, C, 2, 74, [(0, .5, 0), (1.5, .4, 0), (2, .5, 7), (3, .4, 0)]); s.arp('harp', b, C, 50, [0, 2, 4, 5, 4, 2, 4, 5], .5, 58); s.pad('vla', b, C, 55, 74, 46)
    m = 'f#5:1.5 e5:.5 d5:1 b4:1 | c#5:1.5 d5:.5 e5:2 | a5:1.5 g5:.5 f#5:1 e5:1 | d5:3 e5:1 | g5:1.5 f#5:.5 e5:1 d5:1 | c#5:1 e5:1 a4:2 | f#5:3 e5:.5 d5:.5 | d5:4'; s.tune('flute', 2, m, 84); s.tune('vln', 10, m, 84); s.tune('flute', 10, m, 60, 12)
    return s, 2, 16
def hollow():  # lullaby gone wrong, for the thing at the end
    s = Song(50, seed=37); section(s, 'choir', 'low', 'trem', 'bells', 'cel', 'timp', 'cele')
    C = ['Bm', 'Cadd9', 'Bm', 'Fm', 'Em', 'C', 'F#', 'F#']; s.bass('low', 0, C, 1, 84); s.pad('choir', 0, C, 47, 66, 70); s.pad('trem', 0, C, 64, 82, 44, 3); s.tune('cele', 0, 'f#5:3 e5:.5 d5:.5 | c5:4 | f#5:3 e5:.5 d5:.5 | c5:4 | b4:2 g5:2 | e5:4 | c#5:2 a#4:2 | f#4:4', 60, breathe=False)
    for b in (0, 2, 4, 6): s.n(s.ch['bells'], b * 4, 4, 47, 70); s.n(s.ch['timp'], b * 4, 3, 35, 80)
    return s, 0, 8
# ---- album two: one voice per place, each with its own tune -------------------------
# name: (melody A, chords A, melody B, chords B), written in sounding pitch
T = dict(
    hearth=('d5:1.5 b4:.5 g4:2 | a4:1 b4:.5 c5:.5 a4:2 | b4:1.5 g4:.5 e5:1.5 d5:.5 | b4:3 g4:1 | d5:1.5 e5:.5 d5:1 b4:1 | c5:1 e5:1 a4:2 | g4:2 f#4:1 a4:1 | g4:4', ['G', 'D/F#', 'Em7', 'CM7', 'G/B', 'Am7', ('Dsus4', 2), ('D', 2), 'G'],
        'e5:2 g5:1.5 f#5:.5 | f#5:1.5 d5:.5 b4:2 | e5:1 g5:1 c6:1.5 b5:.5 | b5:2 d5:2 | c5:1 e5:1 a5:1.5 g5:.5 | g5:2 e5:1 b4:1 | c5:1 e5:1 d5:1 f#5:1 | g5:4', ['Em', 'Bm', 'CM7', 'G/B', 'Am7', 'Em7', ('C', 2), ('D', 2), 'Gadd9']),
    maud=('a4:2 d5:1 | e5:2 c5:1 | d5:1.5 c5:.5 bb4:1 | a4:3 | bb4:1 d5:1 g5:1 | f5:2 d5:1 | d5:1 c5:1 bb4:1 | a4:2 c#5:1', ['Dm', 'Am/C', 'A#M7', 'F/A', 'Gm7', 'Dm/F', 'A#', 'A7'],
        'f5:2 a5:1 | g5:2 e5:1 | f5:1.5 e5:.5 d5:1 | d5:3 | c5:1 f5:1 a5:1 | bb5:2 g5:1 | g5:1.5 f5:.5 e5:1 | e5:2 c#5:1', ['F', 'C/E', 'Dm', 'A#', 'F/A', 'Gm7', 'C7', 'A7']),
    vow=('g4:2 c5:1 d5:1 | eb5:3 c5:1 | bb4:2 g4:1 eb5:1 | d5:4 | c5:2 ab4:1 f5:1 | eb5:2 c5:2 | c5:2 b4:1 d5:1 | c5:4', ['Cm', 'G#', 'D#/G', 'A#', 'Fm', 'Cm/D#', ('Gsus4', 2), ('G', 2), 'C'],
        'eb5:1.5 f5:.5 ab5:2 | g5:1 f5:1 d5:2 | bb4:1 d5:1 g5:1.5 f5:.5 | eb5:4 | f5:1 ab5:1 c6:1.5 bb5:.5 | ab5:1 f5:1 d5:2 | g5:2 bb5:2 | c6:2 b5:2', ['G#', 'A#', 'Gm7', 'Cm', 'Fm7', 'A#7', 'D#', ('Gsus4', 2), ('G', 2)]),
    empty=('b4:3 -:1 | g5:1.5 f#5:.5 e5:2 | d5:2 b4:1 g4:1 | a4:4 | c5:1 e5:1 a5:1.5 g5:.5 | g5:2 b4:2 | e5:2 g5:1 b4:1 | e5:2 d#5:2', ['Em', 'CM7', 'G/B', 'D/F#', 'Am7', 'Em/G', 'CM7', ('Bsus4', 2), ('B', 2)],
        'e5:1 g5:1 c6:2 | b5:1 a5:1 f#5:2 | d5:1 f#5:1 a5:1.5 b5:.5 | g5:4 | g5:1 e5:1 c6:1.5 b5:.5 | a5:1.5 b5:.5 a5:1 d5:1 | g5:1 d5:1 b5:2 | a5:2 d#5:2', ['C', 'D', 'Bm7', 'Em', 'CM7', 'D', 'G', 'B7']),
    letters=('c#5:1.5 a4:.5 f#5:2 | e5:1 d5:.5 c#5:.5 a4:2 | c#5:1 e5:1 a5:1.5 g#5:.5 | g#5:2 e5:1 b4:1 | d5:1 f#5:1 b5:1.5 a5:.5 | a5:2 f#5:1 c#5:1 | d5:1 f#5:1 a5:2 | g#5:1 f#5:1 f5:2', ['F#m', 'DM7', 'A', 'E/G#', 'Bm7', 'F#m/A', 'D', ('C#sus4', 2), ('C#', 2)],
        'f#5:1 a5:1 d6:2 | c#6:.5 b5:.5 g#5:1 b5:2 | e5:1 g#5:1 c#6:2 | a5:3 f#5:1 | d6:1.5 c#6:.5 b5:1 f#5:1 | g#5:1 b5:1 e6:2 | c#6:3 a5:1 | g#5:2 f5:2', ['D', 'E', 'C#m', 'F#m', 'Bm7', 'E', 'A', 'C#']),
    lantern=('e5:1 a5:1 c#6:1.5 b5:.5 | b5:2 g#5:1 e5:1 | a5:1.5 g#5:.5 f#5:1 e5:1 | f#5:4 | e5:1 a5:1 c#6:1 e6:1 | d6:1.5 c#6:.5 b5:2 | a5:1 b5:1 g#5:2 | a5:4', ['A', 'E/G#', 'F#m7', 'D', 'A/C#', 'Bm7', ('Esus4', 2), ('E', 2), 'Aadd9'],
        'f#5:2 a5:1 d6:1 | c#6:.5 b5:.5 b5:1 g#5:2 | e5:1 g#5:1 b5:1 c#6:1 | a5:3 c#6:1 | d6:2 b5:1 f#5:1 | e5:1 a5:1 c#6:2 | d6:1 c#6:1 a5:1 f#5:1 | b5:2 a5:1 g#5:1', ['D', 'E/D', 'C#m7', 'F#m', 'Bm7', 'A/C#', 'D', ('Esus4', 3), ('E', 1)]),
    lullaby=('c5:2 f5:1 | e5:2 c5:1 | d5:1 f5:1 a5:1 | a5:2 f5:1 | a5:1 f5:1 c5:1 | d5:1.5 f5:.5 bb5:1 | g5:1.5 f5:.5 e5:1 | f5:3', ['F', 'Am/E', 'Dm7', 'A#M7', 'F/C', 'Gm7', 'C7', 'F'],
        'd5:1 f5:1 bb5:1 | bb5:1.5 a5:.5 g5:1 | c5:1 e5:1 a5:1 | f5:2 d5:1 | g5:1 bb5:1 d6:1 | c6:1.5 bb5:.5 g5:1 | a5:3 | g5:3', ['A#', 'C7/A#', 'Am7', 'Dm', 'Gm7', 'C7', 'F', 'C7']),
    climb=('g4:3 a4:.5 bb4:.5 | d5:3 bb4:1 | c5:1.5 bb4:.5 g4:2 | d5:4 | eb5:1.5 d5:.5 bb4:1 g4:1 | c5:1 eb5:1 g5:2 | g5:1 a5:1 f#5:2 | g5:4', ['Gm', 'D#M7', 'Cm7', 'Gm/A#', 'D#', 'Cm', ('Dsus4', 2), ('D', 2), 'Gm'],
        'bb5:2 g5:1 eb5:1 | a5:1.5 g5:.5 f5:2 | d5:1 f5:1 a5:2 | bb5:3 a5:.5 g5:.5 | g5:1 eb5:1 c6:2 | bb5:1.5 g5:.5 eb5:2 | d5:1 g5:1 a5:2 | f#5:4', ['D#', 'F', 'Dm', 'Gm', 'Cm7', 'D#', 'Dsus4', 'D']),
    vigil=('g#4:2 c#5:1 e5:1 | e5:3 c#5:1 | a5:2 f#5:1 c#5:1 | g#5:2 d#5:2 | c#6:2 g#5:1 e5:1 | a5:2 e5:2 | d#5:1 f#5:1 a5:1 c#6:1 | c6:4', ['C#m', 'A', 'F#m', 'G#', 'C#m', 'A', 'F#m6', 'G#'], '', []),
    road=('e5:1.5 d5:.5 c5:1 g5:1 | g5:1.5 f5:.5 d5:2 | c5:1 e5:1 g5:1 a5:1 | a5:3 g5:.5 f5:.5 | e5:1 g5:1 c6:1.5 b5:.5 | a5:1.5 g5:.5 f5:1 d5:1 | c5:1 d5:1 b4:1 d5:1 | c5:4', ['C', 'G/B', 'Am7', 'F', 'C/E', 'Dm7', ('Gsus4', 2), ('G', 2), 'C'],
        'a5:1 c6:1 f6:2 | e6:.5 d6:.5 b5:1 d6:2 | g5:1 b5:1 e6:1.5 d6:.5 | c6:4 | d6:1.5 c6:.5 a5:1 f5:1 | g5:1 b5:1 d6:2 | f6:1.5 d6:.5 bb5:2 | d6:2 b5:2', ['F', 'G/F', 'Em7', 'Am', 'Dm7', 'G', 'A#', 'G']),
    fallen=('e5:2 c5:1 a4:1 | c5:3 f5:1 | e5:2 g4:2 | b4:4 | d5:1 f5:1 a5:1.5 g5:.5 | e5:4 | c5:1 a4:1 f4:1 a4:1 | g#4:4', ['Am', 'F', 'C/E', 'G', 'Dm7', 'Am/C', 'F', 'E'], '', []))
ROLLH = [0, 2, 4, 6, 7, 6, 4, 2]; RISE = [0, 1, 2, 3, 4, 5, 6, 7]; WALTZ = [0, 2, 4, 5, 4, 2]
def swellin(s, bar, a=30, b=104, p=45):  # two beats of thunder into a downbeat
    t = bar * s.bb
    if 'timp' in s.ch: s.roll('timp', t - 2.5, t, p, a, b)
    if 'dr' in s.ch: s.roll('dr', t - 3, t, 49, 6, b * .8)
def tutti(s, bar, m, C, v, tr=0, low=1, harp=ROLLH):  # the whole orchestra leans in
    C = up(C, tr); s.tune('vln', bar, m, v, tr); s.tune('horn', bar, m, v - 18, tr - 12); s.pad('vla', bar, C, 55, 79, v - 28, 5); s.pad('choir', bar, C, 56, 77, v - 24); s.bass('low', bar, C, low, v - 14); s.bass('cel', bar, C, 2, v - 20); s.arp('harp', bar, C, 50, harp, .5, v - 42); s.arp('piano2', bar, C, 38, PIA if s.bb == 4 else WALTZ, .5, v - 44, 2)
def hearth():  # The Warm Spoon: soup, firelight, somebody left the door on the latch
    a, A, b, B = T['hearth']; s = Song(76, seed=41); section(s, 'guitar', 'clar', 'cel', 'vla', 'low', 'solo', 'harp', 'piano', 'piano2', 'oohs')
    s.arp('guitar', 0, A, 43, PIA, .5, 60, 2); s.tune('clar', 0, a, 82, -12); s.bass('low', 0, A, 2, 44)
    s.arp('guitar', 8, A, 43, PIA, .5, 60, 2); s.tune('solo', 8, a, 84); s.tune('cel', 8, 'b3:4 | f#3:2 d4:2 | g3:2 b3:2 | e4:4 | d4:2 b3:2 | c4:2 e4:2 | d4:2 c4:2 | b3:4', 66); s.pad('vla', 8, A, 55, 74, 44); s.bass('low', 8, A, 2, 52)
    s.tune('solo', 16, b, 98); s.tune('cel', 16, 'g3:2 b3:2 | f#3:2 d4:2 | g3:2 e4:2 | d4:2 b3:2 | e4:2 c4:2 | b3:2 e4:2 | g3:2 a3:2 | b3:4', 80); s.pad('vla', 16, B, 55, 76, 62, 5); s.pad('oohs', 16, B, 57, 74, 48); s.arp('harp', 16, B, 50, ROLLH, .5, 52); s.arp('piano2', 16, B, 43, PIA, .5, 44, 2); s.bass('low', 16, B, 1, 64)
    s.tune('piano', 24, a, 58, breathe=False); s.arp('guitar', 24, A, 43, [0, None, 4, None, 5, None, 4, None], .5, 50, 2.5); s.pad('vla', 24, A, 55, 72, 36, 3)
    return s, 0, 32
def maud():  # an old teacher counting the students who came back
    a, A, b, B = T['maud']; s = Song(84, 3, 43); section(s, 'piano', 'piano2', 'harp', 'oboe', 'vln', 'vla', 'cel', 'low', 'horn', 'choir')
    s.tune('piano', 0, a, 62, breathe=False); s.arp('piano2', 0, A, 41, WALTZ, .5, 40, 2.4); s.tune('oboe', 8, a, 84); s.arp('harp', 8, A, 41, WALTZ, .5, 56, 2); s.pad('vla', 8, A, 55, 72, 46); s.bass('low', 8, A, 2, 50); s.tune('cel', 8, 'f3:3 | c4:3 | f4:2 d4:1 | c4:3 | d4:3 | a3:3 | bb3:2 d4:1 | e4:3', 62)
    tutti(s, 16, b, B, 98, harp=WALTZ); s.tune('cel', 24, a, 88, -12); s.arp('harp', 24, A, 41, WALTZ, .5, 50, 2); s.pad('vla', 24, A, 57, 74, 42, 3); s.bass('low', 24, A, 2, 44)
    return s, 0, 32
def vow():  # Chapel of the Oath
    a, A, b, B = T['vow']; s = Song(60, seed=47); section(s, 'organ', 'choir', 'oohs', 'vln', 'vla', 'low', 'cel', 'horn', 'harp', 'timp', 'dr', 'piano2', 'bells')
    s.pad('organ', 0, A, 43, 62, 50); s.tune('oohs', 0, a, 80); s.n(s.ch['bells'], 0, 4, 60, 50); s.tune('choir', 8, a, 92); s.tune('choir', 8, a, 80, -12); s.pad('organ', 8, A, 43, 64, 54); s.pad('vla', 8, A, 55, 74, 48); s.bass('low', 8, A, 2, 60); swellin(s, 16, p=43)
    s.boom(16, v=108); tutti(s, 16, b, B, 106); s.pad('organ', 16, B, 43, 62, 54); s.boom(20, v=94)
    s.tune('cel', 24, a, 84, -12); s.pad('oohs', 24, A, 58, 74, 48); s.arp('harp', 24, A, 48, PIA, .5, 42, 2); s.n(s.ch['bells'], 96, 4, 60, 44)
    return s, 0, 32
def empty():  # Halden's cottage: two plates on the table
    a, A, b, B = T['empty']; s = Song(58, seed=53); section(s, 'piano', 'piano2', 'cel', 'solo', 'vla', 'low', 'oohs', 'cele', 'harp')
    s.tune('piano', 0, a, 60, breathe=False); s.arp('piano2', 0, A, 40, [0, 2, 4, None, 5, None, 4, None], .5, 38, 3)
    s.tune('cel', 8, a, 90, -12); s.arp('piano2', 8, A, 40, PIA, .5, 42, 2.4); s.pad('vla', 8, A, 55, 72, 40)
    s.tune('solo', 16, b, 94); s.tune('cel', 16, 'g3:2 e4:2 | f#3:2 d4:2 | d4:2 b3:2 | b3:4 | e4:2 g3:2 | f#3:2 a3:2 | b3:2 d4:2 | d#4:2 b3:2', 80); s.pad('vla', 16, B, 55, 76, 60, 5); s.pad('oohs', 16, B, 59, 76, 52); s.arp('piano2', 16, B, 40, PIA, .5, 48, 2); s.arp('harp', 16, B, 52, ROLLH, .5, 44); s.bass('low', 16, B, 1, 62)
    E = ['CM7', 'D/C', 'Am7', ('Bsus4', 2), ('B', 2)]; s.tune('cele', 24, 'b5:3 a5:.5 g5:.5 | a5:2 f#5:1 d5:1 | e5:1 g5:1 c6:2 | b5:4', 56, breathe=False); s.arp('piano2', 24, E, 40, [0, 2, 4, None, 5, None, 4, None], .5, 36, 3); s.pad('vla', 24, E, 55, 72, 34, 3)  # the promise, half remembered
    return s, 0, 28
def letters():  # the keeper's pages
    a, A, b, B = T['letters']; s = Song(64, seed=59); section(s, 'solo', 'harp', 'piano2', 'vla', 'cel', 'low', 'oohs', 'vln', 'horn', 'choir', 'timp', 'dr')
    s.tune('solo', 0, a, 88); s.arp('piano2', 0, A, 42, PIA, .5, 44, 2.4); s.pad('vla', 2, A[2:], 55, 73, 38); s.tune('vln', 8, a, 92); s.tune('cel', 8, 'a3:4 | f#3:2 a3:2 | e4:2 c#4:2 | b3:4 | f#4:2 d4:2 | c#4:4 | f#3:2 a3:2 | c#4:2 g#3:2', 78); s.pad('oohs', 8, A, 57, 74, 54); s.pad('vla', 8, A, 55, 74, 54); s.arp('harp', 8, A, 50, ROLLH, .5, 50); s.bass('low', 8, A, 2, 60); swellin(s, 16, 24, 96, 44)
    s.boom(16, v=100); tutti(s, 16, b, B, 104); E = ['F#m', 'DM7', 'Bm7', ('C#sus4', 2), ('C#', 2)]; s.tune('cel', 24, 'c#4:1.5 a3:.5 f#4:2 | e4:1 d4:.5 c#4:.5 a3:2 | d4:1 f#4:1 b4:1.5 a4:.5 | g#4:4', 84); s.arp('piano2', 24, E, 42, PIA, .5, 42, 2.4); s.pad('vla', 24, E, 55, 73, 40)
    return s, 0, 28
def lantern():  # a small light, handed up to you
    a, A, b, B = T['lantern']; s = Song(74, seed=61); s.chan('box', 'box', 60, 124, 60); section(s, 'cele', 'harp', 'vla', 'vln', 'cel', 'low', 'horn', 'choir', 'piano2', 'timp', 'dr', 'flute')
    s.tune('box', 0, a, 112, breathe=False); s.tune('cele', 0, a, 64, breathe=False); s.arp('harp', 0, A, 45, PIA, .5, 60, 2); s.pad('vla', 4, A[4:], 57, 74, 38); s.tune('vln', 8, a, 90); s.tune('horn', 8, a, 68, -12); s.pad('vla', 8, A, 55, 76, 58, 5); s.tune('cele', 8, a, 48, 12, breathe=False); s.arp('harp', 8, A, 45, ROLLH, .5, 54); s.bass('low', 8, A, 2, 62); s.bass('cel', 8, A, 2, 56); swellin(s, 16)
    s.boom(16, v=104); tutti(s, 16, b, B, 106); s.tune('flute', 16, b, 70); s.tune('box', 24, 'e5:1 a5:1 c#6:1.5 b5:.5 | b5:2 g#5:1 e5:1 | a5:1 b5:1 g#5:2 | a5:4', 106, breathe=False); E = ['A', 'E/G#', ('Bm7', 2), ('E', 2), 'Aadd9']; s.arp('harp', 24, E, 45, PIA, .5, 56, 2); s.pad('vla', 24, E, 57, 74, 40)
    return s, 0, 28
def lullaby():  # somebody else's evening
    a, A, b, B = T['lullaby']; s = Song(66, 3, 67); s.chan('box', 'box', 60, 122, 80); section(s, 'harp', 'oohs', 'vla', 'solo', 'cel', 'low', 'piano2')
    s.tune('box', 0, a, 108, breathe=False); s.arp('harp', 0, A, 41, WALTZ, .5, 58, 2); s.tune('oohs', 8, a, 84); s.tune('box', 8, a, 50, 12, breathe=False); s.arp('harp', 8, A, 41, WALTZ, .5, 48, 2); s.pad('vla', 8, A, 55, 72, 42); s.bass('low', 8, A, 2, 44)
    s.tune('solo', 16, b, 86); s.pad('oohs', 16, B, 57, 74, 54); s.pad('vla', 16, B, 55, 74, 54); s.arp('harp', 16, B, 46, WALTZ, .5, 50, 2); s.bass('cel', 16, B, 2, 60); s.arp('piano2', 16, B, 41, WALTZ, .5, 40, 2); return s, 0, 24
def climb():  # Emberwatch 2F: the stairs only go one way
    a, A, b, B = T['climb']; s = Song(72, seed=71); section(s, 'cel', 'low', 'pizz', 'piano2', 'horn', 'choir', 'vln', 'vla', 'harp', 'timp', 'taiko', 'dr', 'trem', 'oohs')
    beat = lambda bar, n, v: s.hits('timp', bar, n, '8.4.............', [43], v); s.arp('pizz', 0, A, 43, [0, 2, 3, 2, 4, 3, 2, 3], .5, 58, .8); beat(0, 8, 58); s.tune('cel', 0, a, 90, -12); s.bass('low', 0, A, 1, 56)
    s.arp('pizz', 8, A, 43, [0, 2, 3, 2, 4, 3, 2, 3], .5, 66, .8); beat(8, 8, 74); s.tune('horn', 8, a, 98); s.pad('choir', 8, A, 50, 67, 58); s.pad('trem', 8, A, 58, 76, 46); s.bass('low', 8, A, 1, 72); s.arp('piano2', 8, A, 38, PIA, .5, 46, 2); swellin(s, 16, 30, 112, 38)
    s.boom(16, v=116); tutti(s, 16, b, B, 110); s.hits('taiko', 16, 8, '9.....5.7...5...', [38], 86); s.boom(20, v=104)
    E = ['Gm', 'D#M7', 'Cm7', 'D']; s.arp('pizz', 24, E, 43, [0, 2, 3, 2, 4, 3, 2, 3], .5, 54, .8); s.tune('oohs', 24, 'g5:3 f5:.5 eb5:.5 | d5:4 | eb5:2 c5:2 | d5:4', 66); beat(24, 4, 56); s.bass('low', 24, E, 1, 52); return s, 0, 28
def vigil():  # the roof, before it wakes
    a, A, _, _ = T['vigil']; s = Song(50, seed=73); section(s, 'piano', 'piano2', 'low', 'choir', 'cel', 'trem', 'vln', 'vla', 'horn', 'harp', 'timp', 'taiko', 'dr', 'bells')
    s.tune('piano', 0, a, 62, breathe=False); s.bass('low', 0, A, 1, 72); s.pad('trem', 4, A[4:], 60, 78, 40, 3); s.pad('choir', 2, A[2:], 49, 66, 48, 3)
    for k in (0, 4): s.n(s.ch['timp'], k * 4, 3, 37, 84); s.n(s.ch['taiko'], k * 4, 3, 36, 70); s.n(s.ch['bells'], k * 4, 4, 61, 56)
    swellin(s, 8, 20, 112, 44); s.boom(8, v=118); tutti(s, 8, a, A, 104); s.boom(12, v=110); return s, 0, 16
def road():  # The Duskmarch in daylight: walking home lighter
    a, A, b, B = T['road']; s = Song(84, seed=79); section(s, 'flute', 'harp', 'vla', 'vln', 'horn', 'choir', 'cel', 'low', 'piano2', 'timp', 'taiko', 'dr', 'brass', 'solo')
    s.tune('solo', 0, a, 88); s.arp('harp', 0, A, 48, PIA, .5, 56, 2); s.pad('vla', 0, A, 55, 74, 42); s.bass('low', 0, A, 2, 50); s.tune('horn', 8, a, 94, -12); s.tune('flute', 8, a, 80, 12); s.pad('vla', 8, A, 55, 76, 60, 5); s.arp('harp', 8, A, 48, ROLLH, .5, 60); s.bass('low', 8, A, 2, 64); s.bass('cel', 8, A, 2, 60); s.hits('dr', 8, 8, '5...3.3.5...3334', [38], 34); swellin(s, 16, p=43)
    s.boom(16, v=110); tutti(s, 16, b, B, 106); s.hits('dr', 16, 8, '6...4.4.6...4445', [38], 40); s.hits('timp', 16, 8, '8.......5.....4.', [43], 78); swellin(s, 24, p=45)
    s.boom(24, v=118); tutti(s, 24, a, A, 112, 2); s.pad('brass', 24, up(A, 2), 46, 66, 68); s.tune('flute', 24, a, 78, 14); s.hits('timp', 24, 8, '9.......6...5.5.', [38], 86); s.hits('taiko', 24, 8, '8.....5.6.......', [38], 72); return s, 0, 32
def fallen():  # get up again
    a, A, _, _ = T['fallen']; s = Song(54, seed=83); section(s, 'cel', 'piano2', 'vla', 'low', 'solo', 'oohs', 'harp')
    s.tune('cel', 0, a, 92, -12); s.arp('piano2', 0, A, 40, [0, 2, 4, None, 5, None, 4, None], .5, 42, 3); s.tune('solo', 8, a, 92); s.pad('vla', 8, A, 55, 74, 56, 5); s.pad('oohs', 8, A, 57, 74, 54); s.bass('low', 8, A, 1, 62); s.arp('harp', 8, A, 45, ROLLH, .5, 44); return s, 0, 16
# ---- deep chords: a wide analog-style pad under everything --------------------------
# each chord lasts two beats: bass, then the voices from low to high
DEEP = ['ab2 eb3 g3 c4 eb4 bb4', 'g2 d3 f3 c4 d4 bb4', 'f2 c3 ab3 c4 eb4 g4 c5', 'bb2 f3 ab3 eb4 g4 c5', 'c3 g3 bb3 d4 eb4 bb4', 'b2 g3 b3 d4 eb4 g4', 'bb2 g3 c4 eb4 f4 bb4', 'a2 g3 c4 eb4 g4 c5',
        'ab2 eb3 g3 bb3 d4 g4 d5', 'g2 f3 b3 eb4 ab4 eb5', 'c3 g3 bb3 eb4 f4 d5', 'f2 c3 a3 eb4 g4 c5', 'f2 c3 ab3 eb4 g4 c5', 'db3 ab3 c4 eb4 f4 ab4', 'bb2 ab3 c4 eb4 ab4', 'bb2 ab3 d4 f4 b4']
DTUNE = 'g5:1.5 eb5:.5 d5:1.5 f5:.5 | eb5:1 c5:1 g5:2 | g5:1.5 f5:.5 eb5:1 d5:1 | eb5:2 c5:1 eb5:1 | d5:1 g5:1 ab5:1.5 g5:.5 | g5:2 a5:1 c6:1 | c6:1.5 ab5:.5 f5:1 ab5:1 | eb5:1 c5:1 d5:2'
def padsynth(s, total, sr=44100, seed=5):
    """s.pads = [(beat, beats, midi notes, loudness, brightness Hz)] -> stereo loop with its tail wrapped round"""
    r = np.random.default_rng(seed); L = int(total * sr); spb = 60 / s.bpm; out = np.zeros((L + sr * 4, 2)); tab = np.arange(2048) / 2048
    for beat, ln, notes, vol, bright in s.pads:
        a = int(beat * spb * sr); n = int((ln * spb + 1.1) * sr); t = np.arange(n) / sr; hold = ln * spb
        env = np.minimum(1, t / .22) ** 1.5 * np.where(t < hold, 1, np.exp(-(t - hold) * 4.5)); wob = 1 + .0016 * np.sin(2 * np.pi * .37 * (t + a / sr)); wt = np.cumsum(wob) / sr
        for i, p in enumerate(notes):
            f = 440 * 2 ** ((p - 69) / 12); H = np.arange(1, max(2, min(48, int(9000 / f)))); w = sum(np.sin(2 * np.pi * h * tab + h * h * .7) / h / (1 + (h * f / bright) ** 1.6) for h in H); w = np.append(w, w[0]); g = vol * (.5 if i == 0 else 1 if i == len(notes) - 1 else .72)
            for k in range(6):
                det = 2 ** ((k - 2.5) * 3.6 / 1200 + r.normal() * .0004); ph = (r.random() + f * det * wt) % 1 * 2048; j = ph.astype(int); v = (w[j] + (w[j + 1] - w[j]) * (ph - j)) * env * g / 6; pan = .5 + (.42 * (k - 2.5) / 2.5 if i else .06 * (k - 2.5)); out[a:a + n, 0] += v * np.cos(pan * np.pi / 2); out[a:a + n, 1] += v * np.sin(pan * np.pi / 2)
            if i == 0: v = np.sin(2 * np.pi * f / (1 if f < 70 else 2) * wt) * env * vol * .16; out[a:a + n] += v[:, None] * .7
            elif i >= len(notes) - 3:  # a soft octave above: the glow
                for k in (0, 1): out[a:a + n, k] += w[((f * 2 * (1 + (k - .5) * .004) * wt) % 1 * 2048).astype(int)] * env * g * .2
    out[:len(out) - L] += out[L:]; return out[:L]
def bell():  # what Tomkin is holding
    s = Song(66, seed=97); section(s, 'piano', 'piano2', 'cel', 'solo', 'vln', 'vla', 'choir', 'oohs', 'low', 'horn', 'harp', 'timp', 'dr', 'cele'); s.pads = []; V = [[note(q) for q in c.split()] for c in DEEP]
    def chords(bar, vol, b0, b1):
        for i, c in enumerate(V): s.pads.append((bar * 4 + i * 2, 2, c, vol, b0 + (b1 - b0) * i / 15))
    def lay(part, bar, lo, hi, v):  # the same voices, bowed or sung
        c = s.ch[part]
        for i, q in enumerate(V):
            for p in q:
                if lo <= p <= hi: s.n(c, bar * 4 + i * 2, 2.06, p, v)
            for k in range(5): s.cc(c, bar * 4 + i * 2 + k * .5, 92 + 22 * np.sin(np.pi * k / 4))
    chords(0, .9, 2100, 3600); s.tune('cele', 0, '-:4 | -:4 | -:4 | -:2 c6:1 eb6:1 | d6:4 | -:4 | -:2 ab5:1 c6:1 | b5:4', 46, breathe=False)
    chords(8, .85, 2400, 3600); s.tune('piano', 8, DTUNE, 74, breathe=False); lay('vla', 8, 55, 76, 40)
    for i, c in enumerate(V): s.n(s.ch['piano2'], 32 + i * 2, 2, c[0], 46); s.n(s.ch['piano2'], 32 + i * 2 + 1, 1.4, c[2], 36); s.n(s.ch['piano2'], 32 + i * 2 + 1.5, 1.2, c[3], 38)
    s.roll('timp', 60, 64, 46, 14, 88); s.roll('dr', 61, 64, 49, 5, 66); s.boom(16, v=98); chords(16, 1.05, 3600, 6000); s.tune('vln', 16, DTUNE, 106); s.tune('horn', 16, DTUNE, 84, -12); lay('vla', 16, 55, 80, 74); lay('choir', 16, 55, 76, 46); s.boom(20, v=90)
    for i, c in enumerate(V):
        s.n(s.ch['low'], 64 + i * 2, 2, c[0], 76)
        for k in range(4): s.n(s.ch['harp'], 64 + i * 2 + k * .5, 1.2, c[1:][min(k, len(c) - 2)] + 12, 50)
    chords(24, .8, 3600, 1800); s.tune('cel', 24, DTUNE, 86, -12)
    s.vox = []; s.voxgain = .95; W = [c if len(c) < 7 else c[:5] + c[6:] for c in V]; stack(s, 8, W, [2, 3], .55, ('m', 'u'), wide=.7); stack(s, 16, W, [1, 2, 3, 4, 5], .95, ('o', 'a'), takes=4, wide=1); sing(s, 16, DTUNE, .8, ('u', 'a'), -12, takes=3, wide=.5); stack(s, 24, W, [2, 3, 4], .6, ('a', 'u'), wide=.9)
    return s, 0, 32
# ---- the singers: wordless voices, built take by take ------------------------------
FORM = {  # vowel: [(formant Hz, width, loudness dB)] for low voices, then high ones
    'm': ([(250, 60, 0), (1100, 160, -24), (2300, 200, -34)], [(280, 60, 0), (1200, 180, -26), (2500, 220, -36)]),
    'u': ([(350, 70, 0), (640, 90, -9), (2500, 160, -24), (3000, 200, -28)], [(380, 80, 0), (760, 100, -9), (2700, 180, -24), (3500, 240, -32)]),
    'o': ([(430, 80, 0), (820, 100, -6), (2550, 160, -18), (3000, 200, -22)], [(480, 90, 0), (900, 110, -6), (2750, 180, -20), (3500, 240, -28)]),
    'a': ([(660, 100, 0), (1100, 120, -4), (2600, 170, -12), (3100, 220, -17)], [(780, 110, 0), (1200, 130, -4), (2850, 190, -15), (3700, 260, -23)])}
def voxsynth(s, total, sr=44100, seed=11):
    """s.vox = [dict(line=[(beat, beats, midi)], vol, v=(vowel at the start, vowel it opens to), pan, takes, air)] -> stereo loop"""
    r = np.random.default_rng(seed); L = int(total * sr); spb = 60 / s.bpm; M = L + sr * 3; bus = {}
    tab = np.arange(4097) / 4096; src = sum(np.cos(2 * np.pi * h * tab) / h ** .95 for h in range(1, 46)); src /= np.abs(src).max()
    smooth = lambda x, sec: np.interp(np.arange(len(x)), np.arange(0, len(x), 64), (lambda q, k: np.convolve(np.pad(q, k, 'edge'), np.hanning(2 * k + 1) / np.hanning(2 * k + 1).sum(), 'valid'))(x[::64], max(1, int(sec * sr / 64))))
    for q in s.vox:
        ln = q['line']; t0 = ln[0][0] * spb; T = (ln[-1][0] + ln[-1][1]) * spb - t0; n = int((T + .5) * sr); t = np.arange(n) / sr; tk = q.get('takes', 3)
        for k in range(tk):  # every take is sung again, a little differently
            p = np.empty(n); amp = np.zeros(n); vib = np.zeros(n); late = r.normal() * .014
            for i, (b, d, m) in enumerate(ln):
                a = max(0, int((b * spb - t0 + (late if i else 0)) * sr)); e = int((b + d) * spb * sr - t0 * sr); p[a:] = m; amp[a:e] = 1; amp[a:a + int(.05 * sr)] = .72 if i else 1
                if d * spb > .7: x = np.clip((t[a:e] - t[a] - .4) / .6, 0, 1); vib[a:e] = x
            p = smooth(p, .045) - .55 * np.exp(-t / .07) + r.normal() * .035 + smooth(r.normal(size=n) * 3.2, .22) * .5  # scoop in, never quite the same pitch
            p += vib * q.get('vib', .16) * np.sin(2 * np.pi * (5.1 + r.normal() * .25) * t + r.random() * 6); amp = smooth(amp, .07) * np.minimum(1, t / .1) * (1 + .05 * vib * np.sin(2 * np.pi * 5.1 * t)); ph = np.cumsum(440 * 2 ** ((p - 69) / 12)) / sr + r.random(); j = ph % 1 * 4096; y = src[j.astype(int)] * (1 - j % 1) + src[j.astype(int) + 1] * (j % 1)
            y = (y + r.normal(size=n) * q.get('air', .05) * (.6 + 1.2 * np.exp(-t / .15))) * amp * q['vol'] / tk ** .6; hi = int(np.mean([m for _, _, m in ln]) > 62); swell = np.clip(t / max(T * .55, .3), 0, 1); v0, v1 = q['v']; spread = 0 if tk == 1 else (k / (tk - 1) - .5) * 2 * q.get('wide', .8); pan = np.clip(q.get('pan', 0) + spread, -1, 1); at = int((t0 + (r.normal() * .011 if k else 0)) * sr) % L
            for v, w in ((v0, 1 - swell), (v1, swell)):
                z = bus.setdefault((v, hi), np.zeros((M, 2))); z[at:at + n, 0] += (y * w)[:M - at] * np.cos((pan + 1) * np.pi / 4); z[at:at + n, 1] += (y * w)[:M - at] * np.sin((pan + 1) * np.pi / 4)
    out = np.zeros((M, 2)); N = 1 << int(np.ceil(np.log2(M))); f = np.fft.rfftfreq(N, 1 / sr)
    for (v, hi), z in bus.items():  # one throat per vowel: vibrato moves the harmonics through it, as in a real voice
        H = sum(10 ** ((db * .62 if F > 2000 else db) / 20) / (1 + ((f - F) / bw) ** 2) ** .8 for F, bw, db in FORM[v][hi]) + .012; H *= f ** 2 / (f ** 2 + 90 ** 2) / (1 + (f / 6500) ** 4); H /= np.sqrt(np.sum(H ** 2 / (1 + (f / 300) ** 2)) / np.sum(1 / (1 + (f / 300) ** 2)))
        for c in (0, 1): out[:, c] += np.fft.irfft(np.fft.rfft(z[:, c], N) * H, N)[:M]
    out[:M - L] += out[L:]; return out[:L]
def stack(s, bar, V, parts, vol, vow, takes=3, wide=.85, step=2, breath=4, air=.05):  # one singer per chord note, breathing every few chords
    for n, k in enumerate(parts):
        cut = [0] + [a for a in range(breath - 2 * (n % 2), len(V), breath)] + [len(V)]  # neighbours breathe at different times
        for a, z in zip(cut, cut[1:]):
            ln = []
            for i in range(a, z):
                p = V[i][min(k, len(V[i]) - 1)] if k >= 0 else V[i][k]; b = bar * s.bb + i * step
                if ln and ln[-1][2] == p: ln[-1] = (ln[-1][0], ln[-1][1] + step, p)
                else: ln.append((b, step, p))
            ln[-1] = (ln[-1][0], ln[-1][1] - (.22 if z < len(V) else .05), ln[-1][2]); s.vox.append(dict(line=ln, vol=vol * (.95 if k == 0 else 1), v=vow, takes=takes if k else 2, wide=.12 if k == 0 else wide, pan=0, air=air))
def sing(s, bar, txt, vol, vow=('u', 'a'), tr=0, takes=2, pan=0, wide=.12, vib=.24, air=.09, fix=None):  # a line, broken into phrases at the rests
    ns, _ = melody(txt, tr); ph = []
    for t, d, p in ns:
        q = (bar * s.bb + t, d, fix(p, t) if fix else p)
        if ph and abs(ph[-1][-1][0] + ph[-1][-1][1] - q[0]) < .01: ph[-1].append(q)
        else: ph.append([q])
    for ln in ph: s.vox.append(dict(line=ln, vol=vol, v=vow, takes=takes, pan=pan, wide=wide, vib=vib, air=air))
STACK = ['gb2 bb3 db4 f4 ab4', 'f2 ab3 c4 eb4 bb4', 'bb2 ab3 c4 f4 c5', 'ab2 gb3 bb3 eb4 bb4', 'eb3 gb3 bb3 db4 f4', 'a2 a3 db4 eb4 ab4', 'bb2 ab3 db4 f4 c5', 'db3 b3 eb4 f4 ab4',
         'gb2 bb3 db4 f4 ab4', 'gb2 a3 db4 eb4 ab4', 'f2 ab3 db4 f4 c5', 'e3 bb3 db4 g4 bb4', 'eb3 gb3 db4 f4 ab4', 'ab2 gb3 db4 f4 bb4', 'ab2 gb3 c4 f4 a4', 'db3 ab3 c4 eb4 f4']
LEAD = '-:1 f4:.5 ab4:.5 bb4:1 ab4:1 | f4:2 -:.5 eb4:.25 db4:.25 eb4:1 | -:.5 gb4:.5 ab4:.5 bb4:.5 db5:1 eb5:.5 db5:.5 | c5:1 bb4:.5 ab4:.5 f4:1.5 -:.5 | -:1 ab4:.5 bb4:.5 db5:1 eb5:1 | f5:1.5 eb5:.25 db5:.25 bb4:1.5 -:.5 | -:.5 ab4:.5 db5:1 f5:1 eb5:.5 db5:.5 | c5:1 a4:.5 gb4:.5 ab4:1.5 -:.5'
def light():  # four people around one lamp, singing low so nobody wakes
    s = Song(64, seed=101); section(s, 'guitar', 'piano2', 'low', 'vla', 'cel', 'dr', 'harp', 'glock'); s.vox = []; s.voxgain = 2.6; V = [[note(q) for q in c.split()] for c in STACK]
    def keys(bar, v, pat=((0, 0), (.5, 2), (1, 3), (1.5, 1))):
        for i, c in enumerate(V):
            for b, k in pat: s.n(s.ch['guitar'], bar * 4 + i * 2 + b, 1.8, c[k] + (0 if k else 0), v)
            for k in (1, 2, 3): s.n(s.ch['piano2'], bar * 4 + i * 2, 1.9, c[k], v - 34)
    for part, a in ((1, 0), (2, 4), (3, 8), (4, 12)):  # the stack is built in front of you, one singer at a time
        for j in range(a, 16, 4): stack(s, 0 + j / 2, V[j:j + 4], [part], .8, ('m', 'u'))
    stack(s, 4, V[8:], [0], .8, ('m', 'u')); keys(0, 58)
    stack(s, 8, V, [0, 1, 2, 3, 4], .74, ('u', 'o')); sing(s, 8, LEAD, 1.25); keys(8, 56); up3 = lambda p, t: next(q for q in range(p + 3, p + 13) if q % 12 in [v % 12 for v in V[int(t // 2)]])
    stack(s, 16, V, [0, 1, 2, 3, 4], .95, ('o', 'a'), takes=5, wide=1); stack(s, 16, [[p + 12 for p in c] for c in V], [1, 2], .3, ('u', 'o'), takes=3, wide=1, air=.12); sing(s, 16, LEAD, 1.35, ('o', 'a')); sing(s, 16, LEAD, .62, ('u', 'a'), pan=0, wide=.7, fix=up3)
    sing(s, 17, '-:2 bb4:.25 ab4:.25 gb4:.5 eb4:.9', .6, pan=-.75); sing(s, 19, '-:2 ab4:.25 bb4:.25 ab4:.5 f4:.9', .6, pan=.75); sing(s, 21, '-:2 db5:.25 bb4:.25 g4:.5 bb4:.9', .6, pan=-.75); sing(s, 23, '-:2 eb5:.25 f5:.25 eb5:.5 c5:.9', .6, pan=.75)
    keys(16, 62); s.pad('vla', 16, [('GbM7'.replace('Gb', 'F#'), 4), ('A#m7', 4), ('D#m7', 4), ('A#m7', 4), ('F#', 4), ('C#', 4), ('D#m7', 4), ('G#7', 4)], 56, 77, 50, 4); s.hits('dr', 16, 8, '7.........5.....', [35], 74); s.hits('dr', 16, 8, '....6.......6...', [37], 58)
    for i, c in enumerate(V): s.n(s.ch['low'], 64 + i * 2, 1.9, c[0], 66)
    stack(s, 24, V, [1, 2, 3, 4], .9, ('u', 'a'), takes=4, wide=1); doo = ' '.join('%s:1.25 -:.25 %s:.4 -:.1' % (c.split()[0], c.split()[0]) for c in STACK); sing(s, 24, doo, 1.1, ('m', 'o'), takes=2, vib=.05); sing(s, 24, ' '.join(LEAD.split('|')[0:0]) or '-:8 ab4:.5 bb4:.5 db5:2 -:5 | f5:1.5 eb5:.5 db5:1.5 -:.5 -:8 -:4', .9)  # everything else drops out
    return s, 0, 32
SONGS = dict(oath=oath, promise=promise, dawn=dawn, town=town, world=world, tower=tower, battle=battle, boss=boss, kept=kept, win=win, hollow=hollow, hearth=hearth, maud=maud, vow=vow, empty=empty, letters=letters, lantern=lantern, lullaby=lullaby, climb=climb, vigil=vigil, road=road, fallen=fallen, bell=bell, light=light)
LOUD = dict(oath=-19, promise=-20.5, dawn=-16.5, town=-20, world=-18, tower=-22, battle=-16.5, boss=-16, kept=-16, win=-18, hollow=-21, hearth=-20.5, maud=-20, vow=-19, empty=-21, letters=-19, lantern=-18.5, lullaby=-21.5, climb=-18.5, vigil=-19, road=-17, fallen=-20.5, bell=-18.5, light=-18.5)

def hall(x, sr, wet):  # convolution with a made-up concert hall
    r = np.random.default_rng(1); n = int(sr * 2.8); t = np.arange(n) / sr; out = np.zeros_like(x); N = 1 << int(np.ceil(np.log2(len(x) + n)))
    for c in range(2):
        ir = r.normal(size=n) * np.exp(-t * 2.5); f = np.fft.rfft(ir, N); k = np.fft.rfftfreq(N, 1 / sr); f *= 1 / (1 + (k / 3200) ** 2) * (k / 180) ** 2 / (1 + (k / 180) ** 2); w = np.fft.irfft(np.fft.rfft(np.roll(x[:, c], int(.022 * sr)), N) * f, N)[:len(x)]; out[:, c] = w / (np.sqrt(np.mean(w ** 2)) + 1e-9) * np.sqrt(np.mean(x[:, c] ** 2))
    return x + out * wet
def build(name):
    s, intro, length = SONGS[name](); m, w = f'{TMP}/{name}.mid', f'{TMP}/{name}.wav'; s.midi(m, intro, length)
    subprocess.run(['fluidsynth', '-niq', '-F', w, '-r', '44100', '-g', '0.45', '-R', '1', '-C', '0', SF, m], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    with wave.open(w) as f: x = np.frombuffer(f.readframes(f.getnframes()), np.int16).reshape(-1, 2) / 32768
    sr = 44100; spb = 60 / s.bpm * s.bb; I, L = intro * spb, length * spb; x = x[:int((I + 2 * L) * sr)]; 
    base = np.sqrt(np.mean(x ** 2))
    if getattr(s, 'vox', None): y = voxsynth(s, L); y *= base * s.voxgain / np.sqrt(np.mean(y ** 2)); y = np.concatenate([y, y])[:len(x)]; x = x.copy(); x[:len(y)] += y
    if getattr(s, 'pads', None): y = padsynth(s, L); y *= base * 1.15 / np.sqrt(np.mean(y ** 2)); y = np.concatenate([y, y])[:len(x)]; x = x.copy(); x[:len(y)] += y
    x = hall(x, sr, .42 if name not in ('battle', 'boss', 'kept') else .26)
    k = int(.25 * sr); e = np.array([np.mean(q ** 2) for q in np.array_split(x, len(x) // k)]); e = np.convolve(np.pad(e, 8, 'edge'), np.hanning(17) / np.hanning(17).sum(), 'valid')  # slow level-rider: keeps whispers audible on phones
    g = (np.sqrt(e) / np.sqrt(e.max()) + .03) ** -.42; x = x * np.interp(np.arange(len(x)), np.linspace(0, len(x), len(g)), g)[:, None]
    x *= 10 ** (LOUD[name] / 20) / np.sqrt(np.mean(x[int(I * sr):int((I + L) * sr)] ** 2)); x = np.where(np.abs(x) > .7, np.sign(x) * (.7 + .28 * np.tanh((np.abs(x) - .7) / .28)), x)
    p, q, f = round((I + 2) * sr), round((I + 2 + L) * sr), int(.3 * sr); p0, q0 = p, q; w1 = np.sin(np.linspace(0, np.pi / 2, f))[:, None]; x = x.copy(); x[q - f:q] = x[q - f:q] * np.cos(np.linspace(0, np.pi / 2, f))[:, None] ** 2 + x[p - f:p] * w1 ** 2; k = min(len(x) - q, int(.4 * sr)); x[q:q + k] = x[p:p + k]  # melt the end of the loop into its start, and run on past it
    n = int((I + L + 2.4) * sr); y = (np.clip(x[:n], -1, 1) * 32767).astype('<i2')
    with wave.open(w, 'wb') as f: f.setnchannels(2); f.setsampwidth(2); f.setframerate(sr); f.writeframes(y.tobytes())
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w, '-c:a', 'libmp3lame', '-b:a', '112k', f'{OUT}/{name}.mp3'], check=True)
    a = x[int((I + 2) * sr):int((I + 4) * sr)]; b = x[int((I + L + 2) * sr):int((I + L + 4) * sr)]; k = min(len(a), len(b))
    env = [round(20 * np.log10(np.sqrt(np.mean(q ** 2)) + 1e-9)) for q in np.array_split(x[:int((I + L) * sr)], 12)]
    print(f'{name:8} loop {L:5.1f}s peak {np.abs(x).max():.2f} loud curve {env} channels {len(s.ch)}', flush=True); return name, [round(p0 / sr, 6), round(q0 / sr, 6)]
if __name__ == '__main__':
    names = sys.argv[1:] or list(SONGS); print(json.dumps(dict(build(n) for n in names)))
