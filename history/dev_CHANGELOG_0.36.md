# Honor of Empires Core Build 0.36 — Era Depth, Modern/Future Warfare & Full UI Polish

## Era Units
- Added 4 new era-distinct units (`scouts` in Ancient, `longship` in Medieval, `caravel` in Renaissance, and `loitering_drones` in Modern) complementing the existing 72-unit roster (76 unique units total, zero duplicates).

## Modern & Future Warfare Chaos
- Added 1-tap **Cyber Strike** (`computers`), **Proxy Arms Transfer** (`mass_media`), and **Kinetic Orbital Strike** (`orbital_mechanics` + Low Orbit Station) operations integrated with the Doomsday Clock and diplomacy dossier.
- Added **SAM / Anti-Air interception** reducing WMD and kinetic strike casualties on defended territories.
- Added **Three Endgame Destiny Paths** (`Global Hegemon`, `Steward of Earth`, `Starfaring Exodus`) to Realm → Ambitions.

## Phone-Smart UI, Orientation & Visual Assets
- Populated all 77 previously missing visual assets (`map_armies`, `map_ships`, `portraits`, `units`, `tech`, `buildings`, `ships`, `eras`, `keyart`) with cohesive dark-gold heraldic/token art and hardened `tools/verify_build.mjs` to validate all dynamic `art.js` paths.
- Completed **Auto / Landscape / Portrait** orientation support with `html.force-landscape` + `html.force-portrait` overrides and an in-game **SCREEN LAYOUT** toggle.
- Extended 1-tap **RENAME** support to all 6 player entities: **Nation**, **Cities**, **Armies/Fleets**, **Great People**, **Fronts**, and **Organizations**.
- Added pre-0.35 save migration (`migrateNationIdentity`) and fixed the `adena` anchor regex typo in `src/sim/world.js`.

## Tech-Tree & Calendar Pacing Calibration
- Recalibrated `calendarYears` per era in `src/data/rules.js` (`ancient: 12`, `bronze: 26`, `iron: 18`, `medieval: 8.5`, `renaissance: 3`, `industrial: 2`, `modern: 1.2`, `future: 1`) based on a 360-turn empirical simulation so civilizations naturally arrive near each era's historical start date without jarring 600–1,400 year calendar jumps (economy `yearsPerTurn` unchanged).

### 5. Unique Units Enabled for All 255 Nations
- **Complete Archetype Mapping (`src/data/registry.js`)**: Mapped all 37 `UNIT_ARCHETYPES` (up from 11) onto live units in `UNIT_BY_ID`, activating the 177 Medieval through Future nations that previously resolved to `null` and upgrading `UNIT_HUNTER_SCOUT` to the new Ancient `scouts` unit.
- **Balanced Stat Profiles (`src/data/transformations.js`)**: Added `resolveUniqueUnit()` to assign realistic, balanced combat profiles derived from each nation's historical summary across all 255 nations (65 offensive `+20% atk / +10% def`, 59 defensive `+10% atk / +22% def`, 131 balanced `+15% / +15%`, plus `+15%` favored-terrain bonuses for 94 terrain-specialized units and `+15%` siege bonuses for 15 siege-specialized units).
- **Direct Roster & Combat Integration (`src/sim/world.js`, `src/sim/transform.js`, `src/sim/effects.js`, `src/sim/session.js`)**: Added `nationUniqueUnit()` and updated `uniqueUnitFor()` so both transformed Ancient nations and direct later-era roster starts receive their unique unit in combat (`unitsStrength()`), recruitment, and army strips, with automatic migration for pre-0.36 saves.
- **UI Visibility (`src/ui/game_ui.js`)**: Surfaced each nation's active unique unit and exact stat bonuses in the Realm Overview, Diplomacy Nation Dossier, and City Recruitment cards.
