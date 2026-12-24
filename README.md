# Midnight Sleigh

A free 3D Christmas game for the browser. Fly Santa's sleigh over a snowy village, drop presents down glowing chimneys, load the toy train, barrel roll through snowballs and melt Old Grumblefrost.

**Play:** https://prakash07dz.github.io/midnight-sleigh/

| | Computer | Phone |
|---|---|---|
| Steer | Mouse or W A S D | Drag |
| Drop present | Click or Space | Tap |
| Barrel roll | Q / E | Spin button |
| Rush | Shift or right-click | Lightning button |
| Pause | Esc | Pause button |

## Run locally

There is no build step, but browsers block modules opened straight from disk, so serve the folder:

    python3 -m http.server 8000

Then open http://localhost:8000.

## Code

- `js/main.js`: loop, input, camera, HUD, scoring
- `js/level.js`: spawning, presents, hazards, train, boss
- `js/world.js`: sky, ground, snowfall, zones, particles
- `js/models.js`: every 3D model, built in code
- `js/meta.js`: star bank, workshop upgrades, goals
- `js/audio.js`: carols and sound effects
- `vendor/three`: Three.js r188 (MIT)

Created by [Prakash Parmar](https://www.linkedin.com/in/prakashparmar1503/).
