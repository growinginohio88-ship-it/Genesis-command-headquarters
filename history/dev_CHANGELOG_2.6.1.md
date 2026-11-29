# Honor of Empires — Build 2.6.1 Changelog

Applied `HonorOfEmpires_2.6_fixes_v2.patch`:
- **Espionage (`src/sim/espionage.js`)**: Limited technology theft to 1 attempt per turn globally and replaced string-length seeding with `hashString` using `state.rngState`, `turn`, `civId`, `targetId`, and `opId`.
- **Combat Veteran Promotion & Turn Pipeline (`src/sim/systems.js`)**: Fixed `r.next() < 0.25` → `r.chance(0.25)` and hooked `applyVictoryCheck(s, news(s))` into `diplomacyUpdates`.
- **Historical Roster Names (`src/sim/transform.js`)**: Roster nations (`civ.nationId`) now always keep their historical names when proclaiming an empire.
- **Victory System (`src/sim/victory.js`, `src/ui/game_ui.js`)**:
  - Added **Ascension** victory path for surviving the Extinction Event via an off-world colony.
  - Gated **Wonder & Legacy** victory behind the Industrial Era (`LEGACY_MIN_ERA = 5`).
  - Added `findVictor` & `applyVictoryCheck` so rival nations can win and end the campaign, displaying the new **A Rival Has Won** modal (`showRivalVictory`) with Timelapse / Continue Sandbox / Main Menu options.
- **Verification (`tools/tests/victory_smoke.mjs`, `tools/verify_build.mjs`)**: Added and wired the 4-path Victory smoke test suite into `verify_build.mjs`.
