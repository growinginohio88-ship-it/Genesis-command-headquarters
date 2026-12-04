# Phase 1 — P0 Correctness & Integration Integrity Audit

**Project:** Honor of Empires 1.1  
**Audit date:** 2026-12-03  
**Audited baseline:** `main` — `bf89e07e0c089b8591ff32c91bb3ca486fa25235`  
**Scope:** Phase 1 of the CEO-approved execution plan: ENG-013 P0 correctness and ENG-026 asset integration/build integrity.  
**Mode:** Read-only source, test, PR, manifest and asset-package reconciliation. No gameplay code, map geometry, save data or production assets were changed by this audit.

## Executive result

**Phase 1 is partially complete.** The ENG-013 correctness fixes are integrated. The event/army artwork and road-rendering batch is integrated. ENG-026 is still open because technology/heraldry binaries and six-people city art are not in the production tree and city routing is not integrated. A targeted CI runtime-asset manifest gate has now been added in this Phase 1 branch; its first CI run is pending, and its coverage will expand after the two missing art packages are staged.

Do not declare the release ready. Do not start the extended ENG-012 campaign/device matrix: its CEO authorization hold remains in force.

## 1. Baseline and governance reconciliation

The actual `main` head is `bf89e07e0c089b8591ff32c91bb3ca486fa25235`, following the merge of PR #47. Several production documents still cite `568c4c69...`, `98a223a...`, or earlier baselines. Those references must not be used as the current source of truth.

CEO Decision 1 in `CEO_DECISIONS.md` explicitly says to **keep the existing deterministic `compareOrders` rule**. The comparator and submitted-order policy remain unchanged. The Code Work Order Register and `tests/README.md` still incorrectly describe this as awaiting a CEO vote. That is a documentation defect, not an open design question.

The 807-territory map remains frozen. No map geometry, IDs, borders, adjacency or canonical coordinates were changed.

## 2. ENG-013 — P0 correctness

**Status: Complete — integrated**

The following fixes are merged:
- PR #26: prevent duplicate resource deductions for wonder construction and army rearming; reserve officer-promotion influence through the common order-cost path.
- PR #27: correct Saltpetre market-price mapping, espionage/council and recon/intelligence state wiring, battle casualty reporting, and artillery role classification.
- PR #32: normalize uppercase/lowercase sea-zone detection in piracy patrols.

The Master Execution Plan records the reliability checks as passed. These fixes are present in current `main`; no new ENG-013 implementation is required based on this audit.

## 3. Related completed integration already on main

These are not new Phase 1 orders, but they materially change the status of the master plan and must be reflected in its records:
- PR #28 and #29 integrated 44 event-specific stills, 48 RTK13 army formations, event-art routing/viewer, army renderer and road-surface progression.
- PR #30 and #31 integrated strict technology/wonder era gates and locked future-technology previews.
- PR #34–#36 integrated ENG-015A/B/C slices: unified Legacy score, voluntary retirement/final ranking, and Galactic Operations territory UI.
- PR #47 integrated transport fleets, amphibious movement, tactical battle plans/phase commands, technology-gated air capabilities and the unit-pair audit. Its reliability workflow passed 31 steps before a documentation-only follow-up; the final merge tree retains the tested game source.

The above does **not** mean all ENG-015 or all military presentation/tactical requirements are complete. Nuclear diplomacy and evidence-based score-threshold calibration remain residual ENG-015 work. The 1.1 battle overview/skirmish presentation and the separate full four-phase tactical-combat epic must retain their own acceptance gates.

## 4. ENG-026 — art integration and runtime asset integrity

**Status: Partially complete — binary staging and city integration outstanding**

### 4.1 Event stills and army sprites

**Integrated.** Current `main` contains exactly 44 event still files under `web/src/assets/events/`. The manifest regression checks every stable event ID and its local WebP. It also checks the 48 expected RTK13 army assets (eight eras × two sides × three sizes), their PNG signatures and 128×128 dimensions. PR #28/#29 are the integrated delivery; PR #21 is closed as superseded and must not be revived.

The map-army directory contains additional legacy files beyond the 48 RTK13 assets. Do not delete those legacy files as part of this phase.

### 4.2 Technology icons, flags and emblems

**Prepared and verified in the Library archive; not integrated into main.**

