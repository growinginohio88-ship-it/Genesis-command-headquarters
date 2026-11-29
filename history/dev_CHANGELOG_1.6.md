# Honor of Empires — Build 1.6 Changelog

## 1. Vast Unit Roster (336 Distinct Global Units + 255 Nation Unique Overlays)
- Added **250+ new era-authentic units** in `src/data/units_expanded.js` (merged into `src/data/rules.js`), expanding the global recruitable catalog from 86 → **336 distinct unit types** (zero duplicate IDs, zero broken tech prerequisites) across all 8 eras:
  - **Ancient (33)**, **Bronze (35)**, **Iron (40)**, **Medieval (43)**, **Renaissance (42)**, **Industrial & World Wars (51)**, **Modern (46)**, and **Future (46)**.
- Organized cleanly across **8 Battlefield Branches**: Infantry (39), Ranged (39), Cav & Armor (43), Siege & Artillery (30), Support (57), Naval (48), Air & Space (20), and Elite & SpecOps (60).
- **Simple, Phone-Smart Recruitment Organizer** (`src/ui/game_ui.js`, `src/ui/game.css`):
  - **1-Tap Army Templates** (`Balanced Corps`, `Siege & Assault`, `Fast Strike / Blitz`, `Fortress Garrison`) auto-queue optimal current-era combined-arms regiments in one tap.
  - **Era Scope Toggle** (`Current & Prior Era` by default to keep menus uncluttered, or `All Unlocked`), **8 Branch Pill Tabs** with live counts, and live **Search** across all unlocked units.
  - Upgraded `RAISE FLEET` to muster all 48 naval warship classes (not only galleys).

## 2. Rome: Total War Battle Reports, Captives & Legendary Battle Map Monuments
- Created `src/sim/battle_reports.js` and integrated it into field battles and city stormings (`src/sim/systems.js`):
  - **Full Casualty Accounting**: Tracks exact **Deployed**, **Killed (KIA)**, **Wounded (WIA)**, **Captured (POW)**, and **Remaining** soldiers for both sides, with medical units boosting WIA survival and automatically returning recovered wounded to national Manpower.
  - **Victory & Defeat Rankings**: Classifies every engagement as **Heroic Victory**, **Decisive Victory**, **Great Victory**, **Clear Victory**, **Close Victory**, or **Pyrrhic Victory** (plus mirrored Defeat rankings).
  - **Post-Battle Prisoner Disposition**: Victors with captives choose in 1 tap between **Ransom** (+Gold, +Opinion), **Release** (+Influence, +Opinion, +Stability), **Conscript** (+Manpower, −Stability), or **Execute** (Dread shock on enemy armies, −Opinion).
  - **Legendary Battle Map Monuments** (`src/ui/map_view.js`, `src/ui/game_ui.js`): Heroic and major Legendary victories stamp a permanent **crossed-swords gold/bronze monument** on the map. Tapping any monument opens a **Historic Battlefield Plaque** showing the battle title, date/year, era, victory rank, commanders, losses, captives, and prisoner fate.
  - Added a **Battle Chronicle** section to the Military panel to revisit past Battle Reports and jump straight to map monuments.
