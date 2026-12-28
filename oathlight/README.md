# Oathlight

A turn-based pixel RPG in the spirit of the 1987 classics, with the grind taken out, played on a folding two-screen handheld.
Plain HTML/CSS/JS: no build step, no libraries, no image files. Open `index.html` to play.

**Controls:** arrows/WASD move, `Z` confirm/talk, `X` back, `C` menu (or skip a story scene), `V` battle speed, hold `Z` in a fight to speed it up.
Touch and mouse work too: menus live on the lower screen.

| File | What is in it |
|---|---|
| `js/data.js` | Classes, skills, items, gear, enemies, maps, rooms, dialogue. **Start here to rebalance or add content.** |
| `js/story.js` | Prologue, letters, party banter, boss scenes, ending |
| `js/art.js` | Font, hero and townsfolk sprites, tiles |
| `js/cel.js` | The flat-shaded shape renderer behind monsters, portraits and scenery |
| `js/monsters.js` | Monsters and their poses |
| `js/faces.js` | Talking portraits |
| `js/scenes.js` | Battle backdrops and story pictures |
| `js/decor.js` | Houses, furniture, trees, ground and room painting |
| `js/audio.js` | Music player and sound effects |
| `js/engine.js` | Clock, tweens, input, windows, dialogue, particles |
| `js/battle.js` | Battle rules, enemy AI, battle animation, camera |
| `js/field.js` | Walking, shops, menus, title, main loop |
| `music/`, `tools/compose.py` | The original score (22 tracks, all playable from Music room on the title screen), and the script that composes and renders it |

Chapter 1: a town with six interiors, an overworld, two tower floors, one boss, one optional ogre guarding a chest.
Saves live in the browser (`localStorage`).
