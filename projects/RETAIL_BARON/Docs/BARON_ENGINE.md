# Baron Engine v0.1

The reusable foundation under Retail Baron — Genesis Entertainment's first Baron-franchise
title. Every system built for the 2026-12-17 Visual Pass was written as a data-driven module
so a future Baron title (a sequel, a spin-off, a different shop entirely) reuses the machinery
and only replaces the content data.

## Module map

| Module | Where | Interface | Reuse story |
|---|---|---|---|
| Simulation core | `Scripts/Simulation/StoreSimulation.cs` | Plain C#, no UnityEngine (engine-free asmdef); events for everything the view needs | Any Baron title: swap the `Economy` data, keep the sim |
| Placement + validity + pathing | `Scripts/Simulation/LayoutGrid.cs` + placement API on the sim | 1 m grid anchored in world space; `CheckPlacement` returns player-facing reason strings; flood-fill reachability; BFS `Route` | Grid size/origin/floor shape are parameters; validity rules (queue reserve, register cells) are data-shaped, not title-shaped |
| Camera rig | `Scripts/Simulation/LayoutGrid.cs` (`CameraMath`) + `Scripts/Store/StoreViewCamera.cs` | Math (clamps, tap/drag classifier) is engine-free and unit-tested; the view side only applies pan/zoom | Any fixed-angle shop view: drag pan, pinch/wheel dolly zoom, double-tap reset, 12 px tap threshold |
| Reputation | Sim: `RepDriftPerSec`, `TickReputation`, `RepConfig` | Weights are data (`RepConfig`): gouging drag, fair-price support, empty-shelf drag, decor support, queue-calm patience | Any title with customers + prices: retune the five weights |
| Decor | Sim: `DecorDef` catalog + placement API; View: `StoreViewVisualPass.MakeDecorView` | Catalog is data (id, name, cost, rep value, wall flag, asset key); placement reuses the grid validity | A new title ships a new decor catalog + art; zero code changes |
| Rank | Sim: `RankBonusDef` table + `OnRankUp`; View: dressing escalation in `BuildImperialDressing` | Bonus cash + free decor per rank are data; the view escalates dressing per tier | Rank tables differ per title; the celebration contract (visual + bonus + card) is the engine's |
| Upgrade→visual mapping | View: `BuildImperialDressing`, `DressShelf`, `ApplyStaffDressing`, TownView sign swap | Rule: every purchasable upgrade must change a model/material/prop/light. The mapping lives in the view's dressing builders, keyed by upgrade id/level | The *rule* is the engine's; each title implements its own mapping table |
| Juice (VFX/SFX verbs) | `Scripts/Feel/JuiceDirector.cs`, `AudioDirector.cs`, `SoundBank` | Pooled particle bits (cap `maxBits = 160`); SFX verbs are an enum mapped to bank clips with synth fallback | Verbs (sale, restock, goal, buyout…) are franchise vocabulary; clips are content |
| Economy/pricing | Sim: `Economy`, `EconomyDefaults`, per-department price multipliers | All products/departments/upgrades/goals/tiers are data classes | A new title is a new `EconomyDefaults` |
| Save | `Scripts/Simulation/SaveData.cs` (v3) | Versioned JSON with per-version migration steps in `Restore` | Migration pattern is the engine's contract: old saves are loaded, never discarded |

## Extension points

- **Content**: products, departments, upgrades, goals, tiers, rivals, decor, rank bonuses,
  rep weights — all data. `EconomyDefaults.Create()` is the reference content pack.
- **Art**: `ArtCatalog` slots are all optional; every view falls back to palette greybox.
  The Visual Pass set (`vp*` slots) is one skin; a future title ships its own.
- **Grid**: `LayoutGrid.Width/Height/Origin` and per-tier floor rects parameterize placement.
- **Verbs**: add an `Sfx` enum value + a SoundBank slot + a JuiceDirector handler.

## Still game-specific (Retail Baron only)

- The maroon/gold imperial skin and the Baron character himself (franchise face, but his
  art and lines live in this title's catalog/FTUE copy).
- Department/product names and prices, rival identities (Voltage, Page & Quill, Bloom & Stem),
  goal chain text, FTUE copy.
- The register/queue geometry constants in `StoreLayout` (a till-and-queue shop assumption;
  a different shop shape would parameterize these next).


## Additions (2026-12-17, later in the visual pass)

- **BuildTray** (UI module): the catalog-bar build interface — category tabs
  (Shelves / Decor / Fixtures), a horizontally scrolling row of big icon-first
  cards derived entirely from catalog data, ghost placement with validity
  highlights rendered from the same reason functions that commit, floating
  Place/Cancel actions, and a sim pause while building. Every future Baron
  title builds through this tray; only the catalog data changes.
- **Exterior** (theatrics module): the storefront, parking lot and sign.
  ExteriorLot allocates bays (no double-parking; full lot = walk-in fallback);
  customer spawn/departure events drive car arrivals/departures in the view.
  The storefront sign is a placeable-facing surface whose tier is a pure
  function of the Marketing level (SignTiers) — any title with a "visibility"
  stat gets a sign for free.
- **Promotion** (economy module): advertising campaigns as data
  (CampaignDef: cost, duration, footfall multiplier, Rep nudge, artifact
  description). Stacking is capped in the sim (x2.2). The no-invisible-upgrades
  rule applies: every campaign must name the artifact the view renders while
  it runs.
- **BaronPresence** (character module): portraits (Welcome / Delighted /
  Thinking / Worried / Tipping), the hat-tip beat on opening and rank-up, and
  the quips system (BaronQuips: data pools per event, no back-to-back repeats,
  HUD cooldown). Canon lives in Docs/BARON_CHARACTER.md. A future title reuses
  the voice by adding event pools, not by rewriting the character.
- **House motion style**: one easing language everywhere — 180 ms ease-out
  cubic for trays/sheets, damped (exponential) camera motion, squash-on-press
  buttons, no instant pops. If a surface appears, it arrives; it never blinks in.
- **Departments are data**: a new department = EconomyDefaults rows (department,
  3 products, 3 shelf slots) + a DressShelfType silhouette + signage. The
  expansion three (Electronics, Auto Parts, Garden) shipped exactly this way;
  the next department is an afternoon of data, not a code project.
