# CT-B02 implementation — renderer upgrade (technical candidate)

## Status and boundary
CEO approved B01 visual direction; no repeat concept approval. CT-B02 upgrades the existing graphics renderer, not the game engine. This branch changes no engine.js, adapter.js, route, saves, UI positions, native packaging or audio. The old Pre-Beta is preserved. The new production art is NOT delivered by this package; existing illustrations and animated WebPs remain fallback. No claim of visual/device approval or completed Beta.

## Runtime architecture
`prototype/v0.4/assets/living-frontier/renderer.js` is a local module loaded from index.html. Existing APK workflow already copies the assets directory, including the module and `catalog.js`, so no workflow change is needed. It owns the world and rig catalog and reconciles travel markup into existing DOM nodes, avoiding disconnecting stable wagon/team/scene nodes across same-scene updates. Simulation, day progression, event resolution and persistence remain in the existing engine/adapter. Existing HUD and controls remain live; stable IDs for traveler buttons preserve their identity. The old scene stays behind optional back planes as decode fallback. Foreground overlays use pointer-events:none, below top labels, arrow, settings, gauge and dock. CSS motion is separate from game time. Reduced-motion / pause remove movement; rain tints actors, world layers and walkers.

## Production asset contract for B03/B04
Coordinates are percentages of the full scene viewport for world planes, or of the existing actor bounding box for rig parts. Match the B01 elevated rear/side camera, path direction, vanishing point, light, and ground contacts. Design for 16:9 and 844×390 with safe margins; avoid stretched anatomy. Scene ID is the existing route ID. The example below illustrates keys only, not delivered files.

```js
const pack = {
 scenes: {bigblue: [
  {id:'sky',src:'assets/living-frontier/bigblue/sky.webp',box:[0,0,100,100],order:0,zone:'back',mode:'static'},
  {id:'horizon',src:'assets/living-frontier/bigblue/horizon.webp',box:[-4,0,108,60],order:1,zone:'back',mode:'drift',period:45,drift:-2},
  {id:'trail',src:'assets/living-frontier/bigblue/trail.webp',box:[0,60,100,20],order:3,zone:'back',mode:'tile',period:8,tile:100},
  {id:'grass',src:'assets/living-frontier/bigblue/grass.webp',box:[0,80,100,20],order:0,zone:'front',mode:'tile',period:4,tile:50}
 ]},
 rigs: {wagon_standard:[
  {id:'far-wheel',src:'assets/living-frontier/wagon/far_wheel.webp',box:[20,52,18,35],order:0,pivot:[50,50],motion:'wheel',period:1.8},
  {id:'body',src:'assets/living-frontier/wagon/body.webp',box:[0,0,100,90],order:1,pivot:[50,90],motion:'static'},
  {id:'near-wheel',src:'assets/living-frontier/wagon/near_wheel.webp',box:[15,53,20,42],order:2,pivot:[50,50],motion:'wheel',period:1.8}
 ]}
};
LivingFrontier.prepareCatalog(pack).then(()=>render()).catch(err=>console.warn('Using existing art:',err));
```

- Scene fields: id unique within scene, src local WebP (assets/frontier or assets/living-frontier), box [left,top,width,height] percent; zone back/front, order 0–99 within zone; mode static, drift (requires overscan), tile (requires seamlessly repeated horizontal edges), optional period seconds, drift percent, tile percent width. Tile strip wraps by exactly one tile width; do not use a nonseamless photo for a tile. Production art should include transparent vegetation occluders, terrain and sky; no baked HUD/text/actors.
- Rig fields: id unique within rig, local src, box, order, pivot [x,y] percent within the piece, motion static/wheel/sway/gait, optional period seconds and phase offset seconds. Wheel axis must be actual axle; gait phase is a simple rotation proof, not a final foot-placement model. B03 should extend the rig for properly articulated or frame-based gait if needed. Actual movement phase/scale calibration requires real art.
- Rig IDs match current wagon variant basename: wagon_standard, wagon_reinforced, wagon_condition_moderate, wagon_condition_poor, wagon_condition_critical; team_oxen and team_mules. Walker rigs use walker_ + stable portrait key (e.g. walker_eli, walker_rose, walker_var_young_man). Only active living party members currently receive walker rigs, up to eight; family children/group walkers need deliberate B03 design and validation. Do not use portraits as full-body art. Prototype walker anchor positions are provisional; tune to actual trail/ground perspective after assets delivered. No arbitrary additional identified characters.
- `prepareCatalog` validates all entries and decodes local files before atomically registering, so a failed art pack leaves old registration/fallback intact. `registerScene` and `registerRig` are lower-level validated calls used by tests. Production catalog starts empty until real art is delivered. File paths must be lowercase and no traversal or external URL. B03/B04 supply manifests with sizes/rights/anchors; B08 enforces final package cap.
- Separate layer/part size budgets are in master register. Existing legacy art must be retired only once all referenced variants are replaced. New source masters outside APK.

## Test evidence and remaining work
25 mock UI groups passed in isolated source execution (24 existing + CT-B02 catalog contract). New real Chromium test asserts 100 synchronous travel updates preserve scene, wagon/team/wheel, dock, controls focus and open details, no node growth and unchanged game state; exercises independent layer tile transform, wheel pivot animation, depth, pointer-safe foreground, reduced motion, pause, decode and fallback using existing art as synthetic test fixtures only. Exact code head b688d8f0da237776aad71e446db58a5806e7a175 passed source CI run 50459149972 (job 155694464702; engine, UI with real Chromium, balance and asset steps all successful; Android job skipped). Subsequent changes are documentation only. Additional viewport/device and performance profiling, real G1 scene with authentic layered artwork, final typography, gait/ground calibration, audio and CEO approval are not yet done. Keep source candidate labeled Pre-Beta.
