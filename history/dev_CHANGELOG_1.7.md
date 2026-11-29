# Honor of Empires — Build 1.7 Changelog

## 1. Negotiated Peace Conferences (Age of History II Style)
- Added `src/sim/peace.js` and a full **Peace Conference** modal in Diplomacy (`src/ui/game_ui.js`):
  - Spend your **War Score Leverage** to pick specific enemy provinces to **Annex**, demand **10-Turn War Reparations** (20% gold transferred automatically each turn), **Force Vassalage**, or **Humiliate & Demilitarize** (+20 Influence & 15-turn truce).
  - Live acceptance bar (`WILL ACCEPT ✓` / `TOO DEMANDING ✗`) updates as you toggle provinces and treaty clauses.

## 2. Active Espionage & Covert Operations
- Added `src/sim/espionage.js` and a **Covert Ops** panel in every rival nation's Diplomacy view:
  - **Spy Network (Lift Fog)**: Reveals all target territories and armies through Fog of War for 6 turns (`src/sim/intelligence.js`).
  - **Steal Technology**: Acquires an unresearched enemy tech (or boosts current research progress).
  - **Sabotage Walls & Industry**: Damages enemy fortress walls (−40% HP), slows production, and adds devastation.
  - **Fund Insurgents**: Drops enemy stability by −12, drains 20% manpower, and sparks border unrest.
  - Living **Spymaster** Great People and Intelligence Council seats grant higher success rates and lower costs.

## 3. Custom Corps / Division Templates
- Added a **Custom Corps Designer** (`+ CUSTOM` inside City → Recruit) letting players name and save custom multi-unit formations (up to 8 regiments from the 336-unit roster) for 1-tap recruitment and deletion, persisted in campaign saves.

## 4. Operational Army Stances (No Seasons)
- Added 4 instant operational stances on the Army Command panel (`src/data/sandbox_traits.js`, `src/sim/effects.js`, `src/sim/systems.js`):
  - **Standard**, **Ambush** (+25% combat in Woodland/Mountains, −1 speed), **Forced March** (+1 speed, −15% defence if caught), and **Scorched Earth** (+25 devastation & siege store drain in hostile territory each turn).

## 5. World History Timelapse & Custom Sandbox Setup
- **World History Timelapse**: Records compact territory ownership frames every turn (`state.historyLog`) and adds an interactive **Campaign Timelapse** modal (`Military → Watch Campaign Timelapse`) with live map playback, `1× / 2× / 4×` speed, turn scrubber, Top 5 Empires tracker, and glowing Legendary Battle monuments.
- **Custom Sandbox Setup**: Added a **Sandbox** (3.5× resources) starting tier and **8 Custom National Traits (Pick up to 2)** on the New Game setup screen (`index.html`, `src/ui/main.js`, `src/sim/world.js`, `src/sim/effects.js`).
