# Retail Baron — WO-04 + WO-05 delivery (Option D: full v2 detail)

Built at the v2 detailed/smooth standard, no LODs, per the Option D decision
(full detail everywhere, raised scene budget ~170–190k + device test).

## WO-04 — Player store environment (ENV-01–12), 59 GLBs
- ENV-01 Floors Tier 1–5 (2m tiles: scuffed vinyl, two-tone tile, oak parquet,
  walnut + gold inlay, cream marble + gold veins)
- ENV-02 Floor styles x5 (ClassicTile, WarmWood, Marble, Midnight star-fleck, Mint terrazzo)
- ENV-03 Walls: back (1m x 2.6m, lamp socket, gold trim), side (1m x 1.0m), corner —
  each in Plaster / Wainscot / Marble finishes
- ENV-04 Store sign frame 5.2m, crown crest, marquee bulbs, blank runtime name panel
- ENV-05 Entrance frame + striped awning + welcome mat; sliding glass doors L/R as
  separate GLBs (slide in X; trigger <1m at runtime)
- ENV-06 Checkout lane: conveyor with slats (scroll via UV offset on the belt material
  in-engine; slat geometry provided), emissive scanner arch, POS terminal with emissive
  UI screen, card reader, receipt printer, divider, bag rack, lane-light pole with blank
  number panel (runtime digit, emissive when cashier hired)
- ENV-07 Stanchions: brass posts with sagging red rope, and retractable-belt variant
- ENV-08 Gondola 1.54 x 0.86 x 1.37m (spec 1.5x0.8x1.3 + trim), shelf levels at 0.10m
  and 0.575m, price-strip channels with blank tickets, wire dividers, pegboard back,
  department-tinted end panels x4 (FreshMarket/PantryDrinks/Bakery/BaronsReserve)
- ENV-09 Department hanging signs x4 + locked variants (dimmed + padlock) + floor
  decals x4 (+locked decal geometry via same builder); icons modelled, label panels
  blank for runtime text
- ENV-10 Decor: plants x3, wall lamp (mounts on ENV-03 socket), drinks fridge (glass
  door, lit interior, 24 bottles), bench, trash bin, promo standee, wet-floor sign, ATM
- ENV-11 Markers: low-stock emissive diamond, gold tutorial arrow, patience bubbles
  green/yellow/red with faces
- ENV-12 Rush dressing: bunting banner, balloon clusters (red/gold)
- Previews: floors, walls, core fixtures, dept signs, decor, markers/rush sheets;
  assembled Tier 1 and Tier 5 stores; Tier 5 at 390x844.

## WO-05 — Products + icons (PRD-01–12, UI-05), 12 GLBs + 48 icon files
- 12 stock units, footprint within 0.24x0.30m, height <=0.40m, pivot at base centre:
  CrispApples, FreshGreens, SunBerries, ArtisanSoda, CerealCrunch, PastaPantry,
  FreshBread, ArtisanPastry, LayerCake, GoldenHoney, ReserveNectar, TruffleCheese.
  All packaging original, no baked text/prices. 248–828 tris each (avg ~582).
- Icons: 128px grid, PNG at 1x/2x/3x (128/256/384) + SVG wrapper per product
  (PNG set is authoritative; SVG references the 3x PNG).

## Scene budget — actuals vs raised budget (see WO-04-05_scene_budget.json)
Tier 5 rush, 20 shoppers + Baron + cashier + stocker + 10 baskets + 12 stocked
shelves (6 units/shelf) + full decor/rush:
- Characters 120,768 · baskets 10,400 · products 41,868 · gondolas 10,944
- Env shell 12,220 · signs/decor/rush 24,716 · floors baked to texture ~200
- **Total ~221,116 tris — above the raised 170–190k estimate.** At 10 units/shelf
  ~249k. The overage is mostly products (avg 582/unit vs ~250 modelled) and
  decor/signage detail. Draw calls estimate ~75 (within 120) IF products/gondolas
  are instanced per type, characters use baked variants, and environment is merged
  by material; the modular kit unmerged would exceed 120.
- Verdict depends on the device test below. If FPS misses, cheapest fixes in order:
  bake floor/wall pattern detail to textures, LOD1 products+decor only (keep
  characters full detail), then shopper LOD1 (Option A').

## Device perf test
`Retail-Baron_DevicePerfTest.html` (4.2MB, single file, GLBs embedded; needs internet
once for the three.js CDN). Open on the target phone: animated 20-shopper store,
live FPS / ms / worst-frame / triangles / draw calls, toggles for 20 vs 10 shoppers
and pixel ratio. Note draw calls in the test are un-instanced clones, so higher than
the ~75 engine estimate; triangle count and FPS are the numbers that matter.
Target: 60fps on a mid-range 2022 phone. Report back FPS at 20 shoppers after 30s.

## Notes / limits
- Vertex colour, no painted atlases yet (consistent with v2). Floor/wall patterns are
  geometry in the GLBs; bake to a 1024px environment atlas in-engine for the budget above.
- Glass material is alpha-blended; emissive only on screens/signs/lamps/markers.
- Source: generating Python in each work order's `source/` folder.
- Counts: `WO-04-05_counts.csv`. All 71 GLBs validated (glTF 2.0 parse, finite bounds).
