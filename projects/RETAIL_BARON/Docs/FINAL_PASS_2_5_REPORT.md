# Retail Baron — Final Pre-2.5 Pass + Build Report

**Date:** 2026-12-20 · **Builder:** M1 · **Base:** canonical tree at W6 commit `3d61fa9`
· **Authority:** Mark's ruling on all eight W6-scan decisions — *"Do everything you
need in this pass"* (2026-12-20), which also released the W6 build hold.

## The candidate

| Item | Value |
|---|---|
| File | `~/workspace/retail-baron/unity-build/Retail_Baron_Unified_2_5.apk` |
| Version | **2.5 / versionCode 10** (`aapt2 dump badging`: `versionName='2.5' versionCode='10'`, package `com.genesisentertainment.retailbaron`, targetSdk 36) |
| Size | **69,958,483 B = 66.7 MiB** — 28.3 MiB under the 95 MB ceiling (2.4 was 66.7 MiB; the pass added one WAV and code, no art bulk) |
| SHA-256 | `290071ab55dd98805fae80a8035a456f006ce60fb431c07ef7d8218724bb46ed` |
| Signing | Android Debug certificate — **but a different debug keystore than 2.1–2.4** (cert SHA-256 `b72720b3…`; the `ffa90506…` keystore is no longer on this VM). **2.5 will not install over 2.4** — uninstall first (on-device save lost) or start fresh. Release keystore remains a CEO decision. |
| Build route | Unity 6000.3.30f1 batchmode `PrototypeBuild.BuildAndroidApk` export; Unity's own Gradle invocation failed on the known daemon-dispatch defect, so the generated Gradle project was finished with the established manual Gradle route (`assembleRelease --offline`, `JAVA_TOOL_OPTIONS` + jvmargs carrying `-Djava.net.preferIPv4Stack=true`): **BUILD SUCCESSFUL**, logs in `unity-build/logs-final25/` |

## Test evidence (on the exact tree that built)

- **EditMode: 228/228 passed, 0 failed** — `~/workspace/retail-baron/final-pass-test-evidence/editmode_final2_results.xml`
  (221 W-series baseline + 7 new `FinalPassTests`). First run was 227/228 — one new
  test placed decor on a cell outside the tier-3 floor; fixed to first-fit placement
  and re-run green. No baseline test removed or weakened.
- **PlayMode: 13/13 passed, 0 failed** (under `xvfb-run`) — `playmode_final1_results.xml`
  (12 baseline + 1 new `FinalPassCaptureTests`).
- **Shader scan: PASS.** UnityPy inventory: **56 shader objects**, full object-type
  census **identical to 2.4** (empty diff — `final-pass-test-evidence/shader_census_2_5.txt`
  vs `u07-u08-test-evidence/shader_census_2_4.txt`). All runtime `Shader.Find` targets
  present as strings: URP/Lit, URP/Unlit, URP/Simple Lit, RB/StackedSprite,
  Sprite-Unlit-Default, Sprites/Default.
- **Save schema unchanged (v4)** — no migration in this pass; the v3→v4 migration
  coverage from U08 still runs green inside the suite above.
- **One explained test change:** `W6ScanCaptureTests`' floor proof assumed the old
  all-ranks-white floor base. It now asserts the Unlit shader and equality with
  `StoreView.FloorTintForTier` for the sim's tier; the grime check (dirty strictly
  darker than clean) is unchanged in substance. Charter-noted.

## The pass, item by item

1. **Manager figure (scan VFX-3) — DONE.** A `PersonView` from the existing
   sprite-stack cast: stocker body, cream-waistcoat wash, maroon ledger board +
   cream page prop, gold MANAGER label. He walks a duties loop (till → first stocked
   shelf → stockroom → door) at cast speed with dwells. Hiring visibly changes the
   scene; the figure leaves when the manager does. **Branch managers stay
   sheet-only** — branches are headless by U03 design and have no store view.
   Proof: `final-pass-renders/f25_store_manager.png` (figure + MANAGER label
   in-frame; the suite also asserts presence, the Ledger prop, and > 0.3 m of
   measured movement).
2. **Cleanliness meter (VFX-1 remainder) — DONE.** "Tidy" pill under Settings:
   coloured face-dot + word (Tidy/Messy/Dirty) + % + thin bar, bands mirroring the
   Rep drift; tap opens the plain-language explainer. Visible in every proof frame
   ("● Tidy 93%"); the suite asserts the word follows `Sim.Cleanliness` (95 → Tidy,
   15 → Dirty). No new dock controls.
