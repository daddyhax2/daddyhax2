"""export_game.py - turns the looping game tracks into songs that end (fade over the last bars).
Needs the full-quality .wav files compose.py leaves in $GAMEWAV (default /tmp)."""
import subprocess, os, sys, wave
D = os.environ.get('GAMEWAV', '/tmp'); O = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../music')
for k in sys.argv[1:]:
    with wave.open(f'{D}/{k}.wav') as w: n = w.getnframes() / w.getframerate()
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{D}/{k}.wav', '-af', f'afade=t=out:st={n-5}:d=4.9:curve=qsin', '-c:a', 'libmp3lame', '-b:a', '112k', f'{O}/{k}.mp3'], check=True)
