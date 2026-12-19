# CT-B03 — Animation production support, verified technical handoff

Status: **technical integration support complete; production artwork and G1 remain open.** CEO authorized sequential work. This is not a new style approval or a completed art delivery. Based on merged B02. Preserve accepted v0.8.0 Pre-Beta, existing gameplay, save slots, offline mode and control positions.

## Implementation
- `prototype/v0.4/assets/living-frontier/renderer.js` now supports **frames** (aligned horizontal transparent WebP pose strip, 2–32 frames, idle index, period/phase) and **projected-wheel** (square wheel-face source with centered axle, SVG rotates before its enclosing projection). This avoids rotating a pre-foreshortened ellipse. CSS uses compositor transforms; no simulation timer.
- `prepareCatalog` checks real decoded dimensions, rejects strips whose widths cannot split evenly and nonsquare projected wheel sources, and atomically installs scene/rig/portrait replacements only after all local images decode. Low-level registerRig remains for test fixtures. Use prepareCatalog for production. All replacements retain fallback on invalid pack.
- Portrait mapping supports existing keys such as portrait_eli_base, portrait_eli_exhausted, portrait_var_young_man, portrait_child_base. Walker identity now derives from stable portraitKey(p), not a filename; changing artwork doesn't change the character. No player selection changes.
- Motion-off, pause, weather and persistent DOM remain; frame strip idle selection and projected wheel stop are supported. Art-team contact timing, wheel angle, body rig alignment, perspective and harness anchors need real calibration.

## Actual asset contract
For a horizontal strip of 8 frames, each 192×384, supply one transparent 1536×384 still WebP, same foot origin each cell, no border/gutter. Example rig piece:
```js
{id:'walk',src:'assets/living-frontier/walkers/eli_walk.webp',box:[0,0,100,100],order:1,pivot:[50,90],motion:'frames',frames:8,idle:0,period:1.6,phase:0}
```
Box is percentage of actor assembly, not pixels. Each frame is shown in that box, with duration period/frames seconds, and the whole cycle scales with pace. For parked state the idle frame is shown. An artist may provide an existing neutral pose as the idle cell; if it disrupts a walk cycle, use the separate idle/loop enhancement in a follow-up. No interpolation between drawn poses; generate enough poses to look natural. Use a square, alpha wheel face (e.g. 256×256):
```js
{id:'near-rear',src:'assets/living-frontier/wagon/wheel_face.webp',box:[10,48,22,46],order:4,pivot:[50,50],motion:'projected-wheel',period:1.8}
```
The renderer rotates the circular face in its own plane before projecting to the box. True perspective still needs artist alignment. Include far/near wheels, chassis, cover, cargo and separate harness pieces. Example numbers are illustrative, not final approved anchors.

Catalog add optional portraits object mapping stable keys to local paths, e.g. `{portrait_eli_base:'assets/living-frontier/portraits/eli.webp'}`. Keep actual art, master files, metadata, hashes and rights records as defined by CT-B03 and B04/B05. The empty production catalog remains deliberately empty until real art is ready. No fixture portrait or chopped mockup ships as new production art.

## Evidence
Exact code head 603ede0c5006e61f0384bc9274579efc40f2ee46 passed GitHub CI run 50509922699, job 155851715029: engine, 26 mock UI groups, actual Chromium, balance and asset checks. Chromium verified pose strips and projected wheel animation, persistent nodes, reduced motion/pause, decoded dimension rejection and atomic portrait mapping, simulation invariance, original controls and fallback. Android job skipped. Tests use existing assets as deliberately synthetic visual fixtures, not production art. No physical device visual or performance claim.

## Open art delivery
Golden Scene still requires: separate covered wagon and oxen rig, Eli/Rose full-body and matching portraits, separate Big Blue River prairie/terrain/foreground layers, effects and modular UI sample; actual motion proof, rights evidence, frame/ground calibration and CEO review. Subsequent full art library, G1 and Beta gates remain open. No new APK, no public release. Technical completion here removes the renderer's initial frame-atlas and projected-wheel blocker, but does not replace the art production assignment.
