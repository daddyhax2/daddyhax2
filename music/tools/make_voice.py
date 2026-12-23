"""Builds the singer data in ../voice from open sources. Only needed to regenerate it.

  apt install flite ; pip install numpy pyworld "setuptools<80" ; npm pack cmu-pronouncing-dictionary && tar xf *.tgz
  python make_voice.py path/to/package/index.js

Voices: CMU ARCTIC slt and rms, spoken by CMU Flite (free licence, Carnegie Mellon University).
Every pair of sounds (a -> b) is spoken once, then stored as smoothed spectra, so the
browser can sing it back at any pitch, speed or size. Dictionary: CMUdict (BSD style licence)."""
import base64, json, re, subprocess, sys, tempfile, os
from concurrent.futures import ProcessPoolExecutor
import numpy as np, pyworld as pw, wave

PH = 'aa ae ah ao aw ax ay eh er ey ih iy ow oy uh uw b ch d dh f g hh jh k l m n ng p r s t th v w y z zh sh pau'.split()
VOW = set(PH[:16]); VOICED = VOW | set('l m n ng r w y'.split())
CUT = {'ay': .35, 'ey': .4, 'oy': .35, 'aw': .35, 'ow': .4}   # sung diphthongs hold their first half
BANDS, STEP = 46, .75                                         # mel bands, dB per unit
mel = lambda f: 1127 * np.log(1 + f / 700)
EDGE = 700 * (np.exp(np.linspace(0, mel(8000), BANDS) / 1127) - 1)

def pair(job):
    voice, a, b = job
    L = [] if a == 'pau' else (['pau', 't', 'ax'] if a not in VOW else ['pau', 't'])
    R = [] if b == 'pau' else (['ax', 't', 'pau'] if b not in VOW else ['t', 'pau'])
    seq = L + [a, b] + R; i = len(L)
    f = tempfile.mktemp('.wav')
    o = subprocess.run(['flite', '-voice', voice, '-psdur', '-p', ' '.join(seq), f], capture_output=True, text=True).stdout
    ends = [float(x.split(':')[1]) for x in o.split()]
    w = wave.open(f); x = np.frombuffer(w.readframes(w.getnframes()), np.int16) / 32768.; w.close(); os.unlink(f)
    f0, t = pw.harvest(x, 16000, f0_floor=70, f0_ceil=320, frame_period=5)
    s = [0.] + ends; mid = lambda k: s[k] + (s[k + 1] - s[k]) * CUT.get(seq[k], .5)
    p0, p1, p2 = mid(i), s[i + 1], mid(i + 1)
    if a == 'pau': p0 = max(p0, p1 - .03)
    if b == 'pau': p2 = min(p2, p1 + .06)
    k0, k1, k2 = [int(round(v * 200)) for v in (p0, p1, p2)]; k1 = max(k1, k0 + 1); k2 = max(k2, k1 + 1)
    k2 = min(k2, len(f0)); k1 = min(k1, k2 - 1); k0 = min(k0, k1 - 1)
    med = np.median(f0[f0 > 0]) if (f0 > 0).any() else 150.
    ph = [a] * (k1 - k0) + [b] * (k2 - k1); g = f0.copy()
    for j, q in enumerate(ph):
        if q in VOICED and g[k0 + j] == 0: g[k0 + j] = med
    sp = pw.cheaptrick(x, g, t, 16000); ap = pw.d4c(x, g, t, 16000); fr = np.linspace(0, 8000, sp.shape[1]); out = []
    for k in range(k0, k2):
        e = 10 * np.log10(np.interp(EDGE, fr, sp[k]) + 1e-12)
        A = [np.sqrt(np.mean(ap[k][(fr >= lo) & (fr < hi)] ** 2)) for lo, hi in ((0, 1000), (1000, 3000), (3000, 6000), (6000, 8001))]
        if g[k] == 0: A = [1] * 4
        elif ph[k - k0] in VOICED: A = np.minimum(A, [.06, .15, .35, .5])
        out.append(np.concatenate([np.clip(np.round(e / STEP), -127, 127), np.round(np.array(A) * 127)]).astype(np.int8))
    return k1 - k0, k2 - k1, np.array(out)

def bank(voice, name):
    jobs = [(voice, a, b) for a in PH for b in PH if not a == b == 'pau']
    with ProcessPoolExecutor(4) as ex: res = list(ex.map(pair, jobs, chunksize=16))
    res.append((1, 1, np.full((2, BANDS + 4), -127, np.int8)))
    head = np.array([[r[0], r[1]] for r in res], np.uint8).tobytes(); data = head + np.concatenate([r[2] for r in res]).tobytes()
    open(f'../voice/{name}.js', 'w').write(f'/* {name}: made by tools/make_voice.py from the CMU ARCTIC {voice} voice, (c) Carnegie Mellon University, free licence */\n(self.VOICE_DATA ||= {{}}).{name} = "{base64.b64encode(data).decode()}";\n'); print(name, len(data))

def words(src):
    code = dict(zip(PH, "abcdefghijklmnop0123456789!#$%&()*+,-:;/")); out = []
    for w, p in re.findall(r'^  "?([a-z\']+)"?: "([A-Z0-9 ]+)"', open(src).read(), re.M):
        if len(w) > 15 or w.endswith("'s") or w.startswith("'") and len(w) > 6: continue
        s = ''
        for q in p.split():
            n = q[:2] if q[-1].isdigit() else q; n = 'ax' if q == 'AH0' else n.lower(); c = code[n]; s += c.upper() if q[-1] == '1' else c
        out.append(w + ' ' + s)
    open('../voice/words.js', 'w').write('/* CMUdict pronunciations, (c) Carnegie Mellon University, packed one letter per sound by tools/make_voice.py */\nself.VOICE_WORDS = `' + '\n'.join(out) + '`;\n'); print('words', len(out))

if __name__ == '__main__':
    os.chdir(os.path.dirname(os.path.abspath(__file__))); words(sys.argv[1]); bank('slt', 'ada'); bank('rms', 'rex')
