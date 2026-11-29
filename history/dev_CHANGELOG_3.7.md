# Honor of Empires — Build 3.7 (Balance, Performance & Polish Pass)

## Balance & AI Tuning
- **Era Research Pacing Calibration (`src/data/rules.js`)**: Scaled Medieval (`0.78x`), Industrial (`0.82x`), and Modern (`0.74x`) tech costs so mid- and late-era transitions match the crisp 45–70 turn cadence of early eras.
- **Imperial Domination Threshold (`src/sim/victory.js`)**: Calibrated from 35% to 30% of inhabited territories to fit the ~780-province world map cleanly.
- **AI Surplus Treasury Investment (`src/sim/systems.js`)**: Wealthy AI empires (> 22,000 Gold) now channel excess gold into R&D grants, diplomatic influence, and stability instead of hoarding passive treasuries.
- **AI Anti-Piracy Charters & Dynamic Ebb-and-Flow (`src/sim/piracy.js`)**: Economic, Diplomatic, and wealthy AI nations actively enact Anti-Piracy Charters when piracy pressures their sea lanes, and global piracy subsides cleanly once world naval patrols suppress pressure to near-zero.
- **Emergent Nation Archetypes (`src/sim/systems.js`)**: Newly settled tribes and mid-game emergent kingdoms now receive a hidden randomized `aiArchetype` automatically (0 `unknown` archetypes).

## Visual & Performance Upgrades
- **Wired Unused Building Plates (`src/ui/art.js`)**: `war_college.webp` now renders on Military Academy, `shipyard.webp` on Harbor, `embassy.webp` on Monument & Amphitheatre, `library.webp` on Printing House, and `power_grid.webp` on Quantum Server Vault.
- **Per-Turn Lookup Caches (`src/sim/victory.js`, `src/sim/systems.js`, `src/sim/piracy.js`)**: Replaced nested `O(N * T)` territory, city, fleet, wonder, and battle scans in `findVictor()`, `scoreUpdate()`, and `advancePiracy()` with single-pass `O(N + T)` lookup maps.
