# Retail Baron — consistency / style / quality audit (WO-01 → WO-10)

Date: 2026-12-08 · Scope: `deliverables/` only, read-only audit (READMEs, counts,
filenames, GLB JSON chunks, preview spot-checks). No deliverables modified.

## Executive summary

All 10 work orders are complete and individually coherent, but they were produced by
**two different pipelines with two different looks**, and it shows at the seams:

1. **WO-01–06** — procedural, smooth-shaded, vertex-colour GLBs, **no UVs, no textures,
   no outlines**, Baloo 2 + Nunito. High tri counts (Option D), no LODs.
2. **WO-07** — flat-shaded GLBs with UVs + palette/spine/sign textures (nearest
   sampling), LOD1s, outlined toon-style renders, Playfair Display + Pacifico sign faces.
3. **WO-08** — true-vector UI, 3 px navy (#0B1120) outline on everything, Fredoka +
   Nunito. This is currently the most "finished game UI" looking package.
4. **WO-09** — 64 px sprite-sheet VFX on the brand palette; **WO-10** — fully
   synthesized audio, well documented.

The single biggest style decision for polish: **pick one shading language** — either
(a) add a navy outline / toon treatment to the 3D (matching WO-07 renders + WO-08 UI), or
(b) soften WO-07/08 toward the smooth un-outlined 3D. Option (a) is almost certainly
cheaper (shader/material pass) and matches the strongest existing 2D work. Everything
below is ordered so quick wins land first.

---

## 1. Naming conventions

Mostly good: `RB_<CAT>_<Name>_<Variant>` holds across CHR/ENV/PRD/RIV/UI/VFX/SFX/MUS.
Inconsistencies:

| Issue | Evidence | Fix |
|---|---|---|
| Rival sub-coding differs | WO-06 spells it out (`RB_RIV_VoltageLaptopTable`), WO-07 uses codes (`RB_RIV_PQ_WallBookcase`, `RB_RIV_BS_Stem_Rose`), WO-03 uses `RB_CHR_RivalStaff_Voltage/PageQuill/BloomStem` | Pick one: recommend spelled-out store name everywhere (`Voltage`, `PageQuill`, `BloomStem`) since WO-03/WO-06 already use it; rename WO-07 PQ/BS or add alias manifest |
| Variant suffix style | `Shopper_Variant01–20` (zero-padded) vs `Cashier_Variant1–3` / `Stocker_Variant1–3` (not padded); parts use `BottomChinos_Average` (underscore) vs `BodyAverageTall` / `AccBackpack` (camel-joined) | Zero-pad all variants; decide underscore-before-variant and apply on next rebuild |
| Material naming | WO-01–06: `RB_VertexColour`, `RB_Gold`, `RB_EmissiveCyan`, `RB_Glass`; WO-07: `RB_MAT_palette`, `RB_MAT_foliage`, `RB_MAT_metal`, `RB_MAT_glow`, `RB_MAT_spinesA/B`, `RB_MAT_sign_pq/bs` | Adopt `RB_MAT_<Name>` everywhere; rename WO-01–06 materials in the generator |
| Folder layout | WO-01–06: `glb/ previews/ source/` (+ counts at deliverables root); WO-07/08: `out/{glb,previews,renders,textures,svg,png,…}` + `src/` + `fonts/`; WO-09: `sheets/ spec/ runtime/ previews/ src/`; WO-10: `ogg/ m4a/ flac/ preview/ src/` | One package template for the final sprite/asset pack; flatten `out/` |
| README/counts placement | `README_WO-01-03.md` etc. at root for WO-01–06; inside folder for WO-07–10; counts as `WO-01-03_counts.csv`, `WO-04-05_counts.csv`, `WO-06_counts.csv`, WO-07 `out/RB_RIV_Counts.{csv,md,json}`, WO-08 `out/manifest.csv`, WO-10 `loudness_report.csv` | Single `manifest.csv` schema for the whole game (id, file, tris LOD0/LOD1, materials, dims, bytes) |
| Source duplication | Identical `rb_lib.py`/`rb_characters.py`/`rb_brand.py` copied into WO-01–06 `source/` folders (85 non-`RB_` files total, mostly these + fonts) | One shared `src/` at project root; per-WO folders keep only their builder. Copies will drift |
| Preview naming | `previews/` vs `out/previews/` vs `out/renders/` vs `out/mockups/`; `_390x844`, `_1170x2532`, `_gamecam`, `_34`, `_Detail`, `ContactSheet_PQ.png` (no `RB_` prefix) | Standard preview set per WO: assembled 390×844, assembled landscape/detail, per-asset sheet — same suffixes |

## 2. Pivot / scale / coordinate conventions

- **Agree:** metres, Y-up, front faces +Z, pivot at floor/base centre (WO-01–07 all state it).
- **Assembled-scene origin differs:** WO-07 store space is corner-origin
  (`x 0..11, z 0 = back wall … 13 = front`, slot centres x 2.05/5.5/8.95, z 2.4/5.2/8.0),
  while WO-04/WO-06 assembled scenes are built around a centred origin. Engine import
  needs a per-store offset table, or re-export WO-07 scenes centred. **This is the most
  likely integration bug.**
- **Documented pivot exceptions:** WO-06 drone rotor pivots at hub (correct, for spinning);
  WO-07 hanging fern pivots at its hook (correct); WO-06 TV wall pivots at floor centre
  of an 8.0 m wall (not a fixture pivot); WO-07 counter bbox is 2.68 m tall because the
  `CarvedSign` node rides along (counter itself 0.98 m) — will break naive bbox-based placement.
- **Scale check:** shoppers 1.12/1.28 m, Baron 1.35 m (1.60 m with hat), products
  ≤0.24×0.30 m footprint / ≤0.40 m tall, stems ~0.45 m — consistent.
- **Fixture-envelope breaches** (spec 1.5×0.8 m, ≤1.3 m tall): WO-04 gondola
  1.54×0.86×1.37 m; WO-07 wall bookcase 2.12×1.9 m, double bookcase 1.54×1.36 m,
  reading nook 2.39×1.5 m footprint, display table 2.11 m wide, counter 2.0 m,
  wrap counter 1.8 m, palm 1.72 m tall, fiddle fig 1.63 m. Some are intentional
  (wall units, decor), but pathing/grid code must not assume the envelope.
- **Flower scale cheat:** WO-07 stems are instanced at 1.5× in the assembled store
  (authored ~0.45 m). Fine, but the scale lives only in the instancing JSON — easy to lose.
- WO-02 tops/bottoms/shoes are fitted at Tall height only; Short variants reuse them
  (README admits exact Short fitting needs regeneration).

## 3. Palette

Brand anchors are respected in spirit but not locked:

- Gold `#FACC15` and navy `#0B1120` are the most-used documented colours (WO-08/09);
  Baron red `#7F1D1D` appears rarely in docs, while brighter reds (`#DC2626`, `#F87171`)
  do the visible work in VFX/UI. Decide whether `#7F1D1D` is a real gameplay colour or
  logo-only, and document the ramp (WO-09 already uses tints of the anchors — formalise it).
- **Two cyans:** brand/VFX cyan `#38BDF8` vs Voltage cyan `#22D3EE` (+ magenta `#D946EF`).
  Defensible as rival identity, but the WO-06 emissive material is named
  `RB_EmissiveCyan` — same name as WO-04's brand-cyan emissive. Rename to
  `RB_MAT_EmissiveVoltageCyan` or unify the cyan.
- Department colours (WO-04 gondola tints), rival accents (burnt orange `#B45309`,
  pink `#F472B6`, leaf green `#166534`), skin/hair palettes (WO-02 JSON) and WO-07's
  256 px palette texture are four separate colour systems with no master palette file.
  WO-07's palette texture is effectively a fifth, hidden one.
- WO-05 product-icon background tiles are pastel tints that appear nowhere else.

**Fix:** one `palette.json` (brand, departments, rivals, skin/hair, UI states, VFX tints)
that every generator reads; WO-07 palette texture regenerated from it.

## 4. Fonts / typography roles

Five families across the game: **Baloo 2** (WO-01 display/numbers), **Fredoka**
(WO-08 labels/banners — SemiBold 20, Bold 30), **Nunito** (shared UI sans, shipped
twice: WO-01 and WO-08, different weight sets), **Playfair Display + Pacifico**
(WO-07 sign faces only).

- Baloo 2 vs Fredoka is a direct role collision: both are rounded display faces.
  The logo/portraits (WO-01) and the entire UI (WO-08) will look like different games
  until one wins. Fredoka has more shipped surface area (all UI text is outlined
  Fredoka); Baloo 2 owns the logo. Recommend: Fredoka for UI/numbers, keep Baloo 2
  only if the logo is re-cut in it deliberately — or re-cut logo in Fredoka.
- Playfair/Pacifico are fine as in-world signage (bookshop/florist identity) — keep,
  but scope them explicitly as "diegetic signage only" in the style guide.
- WO-08 SVG text is converted to outlines (good); WO-01 logo SVG exists only for the
  horizontal lockup — stacked logo is PNG-only.

## 5. Outline / shading mismatch (3D vs 2D) — the headline issue

Measured from GLB JSON chunks:

| | WO-01–06 (205 GLBs) | WO-07 (36 GLBs) |
|---|---|---|
| Vertex colour `COLOR_0` | 100% | 0% |
| UVs `TEXCOORD_0` | **0%** | 100% |
| Embedded images | 0 | 100% |
| Shading | smooth (welded, averaged normals) | flat (split verts, per counts sheet) |
| Materials/asset | 1–3 (`RB_VertexColour` + emissive/gold/glass) | 1–3 (`RB_MAT_*`, textured) |
| Outlines | none | outlined toon look in renders |
| LOD1 | none | all assets |

2D side: WO-08 icons/kit have a **3 px navy outline on every shape**; WO-05 product
icons have **no outline** on pastel tiles; WO-01 portraits/logo are flat un-outlined;
WO-09 sprites are soft/glowy. So at runtime a player sees: smooth un-outlined 3D
characters, flat outlined rival stores, outlined UI, un-outlined product icons.
That reads as three art styles.

Cheapest unification, in order:
1. **Toon/outline pass on WO-01–06 in-engine** (inverted-hull or post-process edge
   detection in navy `#0B1120`, width matched to WO-08's 3 px at 390-wide reference).
   No asset rebuild; instantly marries 3D to UI + WO-07 renders.
2. Re-render all previews through one renderer/camera/lighting rig so packages are
   visually comparable (current previews range from WO-04's small off-centre
   390×844 shot to WO-07's polished game-cam renders to WO-08's full mockups).
3. Only if (1) fails the device test: bake outlines/AO into vertex colour or textures.

## 6. Stand-ins still in the packages

All documented, all now unblocked because the referenced WOs exist:

- WO-08 splash "RETAIL BARON" wordmark → swap in WO-01 logo; WO-08 mockup backdrop
  → WO-04 scene; WO-08 storefront facades/Baron/shoppers drawn from descriptions
  → check against WO-01/06/07 finals.
- WO-07 assembled-scene shell (`Shell_StandIn`: floor/walls/windows/door mat/sconces/
  pendants) → WO-04 walls kit.
- WO-09 preview backdrop (stand-in Tier 1 scene) → re-render over WO-04.
- WO-06 TV screens are emissive vertex colour with graphic blocks; the real
  512×288 textures need engine-side assignment (no UVs to bind them to).
- WO-04 checkout conveyor "scroll via UV offset" — same UV problem; belt is slat geometry.
- WO-10 README says masters are `wav/`; actual masters are `flac/` (Part 2 README
  explains, Part 1 README doesn't). Fix the doc.

## 7. UVs / textures / materials

- WO-01–06 have **zero UVs and zero textures** — no character atlas (512 px planned),
  no environment atlas (1024 px planned), floor/wall patterns are geometry
  (10,368 tris of floor tiles in the Tier 5 budget), no roughness/AO variation,
  palette swaps are vertex-colour replacement.
- WO-07 is the opposite: palette texture (nearest sampling) + spine atlases + sign
  faces, no vertex colour. Two material pipelines to support in-engine.
- Emissive/glass/gold are separate materials in WO-01–06 (up to ~3/asset, fine),
  but material *names* collide across different colours (cyan, above).
- WO-07 point lights live in node `extras`; WO-01–06 have no light metadata —
  lighting rig will be authored per store unless standardised.

## 8. LOD coverage & triangle budgets

- **LOD1 exists only in WO-07** (17 LOD1 files + scenes; ratios 0.24–0.64).
  WO-01–06 — including the most expensive assets in the game — have none (Option D).
- Actuals vs original budgets: Baron 6,520 (budget 5–6k); shoppers 4,536–6,084
  (1.5–2.5k); staff 4,992–6,160 (2–3k); products 248–828, avg ~582 (50–300);
  WO-04 fixtures up to 2,568; WO-06 headphone rack/speaker plinth/drone ~3.1–3.5k.
  WO-07 is the leanest package (fixtures 408–1,434; stems 60–101).
- Scene: Tier 5 rush ~221k tris vs raised 170–190k estimate; draw calls ~75
  **only if** instanced/merged (WO-07 Bloom & Stem is 337 draw calls uninstanced,
  6 for stems with GPU instancing — instancing is load-bearing everywhere).
- File size: animated characters ~500–650 KB each because all 16 clips are embedded
  in the Baron, 20 shoppers and 9 staff. One shared animation-library GLB + clip
  stripping is a large, easy win. WO-02 folder is 16 MB of the ~30 MB 3D total.
- Device-test FPS is still the open gate for whether Option D ships.

## 9. Icon style mismatch (WO-05 vs WO-08)

- WO-08: true vector SVG (128 grid, 3 px navy outline, corner radius 10, top-left
  shine), PNG 1x/2x/3x, legibility-proved at 28/44 px.
- WO-05: flat un-outlined shapes on pastel rounded tiles; the "SVG" is a wrapper
  that references the 3x PNG by external `href` (breaks if the PNG moves; not a
  real vector). Same nominal sizes (128/256/384) but different visual weight,
  background treatment and corner radius (tile rx 72/384 vs WO-08 radius 10/128).
- Product icons will sit next to HUD/upgrade icons in labels/baskets/upgrade sheet —
  this is a visible, everyday mismatch. Redraw WO-05 icons in the WO-08 system
  (navy outline, shine, no pastel tile or tile = kit chip) as true vectors.

## 10. Quality weak spots (from previews/counts)

- **Characters (WO-01–03):** boxy square sleeves/shoulders and slab torsos read
  "procedural" next to WO-07/08 polish; faces are simple (dot eyes, blush) — fine at
  60 px, weak in portraits/close-ups; hair is cap-like. Biggest quality-per-effort
  target after outlines: sleeve/shoulder shaping + face detail pass.
- **WO-04 previews** undersell the assets (assembled 390×844 render is small,
  off-centre, washed out vs WO-07's game-cam renders). Re-render before judging.
- **WO-01 brand:** stacked logo PNG-only; crown-over-A alignment was noted as
  imperfect in earlier work; portraits vs 3D Baron consistency unverified.
- **WO-06:** fixtures are detailed but tri-heavy for their size; neon sign letters
  are tube geometry (good) but there's no sign-face texture fallback.
- **WO-07:** renders are the polish benchmark, but flat shading + nearest-sampled
  palette may look crunchy next to smooth WO-01–06 in the same frame; stems at
  1.5× in-scene; several fixtures breach the grid envelope (above).
- **WO-08:** strongest package; main risks are the stand-ins and Fredoka/Baloo clash.
- **WO-09:** sprites are 64 px cells — check crispness on 3x screens; previews over
  stand-in backdrop flatter/differ from real scene contrast.
- **WO-10:** fully synthesized (no clearance risk) but synth timbre is the quality
  question; ambience at −24 LUFS and quiet UI/footsteps are deliberate — verify in
  a real mix, not solo. M4A loop padding needs `LOOPLENGTH` handling (documented).

---

## Prioritized fix list

### Quick wins (docs / swaps / small rebuilds)
1. Swap stand-ins: WO-01 logo into WO-08 splash; WO-04 scene into WO-08 mockups +
   WO-09 previews; WO-04 shell into WO-07 scenes. Re-render affected previews.
2. Fix WO-10 README `wav/` → `flac/`; note M4A loop-padding in integration doc.
3. Publish one `palette.json` + one-page style guide (anchors, dept/rival colours,
   cyan ruling, font roles: one display face, Nunito body, Playfair/Pacifico diegetic-only).
4. Rename colliding/differing materials (`RB_MAT_*` scheme; Voltage cyan distinct name)
   in generators; zero-pad variant suffixes on next rebuild.
5. Shared animation-library GLB; strip embedded clips from character GLBs.
6. One manifest schema + one package layout template; flatten `out/`; de-duplicate `source/`.
7. Re-render WO-01–06 previews through the WO-07-style game camera for honest comparison.

### Bigger work (style unification + performance)
8. **Outline/toon pass for WO-01–06** matched to WO-08's 3 px navy outline — the
   single change that makes 3D + WO-07 + UI read as one game. Validate on device test.
9. **Redraw WO-05 product icons** in the WO-08 icon system as true vectors.
10. **UVs + atlases for WO-01–06** (character 512, environment 1024, product atlas):
    enables TV/belt/sign textures, baked floor/wall patterns (frees ~10k tris),
    AO/roughness variation, and a shared material pipeline with WO-07.
11. **LOD1 for WO-01–06**, characters first (biggest scene cost), then products/decor;
    target WO-07's 0.44–0.64 ratios. Gate on device-test FPS.
12. Character quality pass: shoulders/sleeves, face/hair detail, Short-height part fitting.
13. Reconcile assembled-scene origins (WO-07 corner-origin vs centred) and fixture
    envelope breaches before engine integration; document per-store offsets if kept.
14. Decide Baloo 2 vs Fredoka and re-cut the loser (logo or UI labels/banners).

### Explicitly fine as-is
- Naming prefix/category system, pivot/scale conventions (exceptions documented),
  WO-07 LOD/instancing approach, WO-08 icon system + 9-slice kit, WO-09 spec/runtime
  + pooling, WO-10 loudness/loop discipline, no-baked-text rule (genre/price/name
  panels blank with sockets; only store-identity signage is baked).
