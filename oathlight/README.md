# Oathlight

A turn-based pixel RPG in the spirit of the 1987 classics, with the grind taken out. Plain HTML/CSS/JS:
no build step, no libraries, no image or sound files. Open `index.html` to play.

**Controls:** arrows/WASD move, `Z` confirm/talk, `X` back/menu, hold `Z` in a fight to speed it up. Touch and mouse work too.

| File | What is in it |
|---|---|
| `js/data.js` | Classes, skills, items, gear, enemies, maps, dialogue. **Start here to rebalance or add content.** |
| `js/art.js` | Font, sprites, monsters, tiles and backdrops, all drawn in code |
| `js/audio.js` | Songs and sound effects (WebAudio) |
| `js/engine.js` | Clock, tweens, input, menus, screen shake, particles |
| `js/battle.js` | Battle rules, enemy AI, battle animation |
| `js/field.js` | Walking, shops, menus, boss scene, title, main loop |

Chapter 1: town, overworld, two tower floors, one boss, one optional ogre guarding a chest.
Saves live in the browser (`localStorage`).
