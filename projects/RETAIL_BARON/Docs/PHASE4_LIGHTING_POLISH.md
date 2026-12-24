# Retail Baron 2.8.2 — Phase 4: Buildable Lighting + Nothing-Generic Polish

Mark's direction: "Build lights to adjust lighting and increase reputation" /
"I dont want to see anything generic. Best effort." Version bumped to
**2.8.2 / Android code 16** (build itself is Phase 5; no APK in Phase 4).

## Buildable lighting

Build → **Lights** tab (new, index 5; Walls moved to 6). Four fixtures,
bought into the tray, ghost-placed on glowing anchors, movable, liftable
back to tray, sellable for half list. Functional, so buyable before first
opening (unlike decor). Plain-language refusals, no charge on refusal.

| Fixture | Cost | Anchor family | Coverage radius | Rep |
|---|---|---|---|---|
| Baron Pendant | $40 | ceiling grid | 2.8 m | +1 |
| Crown Sconce | $30 | back/side walls | 2.2 m | +1 |
| Grand Chandelier | $150 | ceiling grid | 3.8 m | +3 |
| Baron Lamp Post | $60 | existing sidewalk posts | exterior | +1 |

- Ceiling anchors: `ExpansionSections.LightingAnchors` — Phase 4 made the
  ~3 m grid evenly distributed (the Phase 2 walk stranded a 3.5 m unlit
  strip; a full pendant grid only covered 82%). Starter store: 16 anchors.
  Anchors grow with the live expansion footprint; buying a parcel dilutes
  coverage until relit (tested).
- Coverage: 0.5 m sample grid inset 0.25 m; a point counts once however
  many fixtures overlap it. Exterior lamps never fake interior coverage.
- Level: `50 + round(50 × coverage) + min(8, 2 × upgraded posts)`,
  clamped 50..100 → `Sandbox.LightingLevel`.
- Demand: existing Phase 3 term `0.95 + 0.10 × level01`; unlit = 1.0,
  fully lit = +5% footfall.
- Reputation: rating = Σ placed repValue (cap 12, shown on cards/pill);
  drift `max(0, level01 − 0.5) × 0.04`/s through the existing single
  drift channel — 0 unlit, +0.02/s fully lit (size of a full decor set).
- **Non-mandatory contract:** no lights ⇒ coverage 0, level 50, demand
  factor 1.0, zero Rep drift — exactly the pre-Phase-4 store. Opening
  economy untouched ($260 start, $60 register). Lighting only ever adds.
- Cards state cost + "+N Rep · +x.x% footfall" (preview computed with the
  real coverage function, post-placement). Summary card shows grade
  (Unlit → Grandly lit), % lit, Rep, footfall, level. Demand pill shows
  `Light n%`; explain sheet and bottleneck hint name lighting plainly
  ("The shop floor is dim — pendants in Build → Lights…").
- Save: v5 additive `lights` array. Missing/null ⇒ unlit neutral.
  Damaged entries sanitize: unknown kinds dropped, duplicate ids ignored,
  invalid/occupied anchors return the fixture to the tray (never voided).

### Rendering (mobile perf)

Three layers, **no billboarding** (pools are fixed horizontal discs):
1. Emissive bulbs/shades/candles/globes.
2. Fake light pools on floor/pavement + sconce wall wash.
3. **Max 6 realtime point lights** (URP per-object cost on mobile):
   chandeliers first (largest radius), then pendants/sconces; street
   lamps are emissive + pool only. No shadows from realtime lights —
   pools carry the grounding.
Plus global grading by level: sun multiplier, ambient sky/equator/ground,
warm floor tint — exactly neutral at level 50.

## Nothing-generic polish

- **Cars:** flat side-profile sprites (sitting across bays) replaced with
  stylized 3D Baron Deco cars, nose-in: 1.72 × 3.5 m in a 2.1 m bay,
  sedan/hatch/pickup silhouettes, glass cabin, gold stripe + hubcaps,
  emissive headlights, taillights, grille, mirrors, contact shadow.
  VIP band/crest and turn-away FULL board re-seated.
- **Fixture identity:** ProduceTable (green valance, sloped crate tiers,
  brass scale), BakeryCase (striped valance, amber glow, glass, loaf
  trays — distinct from Bakery Counter dome), ElectronicsRack (charcoal
  header, cyan glow, headphones, console), AutoRack (steel header, tyre
  stack, oil cans, battery), GardenBench (planter boxes, seedlings,
  watering can), OpenShelf (cream header plaque, gold pinstripes).
- **Goods:** keyword silhouettes for the 161-product catalog (was mostly
  GenericBox) + new Jar and Bag product kinds.
- **Exterior/shell:** Deco lamp-post bases (plinth, collars, emissive
  globe, finial), shop windows glow with shelf/goods silhouettes +
  crossbar, marquee bulbs emissive, interior skirting/dado/picture rails
  on all walls, pilaster capitals/feet.
- **Messes:** wet sheen on spill/puddle discs.
- **UI:** 13 original medallions (burgundy disc, double gold rim) —
  4 lights, dedicated department icons (closing the Phase 3 alias gap:
  BakeryCounter/DrinksVending/DairyCase/HouseholdShelf), parking, sign,
  parcel, floor tile, guard post. Title v2.8.2; What's New updated.

## External assets & licences

**None.** No downloaded models were used. All geometry is original
procedural Baron Deco (`LowPolyKit`); medallions are original, generated
in-repo by `toolchain/make_phase4_medallions.py` (PIL) into
`Assets/_Project/Resources/Phase4/`. No third-party licence applies;
nothing external enters any parity pack. (CC0 downloads were permitted
but unnecessary — procedural kept style consistent and licence-clean.)

## Tests & frames

- EditMode: `Phase4LightingTests` (neutral contract, lifecycle, anchor
  conflicts, coverage math, level/Rep/demand, expansion dilution, save
  round-trip + damaged-save sanitize). Full suite green — see Phase 4
  report for exact counts.
- PlayMode: `Phase4CaptureTests` → proof frames beta_20–beta_24 in
  `proof/proof-frames-2.8.2-beta/` (unlit vs lit same camera, Lights
  cards, polished furniture, exterior cars/lamps), with assertions on
  views, realtime-light cap, demand pill, medallions, 3D cars.

## Known gaps

- Realtime lights capped at 6: fixtures beyond the cap still glow
  (emissive + pool) but don't add realtime light.
- Sconce pools are circular approximations on the floor.
- No day/night cycle; lighting reads as warmth/grade, by design.
