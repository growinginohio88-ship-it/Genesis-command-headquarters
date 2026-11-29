# Honor of Empires — Build 1.8 Changelog

## 1. Critical Frozen-State Persistence Fix & Unified Flow
- Added `commitImmediate(mutator)` to `GameCore` (`src/core/game_core_shell.js`) and `Session` (`src/sim/session.js`), fixing the P0 frozen-snapshot mutation bug across all immediate player actions:
  - Peace Conference treaties, Covert Ops, Battle Captive dispositions, Operational Army Stances, Custom Corps Templates, and Future Era Orbital Operations all now commit cleanly through `GameCore` and persist across turns and saves.
- Removed redundant wartime `demand_vassal` from Feudal Diplomacy (Force Vassalage is now consolidated cleanly inside the Peace Conference).
- Added 1-tap **UPGRADE ALL ELIGIBLE** and **REARM ALL IN CITIES** buttons in the Military tab.

## 2. Unified 336-Unit Upgrade Chains, Dynamic AI & Realism Polish
- **Zero Dead-End Units**: Auto-linked all 227 previously unlinked non-Future units in `src/data/rules.js` to their next-era flagship by battlefield branch.
- **Dynamic AI Navy & Air (`src/sim/ai.js`)**: Replaced hardcoded `'galley'` naval recruitment and 5-plane air checks with dynamic best-available naval (48 classes) and air/space (20 classes) selection.
- **Realism & Storage Optimization**:
  - Delta-compressed `state.historyLog` timelapse frames in `src/sim/systems.js` (and reconstructed cleanly in `openTimelapseModal()`), cutting timelapse save bloat by ~90%.
  - Normalized recruitment manpower for large Industrial/Modern divisions and enforced coastal-city checks for Ancient watercraft (`src/sim/orders.js`).

## 3. Future Era: "Hearts of Iron × Star Wars" Theatre Warfare (`src/sim/galactic_war.js`)
- **Orbital Supremacy & Planetary Shield Generators**: Contest orbit with Starfighters, Orbital Battlestations, and Void Dreadnoughts (+15% ground combat with Orbital Supremacy); Planetary Shield Generators block orbital bombardments and drop assaults until disabled by an Ion Cannon or assaulted by ground walkers.
- **3 Galactic Military Doctrines**: Choose between **Imperial Armada Doctrine** (+22% Walkers & Void Dreadnoughts, +15% siege/fleet), **Alliance Strike Doctrine** (+25% Starfighters & SpecOps, +10% defence), or **Grand Republic Legions** (+18% Powered Armour & Hover Tanks, +20% build speed, −25% Orbital Drop cost).
- **4 Direct Orbital Theatre Operations** (right on hostile territories at war): **Orbital Drop Assault**, **Orbital Turbolaser Barrage**, **Ion Cannon Shield-Breaker**, and **Orbital Sector Blockade** (inflicts HoI Encirclement).
