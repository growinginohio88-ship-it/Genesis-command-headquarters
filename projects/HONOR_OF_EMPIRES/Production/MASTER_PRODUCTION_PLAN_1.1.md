# Honor of Empires 1.1 — Production Plan

**Status date:** 2026-12-01  
**Source baseline:** PR #4 merged to main; commit 580e28706f0fda4be4a62f477bee5a1484dad5e2  
**Source root:** honor-of-empires/  
**Production integration lead:** ChatGPT  
**CEO:** Product authority and approval for material scope/design changes

## Mission

Complete Honor of Empires as a reliable, polished, offline-capable, Android-first grand-strategy game. Work in parallel where file ownership and dependencies permit. Deliver integrated, tested batches rather than isolated snippets or long handoff chains.

Core principle: **Simplify the machinery, not the experience.**

## Locked constraints

1. The 807-territory map is frozen. Do not edit map geometry, territory IDs, borders, adjacency, coordinates, or canonical map data.
2. Do not change GameCore order comparison or deterministic tie-breaking. The compareOrders policy remains deferred for CEO decision.
3. Preserve the approved game vision and existing eight-era campaign structure. Do not redesign features or remove scope without CEO approval.
4. Single-player and offline campaign play remain the release target. No server dependency may be introduced for core gameplay or saves.
5. Tactical battles remain a later enhancement, not a blocker for completing the core campaign.
6. The official Play upload key remains isolated from test signing. Never commit keystores, passwords, or signing secrets.
7. Every exact file path has one active write owner. Other agents may review those files read-only.
8. Agents deliver complete branches/PRs with tests and a manifest. ChatGPT owns integration, compatibility review, merge sequencing, project status, and release readiness.
9. No agent may silently regenerate, replace, or rebaseline approved source or art assets.

## Baseline verification

The 1.1 source archive was published as a GitHub Release and imported through PR #4. The imported source branch was merged to main at commit 580e28706f0fda4be4a62f477bee5a1484dad5e2.

Verified by the source-intake workflow and follow-up repository inspection:
- Archive SHA-256 matched the approved intake checksum.
- Unsafe archive paths were rejected.
- JavaScript/MJS syntax validation passed.
- Canonical map validation passed: 807 unique territories, no dangling adjacency references, and symmetric adjacency.
- The game source contains 84 JavaScript modules and no existing game test suite was found.
- Asset reference checks found all 196 static image paths in the main art resolver, all 24 direct wonder images, all 69 music playlist references, and the menu track.
- Eight culture-specific map sprite groups are present, with 68 assets each (544 total). The eight groups have all expected era core sprite files.
- The source contains 96 generic portrait assets, 37 building images, 58 generic unit images, 47 dedicated unit cards, 7 dedicated ship cards, 32 tech icons, 24 wonder images, 8 era banners, 7 cinematics, 12 map-army sprites, 6 map-ship sprites, and 72 audio files.

Important verification limitation:
- The exact imported main-branch baseline has not yet completed its own Android build, emulator smoke test, or full gameplay test. The import workflow created its source branch with GitHub Actions credentials, and GitHub did not automatically trigger a second workflow from that token-authored push. Earlier successful Android builds were on a different integration branch and are not proof for this exact imported baseline.
- Asset inventory checks verify file presence and code references, not pixel-level visual quality, resolution, compression, or in-game appearance.
- The native package references three helper scripts that are absent: tools/prepare_www.mjs, tools/verify_build.mjs, and tools/pace_check.mjs.

## Principal findings and risks

### P0 — protect campaigns
The current save implementation has one autosave and three manual slots. It uses localStorage. The save retry path removes the existing slot before retrying a failed write. There are no three rotating autosaves, ten manual slots, protected era milestone saves, or reliable crash-recovery flow. Import can fall back to manual slot 3 when all manual slots are occupied. The current storage fallback can silently become in-memory-only if localStorage is unavailable.

### P0 — prove the build
The native package scripts reference missing helpers. There is no automated game test suite. The exact imported source still needs an Android build and emulator verification. The current emulator smoke test is not a substitute for campaign gameplay tests.

### P1 — correct source metadata
The native package version is 1.1.0, while GAME_BUILD in the save/session layer is 1.0. The header in core/game_core_shell.js still describes the core as an isolated prototype, although Session imports and uses GameCore directly. Correct these inconsistencies without changing the pending order-comparison policy.

### P1 — validate campaign systems
Later-era selection, era-specific roster filtering, geographic anchoring, starting technology, units, and AI placement are implemented. They need automated tests across all eight eras. AI, military, diplomacy, espionage, fog of war, economy, research, governance, religion, events, and endgame need repeatable system-level regression tests and long-campaign validation.

### P1 — mobile and map performance
Map geometry is frozen, but rendering, sprite loading, hit-testing, WebGL fallback, memory use, and low-end Android performance need measured benchmarks. The game UI and simulation orchestration are large modules; refactor only when tests and profiling justify it.

### P2 — presentation and art
The existing art manifest is broad and its checked references are present. The next art work should focus on visual quality, Great Person identity, event illustration, and final store marketing—not regenerating completed assets.

## Production sequence

### Phase A — foundation (parallel)
- ENG-001: automated test harness, native build scripts, exact-baseline build and emulator workflow.
- ENG-002: save reliability and migration engine.
- ENG-003: reconcile existing P0-C all-era campaign coverage first; complete only the remaining era-specific roster, historical-anchor/capital, starting-force/resource/technology validation. Do not duplicate work already covered by CODE-WO-013 evidence.
- ART-001: visual asset audit and asset manifest.