The archive `ART_WO_009_010_GITHUB_STAGING.zip` was materialized and checked:
- 394 image files: 334 technology WebPs, 30 Ancient flags and 30 Ancient emblems.
- All 394 images are 256×256.
- ZIP integrity check passed.
- Every manifest path exists inside the archive.
- All 394 SHA-256 values match the manifest.
- No duplicate file-content hashes were found.

PR #20 contains an older resolver/staging implementation but remains an open draft on old main `98a223a...`; it must not be merged as-is. PR #48 now carries the refreshed 334-technology, 30-flag and 30-emblem resolver/UI integration with regression tests. None of the 394 target files currently exists in production. The combined 18.2 MB archive contains all 538 approved runtime derivatives and is staged by the new PR #48 workflow after one upload to that branch.

**Required next action:** upload the combined Phase 1 archive to PR #48's branch. The staging workflow will verify the 334 technology icons, 30 flags and 30 emblems together with the 144 city files; it also runs the resolver tests and checks that every resolver path exists in the staged manifest. Do not merge PR #20 as-is.

### 4.3 Six foundational-people city artwork

**Artwork package complete and verified; not integrated into main.**

The Library package `Cities WO-018 final package — runtime, docs, manifest, 6 contact sheets.zip` was materialized and checked:
- 144 runtime WebPs, all 512×512.
- Exactly six parent groups × eight eras × three settlement tiers.
- 24 files per parent group; 48 files per tier.
- All 144 manifest rows are marked done.
- Every runtime path exists in the package; no duplicate image-content hashes were found.
- ZIP integrity passed.

The prior PR #23 is closed and unmerged; its city resolver must not be merged from its stale branch. Current `main` has no 144-file six-people city payload. The Phase 1 branch now adds a fresh six-parent city resolver in `map_sprites.js`: normal cities use `civ.people` (with geography-based `peopleOfLand()` fallback), all six groups resolve across eight eras and three tiers, and missing city files fall back to the shared era atlas rather than regional/subculture art. Damaged/ruined cities and siege camps use one shared fallback damage atlas because the approved 144-file package contains normal city tiers only. Focused routing tests cover all 144 paths. This code is in PR #48, not yet in `main`.

The CEO's established direction is exactly six foundational people groups; all nations, ethnicities, regional variations and subcultures belong beneath one parent, with no separate regional culture-art system. Therefore, city routing must resolve through the six foundational people groups. Preserve old files in Git history and do not delete unrelated army/improvement art during this city-specific integration. Add a safe fallback until all 144 runtime files are present.

**Required next action:** stage the 144 runtime WebPs at the manifest paths through the combined Phase 1 payload workflow, merge the fresh routing implementation after CI, then complete Android zoom presentation QA.

### 4.4 Twelve category illustrations

PR #24 is a documentation-only production brief, not an image delivery. CEO Decision 22 holds the 12-image batch until direct visual comparison with the 44 delivered event stills. No category-image production or runtime integration is authorized by the brief alone. Keep the hold; do not create duplicate art.

### 4.5 Global runtime asset manifest gate

A targeted CI manifest test has been added in this Phase 1 branch (`tests/runtime_asset_manifest.test.mjs`) and wired into `reliability-tests.yml`. It checks the 17+ atlas sheet registry, all 544 retained legacy regional map-sprite files (non-city map art), 44 event stills, all music files referenced by the playlist, seven cinematic videos, four local WOFF fonts, and all 48 RTK13 army formations. It validates file signatures/dimensions where applicable. A conditional 538-file manifest check becomes active after the runtime payload is staged. It also cross-checks every technology, Ancient flag and Ancient emblem resolver path against the staged manifest. The first CI run is pending.

This is a meaningful first manifest gate, not the final universal scanner. The 394 tech/heraldry files and 144 six-people city files are not yet in main, so their exact manifest rows cannot be validated by the first gate yet. A single curated 18.2 MB archive now combines all 538 runtime derivatives. The staging script/workflow validates archive membership, safe paths, unique IDs/paths/hashes, exact work-order counts, file signatures, dimensions, byte counts and SHA-256, then runs focused resolver/asset tests before committing. Intentional fallbacks and legacy files must be classified, not falsely reported as errors or deleted.

## 5. Historical starts — corrected assessment

