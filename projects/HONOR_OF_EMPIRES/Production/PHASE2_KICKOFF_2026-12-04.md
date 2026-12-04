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


## Phase 2 implementation update — 2026-12-04

- PR #49 is merged: conventional war declarations are no longer blocked solely by the target's nuclear deterrent.
- PR #50 contains bilateral arms-reduction and disarmament treaty states, player diplomacy controls, AI treaty proposals, joint withdrawal, elimination-safe treaty cleanup, and regression coverage.
- Wonder & Legacy's score target has been calibrated from 750 to 2,500 using three fixed seeds across all eight starting eras, 80 turns per campaign, and Low AI density. The report is `PHASE2_ENG015_SCORE_CALIBRATION_2026-12-04.md`.
- Calibration CI recorded 509 civilization observations at turn 80. The 750 target was already satisfied at turn 0 by all Medieval+ player starts; 2,500 provides a meaningful era-sensitive second gate without making the score target more restrictive than the five-Wonder requirement.
- The 2,500 threshold is now used consistently by victory progress and the actual win check. The cultural-victory acceptance test verifies that five Wonders alone are insufficient.

ENG-015 is still open until PR #50 passes the latest complete CI run and the longer campaign acceptance work is completed. Remaining Phase 2 work then moves into ENG-016 AI strategic parity and ENG-022/025.
