# Animated aircraft over fronts

Each front sector with air cover (`front.airCoverage` in `sim/systems.js`) now shows the owner's own painted aircraft flying over it on the map's effects layer (`web/src/ui/air_patrols.js`):

- **Patrols:** 1–3 planes depending on air power (1 below 6, 2 from 6, 3 from 14). They fly a racetrack over the sector, bank into turns, point their noses where they are going, and cast a shadow on the map from the terrain's north-west sun. Jets and spacecraft leave a short trail.
- **Close air support:** the lead plane breaks off every 6.5 s into a diving pass. At the bottom it strikes once, using the existing impact effect.
- **Contested skies:** where the player and an enemy both fly over the same sector, tracer bursts cross between the nearest planes of each side.
- **Who is shown:** the player's fronts (still with their AIR / AIR+ / CAS tags), and enemy fronts facing the player wherever the player can see the sector.
- **Planes by era and people:** prop fighters before the modern era, jets in the modern era, and spacecraft in the future era. Each of the 14 peoples/cultures has its own plane. The six older art cultures fly the plane of the people whose look they share.

## Art

`tools/build_flight_sprites.py` cuts flying copies of the existing map aircraft art (`assets/map_sprites/cultures/*`): it removes plinths, snow and painted ground shadows, turns every nose to the right and writes 42 small WebP files (about 380 KB) to `assets/map_sprites/flight/`. The eight newer cultures' planes still carry a faint painted shadow and landing gear. A dedicated set of flying sprites (nose right, gear up, no ground) would look cleaner, and it can drop into the same folder.

## Cost

- At most 12 planes on screen, chosen nearest the middle of the screen and the player's own sectors first.
- Drawn only on the effects canvas, which redraws at about 30 fps. The map itself is not redrawn.
- Off when Map Effects is Minimal, with reduced motion, and at strategic zoom. The map then shows the old quick silhouette pass, or nothing.
- Positions are pure functions of time, so nothing accumulates.

## Evidence

`node tests/map/air_patrols_film_browser.mjs <out> [industrial|modern|future]` films the real game with a demonstration front.

![Industrial era, close air support](evidence/air/air-cover-industrial.gif)
![Modern era](evidence/air/air-cover-modern.jpg)
