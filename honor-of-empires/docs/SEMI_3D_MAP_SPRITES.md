# Semi-3D map sprites (prototype)

Status: on by default in `lit` mode (fake depth + sun light), chosen by the CEO on 11 Dec 2026. `off` and `depth` remain available.

## How the map draws cities today

- The map is a 2-D canvas (`web/src/ui/map_view.js`). Terrain is painted by a WebGL shader (`terrain_gl.js`) and copied onto it; everything else (cities, towns, improvements, armies) is `drawImage` of small sprites.
- City miniatures are one 1024×768 WebP atlas (`assets/map_sprites/hoe-city-culture-atlas.webp`): 8 eras × 6 peoples, 128 px cells, already painted in a three-quarter view with their own baked light. `city_visuals.js` cuts each cell once into a cached canvas.
- On screen a city is 17–44 CSS px wide and is drawn from zoom 3.2. Under it the map drew a flat dark ellipse as its shadow.
- The terrain relief is lit by one sun from the north-west: `L = normalize(-0.62, -0.62, 0.48)` in `terrain_gl.js`.

## What the prototype adds (`web/src/ui/sprite_depth.js`)

Both modes are baked **once per sprite** into a cached canvas, keyed by mode and sun. A frame still costs one `drawImage` for the shadow (replacing the ellipse fill) and one for the city.

| Mode | What it does |
|---|---|
| `off` | Current look. |
| `depth` (option 1, fake depth) | Darker base and lighter roofs, contact shade where the model meets the ground, a warm rim on edges facing the sun and a darker rim on edges facing away, and a soft cast shadow thrown south-east onto the map from the same sun as the terrain. |
| `lit` (options 1 + 2) | `depth` plus normal-map lighting. A height field (soft dome from the silhouette plus painted detail) and a normal map are derived from each sprite and lit by the shared sun. Hand-made or rendered normal maps can replace the derived ones through the same path. |

The sun can be moved (`setCitySun(azimuth, elevation)`) for time of day or seasons; caches re-key automatically.

Switch: `setCityDepthMode('off' | 'depth' | 'lit')` in `city_visuals.js`.

## All map sprites

The same treatment covers every object sprite on the map, through `drawDepthSprite()`: satellite towns, improvements, resource nodes, natural landmarks, armies and supply trains, fleets, bridges and battles get shading and a cast shadow. Aircraft get shading only, because they are in the air. Armies and fleets keep their coloured diplomatic ring, and the cast shadow replaces their flat dark ellipse. Status badges, army emblems, town focus badges and fire/construction overlays stay flat on purpose, because they are icons.

Caches hang off each source sprite (WeakMap), so nation-branded army and ship sprites never collide. Baking is spread across frames with a 6 ms budget per frame. Past the budget a sprite is drawn plain for one frame and finished on the next.

![Armies, ships, improvements and towns (before, after)](evidence/semi-3d/all-sprites-closeups.jpg)
![Map ships (before, after)](evidence/semi-3d/ship-closeups.jpg)

## Cost

- Per frame: unchanged. City layer 0.4–0.7 ms in every mode at 40–60 visible cities (headless Chrome, 915×412 @2x, median of 15 draws); whole-frame time unchanged within noise.
- One-time bake per sprite (desktop Node): depth 0.5 ms, cast shadow 1.0 ms, lit 3.3 ms. On a mid-range phone expect roughly 3–5× that, about 5–15 ms per era/people variant the first time it appears. Only variants on screen are baked. If that shows as a hitch, bake during idle time after load, or ship the baked sprites in the atlas.
- Memory: one extra 128×128 canvas per variant shown, plus one shadow canvas (~180×150).

## Evidence

`tests/map/city_depth_screens_browser.mjs <out> off,depth,lit` photographs the same seeded medieval world in each mode (`MAPMODE=terrain` for the terrain view, `SCENES=` to choose views) and records draw timings. Screenshots: project files `honor-of-empires/semi-3d-sprites/`.

Tests: `tests/map/sprite_depth.test.mjs` (modes, roof/base and rim shading, normal directions, shadow direction following the sun).

## Option 3: pre-rendered 3D city tiers (not built)

Low-poly 3D models rendered to sprites at the map's camera angle. The game still draws flat images, so phone performance stays the same.

What it would take:

1. **Models.** Modular kits rather than one model per city: per people × era, a set of walls, houses, a landmark (temple, keep, cathedral, factory, tower) and ground base. A Blender script assembles tiers from the kit (for example tier 1 = 3 houses and a fence, tier 3 = walled core and landmark, tier 5 = dense core, outer district and two landmarks). With 6 peoples × 8 eras that is 48 kits. The 8 newer cultures can follow later.
2. **Render pipeline** (Blender headless, a few days): orthographic camera matching the current three-quarter tilt, sun set to the terrain's north-west light, and one pass each for colour, normals, alpha and a shadow catcher. Output 128 px (and 256 px for high-density phones) into the same atlas layout `city_visuals.js` already reads.
3. **Integration** (1–2 days): load the colour atlas as today; feed the rendered normal atlas into `sprite_depth.js` instead of the derived normals, and use the rendered shadow pass instead of the computed one. Level → tier mapping in `citySprite()`.
4. **Style.** The current cities are painted. To keep them matching, use hand-painted textures or a painterly shader in Blender, or re-paint over the renders. This is the main art risk.
5. **Size.** 48 kits × 3 tiers = 144 sprites ≈ 1–2 MB WebP for colour and about the same for normals (the app is about 82 MB).

Rough effort (a guess, not measured): 3–5 weeks for one 3D artist for the kits (less with AI-assisted modelling plus cleanup), plus about a week of pipeline and integration. The same kits can also produce the 15 satellite-town sprites, siege and ruin variants and construction frames.

## Before / after

![France, terrain view](evidence/semi-3d/compare-france-terrain.jpg)
![Italy, terrain view](evidence/semi-3d/compare-italy-terrain.jpg)
![France, political view](evidence/semi-3d/compare-france-political.jpg)
![Sprites at 3× (before, depth, depth + sun light)](evidence/semi-3d/sprite-closeups.jpg)