### Phase B — domain hardening (parallel after ENG-001 establishes the test harness)
- ENG-004: AI planner and strategic behaviour.
- ENG-005: military, naval, command, supply, siege, and battle systems.
- ENG-006: diplomacy, espionage, peace, piracy, and fog-of-war intelligence.
- ENG-007: economy, population, research, government, religion, and Great People/council systems.
- ENG-008: future era, endgame, wonders, events, and victory conditions.
- ENG-009: map renderer and Android performance.
- ENG-010: mobile UI, usability, accessibility, and save-screen integration.

### Phase C — central integration
- ENG-011 is reserved to ChatGPT. Integrate cross-system contracts in orders.js, systems.js, and game_core_shell.js; resolve conflicts; update art.js for approved asset packs; run regression tests; maintain the changelog and version register.
- Do not let independent agents edit the central orchestration files.

### Phase D — independent QA and release readiness
- ENG-012: Grok performs independent, read-only quality review and long-campaign test.
- ChatGPT verifies findings, fixes integration defects, and prepares a release candidate.
- Verify all eight start eras, save/reload, crash recovery, AI turns, fog-of-war secrecy, diplomacy, combat, economy, research, victory/defeat, audio, map interaction, and Android lifecycle.
- Verify the official upload-key signing flow without exposing the key or secrets.
- Only then prepare store listing graphics and release candidate.

## Integration rules

- One writer per exact file path.
- Agents work on separate branches and open PRs; do not commit directly to main.
- Work orders list writable paths and read-only paths explicitly.
- Every code PR must include tests, a change summary, manual test instructions, known limitations, and a file manifest.
- ChatGPT reviews every PR for architecture, map freeze, compatibility, test evidence, and scope. ChatGPT may merge routine compliant work under the CEO's standing delegation; major product decisions remain with the CEO.
- If two work orders need the same file, sequence them; do not create competing branches that both modify it.
- Keep data balancing changes separate from correctness fixes. Large balance changes require CEO approval.
- Preserve old saves through explicit migrations; never silently discard user campaign data.

## Exit criteria

The project is ready for release-candidate review when:
1. The exact main baseline builds reproducibly for Android API 36 and produces a test APK and unsigned AAB.
2. Automated tests cover core invariants and every major gameplay domain.
3. Three rotating autosaves, ten manual saves, protected era milestones, import/export, and crash recovery pass tests.
4. All eight era starts are playable with correct roster filtering, plausible historical placement, starting forces, and era technology.
5. A long campaign completes without crashes, invalid state, stuck turns, or unbounded growth in save size/memory.
6. Map rendering and interaction pass low-end Android performance and memory tests without changing canonical geometry.
7. Independent QA finds no unresolved release-blocking defect.
8. The final signed Play bundle is verified with the official upload key and no secret is committed to source control.


## CEO-approved scope update — 2026-12-03

The CEO completed 26 product decisions and approved a new work-order package. The detailed decision record, execution sequence, acceptance criteria, and agent handoffs are canonical in:

- `Production/CEO_APPROVED_WORK_ORDERS_2026-12-03/README.md`
- `MASTER_EXECUTION_PLAN.md`
- `CEO_DECISIONS.md`
- `ENGINEERING_WORK_ORDERS.md`
- `ART_WORK_ORDERS.md`

This addendum supersedes conflicting earlier assumptions in this plan:
- 1.1 requires both campaign battle overview and animated skirmish presentation. The full four-phase tactical combat system remains a separate planned epic.
- AI requires broad strategic parity and must respect fog of war; archetypes are automatically balanced and adaptive.
- Six foundational peoples receive distinct gameplay bonuses and determine cultural improvement art; historical culture assignments take precedence over geography fallback.
- Ordinary army sea crossings require dedicated transport fleets; only explicitly registered narrow straits (including the Bosporus/Istanbul example) allow land passage without transports.
- The 807-territory map remains frozen; east-west camera/render wrapping is restored without changing canonical geometry or adjacency.
- ENG-012 extended QA remains held pending explicit CEO authorization.

Current open PRs #20, #21, #23, and #24 are reconciled in the new master execution plan. No code or art binaries are changed by this documentation addendum.


## Current mainline reconciliation — 2026-12-04

The December 3 CEO-approved work-order package remains the scope authority. The following implementation batches are now integrated in main:

- PR #54: major runtime art batch and manifest reconciliation (WO-009/010, WO-018, WO-019/020/021c, D14 targets, IMP-08, ENG-027, plus WO-002/004/005/006 runtime routes).
- PR #56: Battle Theater presentation upgrade.
- PR #57: first ENG-016 AI legal-parity/government-mapping slice.
- PR #59: ENG-017, ENG-018, ENG-021, ENG-023 and ENG-024.

These merges do not close the parent work orders automatically. Continue to distinguish delivered code/assets from full acceptance. In particular, full ENG-016 AI parity, ENG-022 calendar, ENG-025 protected milestone saves, ENG-028 event-cadence analysis, full TACTICAL-WO-001 combat scope, WO-003 named Great Person faces, opaque WO-004/005 background treatment/sign-off, and the broader animated battle/city/air/naval asset systems remain separate review items.

The CEO's explicit holds remain binding: do not start ENG-012 extended multi-seed/long-campaign/physical-device QA; do not produce or integrate ART-WO-022's 12 category illustrations before the required comparison and separate CEO decision. D14 atlas-backed improvement imagery is to be replaced by equivalent individual per-people files only after verification; keep temporary fallback and legacy compatibility until the relevant masters are complete.

Current mainline source at this reconciliation: `dfd5bb94337f0337746d1194b3605273f28d765a`. Repository CI passed on the PR #54, #57 and #59 integration candidates; this is not a fresh Android physical-device or release certification.
