# Honor of Empires 1.1 — Phase 2 kickoff

**Date:** 2026-12-04  
**Phase:** 2 — Core gameplay consistency  
**Implementation baseline:** `main` at `bf89e07e0c089b8591ff32c91bb3ca486fa25235`  
**First implementation PR:** #49 — ENG-015 conventional war declaration parity

## Purpose

Begin the approved Phase 2 work without reopening Phase 1 decisions or weakening its independent closure gates. Phase 2 covers core gameplay consistency: score/victory behavior, AI parity and fog-of-war, foundational people, Great Person identity, calendar progression, diplomacy offer lifetime, Android Back behavior, and the hidden milestone-save policy.

## First delivered slice

ENG-015 removes the obsolete rule that blocked a civilization without a nuclear deterrent from declaring conventional war against a nuclear power. Nuclear capability remains a deterrent and remains relevant to the existing WMD systems; it is not immunity from ordinary war.

Regression coverage confirms:
- A non-nuclear attacker may declare conventional war against a nuclear target.
- Existing alliance restrictions remain.
- Existing truce restrictions remain.

See PR #49. CI has not yet reported for this PR; the test is pending automated execution.

## Remaining Phase 2 sequence

1. Complete ENG-015: arms-reduction/disarmament treaty states, seeded score-threshold calibration, and any remaining score/victory consistency gaps. Keep the existing WMD/counter-technology/catastrophe rules intact.
2. Complete ENG-016: AI legal-action parity, fog-of-war correctness, adaptive archetypes without a personality-mix UI, government evolution/mapping, and six-people assignment for Ancient AI.
3. Reconcile and review the existing ENG-017/018/021/023/024 implementation in PR #46 against current main before integration; it is a draft and is not treated as merged.
4. Continue ENG-022 and ENG-025 only within their approved boundaries.
5. Run Phase 2 regression and seeded campaign checks after the individual slices are integrated.

## Protected boundaries

- No changes to the frozen 807-territory map geometry, IDs, borders, or adjacency.
- No changes to `compareOrders` or submitted-order sequencing.
- No save-schema change without a versioned migration.
- No direct commits to main.
- ENG-012 extended campaign/physical-device QA remains on explicit CEO hold.
- Phase 1 is not closed until its 538 runtime assets are staged, PR #48 checks pass, and post-staging Android visual QA is completed.

## Status

Phase 2 has started with the first ENG-015 implementation slice in PR #49. This is not a claim that ENG-015 or Phase 2 is complete.
