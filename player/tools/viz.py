"""viz.py - reads every song in ../music and writes ../viz/<song>.json: 14 bands, 10 frames a second, one character each."""
import subprocess, os, sys, json; import numpy as np
H = os.path.dirname(os.path.abspath(__file__)); E = np.geomspace(45, 9000, 15); names = sys.argv[1:] or sorted(f[:-4] for f in os.listdir(H + '/../music')); dur = {}
for k in names:
    x = np.frombuffer(subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f'{H}/../music/{k}.mp3', '-f', 's16le', '-ac', '1', '-ar', '22050', '-'], capture_output=True).stdout, np.int16) / 32768
    n = len(x) // 2205; S = np.abs(np.fft.rfft(np.stack([np.pad(x[i * 2205:i * 2205 + 4096], (0, max(0, 4096 - len(x[i * 2205:i * 2205 + 4096])))) for i in range(n)]) * np.hanning(4096))) ** 2; f = np.fft.rfftfreq(4096, 1 / 22050)
    B = np.stack([S[:, (f >= a) & (f < b) | (np.abs(f - (a * b) ** .5) < 3)].sum(1) for a, b in zip(E, E[1:])], 1); D = 10 * np.log10(B + 1e-6); D -= np.percentile(D, 97, 0) * .6 + np.percentile(D, 97) * .4; V = np.clip((D + 34) / 34, 0, 1)
    json.dump(''.join(chr(48 + int(v * 60)) for v in V.ravel()), open(f'{H}/../viz/{k}.json', 'w')); dur[k] = round(len(x) / 22050, 1)
print(json.dumps(dur))
