# Retail Baron — WO-01, WO-02, WO-03 delivery (v2: detailed & smooth)

v2 upgrade: smooth shading throughout (welded vertices, averaged normals on all curved
parts; flat shading only on box-like parts), ~2.3x triangle density, smooth skinning
weights blending across joints, and a detail pass (coat piping/waistcoat pattern/watch
chain/moustache curls on the Baron; eye highlights/eyelids/inner ears; hair strands;
collars/hems/cuffs/pockets/belts/buckles/laces on clothing; accessory and prop detail).
Triangle counts now: Baron 6,520; shopper variants 4,536–6,084; staff 4,992–6,160 —
deliberately above the original mobile budgets for detail; use LODs/instancing in-engine
(20 detailed shoppers alone would exceed the 150k scene budget).

Built procedurally (Python source in each work order's `source/` folder — re-running
`build_wo01_03.py` regenerates every asset). All 3D assets are glTF 2.0 `.glb`,
Y-up, metres, facing +Z, pivot at floor centre, vertex-coloured (1 material per
character; Baron 2 incl. metallic gold), named `RB_<CAT>_<Name>_<Variant>`.

## WO-01 — Foundation, the Baron & brand identity (CHR-01; UI-01, 02, 09, 12)
- `glb/RB_CHR_Baron.glb` — 1.35 m body (1.60 m incl. top hat), 6,520 tris, red tailcoat/gold waistcoat/3 buttons, top hat + red band, gold
  monocle + chain, curled moustache, cane with gold knob.
- Morph targets: `proud`, `delighted`, `worried`. All 16 animation clips embedded.
- Shared rig `RB_SharedRig`: 24 bones (≤30 budget) — Root, Hips, Spine, Chest, Neck,
  Head, Shoulder/UpperArm/Forearm/Hand ×2, Thigh/Shin/Foot ×2, Prop_L/R, Hat, ChestProp.
  Smooth skinning (weights blend across joints, within the 4-weight limit), documented in `source/rb_lib.py`.
- Proof slice renders (Baron + shopper + gondola + apples) at 390×844 and landscape
  in `previews/`, plus Baron turntable.
- UI-01 logo horizontal + stacked (PNG; horizontal also SVG), crown over the A of BARON,
  gold on navy. UI-02 app icon: 1024 master + 512/192/180/167/152/120/87/80/60/40,
  Android adaptive foreground/background 432. UI-09 portraits ×4 (welcome/delighted/
  worried/thinking, 1024 transparent PNG) + contact sheet.
- UI-12 typography: **Baloo 2** (rounded display, numbers/titles) + **Nunito** (UI sans),
  both SIL OFL — font files and licences included (`Baloo2.ttf`, `Nunito.ttf`, `OFL-*.txt`).

## WO-02 — Shopper kit & props (CHR-02, CHR-03) — full kit, not just core
108 GLBs:
- Bodies: 3 builds (Slim/Average/Stout) × 2 heights (1.12 m / 1.28 m), face sets
  (happy/neutral/angry), 6 skin tones + 8 hair colours in `RB_CHR_Shopper_Palette.json`
  (palette swap = vertex-colour replacement).
- Parts, each skinned to the shared rig: 8 hairstyles; 10 tops × 3 builds; 6 bottoms × 3
  builds; 4 shoes × 3 builds; 6 accessories (glasses, beanie, cap, backpack, headphones,
  handbag). Tops/bottoms/shoes are fitted per build at Tall height; Short uses the same
  parts on the 1.12 m rig (regenerate via source for exact Short fitting if needed).
- **20 baked assembled variants** (`RB_CHR_Shopper_Variant01–20.glb`), 4.5–6.1k tris each (detailed v2, above the original 1.5–2.5k budget), each with all 16 clips — so both the modular and the
  baked-variant runtime options from the work order are covered.
- Props (static, base-centre pivot): basket Empty/Half/Full, paper bag, phone
  (emissive screen material).
- Previews: 20-variant sheet, Variant 02 turntable, prop renders.

## WO-03 — Staff, rival outfits & animation (CHR-04, 05, 06 + 16 clips)
- Cashier ×3 variants (navy uniform, blue apron, gold cap + name tag), stocker ×3
  (green apron, gloves, gold cap, carried box with department-colour label),
  rival staff: Voltage (blue polo, lanyard + ID, headphones), Page & Quill (cardigan,
  reading glasses, held book), Bloom & Stem (green apron, pink gloves, flower behind ear).
  5.0–6.2k tris each (detailed v2, above the original 2–3k budget).
- 16 clips, 30 fps, in-place, embedded in the Baron, all 20 shoppers, and all 9 staff:
  Walk, WalkWithBasket, Hurry, Idle, BrowseAndPick, WaitInLine, Impatient,
  PayAndLeaveHappy, Walkout, Scan, HandOverBag, CarryBox, Restock, BaronIdle,
  BaronCelebrate, BaronWorried. Durations/loops/triggers in `RB_CHR_AnimationManifest.json`.
- Previews: staff/rival sheet, cashier turntable, animation contact sheet (8 posed clips).

## Validation performed
- All 118 GLBs parse with pygltflib (glTF 2.0); representative files load in trimesh;
  no non-finite vertex data; bounds checked (Baron 1.60 m incl. hat, shopper ≤1.34 m incl. hair).
- Triangle counts per file in `WO-01-03_counts.csv`.
- Animation poses rendered through the rig (FK) and visually checked.

## Known limits / next polish
- Smooth-shaded procedural geometry with vertex colour; no painted textures/atlases yet.
  Add the 512 px character atlas pass later if soft gradients/patterns are wanted.
- Detailed v2 counts exceed the original per-character tri budgets (see header);
  generate LOD1/LOD2 from the same source before shipping on mid-range phones.
- File size ~550–650 KB per animated character (16 clips × 30 fps + flat-shaded
  vertices). Strip unused clips per character at import, or share one animation
  library GLB, to cut this sharply.
- LOD1 not yet generated (planned with WO-04 fixtures, per the work-order plan).
