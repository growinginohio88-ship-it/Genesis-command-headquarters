# RB-01 — Technical baseline and build recovery

**Status:** Open — unassigned. **Owner:** CEO to assign. **Platform:** Android first, portrait, Unity 6000.3.30f1 / URP unless a separately approved change is necessary.
**Delivery contract:** Pull current main; use a dedicated branch; include source and .meta pairs, tests, migration notes if applicable, screenshots/video for visible changes, asset/license manifest if applicable, exact commit and verification evidence. No placeholders in release, no unapproved UI relocation, no unrelated changes, no protected IP, no forced ads or pay-to-win. Do not mark verified without evidence. Reuse approved assets; ask before major scope changes.

**Priority:** P0
**Dependencies:** None

## Scope
Reconcile imported HQ source against the latest valid Retail Baron history without overwriting newer work. Verify Unity package resolution, script compilation, scene setup, Art Catalog and Sound Bank binding, URP, Android IL2CPP ARM64, application ID com.genesisentertainment.retailbaron, portrait safe areas. Make setup repeatable and add versioned build manifest and CI checks; preserve existing .NET simulation tests. Produce a clean debug APK for CEO device testing and a release AAB only after signing/release gate.

## Acceptance criteria
Unity 6.3 compiles current commit; all existing tests plus new smoke tests pass; install and cold launch on a real Android device, complete first sale and hire, suspend/resume, force close/reopen, check corrupted-save recovery. Record device, OS, commit, build size, logcat errors, results. No unverified claim of success.

## Handoff
Submit evidence and a dependency/status update. Any unimplemented acceptance criteria remain explicitly open; do not substitute a design or mockup for working gameplay.
