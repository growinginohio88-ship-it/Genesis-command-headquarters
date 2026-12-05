# Honor of Empires — Phase 1 Engineering Kickoff

**Authority:** CEO-approved Phase 1 start  
**Source archive inspected:** `HonorOfEmpires-1.1-test-source.zip`  
**Acting engineering lead:** Gemini (temporarily covering Claude's engineering responsibilities)  
**Coordination:** GPT — strategy, requirements, sequencing and executive tracking  
**Independent review:** Grok — QA and risk review  
**Production review:** Muse — presentation, usability and release readiness

## Binding CEO decisions

1. **Map frozen:** preserve the current 807 playable territories. No regeneration, merging, splitting, boundary edits, or territory-count changes unless the CEO explicitly authorizes them.
2. **Save system:** three rotating autosaves; ten manual save slots; separate protected era milestone saves; crash-recovery capability. Manual and milestone saves must not be overwritten by autosaves.
3. **Google Play upload key:** original key confirmed by CEO as verified. Keep it separate from any test-build signing key.
4. **Deterministic order sequencing:** unresolved. Do not change or finalize the comparator/tie-breaker design until the CEO holds a vote.
5. Preserve existing gameplay and architecture unless a defect or approved requirement justifies a change. No broad rewrite.

## Initial source facts independently inspected from the supplied archive

- ZIP contains 1,597 entries: 1,496 files, approximately 113.2 MB uncompressed.
- Game source is under `web/`; Android shell is under `android-shell/`; one build workflow file is under `build-workflow/`.
- `web/src/data/map_data.js` parses to exactly 807 territory records with 807 unique IDs.
- Terrain distribution: 268 plains, 154 mountains, 138 woodland, 108 desert, 70 arctic, 69 jungle.
- `web/src/sim/session.js` currently defines `SLOTS = ['auto', '1', '2', '3']`.
- `web/src/ui/game_ui.js` currently displays only manual slots 1–3.
- Saves are stored through `localStorage`-style storage using `hoe_core_save_` keys; compression is LZW in `web/src/sim/save_codec.js`.
- Current save write fallback removes the slot being replaced and retries if storage is full. This behavior needs review before expanding slot counts; protect existing user data.
- `web/src/core/game_core_shell.js` explicitly says the order tie-breaker has not been CEO-approved. `web/src/sim/session.js` currently imports `compareOrders` from `web/src/sim/orders.js`. Do not alter sequencing pending CEO vote.
- No dedicated automated test/spec files were found in the archive listing.
- README describes a test APK workflow that combines the web game with a precompiled Android shell. The workflow YAML is present under `build-workflow/`, while README references `.github/workflows/`; verify actual repository placement and trigger paths before relying on CI.
- README says the Android shell is reused from Release 1.0 and the test APK uses a separate test key. Do not confuse this with the verified Google Play upload key.

## Sprint 1 — required work, in priority order

### P0-A: Reproducible build and Android launch baseline

1. Verify exact repository layout and whether the GitHub Actions workflow is installed at `.github/workflows/` and has matching branch/path filters.
2. Build the test APK from a clean checkout using the documented workflow; record tool versions, artifact hash, signing certificate fingerprint and build logs.
3. Confirm the Play upload key remains isolated from the test signing key.
4. Run install/launch/stay-open/background-resume/rotation/back-button checks on Android, including the CEO's Galaxy S21 FE target device when available.
5. Record failures with reproducible steps. Do not claim device validation without an actual device run.

### P0-B: Save architecture upgrade

Implement only after producing a short migration/storage design and confirming it preserves existing saves:

- 3 rotating autosaves.
- 10 manual slots.
- Separate protected era milestone saves.
- One crash-recovery/recovery candidate, committed only after a valid save.
- Manual saves must never be silently overwritten by autosaves.
- Autosave rotation must only replace the oldest slot after a new save has been successfully written and verified.
- Keep existing localStorage saves readable and migrate them safely.
- Preserve import/export functionality.
- Add save metadata: nation, campaign, era, turn, calendar date, playtime, build/schema version and timestamp.
- Validate integrity and compatibility before loading.
- Investigate IndexedDB or another appropriate persistent store rather than simply multiplying large localStorage entries. Provide measured quota/size assumptions and Android WebView behavior.
- Never delete the only valid copy as a first step when storage is full. Use write-then-verify-then-rotate semantics.

### P0-C: Regression safety net

Create a lightweight automated test suite around existing systems before broad changes. At minimum cover:
- 807 map IDs unique and all adjacency references valid; map data must remain unchanged.
- New campaign creation and each supported starting era.
- End-turn processing and core invariants.
- Order dispatch, cancellation, duplicate rejection and stale-turn rejection (without changing comparator semantics).
- Save/restore round-trip, queued-order restoration, corrupt-save rejection and legacy-save migration.
- Autosave rotation, manual slot isolation, milestone protection and recovery behavior.
- Build smoke test and JavaScript module/import validation.

### P1-D: Interface prototypes (parallel work)

Produce two Realm and two Military prototypes, clearly labeled and isolated from production UI. Preserve the agreed design direction: map-first, Total War-inspired Realm presentation, Total War visual army representation with Hearts of Iron-style organizational detail. Do not commit a final redesign until the CEO selects a prototype.

### P1-E: Performance baseline

Measure startup time, memory, map frame rate, turn-resolution time and save/load duration on representative Android hardware. Benchmark before atlas conversion, WebP conversion, or large-scale UI refactoring.

## Required deliverables from Gemini

1. **Within the first pass:** exact source/repository structure, clean-build status, workflow placement/trigger findings, Android shell/build risks, and prioritized defect list.
2. Save architecture proposal with migration plan and data-loss safeguards.
3. Regression test plan and first executable tests.
4. Realm/Military prototype comparison package.
5. A concise status report: completed, blocked, evidence, files changed, tests run, remaining risks.

## Guardrails

- Do not change the 807-territory map.
- Do not implement a deterministic order tie-breaker before the CEO vote.
- Do not delete assets or refactor monoliths wholesale before dependency mapping and benchmark evidence.
- Do not replace signing keys or mix test signing with Play upload signing.
- Do not claim tests passed unless they were actually executed; distinguish archive inspection, automated tests, emulator tests and physical-device tests.
- Keep work in a dedicated Phase 1 branch and make changes in small, reviewable increments.