# Retail Baron 2.2 — Code work orders (revision 2: delta only)
Genesis Entertainment | 2026-12-19 | Supersedes revision 1; unassigned.
Baseline: M1 Prototype 2.1, versionCode 6, 60,159,622 bytes; report https://drive.google.com/file/d/1mQw-QGOatnWColbAYVTUvDHQvfIh5L0s/view. Review of actual WO3/WO5 source, APK and proof renders: both ZIPs valid; WO5 751 project files + README; APK SHA-256 matches. M1 reports 83 EditMode and 4 PlayMode proof suites passed; not independently rerun. Full source unavailable until WO4 or complete prepared commit is transferred. M1 says all three packs already applied and one 1,155-file commit awaits push. Both GitHub mains currently contain planning updates, not the full 2.1 code.

## Preserve completed systems
Do not implement again: camera pan/pinch/reset; fixture placement and reachability; eight fixture types/23 products/seven departments; goods assignment and restocking; small closed $200 sandbox, Quick Layout and setup checklist; width-locked HUD and five-button dock; approved splash/menu; single Baron registry; sprite stacking, articulated knees, rank-linked aging, existing character state animations; five store tiers, department price multipliers/margins, staff automation, reputation, decoration, campaigns, visible upgrades, parking/sign tiers, rival buyouts/passive income, 26 goals, offline cap and save migration; existing quips, effects and 13 SFX categories; Baron Engine v0.1 data-driven simulation/grid/economy/persistence foundations. Retain flat-vector style, portrait layout and approved UI positions; no forced ads, pay-to-win or mandatory energy.

## RB-C01 — Transfer and verify M1's completed commit (P0)
Do not reapply or recreate work already completed on M1's clone. Preferred intake: exact prepared commit via a trusted scoped push to a review branch, or export a complete cumulative source package/git bundle with base/commit SHA, manifest and deletion list. Missing WO4 archive is alternative. Keep existing unrelated HQ files and CI, preserve .meta GUIDs, reconcile with both main histories. Synchronize project files into retail-baron-unity root and HQ projects/RETAIL_BARON; compare normalized path hashes; no force push or partial overlay. M1 already provides PrototypeBuild.BuildAndroidApk; reconcile current CI to that entry point and document actual manual Gradle fallback; do not invent another builder. Verify clean import and tests, record exact provenance. No APK build unless authorized.
Acceptance: same complete project in both mains, source/hash manifest and commit IDs. M1 local completion is not remote integration.

## RB-C02 — Rendering defect fixes and profiling (P0/P1)
Retain existing camera math, grid and stacked rendering. Investigate proof defects: world sprites crossing HUD/picker, clipped frontage, large unoccupied camera area and oversized exterior sign. Correct sorting/canvas isolation, framing and safe area where needed; keep pan/pinch/reset and existing placement/pathing. Profile current 644-renderer proof scene and high-tier rush before changing architecture. Reuse existing shader keepers and validate artifact inclusion; no rebuild of already working shaders.
Acceptance: no UI occlusion, no pink materials, readable starter framing, controls unaffected; actual device performance recorded.

## RB-C03 — Small UI/onboarding corrections (P1)
Retain five-button dock, width-locked top bar, More sheet and sandbox checklist. Fix first goal/advice mismatch (scan customers and Running smoothly while closed), make current setup step the prominent goal until store opens. Use existing pictograms first instead of letter badges, fix goods picker padding and short reason text; keep button positions. Audit More sheet for discoverability; propose grouping only if needed, CEO approval before relocation. Existing Quick Layout and save grandfathering remain.
Acceptance: first-time player can open store and make first sale, no impossible pre-opening goals, no clipping on portrait devices, no re-teaching returning saves.

## RB-C04 — Animation finishing (P1)
Existing PuppetRig, StackMath, SliceStack, StackShear, knees, motion states and BaronRegistry are baseline. Integrate A04 pilot's real rear/side art and transitions; test foot planting and prop anchors. Fix only visible motion defects; retain working scan/stock/wave/hat-tip, aging and feedback. Improve individual car parking-to-departure continuity only if audit reveals seam. Preserve exactly one live Baron.
Acceptance: eight-heading proof and gait strip with true rear view, animation and registry regression tests; no blanket replacement.

