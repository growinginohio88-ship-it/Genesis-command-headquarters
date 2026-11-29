# Honor of Empires — Build 3.9 (Player-Anchored Calendar, Tech-Gated Organization, Separate Support Slots & Diplomatic Reason)

## Shared Date & Era Advancement
- **Player-anchored calendar, zero date snapping** (`src/sim/systems.js`, `src/sim/util.js`): The shared date now advances strictly on the player's era (`calendarYears(anchorEra) * paceMult(s)`). Removed the world-leader override, next-era date easing, and automatic date snapping to historical `startYear` values. Breakthrough technology alone advances eras — if you advance early or late, the new age arises at that exact year.

## Pacing & Minor Tech Diffusion
- **Minor tech diffusion** (`src/sim/systems.js`): Added a gentle rubber-band to research rates (+6% per era behind the living world median, capped at +15%; −5% soft drag only when 2+ eras ahead) so no nation drifts wildly out of sync while preserving player advantage and World Pace settings.

## Tech-Gated Stack Limits & Separate Support Units
- **Support units separated from combat stack limits** (`src/sim/effects.js`, `src/sim/command_structure.js`, `src/sim/orders.js`, `src/sim/ai.js`, `src/ui/map_view.js`):
  - Added `isSupportUnit`, `combatUnitCount`, and `supportUnitCount`.
  - Combat stack limits remain strictly tech-gated (`maxArmyUnits`: 6 → 8 → 12 → 16 → 20 → 28 → 36 → 48) — advancing an era alone never auto-unlocks new capabilities without the underlying technology.
  - Added strictly tech-gated dedicated support attachment slots (`maxSupportUnits`: 0 at start → 1 with early support techs → 2 with Feudalism/Military Drill → 3 with Telegraph/Conscription → 4 with Combined Arms → 5 with Neural Command/Orbital Mechanics).
  - Updated `form_army`, `merge_armies`, AI recruitment/merging, map fullness bars, and 5-stage map size tiers (`armySizeTier`) so support units occupy their own slots rather than displacing combat regiments/divisions.
  - Raising an army from a city garrison (`form-menu`) now cleanly caps combat and support units to your current tech limits instead of failing when a garrison holds overflow troops.

## Evolving Army & Army Group Organization UI
- **New `split_army` order** (`src/sim/orders.js`): Detaches any valid combat/support subset into a new field army carrying over HP, veterancy XP, and equipment tier, with optional promotion of an attached Junior Officer to lead the new detachment. Merging/disbanding armies now also cleanly preserves or releases Junior Officers.
- **Tech-evolving Command UI** (`src/sim/command_structure.js`, `src/ui/game_ui.js`, `src/ui/game.css`):
  - Army header and details modal display formation tier, combat slots (`X/cap`), separate support slots (`Y/supCap`), and Junior Officer slots (`J/jrCap`).
  - **Inline Junior Officers bar** inside the army drawer once unlocked (`Iron Working` / `Statecraft` → 2 slots; `Telegraph` / `Combined Arms` → 4 slots).
  - **Progressive organization controls unlocked by tech**:
    - Base: `SPLIT HALF`
    - `Iron Working` / `Feudalism`: `DETACH WING` (flank/ranged/siege detachment, auto-assigning an attached Junior Officer if available)
    - `Military Drill`: Grouped **Order of Battle (OOB)** cards (Infantry, Ranged, Mobile/Armor, Artillery/Siege, Support Attachments) + interactive **Organize & Split** modal to divide regiments/support units and assign a Junior Officer commander
    - `Telegraph` / `Conscription` / `Combined Arms`: `FORM 2 DIVISIONS`, `DETACH 1/3 CORPS`, `DETACH RAPID SQUAD`, and one-tap **Join Front / Army Group** buttons.

## AI Diplomatic Reason
- **Denouncement & Diplomatic Breakdown gating** (`src/sim/orders.js`, `src/sim/systems.js`, `src/sim/ai.js`, `src/ui/game_ui.js`):
  - Added the `denounce` diplomatic action (−25 opinion, 10-turn cooldown, high-importance warning alert when targeting the player; also usable by the player in Diplomacy).
  - Opportunistic AI wars now require genuine diplomatic breakdown (`opinion <= -25`, or `< 0` / prior denouncement for warlike personalities). If relations have not broken down yet, ambitious or warlike rivals denounce first instead of declaring surprise wars out of nowhere.
  - Anti-front-runner wars (`stopLeader`) now respect personality and opinion thresholds (`<= -5` warlike, `<= -20` non-warlike) and denounce before escalating.

## Performance & Flow Optimizations
- **Per-turn AI indexing & pathfinding memoization** (`src/sim/ai.js`): Replaced repeated full-world `Object.values(s.armies)`, `Object.values(s.territories)`, and `Object.values(s.cities)` scans inside per-civ loops (`chooseUnit`, `power`, `seenDefence`, army/fleet planning, automated player armies) with single-pass per-turn maps (`owned`, `armiesByOwner`, `armiesByTerr`, `citiesByOwner`) and per-turn `findPath` / `findFleetPath` memoization caches.
