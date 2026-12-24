# Afterburn

An open-world 3D spacecraft racing game that runs in the browser. One seamless planet about 28 km across, with a desert, a frozen reach and a lava basin.
Open `index.html`: no build step, and it works from `file://`. All terrain, ships, textures and sounds are generated in code.

- Three circuit races against seven rivals, at three difficulties
- Four time trials with medals
- 48 salvage cores and nine landmarks to find
- Four ships to buy and three upgrade tracks, saved in the browser

| Action | Keyboard | Gamepad |
|---|---|---|
| Thrust, brake | W, S or up, down | Right, left trigger |
| Turn | A, D or left, right | Left stick |
| Climb, dive | E, Q | Left stick |
| Steer, climb and dive | Hold right mouse button and pull | |
| Boost (overheats if held too long) | Shift | Left bumper or B |
| Slide (release for a kick) | Space | Right bumper |
| Start event | F | Y |
| Map, hangar | M, H | Back opens the map |
| View, reset, pause, mute | C, R, P, N | X resets, Start pauses |

Mouse flight can be turned on in the pause menu. On phones the ship thrusts by itself and the controls are on screen.

## Files

- `core.js`: maths, noise, generated textures, haze, bloom and colour grading
- `ships.js`: ship builder (`Kit`), the four designs, exhaust, trails, particles
- `planet.js`: terrain height `H(x, z)`, regions, courses, sprints, landmarks, streaming terrain, sky
- `audio.js`: synthesised sound
- `game.js`: flight model, rivals, events, economy, camera, HUD, menus
- `three.min.js`: Three.js r160 (MIT)