## RB-C05 — Business depth beyond existing systems (P1)
Existing pricing, margins, inventory assignment, automatic restocking, staff, reputation and advertising are working foundation. Audit how much they affect profit and player choices before extending. Add genuinely missing depth in small increments: supplier choices (price vs reliability), clear operating costs and profit summary, optional employee/manager policies, meaningful demand differences across departments. Default automation should allow a young player to play without configuring these. Rebalance 26 goals around actual new departments/choices, not a second tutorial. Preserve 8h/50% offline rule and existing save migrations; deterministic tests for economic consequences, no duplicated cash/stock.
Acceptance: measurable different viable strategies, readable optional details, casual play remains viable. Each new mechanic approved for scope and mapped to visible feedback.

## RB-C05-BAL — Realistic prices, wages and economy (P1, CEO requirement)
Apply [the realistic economy balancing work order](REALISTIC_ECONOMY_BALANCING.md) across C05–C07. Research US market prices and wages, use believable sale units and recurring costs, tune business time, demand, starting funds, expansion and rewards as one system, and validate manual/automated/offline paths. Keep simple compact phone UI. Draft candidate catalog is not live. Complete Muse source integration first.

## RB-C06 — Genuine persistent empire (P1, new capability)
Existing three rival buyouts/passive income, tier growth and franchise progression stay. Extend from those to independently persistent store states and company-wide management; dynamic AI rival growth/decline and rankings driven by simulated outcomes, not arbitrary score. Growth vs new location choices, construction and acquisition, remote management/automation; define migration from owned rival records. Coordinate A06 only after interfaces agreed.
Acceptance: real multi-store persistence, ranks change from meaningful business decisions, no duplicate income, deterministic/offline tests. No redesign of existing Town solely for visual novelty; new navigation requires approval.

## RB-C07 — Long-term enjoyment (P1, extension)
Existing goals, rank rewards, decor, aging, quips and franchise milestones stay. Add only missing long-term breadth: optional challenges, meaningful achievements, fair cosmetic collections and alternate business growth paths. Tune goal chain from ~21 active/~26 casual minutes into satisfying milestones while preserving quick first-session rewards. Avoid repetitive grind, mandatory energy/timers or paid power. Coordinate A07 new art IDs.
Acceptance: distinguish early/mid/late progression and multiple strategies; no duplicate rewards or dead-end tasks.

## RB-C08 — Baron Engine validation (P2, deferred)
Baron Engine v0.1 is already delivered/documented. Do not rebuild engine. Only extract retail-specific assumptions where C05/C06 reveals need; prove reuse with small second configuration and regression tests. Defer major package refactoring until beta candidate stable.
Acceptance: existing simulation tests preserved; reuse proof without needless abstractions or new game project.

## RB-C09 — Device verification and final gate (P0)
M1 already ran editor tests, proof suites, artifact shader scan, debug APK packaging; independently rerun after source integration, not claim absent. Test delivered 2.1 on phone now (fresh and upgrade install, setup, gestures, save/offline/force close, UI occlusion, audio, high-tier performance and pink screen). After new changes rerun regressions on 16:9/19.5:9/20:9 portrait, actual midrange Android; aim stable 30+ FPS, APK under 95 MB. Record defects, evidence and provenance. CEO approves beta and any new build; debug APK is not Play-release signing.
Acceptance: no critical defects, actual device results and reproducible source; no beta claim from editor proof alone.

## Order
C01 and delivered-APK portion of C09 first. C02/C03 targeted defect fixes alongside A02/A03/A05; C04+A04 directional pilot; C05 then C06/C07 for real new depth. C08 deferred. C09 final gate after authorized build. All packages unassigned. No duplicate implementation of M1's completed work.
