# Honor of Empires — Build 4.0.1 (Flow Fixes & 25 FPS Map Efficiency Pass)

## UI & Cinematic Flow Fixes
- **Realm Hub Navigation (`src/ui/game_ui.js`):** Fixed top-level hub clicks (`STATE`, `SOCIETY`, `PROJECTS`, `AGES & WORLD`) writing into `this.tab.realm` instead of `this.tab.realmHub`, which caused non-State hubs to render blank.
- **Recruit Batch Slider Live Validation (`src/ui/game_ui.js`):** Sliding `RECRUIT BATCH SIZE` (`×1–×12`) now re-validates affordability for the full batch count and updates displayed batch gold/resource/manpower costs live on every unit card.
- **Territory Details Tab Cleanup (`src/ui/game_ui.js`):** Removed duplicated roads, fortifications, integration, and action buttons from the `DETAILS` tab so all three territory micro-tabs stay compact and non-redundant.
- **Cinematic Video Layering (`src/ui/game_ui.js`, `src/ui/game.css`):** When a cinematic `.mp4` plays (`era_advance.mp4`, `wonder_built.mp4`, `war_declared.mp4`, `peace_treaty.mp4`, `orbital_strike.mp4`), the video now renders unobstructed at full opacity with the era/wonder art assigned as its `poster` fallback instead of being covered by an 88%-opaque static `<img>`.
- **Map Building Medallion Redraw (`src/ui/map_view.js`):** `getMapBldgImage()` now triggers a map redraw on image `onload` so close-zoom building medallions appear immediately on first zoom.

## 25 FPS Map Rendering Optimizations (`src/ui/map_view.js`)
- **Zero 807-territory scans in the 25 FPS animation loop:** Added `rebuildAnimCaches(vis)` during `draw()` to pre-filter visible road/rail segments (`_animRoadSegs`, max 26) and visible animated nodes (`_animNodes`: oil derricks, radar/AA sweeps, sieges, ruins, factory stacks). Both `drawLivingSkiesAndSeas` and `drawVfx` now iterate only those small cached arrays.
- **Baked static map details:** Moved static mines, quarries, irrigation rows, and O(A^2) frontline clash beams out of the 25 FPS `drawVfx` overlay and into `drawStaticImprovementsAndClashes()` so they bake once into `baseLayer`.
- **Batched Political Borders:** `drawNationBorders()` now groups visible border edges by civilization and strokes all dark outer cartographic contours in a single batched pass, cutting border stroke calls by ~65% during pan and zoom.