The current `tests/historical_start_acceptance.test.mjs` is stronger than the older work-order notes imply. It:
- Checks all 335 roster IDs are unique and every roster nation has a valid longitude/latitude anchor.
- Exercises one representative player nation for each of the eight eras.
- Checks AI roster era identity (and the Ancient founding-culture generation path).
- Checks selected-player homeland proximity to its anchor (within 40 degrees), capital ownership, city/garrison, starting army, positive starting resources, research state and era-system technologies.
- Preserves all 807 canonical territories.

It does **not** prove that all 335 nations have historically plausible playable placements, that every AI capital is near its own historical anchor, or that all start permutations have been exercised. Record this as a residual CODE-WO-013 validation gap; do not describe the entire historical-start system as untested.

## 6. Open PR disposition at this baseline

| PR | Current disposition | Phase 1 treatment |
|---|---|---|
| #20 | Open draft; stale base; 394-image archive prepared but not staged | Rebuild/synchronize and stage binaries before review |
| #21 | Closed, not merged; superseded by #28/#29 | No action |
| #23 | Closed, not merged; stale city-routing branch | Fresh city-only PR required after binary staging |
| #24 | Open docs-only illustration brief | Keep held under CEO Decision 22 |
| #37 | Open documentation refresh based on an older baseline | Refresh to current main before relying on its handoff |
| #46 | Open draft containing later-phase ENG-017/018/021/023/024 work | Outside Phase 1; review separately, do not merge as a Phase 1 shortcut |
| #48 | Phase 1 audit, runtime manifest gate, six-people city routing and one-upload asset staging | Open; focused tests and staging workflow added; no CI run yet | Upload the combined 538-file payload to this branch; workflow validates, stages and runs focused tests. Review and merge only after successful checks. |
| #47 | Merged to main | Integrated; reliability workflow passed |

## 7. QA and release boundary

Focused automated checks have passed for the integrated batches described above. The API 36 Android build and emulator launch/persistence checks were reported as passing on the ENG-001/PR #9 candidate. Physical-device testing, full eight-era multi-seed campaigns, 450-turn long campaigns, late-game balance, and the complete final visual/device matrix remain unverified.

ENG-012's extended validation remains explicitly held pending CEO authorization. This Phase 1 audit did not start those campaigns or device tests.

## 8. Phase 1 closure checklist

- [x] ENG-013 order/payment, Saltpetre, espionage, casualty-reporting, artillery and piracy fixes integrated.
- [x] 44 event stills and 48 RTK13 army assets integrated and covered by focused manifest tests.
- [x] Road rendering progression integrated.
- [x] 394 tech/heraldry archive integrity, path and checksum validation completed.
- [x] 144 city package integrity, dimensions, coverage and manifest validation completed.
- [ ] Upload the combined 538-file runtime archive to the Phase 1 branch and allow its staging workflow to validate and commit the payload.
- [x] Implement six-parent city routing with a shared fallback and focused 6 × 8 × 3 path tests on PR #48.
- [x] Add targeted CI runtime asset manifest validation for current map atlases, culture sprites, events, music, cinematics, fonts and RTK13 formations (first CI result pending).
- [ ] Extend the manifest gate to the 394 technology/heraldry files and 144 six-people city files after staging.
- [ ] Reconcile CODE/ART registers and sequencing documentation to CEO decisions and actual main/PR states.
- [ ] Obtain successful CI evidence for PR #48 and the asset-staging workflow.
- [ ] Run focused integration/build checks for the final Phase 1 branch.

**Phase 1 status: NOT CLOSED.** The source correctness work is integrated. PR #48 contains the six-people city route, tech/heraldry resolvers, focused tests, targeted runtime asset manifest gate and one-upload staging workflow. The 538 binary files still need staging and the PR/workflow need successful CI evidence; Android visual QA follows after staging.

## 9. Protected boundaries

- Do not change the 807-territory map geometry, IDs, borders or adjacency.
- Do not change `compareOrders` or submitted-order sequencing.
- Do not change save schema without a versioned migration.
- Do not start ENG-012's extended QA matrix without explicit CEO authorization.
- Do not produce the 12 category illustrations while the CEO hold remains.
- Do not delete legacy art files until exact manifests and live references prove they are unused.
