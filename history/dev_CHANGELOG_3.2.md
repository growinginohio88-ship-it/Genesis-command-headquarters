# Honor of Empires — Build 3.2 Changelog

## Tech-Unlocked Junior Commanders, Army Capacity, 5-Stage Map Formations & Unified Stats Ledger
- **Hidden Random AI Personalities (`src/ui/game_ui.js`, `src/sim/world.js`, `src/ui/main.js`)**: Removed the AI Strategy label from Diplomacy and defaulted campaign setup to random AI personality assignment so rivals are read through their actions.
- **Tech-Unlocked Junior Commanders (`src/sim/command_structure.js`, `src/sim/effects.js`, `src/sim/systems.js`, `src/ui/game_ui.js`)**:
  - **Iron Age (`Iron Working`)**: Unlocks **2 Junior Commander slots** (off-map officers commanding 1/3 force share and contributing 1/3 of their trait & 10-rank bonuses).
  - **Industrial/WW2 (`Telegraph`)**: Opens **2 more Junior Commander slots (4 total)**.
  - **Automatic Succession**: Highest-ranked Junior Commander steps up to General if the main General is lost.
- **Tech-Driven Army Unit Capacity (`maxArmyUnits`) & 5-Stage Growing Map Armies (`src/ui/map_view.js`)**:
  - Army capacity evolves with tech (`6` Tribal Warband → `8` Bronze Warhost → `12` Classical Legion → `16` Feudal Host → `20` Regimental Army → `28` Army Corps → `36` Army Group → `48` Theatre Force).
  - Map army counters now render **1 to 5 miniature cultural soldier figures** above each counter based on how full the army is.
- **Historically Accurate Trench Attrition (`src/sim/systems.js`)**: Multi-division assaults on fortified Lv.1–3 Industrial/Modern trenches scale attrition to Somme/Verdun-level casualties.
- **Army `DETAILS` Button & Tap-Any-Resource Unified `Empire Ledger & Stats` Hub (`src/ui/game_ui.js`)**:
  - Every army has a **DETAILS** button showing capacity, W/L/KIA stats, General & Junior Commanders (with 1-tap Assign/Remove), and unit ranks/gear.
  - Tapping any top-bar resource opens the 4-tab **Empire Ledger & Stats** modal: **Resources & Taxes** (with trend arrows & tax brackets), **Nation & War Stats**, **Armies & Commanders**, and **Known Nations Intel** (progressively revealed by Intel Tiers 1–3).