3. **Warehouse dressing (VFX-2) — DONE.** Stockroom along the back wall: floor mat,
   crates 2/4/6/8 by tier, second stacked row from T3, steel racks from T2, gold
   trim at T4; warehouse level is in the dress key so upgrades rebuild it at once.
   Proof: T1 counts asserted in-suite (2 crates, 0 racks); T3 frame
   `f25_store_manager.png` shows racks + crate stacks (6 crates, ≥2 rack posts
   asserted).
4. **Floor relight (deep-scan B1) — DONE, judged on frames.** The dressed floor
   renders on URP **Unlit** at its own values instead of a white-tinted URP Lit slab
   under the 1.18–1.35 key light — the fix is at the material level, not another
   tint patch. Before/after: `w6-scan-renders/w6_store_t1.png` →
   `final-pass-renders/f25_store_t1_relit.png`: the near-field bleach band is gone
   and the checker reads uniformly warm. Verdict: a real but modest improvement —
   kept, because it removes the defect at its source and is not worse anywhere.
5. **Real thiefCaught clip (SFX-1) — DONE.** `RB_SFX_ThiefCaught.wav`, synthesized
   for the slot (rising E6→G6→C7 "gotcha" sting + coin sparkle; 48 kHz mono, peak
   −2 dBFS, matching the WO-10 bank), wired into `SoundBank.thiefCaught`. The synth
   blip remains only as the never-silent fallback. The PlayMode suite asserts the
   bank slot holds the real clip (name + length > 0.3 s). No downloads, no external
   audio, no licensing.
6. **Copy micro-pass (R-1–R-4 + siblings) — DONE.** Sub-dollar trends deadband
   ("— about the same as last shift", muted; `LedgerTrends` semantics untouched);
   "Cost of goods sold" → "Cost of stock sold"; What's New rewritten for 2.5 behind
   the new `rb_whatsnew_25` gate, start card + menu read "v2.5 · One Company";
   "1 department stocked" / "1 customer served" plurals fixed; Goals subtitle names
   the real final rank ("The road to the Heart of the Empire").
7. **Derived-value caching (SM-1) — DONE.** `FootfallDemand`,
   `StockedDepartmentCount`, the static part of `RepDriftPerSec` and
   `CollectionRepSupport` memoised against a stamp; invalidation rides the `Shelf`
   Stock/Product/Placed setters (every caller, including tests and save restore)
   plus `SetDeptPrice`, `TryBuyUpgrade`, decor place/unplace and shelf creation.
   The cleanliness term stays live — it changes continuously and allocates nothing.
   Measurement: `FinalPassTests` proves 25 repeated reads cost exactly 1 computation
   (`DerivedComputations` counter) and that every mutation class invalidates; the
   full 228/13 suites green are the zero-behaviour-change proof, pacing guards
   included.
8. **Rank 6–8 floor tint (GFX-3) — DONE.** Dormant `TierDef.floorColorHex` applied
   via `StoreView.FloorTintForTier`: Ranks 1–5 stay pure white (approved look
   untouched); 6/7/8 blend halfway to white (violet / plum / bronze). Proof frames
   `f25_store_t6.png` and `f25_store_t7.png` read clearly distinct from T1's amber
   and from each other, in-palette and readable. Distinct per-tier tile ART remains
   an art order, by name.

## Deferred (by name, unchanged from the charter)

Timed bid auctions / RegionalMarket standings; physical branch visits and manual
branch layouts; physical multiple tills; new catalog products/departments incl.
Frozen Foods (needs the RB-A05-R art order); paid company milestones/titles (CEO
ruling); staff off-duty toggles; offline bill accrual; per-product price overrides;
rival ambience loops unslotted; staff firing; per-member staff visuals; branch
guards; per-catch guard XP; per-tier floor-tile art for Ranks 6–8 (tints now
applied); Ceremonial/Winter Baron outfits. Nothing above was faked or half-shipped
in this pass.

## Label discipline

This APK is the **2.5 candidate**: the consolidated line plus the full W6 decision
list, compiled and test-verified, ready for closed testing. It is **not**
device-proven — no build of this line has run on a physical phone (editor renders,
logic tests and static artifact scans only). The phone verdict — install (fresh,
per the signing note above), first five minutes, hire a manager, catch a thief —
remains the next gate, and it is Mark's.
