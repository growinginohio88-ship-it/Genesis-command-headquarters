# Honor of Empires — Build 3.6 (QA & Stability Hotfix)

## Critical Bug Fixes
- **Fixed Field Battle Turn-Abort Crash (`src/sim/systems.js`)**: Resolved a `ReferenceError: attStart is not defined` inside `fieldBattle()` where `attStart`/`defStart` were referenced instead of `attDeployed`/`defDeployed`. All 4 full-campaign automated stress tests (825+ turns across Ancient, Iron, Industrial, and Future eras) now run with **0 aborted turns**.
- **Deduplicated 5 Unit IDs (`src/data/units_expanded.js`)**: Renamed the 5 colliding expanded unit entries (`heavy_quinquereme`, `siege_bomb_ketch`, `tactical_dive_bomber`, `flying_horse_artillery`, `manpads_ad_team`) so all 364 units register uniquely in `UNIT_BY_ID`.

## Asset & Bundle Hygiene
- **Removed 28 Orphaned Legacy Portraits**: Cleaned out unreferenced pre-Build-3.0 portrait files (701.4 KB saved) superseded by the 96 cultural portraits in `portrait_forge.js`.
- **Verified 100% Asset Integrity**: 0 missing images across all 364 units, 334 technologies, 54 buildings, 24 wonders, 8 era banners, and 96 cultural portraits.
