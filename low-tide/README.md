# Low Tide

An original survival horror game for the computer. You are the night keeper of Marrow Bay Aquarium, with one
door, nine cameras, a floor that floods, and four animatronics that will not stop performing.
**Open `index.html`** to play. It works from `file://`, with no build step.

## Controls

| Key | Does |
|---|---|
| Mouse | Look around the office |
| Space | Raise or lower the camera monitor |
| 1 to 9, or the map | Switch camera |
| A | Drop or lift the door |
| F | Office lamp, or the strobe while the cameras are up |
| E (hold) | Steam through the ceiling pipe |
| Esc | Pause |

Water is the only resource. Watching cameras or shutting the door slows the pumps and the water rises.

## The performers

| Who | Comes from | Stop them by |
|---|---|---|
| Pinch | Stage, lobby, deep walk, west passage | Shutting the door |
| Old Fathom | Dry dock, pump room, west passage | Strobing him on camera |
| Dottie | Stage, lobby, touch pool, your window | Turning the lamp off |
| Maestro Inkwell | Stage, choir room, pump room, ceiling pipe | Holding the steam |

## Files

- `blender/marrow_bay_map.blend` is the whole building with its nine cameras. `pinch`, `dottie`, `fathom` and
  `inkwell` `.blend` are the rigs, each with `idle`, `walk`, `lean` and `scare` actions.
- `blender/*.py` generate those files with Blender's `bpy` module (`pip install bpy pillow opencv-python-headless`).
- `assets/` holds the exports the game loads. After changing a model, export it and run `blender/pack.py`.
- `js/world.js` draws, `js/game.js` holds the rules (`NIGHTS`, `PACE` and `ROUTES` set the difficulty), `js/audio.js` makes every sound.

Fonts: Big Shoulders Stencil and Barlow (SIL Open Font License). Rendering: three.js (MIT, see `vendor/`).
