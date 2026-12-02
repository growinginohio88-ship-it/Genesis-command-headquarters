# ENG-012 — Independent Release QA Handoff

**Owner:** Grok — Chief Quality & Review Officer  
**Coordinator / fix owner:** ChatGPT — ENG-011 integration lead  
**Mode:** Read-only review. Do not edit source, commit code, change work orders, or alter game balance.  
**Integrated source baseline:** `98a223a34a24507304af4c5c10e260ddf329d57d` (current main as of 2026-12-02; use the final integrated release commit when QA is authorized).  
**Build verification:** Actions run `46708118179` completed successfully on 2026-12-01. API 36 build, emulator launch/persistence job, and private test-release artifact publishing all passed. Build artifacts are attached to the run's private test release; use the latest API 36 APK/AAB from that run.

## 1. Purpose

Perform the independent release-quality review required by ENG-012 after the foundation and domain-hardening work has been integrated. Focus on real campaign behavior, long-run stability, save durability, Android lifecycle and high-severity defects. Do not repeat every unit test without a reason: the final reliability workflows for PR #9 and PR #12–17 passed, and their focused suites are already integrated into `.github/workflows/reliability-tests.yml`.

## 2. Integrated work included in the baseline

| PR | Work |
|---|---|
| #9 | ENG-001/002/003/010/011: build/test foundation, IndexedDB save system, historical starts, save UI/lifecycle, core transaction and queue hardening |
| #12 | ENG-004: AI strategy, archetype behavior and observer-visible threat estimates |
| #13 | ENG-005: military casualty, reinforcement, land/coastal supply and fleet validation |
| #14 | ENG-006: covert operations, peace conferences, piracy and intelligence secrecy |
| #15 | ENG-007: economy/research/government/religion/council safeguards and era-gated research queue |
| #16 | ENG-008: events, WMD counters, galactic operations, wonders and five victory paths |
| #17 | ENG-009: idle map rendering, spatial-grid viewport selection and sprite listener lifecycle |

The separate ENG-003 PR #11 was closed unmerged because its implementation and acceptance suite were already integrated through PR #9. Do not reopen it.

## 3. Required campaign coverage

### New campaign setup
- Test at least three fixed seeds for each of the eight start eras: Ancient, Bronze, Iron, Medieval, Renaissance, Industrial, Modern and Future.
- Confirm selected nation, AI roster, homeland/capital placement, starting units, city/garrison, resources, research and era systems.
- Confirm the Ancient founding-culture AI behavior remains intact.
- Confirm the map remains exactly 807 territories.

### Long campaign
- Run at least one 450-turn campaign, or the longest supported pace benchmark if 450 turns is not supported, across multiple fixed seeds.
- Record any turn that stalls, takes unusually long, creates invalid state, or causes runaway resource/unit/save growth.
- Include at least one campaign that reaches the Future era and exercises the endgame.

### Save and lifecycle
- Save/load in early, middle and late campaign states and at era transitions.
- Verify all three rotating autosaves, ten manual slots, protected era milestones, recovery candidate and import/export.
- Verify manual saves and milestones are never silently overwritten by autosaves.
- Test app background/foreground, screen rotation, Android Back, process termination/restart, IndexedDB retention and crash recovery.
- Verify a recovery snapshot taken while a turn is resolving preserves the last committed state plus valid queued orders.

### Gameplay systems
- AI expansion, research, recruitment, defense, war, peace and diplomacy.
- Supply, attrition, siege, naval movement, blockade, reinforcement, casualty and battle-report consistency.
- Diplomacy, espionage, peace proposals, treaty clauses, piracy, spy reveals, stale intelligence and hidden-information secrecy.
- Economy ledgers, upkeep, construction, population, research prerequisites, government actions, religion, council seats and Great Person assignments.
- Historical events, wonders, event choice persistence, WMD counters, space operations, planetary shields and all five victory/defeat paths.

## 4. Android and map performance

Run the integrated API 36 build on:
1. Android API 36 emulator.
2. Physical Galaxy S21 FE when available.
3. A representative lower-end Android device when available.

Record:
- cold startup and first map render;
- map pan/zoom and territory selection/hit-testing;
- terrain view and sprite loading;
- map frame pacing with effects on and off;
- turn-resolution median and P95;
- memory at startup, mid-campaign and late campaign;
- save/load duration and save size;
- background/foreground and process-restart behavior.

Do not present emulator numbers as physical-device results. If a physical device is unavailable, mark the relevant checks **Not Run** and identify the required device.

## 5. Required deliverable

Return a read-only QA report containing:
- Tested commit, build version, APK/AAB identifier and device/browser details.
- Test matrix with explicit Pass / Fail / Not Run.
- Severity-ranked defects: Blocker, Critical, Major, Minor.
- Reproduction steps, affected screen/system, expected vs actual behavior and evidence.
- Performance table with startup, median/P95 turn time, memory, save size and map interaction.
- Campaign seeds, start eras, turn count and save checkpoints.
- Release recommendation: Ready, Ready with known limitations, or Not Ready.
- Recommended owner for every defect (ChatGPT/ENG-011 or the relevant ENG order).

Do not change source files or create a code PR. Send findings to ChatGPT for triage and fixes. Do not alter compareOrders or submitted-sequence behavior; CEO-SEQ-001 remains deferred.

## 6. Existing automated evidence

Run only when needed to reproduce a reported failure. The integrated reliability workflow already runs:
- source syntax validation;
- newspaper/intelligence and campaign lifecycle;
- eight-era historical starts;
- AI and military domain acceptance;
- diplomacy/intelligence, economy/governance and endgame/victory;
- map renderer spatial acceptance;
- core integration and comparator regression;
- frozen map integrity;
- save/load and IndexedDB repository acceptance.

Exact commands and coverage are in `tests/README.md`.

## 7. Known limitations before QA

- Physical-device frame-time/memory measurements have not yet been recorded. The API 36 emulator launch/persistence workflow completed successfully; this is emulator evidence only.
- The 450-turn multi-seed campaign has not yet been completed.
- Audio runtime acceptance (CODE-WO-021) is not part of the completed ENG-004–009 batch.
- Final Muse visual/art sign-offs remain separate.
- Deterministic order tie-break policy remains a CEO decision.
- Official Play upload signing material is not part of the QA package and must never be requested or exposed.


## 8. CEO approval hold — 2026-12-02

**Execution is intentionally paused at the QA campaign gate.** The CEO has directed that approval be reserved until the engineering and integration work is complete. Grok and other reviewers must not begin the multi-seed eight-era campaign matrix, 450-turn multi-seed campaigns, full physical-device QA matrix, or other broad multi-system validation until the CEO explicitly approves the consolidated final validation package.

Permitted before that approval:
- Read-only review of source, work-order status, manifests, and already-produced build artifacts.
- Confirming which prior focused checks have already passed, without rerunning them.
- Preparing test plans, device checklists, evidence templates, and defect-report structure.
- Reporting a concrete, directly observed blocker from ordinary implementation review.

Not permitted before that approval:
- Starting a new multi-system or long-campaign test campaign.
- Claiming release readiness based only on focused PR acceptance suites or emulator build evidence.
- Making code changes under the ENG-012 read-only assignment.

When the CEO approves the final validation stage, use the coverage in Sections 3–6 and test the exact final integrated commit. Return one consolidated severity-ranked QA report. ChatGPT remains responsible for fixes and integration.
