# Redline Cove

A 3D arcade racing game that runs in the browser. Open `index.html`: no build step, and it works from `file://`.
All models, textures and sounds are generated in code.

| Action | Keyboard | Gamepad |
|---|---|---|
| Drive | Arrows or WASD | Stick, right / left trigger |
| Drift (release for a turbo) | Space | Right bumper or X |
| Nitro | Shift | Left bumper or B |
| Camera, reset, pause, mute | C, R, P, M | Start pauses |

On phones the car accelerates by itself and the other controls are on screen.

## Files

- `world.js`: track layout (`LAYOUT` is the list of control points), terrain, sea, sky, scenery
- `cars.js`: car stats (`CARS`), rivals, car model, particles, skid marks
- `audio.js`: synthesised sound
- `game.js`: driving model, rivals, race flow, camera, HUD, menus
- `three.min.js`: Three.js r160 (MIT)
