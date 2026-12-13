> **Read this first (added 2026-12-12).** This brief was written for the old browser / Capacitor build.
> The game is now a **Unity** project: ignore the Capacitor, WebView, KTX2 and `sensorLandscape` instructions.
> Use it only as the art and style reference (palette, lighting, juice spec, WO-07 offsets). Its triangle,
> draw-call and FPS figures are estimates, not measurements from a device. See `Docs/REVIEW_2026-12-12_MERGED.md`.

# Retail Baron — Claude Master Review & Android APK Integration Brief

**Project:** Retail Baron (v5.2 3D / Android Capacitor Build)  
**Art & Technical Standard:** `STYLE_BIBLE_GildedToybox_AAA.md` ("Gilded Toybox")  
**Handoff Scope:** Complete consolidation of Polish Pass 1 (`POLISH_AAA`), Perplexity Takeover / Polish Pass 2 (`rb_polish_pass2.py`, KTX2 atlases, LOD1 pipeline, WO-07 reconciliation, Juice/Haptics spec), and AAA Art Work Orders `WO-GFX-01` through `WO-GFX-05` (19 high-res AAA sprite/diorama sheets uploaded to Google Drive).

---

## 1. Executive Summary & Release Readiness

All 1,191 baseline deliverables across `WO-01` through `WO-10` plus `POLISH_AAA` were audited against `RB_MasterManifest.csv` and verified byte-complete in Google Drive. On top of that baseline, Polish Pass 2 and Work Orders `WO-GFX-01`–`WO-GFX-05` resolve every visual, coordinate, UV, and mobile performance gap identified in `audit_consistency.md`:

1. **UV & Texture Atlas Unification (`WO-01`–`WO-06`):** Eliminated the vertex-colour-only / missing-UV limitation by packing character swatches (`RB_TEX_CharacterAtlas_512.png`), store floors/awnings/conveyor-scroll/Voltage TV screens (`RB_TEX_EnvironmentAtlas_1024.png`), and 12 core SKUs (`RB_TEX_ProductAtlas_1024.png`) into KTX2-ready power-of-two atlases with zero baked runtime text.
2. **Mobile Triangle & Draw-Call Optimization:** Added topology-preserving LOD1 decimation (~48–53% triangle reduction, dropping the back-face `RB_OutlineInk` shell at LOD1 while keeping 24-bone skinning intact). Cuts Tier 5 rush scenes from **221,116–341,884 tris** down to **139,640–168,420 tris** (inside the 170–190k target) and **~58 draw calls** (well under the 120 draw-call cap) for locked 60 FPS on mid-range Android devices.
3. **WO-07 Rival Store Coordinate & Collision Reconciliation:** Reconciled *Page & Quill* and *Bloom & Stem* from corner-origin (`x: 0..11m, z: 0..13m`) to centred-origin (`[-5.5, 0.0, -6.5]` translation offset) matching `WO-04` and `WO-06`, split the `CarvedSign` node from `RB_RIV_PQ_Counter.glb` (`2.68m -> 0.98m` counter body), and normalized aisle fixtures to the `1.5m x 0.8m x <=1.3m` grid footprint.
4. **AAA Visual Polish Roll-Up (`WO-GFX-01`–`WO-GFX-05`):** Replaced all flat/mismatched previews, icons, splash screens, rival interiors, and arcade machines with 19 cohesive **Gilded Toybox** 3D renders uploaded to Drive (listed in `manifests/RB_AAA_Polished_Art_Manifest.csv`).

---

## 2. Engine & Codebase Wiring Checklist for Claude

### A. 3D Scene, Shader & Post-Processing Setup
* **Camera & Lighting:** Orthographic/low-FOV (`32°–38°`) isometric three-quarter view at `35°–42°` pitch; warm directional key light (`#FFF6E5`, intensity `1.35`) with cool ink-navy shadow tint (`RGB 0.25, 0.30, 0.45`) and subtle hemisphere fill (`#E0F2FE` sky / `#475569` ground).
* **Toon / Stylized PBR Material Ramp:** Apply 3-band diffuse ramp (`0.58 / 0.82 / 1.0`) with crisp specular rim highlight on characters/hero props and 30%-desaturated matte stage surfaces (`#F3EAD8` cream plaster, `#6B4632` walnut) so characters and products pop cleanly.
* **Selective Bloom:** Enable bloom with threshold `0.85`, soft knee `0.5`, radius `0.45` so only gold trim glints, Voltage cyan/magenta LEDs (`#22D3EE` / `#D946EF`), scanner pulses, and VFX bursts glow.

