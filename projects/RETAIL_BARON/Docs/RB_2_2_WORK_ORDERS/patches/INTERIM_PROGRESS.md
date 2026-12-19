# Interim development — actual WO5 source patches
2026-12-19 | C03 and C02 proof harness | staged, not yet merged into playable source.

C01 remains first: exact Muse 2.1 prepared commit has not arrived in either GitHub repository or Drive folder. Do not treat these patches as a replacement for WO4/full 1,155-file commit. Preserve the existing delivered APK and source; no build authorized.

## Changes prepared against exact source files from Muse's WO5
1. RB-C03-setup-hud.patch: StoreSimulation.cs, GameHud.cs, GameHudProto21.cs, Proto21Tests.cs. NewGame returns closed rather than relying on GameLoop to close it. A shared derived sandbox setup stage now drives the goal ribbon, setup checklist and first-open rule; show "Store closed" rather than misleading trading advice; hide obsolete two-starter-shelf coach until opening. Goods picker distinguishes assigned/stocked, uses Choose instead of Stock it, wraps text and expands the third line's available space. Includes an EditMode regression for blank start, unplaced fixture, goods, restock, save restore and completed state; no save schema change or UI relocation.
2. RB-C02-C03-proof-tests.patch: three existing PlayMode test files. Actual GameHud.Build sets ScreenSpaceOverlay, but proof harness temporarily changes it to ScreenSpaceCamera at distance 2. Apparent sprite overlap in editor captures may therefore be a proof-only artifact. Assert actual runtime canvas overlay, then move test-only camera canvas just beyond near clip plane and target actual HUD canvas. Add assertions for setup goal/status/reward text before opening. This is a hypothesis to verify by regenerated renders and device testing, not a verified runtime graphics fix.

## Verified and pending
Both patches were generated against exact ZIP-extracted WO5 files. Each passed git diff --check and git apply --check from a clean snapshot; applied and verified output matches patch. No Unity or .NET SDK available here; new EditMode/PlayMode tests written but not executed. No production source paths modified in either main. The patch files are retained outside canonical project roots so the baseline sync preserves them. No new APK.

## Apply after source transfer
From the verified retail-baron-unity project root, verify baseline is clean and source paths match WO5 before applying. Review any differing blobs rather than forcing. Run:
    git apply --check Docs/RB_2_2_WORK_ORDERS/patches/RB-C03-setup-hud.patch
    git apply --check Docs/RB_2_2_WORK_ORDERS/patches/RB-C02-C03-proof-tests.patch
    git apply --index Docs/RB_2_2_WORK_ORDERS/patches/RB-C03-setup-hud.patch
    git apply --index Docs/RB_2_2_WORK_ORDERS/patches/RB-C02-C03-proof-tests.patch
    git diff --cached --check
Run actual Unity compile, all EditMode and PlayMode suites, capture 810x1440 and 1080x2400, verify device UI/touch and compare renders. If checks pass, integrate and synchronize the canonical project roots to HQ. Do not claim a pass before actual test results. For HQ use project directory and correct relative patch application, or synchronize from the canonical Unity repo. Keep work order C03 open for remaining menu/icons with Muse's art. C02 remains open for actual rendering/profile and camera framing.

## C05 increment — stock value and offline economy (2026-12-19)
RB-C05-stock-value-offline.patch adds live display-stock sale value, replacement cost and potential item profit to the existing Prices sheet (not a net-profit ledger). Values use actual placed/assigned stock and current pricing, not unrealized cash. Price card height increases from 300 to 410 to clear the demand/margin text from the existing buttons; no navigation relocation. Offline estimate now respects closed stores and counts only available/affordably refillable fixtures, limits basket size to eligible fixtures and prevents negative estimate payouts; rival income and the existing 8-hour/50% offline policy are unchanged. Three new EditMode regression tests cover these cases. No new supplier/wage policy yet.

Verification: exact patch blob 0395e569d03d5e782ac14bbb5854fed5280ca778; git apply --check and git diff --check passed against fresh WO5 extracted files, both alone and in order after C03 and C02-C03 (combined eight C# paths). Add `git apply --check Docs/RB_2_2_WORK_ORDERS/patches/RB-C05-stock-value-offline.patch` and `git apply --index Docs/RB_2_2_WORK_ORDERS/patches/RB-C05-stock-value-offline.patch` after the earlier two patches in the post-import review. C# compiler/Unity not available in this environment, so tests are authored but unexecuted. Actual source merge and visual verification pending full Muse handoff. Do not interpret the patch as a complete C05 delivery.

## C03/C05 increment — Honor of Empires simplicity patterns (2026-12-19)
Reviewed HoE Phase 10.2/10.4 commits ef38c8a (manual overrides inherited automation), a58ffce (shorter labels and removal of duplicate controls), 1a13842 (automation reserve guard), and 5ddee38 (shared approvals). Transfer principles, not HoE's interface layout: small ? help dialogs, short labels, explicit manual/auto control, clear state, preserve existing navigation. Future automated spending should respect a visible budget and request confirmation for exceptional purchases; not implemented in this patch.

RB-C05-C03-manual-auto-help.patch adds optional help to Prices and the existing refill setting; compact stock-value summary; a Manual choice alongside 25/50/75% refill thresholds. Manual cancels in-progress stocker assignments without spending cash, retains player restock and existing hired staff, and prevents unlimited offline replenishment. Uses existing serialized threshold (0 = manual), so existing nonzero thresholds and saves retain behavior. Two new EditMode regressions exercise cancellation/resume, save/restore, and offline stock cap. No existing primary navigation moved.

Verified git diff --check and sequential git apply --check / git apply --index for all four patches on fresh WO5-derived source (C03 setup, C02/C03 proof, C05 stock value, then this patch). Expected patch Git blob: 321645cb1aa08e33b8094308a9ced8258eb2c911. Tests authored, not executed; Unity/C# compiler unavailable here. Full 2.1 import, compile, device proof and layout verification remain pending. No APK built. Next: conservative spending policy and appropriate confirmations once exact source baseline is available.
