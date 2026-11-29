# Honor of Empires — Build 3.8 (Stability, Pacing & Rival AI)

## Critical fixes
- **In-game map drew nothing** (`src/ui/map_view.js`): an undefined `TERR_BY_ID` threw on the first frame that had a land army and stopped the render loop for the session. Fixed, and the loop now re-arms before drawing and survives a failing frame.
- **End Turn soft-lock** (`src/ui/art.js`, `src/ui/game_ui.js`, `src/sim/session.js`): opening one of your armies threw (`uniqueUnit` → `uu`), and ending a turn with that panel open left END TURN stuck on "…". End Turn now always recovers (`try/finally`), panels that fail to draw show a note instead of breaking the turn, and session listeners are isolated.
- **Tech traps** (`src/sim/tech.js`, `src/sim/espionage.js`, `src/sim/systems.js`): one `learnTech()` path for research and theft. Stealing a breakthrough now advances your era (it used to strand you in your era forever); thieves can only take techs whose prerequisites they know; a tech gained another way is removed from the current research and queue.

## Pacing — every nation on its own clock
- Each nation now advances at the speed of **its own** era. Previously the player's era set the speed of the whole world: once you advanced, every rival slowed down 3×. Nations that fall behind keep the quicker rhythm of earlier ages and can catch up.
- The player sees **one shared date** that follows the world's leading age; it eases off as it nears the next age's historical start so it can no longer run centuries ahead of a slow world. The HUD shows the real length of the last turn; months only appear when turns are shorter than a year. The Ages panel shows each era's historical start instead of its internal years per turn.
- **World Pace** now paces the whole game (research, production, growth and the calendar): Quick ≈ 50–100 turns per era, Standard ≈ 100–150, Slow ≈ 250. Check with `node tools/pace_check.mjs <Quick|Standard|Slow> <turns>`. Old saves using Fast/Epic map to Quick/Slow.

## Setup and difficulty
- **AI Personalities** removed from setup: personalities are rolled behind the scenes (the option was being ignored anyway).
- **Difficulty** is one table (`DIFFICULTY` in `src/data/rules.js`) read everywhere: start stocks, battle strength, research/gold yield, AI army size, grace period, AI temperament and how quickly rivals unite against a leader. Each step is harder on every line (Grandmaster used to fight weaker than Legendary). Setup now explains each level.

## Rival AI
- Every AI nation pursues a victory: domination, wonders & legacy, world hegemony or the space race, from its hidden personality or whichever path it is closest to.
- A nation close to winning — the player above all — becomes the world's problem: rivals on its border declare war, keep fighting instead of signing an easy peace, build alliances against it, and the world's opinion of it sours. Stronger at higher difficulty.
- Rich AI nations spend: larger recruit orders, a second recruiting city, more modernisation, wonders and armies; the treasury investment threshold scales with era.
- Winning AI nations take border provinces in peace treaties, so borders move and empires can form.
- AI research favours era breakthroughs over clearing every bonus tech first.

## Performance
- The committed game state is kept frozen and shared, so UI snapshots and turn reports no longer copy the whole world (~1 MB) on every click and turn.
- Cached `civMods`, realm yields, known-tech lookups and tech costs; AI research options scored once before sorting; sieges index armies by territory; governors check only their own nation's wars.
- Map animation (ship wakes, air patrols, siege smoke, order chevrons) redraws only an overlay over the cached map instead of the whole map ~20× a second.
- Multi-order actions (army templates, upgrade/rearm all) refresh the UI once.
- Measured: 3.7 → 3.8, 200 Medium turns in Node: 364 → 272 ms per turn; End Turn at turn 180 in Chrome: ~950 → ~540 ms.

## Saves
- Saves are compressed (about 7× smaller), so autosave plus three slots fit comfortably in browser storage; 3.7 and older JSON saves still load.
- Load Game: **Export** a save to a file, **Import** one back, **Delete** a slot (with confirmation). In-game saving asks before overwriting a used slot. A full storage drops the slot's old copy and retries once.
- New `tools/tests/save_smoke.mjs`.

## Other fixes
- Peace conference annexation uses the same hand-over as conquest (build queues cleared, governors recalled, a nation annexed out of existence falls properly). Reparations and "Humiliate & Demilitarize" now do what their text says.
- Auto-play no longer piles up battle reports (or replays the battle sound every turn).
- Post-turn screens appear one after another: turn report → new age → wonder → victory → battles → event.
- In-game menu: MAP COUNTERS and ACTION SFX toggled Turn Reports instead of themselves; duplicate Cinematics row removed; Map Tilt is remembered.
- The nation name you type in setup is kept; the trait-limit note is visible; the homeland map has a Back button and its render loop is stopped when the game starts.
- War declarations before the Industrial era no longer show the WWII clip; non-space victories use era art.
- Army size caps (6–48 regiments) are enforced for land armies; the AI respects them.
- At Full density the player starts with a small realm like its rivals, not one boxed-in province.
- The map's frontline beams and siege smoke no longer reveal armies and sieges under fog; order chevrons now actually draw.
- Unique battle ids; the player's news history is kept far longer for the Chronicle and newspaper.
- Encyclopedia corrected (turn length), with new How to Win and Difficulty entries.

## Tooling
- `tools/verify_build.mjs` adds the save test, an undefined-name check (TypeScript, when available via `TSC_PATH` or `node_modules`) and `tools/ui_smoke.mjs`, a headless-browser test that plays the first turns (needs Playwright; skipped otherwise).
