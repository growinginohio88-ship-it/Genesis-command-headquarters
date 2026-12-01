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

## Production sequence and current status — 2026-12-01

### Phase A — foundation
**Status: Integrated.**
- ENG-001 build/test harness and API 36 Android workflow — merged in PR #9.
- ENG-002 IndexedDB save/recovery engine — merged in PR #9.
- ENG-003 eight-era roster, anchor and starting-content validation — merged in PR #9.
- Foundation regression coverage and the frozen 807-territory map integrity suite are integrated.
- ART-001 visual asset inventory and sign-off remain a separate art-review track.

### Phase B — domain hardening
**Status: ENG-004 through ENG-009 integrated.**
- ENG-004 AI strategy and fog-of-war threat estimates — PR #12.
- ENG-005 military, naval, casualty and supply integrity — PR #13.
- ENG-006 diplomacy, espionage, peace, piracy and intelligence — PR #14.
- ENG-007 economy, research, government, religion and council — PR #15.
- ENG-008 future era, WMD counters, events, wonders and victory — PR #16.
- ENG-009 map renderer, spatial viewport selection, sprite lifecycle and idle rendering — PR #17.
- ENG-010 mobile save UI, lifecycle recovery and navigation integration — merged in PR #9.
- All domain acceptance suites are wired into the reliability workflow. The latest successful candidate runs are recorded in `ENGINEERING_WORK_ORDERS_1.1.md`.

### Phase C — central integration
**Status: Integrated.**
- ENG-011 central ownership remains with ChatGPT.
- CampaignState commit invariants, player queue ownership, integration contracts, comparator-policy hold and cross-work-order reconciliation are merged.
- Cross-system work was integrated in PR #9 and PRs #12–17.
- The 807-territory map and production comparator remain unchanged.

### Phase D — independent QA and release readiness
**Status: Next gate; not yet complete.**
- ENG-012 Grok read-only release QA handoff is prepared in `Production/ENG-012_READ_ONLY_QA_HANDOFF.md`.
- Required next evidence: three fixed-seed setup checks per era, at least one 450-turn multi-seed campaign, save/load at early/middle/late/era-transition points, Android lifecycle, WMD/space/victory paths and severity-ranked defect report.
- A fresh integrated-main API 36 build/emulator run is running as Actions run `46708118179`; use its final result and artifacts for QA.
- Physical Galaxy S21 FE and lower-end Android frame-time/memory checks remain outstanding. Emulator results are not physical-device evidence.
- Audio runtime acceptance (CODE-WO-021), final art sign-offs and the CEO-SEQ-001 sequencing decision remain separate gates.
- ChatGPT owns defect fixes and integration after Grok reports findings.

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
