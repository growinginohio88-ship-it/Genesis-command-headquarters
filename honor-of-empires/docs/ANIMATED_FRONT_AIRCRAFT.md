# Animated aircraft over fronts

Each front sector with air cover (`front.airCoverage` in `sim/systems.js`) now shows the owner's own painted aircraft flying over it on the map's effects layer (`web/src/ui/air_patrols.js`):

- **Sorties, not circling:** a flight of 1–3 planes in echelon, depending on air power (1 below 6, 2 from 6, 3 from 14), comes in from beyond the sector. It crosses on a long, gently curving track and leaves. After a pause of a few seconds the next flight comes through on a different line, often from the other side. Each pass comes in high, rides a long swell of gentle dives and climbs, and climbs away at the end. The nose pitches with the flight path, and planes look slightly larger when higher. They lean into the curve, cast a shadow on the map from the terrain's north-west sun, and fade in and out at the ends of the track. Props take about 14 s to cross and jets about 10 s, and the effects layer redraws at 60 fps while aircraft are flying. Jets and spacecraft draw a thin vapour trail.
- **Close air support:** the lead plane's pass becomes a shallow dive onto the sector, with one strike at the bottom and a climb away.
- **Contested skies:** where the player and an enemy both fly over the same sector, short tracer bursts fire forward at the nearest enemy plane in range.
- **Who is shown:** the player's fronts (still with their AIR / AIR+ / CAS tags), and enemy fronts facing the player wherever the player can see the sector.
- **Planes by era and people:** prop fighters before the modern era, jets in the modern era, and spacecraft in the future era. Each of the 14 peoples/cultures has its own plane. The six older art cultures fly the plane of the people whose look they share.

## Art

`tools/build_flight_sprites.py` cuts flying copies of the existing map aircraft art (`assets/map_sprites/cultures/*`): it removes plinths, snow and painted ground shadows, turns every nose to the right and writes 42 small WebP files (about 380 KB) to `assets/map_sprites/flight/`. The eight newer cultures' planes still carry a faint painted shadow and landing gear. A dedicated set of flying sprites (nose right, gear up, no ground) would look cleaner, and it can drop into the same folder.

## Cost

- At most 12 planes on screen, chosen nearest the middle of the screen and the player's own sectors first.
- Drawn only on the effects canvas, which redraws at about 60 fps while aircraft are flying. The map itself is not redrawn.
- Off when Map Effects is Minimal, with reduced motion, and at strategic zoom. The map then shows the old quick silhouette pass, or nothing.
- Positions are pure functions of time, so nothing accumulates.

## Evidence

`node tests/map/air_patrols_film_browser.mjs <out> [industrial|modern|future]` films the real game with a demonstration front.

![Industrial era, close air support](evidence/air/sorties-industrial.gif)
![Modern era](evidence/air/air-cover-modern.jpg)
