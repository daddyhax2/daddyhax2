# Afterburn

A 3D pod racing game that runs in the browser: two giant turbines tow your cockpit through canyons at 800 km/h.
Open `index.html`: no build step, and it works from `file://`. All models, textures and sounds are generated in code.

| Action | Keyboard | Gamepad |
|---|---|---|
| Fly | Arrows or WASD | Stick, right / left trigger |
| Slide (release for a turbo) | Space | Right bumper or X |
| Boost (overheats if held too long) | Shift | Left bumper or B |
| Camera, reset, pause, mute | C, R, P, M | Start pauses |

On phones the pod flies forward by itself and the other controls are on screen.

## Files

- `world.js`: the planets (`MAPS`: layout, canyon walls, caves, jumps, pillars, colours) and how they are built
- `pods.js`: pod stats and shapes (`PODS`, `RIVALS`), pod model and animation, particles
- `audio.js`: synthesised sound
- `game.js`: flight model, rivals, race flow, camera, HUD, menus
- `three.min.js`: Three.js r160 (MIT)