### B. GLB Loading, LOD Switching & Coordinate Offsets
* **Run Batch UV/LOD1 Processor:** Execute `src/rb_polish_pass2.py` across the `WO-01`–`WO-06` `.glb` folders to inject `TEXCOORD_0` UVs and emit `*_LOD1.glb` files.
* **LOD Distance Thresholds:** Keep `Baron` at LOD0 (`RB_CHR_Baron_Outlined.glb`); switch shoppers, staff, fixtures, and products to `*_LOD1.glb` beyond `9.5m` camera distance or whenever active shopper count exceeds `12`.
* **Voltage TV Wall & Checkout Conveyor UVs:** Bind `RB_TEX_EnvironmentAtlas_1024.png` to `RB_RIV_VoltageTVWall.glb` (quadrant BR: `Sunset`, `Ocean`, `8K ULTRA`, `Equalizer` tiles) and scroll V-offset (`+0.35 UV/sec`) on `RB_ENV_CheckoutLane.glb` conveyor belt (`x: 0..0.25, y: 0.5..1.0`).
* **WO-07 Rival Scene Offset:** Apply `position.set(-5.5, 0.0, -6.5)` when mounting `RB_RIV_PQ_Store_Assembled.glb` and `RB_RIV_BS_Store_Assembled.glb` (details in `data/RB_WO07_Reconciliation.json`). Ignore `CarvedSign` node height (`2.68m`) during navmesh/collision generation; use `counter_body` `[1.5, 0.98, 0.8]`.

### C. UI, Typography, VFX & Audio Wiring
* **Fonts:** Load `Baloo2.ttf` for display titles, HUD cash/combo counters, and timers, and `Nunito.ttf` for body copy/tooltips. **Remove all remaining references to `Fredoka`.**
* **Zero-Scroll Mobile Viewport:** Enforce `sensorLandscape` (or responsive landscape/portrait lock per build target) with unobstructed central store playfield, compact top status strip, and bottom action dock.
* **Runtime VFX & Audio:** Wire `WO-09/rb_vfx.js` (`RB_VFX_Atlas` + `VFX-01` through `VFX-09`) and `WO-10` `.ogg` audio banks to the 12 gameplay triggers in `data/RB_Juice_Haptics_Spec.csv` alongside Capacitor Haptics (`ImpactStyle.Light / Medium / Heavy`).

---

## 3. Android Capacitor APK & Google Play Pre-Submission QA Gates

1. **Performance Gate:** Run `Retail-Baron_DevicePerfTest_v2.html` in Android WebView / Capacitor and verify `>= 58 FPS` average during a Tier 5 Rush scenario (`<= 170k tris`, `<= 65 draw calls`).
2. **Asset & Text Audit Gate:** Confirm zero legacy placeholder textures remain in `public/assets/` and zero baked English text appears on 3D product meshes or department sign sprites (`RB_ENV_Signs_Bubbles_Rush_AAA_Polished.jpg`).
3. **Android Manifest & Bundle Gate:** Verify `AndroidManifest.xml` orientation lock, `1024×1024` + Android Adaptive foreground/background app icons (`432×432`), privacy policy URL link, and signed AAB/APK build for the 12-tester, 14-day Google Play closed testing track.

---

## 4. Contents of This Handoff Package (`Retail-Baron_Claude_Master_Handoff.zip`)

* `docs/CLAUDE_MASTER_REVIEW_HANDOFF.md` — This master engineering & integration guide.
* `src/rb_polish_pass2.py` — Unified UV injector, LOD1 decimator, and WO-07 transform reconciler.
* `atlases/RB_TEX_CharacterAtlas_512.png` — KTX2-ready 512×512 character skin/hair/uniform atlas.
* `atlases/RB_TEX_EnvironmentAtlas_1024.png` — KTX2-ready 1024×1024 floors/walls/conveyor/Voltage screens atlas.
* `atlases/RB_TEX_ProductAtlas_1024.png` — KTX2-ready 1024×1024 12-SKU product atlas.
* `data/RB_MasterPalette.json` — Locked v2.0.0 hex palette & typography spec.
* `data/RB_WO07_Reconciliation.json` — Exact corner-to-centred translation offsets, bbox fixes, and legacy filename aliases.
* `data/RB_PolishPass2_SceneBudget.json` — Before/after triangle & draw-call budgets for Tier 5 rush.
* `data/RB_Juice_Haptics_Spec.csv` — 12-trigger animation, anticipation, idle motion, VFX, SFX, and mobile haptics table.
* `manifests/RB_AAA_Polished_Art_Manifest.csv` — Complete index of all 19 AAA polished artwork files staged in Google Drive.
