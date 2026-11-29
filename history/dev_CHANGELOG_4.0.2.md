# Honor of Empires — Build 4.0.2 (Slider UX, Cross-Browser Zoom Rail & Zero-Scan 25 FPS Loop)

## UX & Edge-Case Fixes
- **Smooth Recruit Batch Slider (`src/ui/game_ui.js`):** Extracted `vRecruitCardsHtml()` into `#rec-cards` so dragging `#rec-qty-sl` updates batch costs and affordability live without unmounting the slider or breaking touch/pointer capture.
- **Smooth Split Army Modal & Persistent Name (`src/ui/game_ui.js`):** Refactored `openSplitArmyModal()` to keep `#split-ratio-sl` and `#split-name` mounted while updating rows, headers, Junior Officer buttons, and confirm state — dragging the ratio slider stays smooth and typed detachment names are never wiped.
- **Cross-Browser Vertical Zoom Rail (`src/ui/game.css`, `src/ui/map_view.js`):** Replaced deprecated `writing-mode: bt-lr; -webkit-appearance: slider-vertical;` with standard `writing-mode: vertical-lr; direction: rtl;` for Android WebView, Chrome, Safari, and Firefox; synced `onZoomChange` across `fitTo()`, `flyTo()`, and `animateTo()`.
- **Order & Garrison Guards (`src/sim/orders.js`, `src/ui/game_ui.js`):** Added duplicate `split_army` protection per parent army per turn, and gated the `⚑ RAISE ARMY` quick button and Garrison Keep slider in `vTerritory()` on having marchable (non-militia, non-naval) garrison troops.

## Zero-Scan 25 FPS Animation Loop (`src/ui/map_view.js`)
- Expanded `rebuildAnimCaches(vis)` to pre-cache visible fleets (`_animFleets`), active sea trade routes (`_animTradeRoutes`), and visible air-patrol cities (`_animAirCities`) alongside road segments and city VFX nodes. Both `drawLivingSkiesAndSeas` and `drawVfx` now perform **zero** `Object.values` / `Object.entries` / `GEO.list` world scans per 25 FPS animation frame.
