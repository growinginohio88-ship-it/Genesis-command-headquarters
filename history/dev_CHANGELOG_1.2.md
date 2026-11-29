# Honor of Empires — Build 1.2 (Commercial Polish Release) Changelog

## 1. Illustrated Museum-Grade Oil-Painting Art Plates
- Replaced geometric placeholder art across **17 high-visibility visual plates** with cohesive, style-locked classical oil paintings (dark slate & burnished gold, zero text):
  - **Title Key Art**: `src/assets/keyart/citadel.webp`
  - **All 4 Era Banners**: `ancient_bronze.webp`, `medieval_renaissance.webp`, `industrial_ww2.webp`, `future_space.webp`
  - **Flagship World Wonders**: `great_pyramid.webp`, `colossus.webp`, `hanging_gardens.webp`, `lighthouse_alexandria.webp`, `house_of_wisdom.webp`, `orbital_ring_anchor.webp`
  - **Flagship Unit Cards & Portrait**: `hoplite.webp`, `knight.webp`, `line_infantry.webp`, `tank.webp`, `exo_trooper.webp`, `admiral.webp`

## 2. Audio Bundle Optimization (~32 MB Saved)
- Re-encoded `src/audio/` and `src/audio/music/` tracks to 64 kbps stereo MP3 via `ffmpeg`, reducing audio footprint from **99 MB down to 67 MB** while keeping every peace/war era track intact.

## 3. Naval Fleet Harbor Refit & Hearts of Iron III Encirclement Supply
- **HoI3-Style Encirclement (`src/sim/military_xp.js`, `src/sim/effects.js`, `src/ui/game_ui.js`)**: Land armies cut off in hostile territory with no adjacent friendly/allied supply line or coastal fleet support suffer an **Encircled (−25% combat)** penalty, cannot reinforce from Manpower, and display a crimson `ENCIRCLED (−25% COMBAT)` alert on the Army panel.
- **Naval Fleet Harbor Repair**: Damaged fleets stationed in a friendly city with a Harbor now repair/reinforce alongside land armies while retaining their experience chevrons.

## 4. Expanded Culture-Aware Events (44 Total) & Modern Civic Buildings
- **44 Dynamic Historical Events (`src/data/events.js`, `src/sim/events.js`)**: Added 24 new events including culture-group-aware scenarios (Mediterranean, Steppe, East Asian, Nordic, Desert, Mesoamerican) plus expanded Ancient through Future crises.
- **3 New Modern Civic Buildings (`src/data/rules.js`)**: Added `National Power Grid` (+2.5 gold/yr, +25% build speed), `Stock Exchange` (+30% gold, +1 trade route), and `Global Media Network` (+1.2 influence/yr, +8 stability), bringing total buildings to 54.

## 5. Flagship Historical Scenario Demographic & Treasury Scaling
- Added `src/data/historical_scenarios.js` and wired regional population and treasury scaling into `src/sim/world.js` for major historical powers in **1450 Renaissance**, **1760 Industrial**, and **1945 Modern** starts.
