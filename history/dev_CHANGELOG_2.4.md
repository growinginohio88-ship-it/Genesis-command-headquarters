# Honor of Empires — Build 2.4 Changelog

## Opus 5.5 Deep Review Critical Fixes & Performance
- **End-Turn Auto-Army Soft-Lock Eliminated (`src/core/game_core_shell.js`)**: Clashing or invalid AI/auto-army orders (such as manually overriding an automated army) are now safely dropped and logged to diagnostics (`ai-order-dropped`) instead of aborting the turn.
- **2.5× Late-Game Turn Speedup (`src/sim/effects.js`)**: Added a signature-keyed `WeakMap` cache with O(1) `Set` tech lookups to `futureMods(state, civId)`.
- **Campaign Research & Late-Era Economy Pacing (`src/sim/future.js`, `src/sim/effects.js`)**: Lowered `KNOWN_STEP` from `0.06` to `0.015` and scaled Industrial, Modern, and Future research, gold, and stone yields so full Ancient → Future campaigns pace cleanly in ~400–600 turns and Future AI builds Launch Complexes & Megaprojects.
- **Later-Era Start Footprint & Treasury Buffer (`src/sim/world.js`)**: Later-era players now start with up to 8 adjacent homeland provinces and a 20-turn gold/stone treasury buffer rather than 1 province with immediate negative-gold desertion.
- **All-Era AI Government Adoption (`src/sim/ai.js`)**: AI nations now adopt governments across every era (Constitutional Monarchy, Democratic Republic, Vanguard State, Military Junta, Corporate Directorate, Planetary Hegemony, Neural Consensus).
- **Additional Review Fixes**:
  - Preserved formal state titles during Empire proclamation (`src/sim/transform.js`, no more *"Republic of Korea Empire"*).
  - Fixed double-escaped HTML/CSS asset regexes in `tools/verify_build.mjs`.
  - Raised nation name cap from 28 → 48 characters (`src/sim/world.js`).
  - Vacuum Energy cascades now respect neighbouring nations' `containment_fields` (`src/sim/future.js`).
  - Capped `gift_gold` opinion gain per gift (+18) and total (+35) (`src/sim/systems.js`).
  - Updated footer to `BUILD 2.4` (`index.html`) and added graceful `onerror` image fallbacks (`src/ui/game_ui.js`).

## New Gameplay Systems (Build 2.4)
- **1-Tap Strategic Resource Market (`src/sim/warfare_24.js`, `src/ui/game_ui.js`)**: Buy revealed strategic resources (Bronze, Iron, Horses, Gunpowder, Coal, Oil, Uranium, Helium-3) in +5 bundles for Gold directly from the Realm Overview so players without deposits are never soft-locked.
- **1-Tap Air Wing Mission Toggle + Distinct Drone Warfare (`src/sim/warfare_24.js`, `src/sim/systems.js`, `src/sim/intelligence.js`)**:
  - Toggle national air focus between **Air Superiority** (+25% sky dominance & interception), **Close Air Support** (+18% ground attack under friendly air cover), and **Strategic Bombing** (+40% enemy city bomb damage & devastation).
  - Unmanned drone units (`loitering_drones`, `combat_ucav`, `drone_swarm`, `hunter_drone_hives`) suffer **zero human manpower loss**, take half interception attrition on sorties, and expand battlefield recon sight to **3 rings** (+1 over standard scouts).
- **Industrial & Modern 3-Choice Military Doctrines (`src/sim/warfare_24.js`, `src/sim/effects.js`, `src/sim/systems.js`)**:
  - **Grand Battleplan**: +20% defense, −15% battle casualties.
  - **Mobile Warfare (Blitzkrieg)**: +20% armor/tank attack, +1 speed for armoured armies.
  - **Superior Firepower**: +22% artillery & air attack, +20% siege attack.
