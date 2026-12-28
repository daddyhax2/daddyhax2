# Mothlight player

A pocket music player in a web page: 47 original songs, cover flow, mixes, search by mood or lyric, liked songs, playlists, up next, synced lyrics, sleep timer. Open `index.html` through any web server.

Add a song: put `music/<id>.mp3` in place, run `python3 tools/viz.py <id>`, add a line to `library.js`, and give it a cover (`art/<id>.png`, or a drawing in `covers.js`).

| File | What it does |
|---|---|
| `tools/studio.py` | Writes the seven songs made for the player |
| `tools/stacks.py` | Writes the wordless stacked-voice album, Still Lit (`check` lists harsh half steps) |
| `tools/soul.py` | Writes The Band Comes Back: the same singers with a soul group (`check` as above) |
| `tools/therapy.py` | Writes Group Therapy: six slow jams with words (`check` also counts syllables; `lyrics` prints the timings) |
| `tools/singer.py` | Turns lyrics and a melody into a sung voice |
| `tools/export_game.py` | Gives the looping Oathlight tracks an ending |
| `tools/viz.py` | Precomputes the visualizer |

Voice: Piper `en_US-joe-medium` (CC0), from the npm package `vowel-lab-voices-float`. Sampled instruments: MuseScore General soundfont. The voice model is not stored here.
