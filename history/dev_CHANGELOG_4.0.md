# Honor of Empires — Build 4.0 (Living World Map, Hybrid Cinematics & Zero-Scroll Strategic UI)

## Pass A — Living World Map & Cinematics
- **Smooth 4-Tier Progressive Zoom Ladder (`ATLAS → REGION → FRONT → CITY`)** (`src/ui/map_view.js`):
  - **HOI4 / CK3 Atlas Borders:** Double-pass political borders with soft inner nation glow, dark cartographic outer ink edge, and crisp bright crest line — keeping zoomed-out empires bold and immediately readable.
  - **Smooth Cross-Fades:** Nation labels cross-fade smoothly into regional city clusters (`z = 2.2 → 4.0`), roads fade in smoothly (`z = 1.8 → 3.2`), deposits fade in (`z = 3.0 → 4.3`), and air wings/dogfights are cleanly zoom-gated (`z >= 3.6`) so zoomed-out views stay clutter-free.
- **Living Era/Culture Cities, Ruins & Path-Anchored Improvements** (`src/ui/map_view.js`):
  - Replaced flat city boxes with era-evolving miniature city architecture (`drawCityCenter`: Ancient timber huts → Classical marble & terracotta → Medieval keeps & spires → Industrial brick mills & smokestacks → Modern skyline towers → Future glowing arcology), capital gold crown stars, wall tiers, and active construction scaffolding indicators.
  - Destroyed cities (`city.ruins`) render as scorched craters with fractured rubble and drifting smoldering ash wisps.
  - Improvements anchor dynamically along actual outgoing road paths in each territory and upgrade to illustrated building medallions (`src/assets/buildings/*.webp`) at close tactical zoom (`z >= 5.2`).
- **Living World Motion Overlay** (`src/ui/map_view.js`):
  - Animated road caravans and railway trains gliding along connected roads/rails (`z >= 3.2`).
  - Animated merchant sails gliding along active sea trade routes (`z >= 2.4`).
  - Dogfight tracer sparks + anti-aircraft flak bursts during air engagements, plus rising factory chimney smoke when zoomed in (`z >= 4.2`).
- **Wired `era_advance.mp4` + Hybrid Living Cinematics & Mini-Event Vignettes** (`src/ui/game_ui.js`, `src/ui/game.css`):
  - Wired the previously unused `src/assets/cinematics/era_advance.mp4` into `eraModal()` and Nation Transformations.
  - Upgraded `showCinematic()` with smooth Ken Burns camera motion and tone-matched atmospheric particles (`war` embers, `gold` motes, `silver` peace dust).
  - Upgraded Historical Event modals (`showHistoricalEvent`) with an illustrated era banner stage.
  - Added non-blocking animated **Mini-Event Vignettes** (`showMiniVignette`) for major national milestones (City Founded, City Expanded, Denouncement, Alliance).

## Pass B — Zero-Scroll Compact UI & Strategic Sliders
- **4-Hub Realm Panel** (`src/ui/game_ui.js`): Replaced the 16-tab horizontal scroll strip in `vRealm()` with 4 top-level hubs (`STATE`, `SOCIETY`, `PROJECTS`, `AGES & WORLD`) paired with compact wrapped sub-pills.
- **No-Scroll Micro-Tabs for Army & Territory Drawers** (`src/ui/game_ui.js`):
  - Split `vArmy()` into `ORDERS`, `ORG & OOB`, and `COMMAND & GEAR` tabs.
  - Split `vTerritory()` into `ACTIONS`, `WORKS & ROADS`, and `DETAILS` tabs with a pinned compact quick-action bar.
- **Small, Obvious Action Buttons** (`src/ui/game.css`, `src/ui/game_ui.js`): Added `.act.sm` compact icon + short-label buttons across Army, Territory, Diplomacy, and Modals.
- **5 Strategic Sliders**:
  1. **Edge Map Zoom Slider** (`ATL / REG / FRT / CTY` live vertical rail synced bidirectionally with wheel/pinch zoom).
  2. **Recruit Batch Size Slider** (1–12 units in `vRecruit`).
  3. **Quick Split Ratio Slider** (`10%–90%` master detachment ratio in the Organize & Split modal).
  4. **Diplomacy Gold Gift Slider** (live gold & estimated `+opinion` readout in `vNation`).
  5. **Raise Army Garrison-Keep Slider** (`0%–75%` troops left on walls when mustering a field army).
