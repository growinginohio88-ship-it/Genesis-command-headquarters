# RB-11 — Performance, saves, testing and release quality

**Status:** Open — unassigned. **Owner:** CEO to assign. **Platform:** Android first, portrait, Unity 6000.3.30f1 / URP unless a separately approved change is necessary.
**Delivery contract:** Pull current main; use a dedicated branch; include source and .meta pairs, tests, migration notes if applicable, screenshots/video for visible changes, asset/license manifest if applicable, exact commit and verification evidence. No placeholders in release, no unapproved UI relocation, no unrelated changes, no protected IP, no forced ads or pay-to-win. Do not mark verified without evidence. Reuse approved assets; ask before major scope changes.

**Priority:** P0 ongoing; final P1
**Dependencies:** RB-01 first; all orders for final certification

## Scope
Instrument performance and memory on real phones; pool customers, optimize floor meshes and batching, use MaterialPropertyBlock where useful, character LODs, texture/audio compression, capped background simulation and remove only verified unused assets. Set target 60 FPS on representative midrange phone, stable 30 FPS low tier, beta install/download size budget proposal under 150 MB (record both APK/AAB download and installed size), adapt quality without visible degradation. Atomic versioned saves, backups, migrations, clock clamps, no double offline rewards; preserve 8h/50% approved offline cap until CEO changes it. Crash reporting/analytics only with privacy compliance and approval. CI simulation/regression tests, device stress, 10–20 closed-test participants, issue tracking, release checklist.

## Acceptance criteria
Current Unity build and exact APK hash verified; no P0/P1 unresolved defects at release; 30-minute peak traffic on midrange and low-tier device within targets or CEO-approved exception; no crash/ANR in test sessions; repeated pause/kill/restart and corrupted-save recovery; offline results consistent with financial rules; migration fixture tests; all content catalogs referenced and licensed; accessibility and performance reports; closed beta feedback triaged; no claim of AAA certification before CEO visual and gameplay signoff.

## Handoff
Submit evidence and a dependency/status update. Any unimplemented acceptance criteria remain explicitly open; do not substitute a design or mockup for working gameplay.
