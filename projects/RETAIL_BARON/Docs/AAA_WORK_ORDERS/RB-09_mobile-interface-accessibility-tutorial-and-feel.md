# RB-09 — Mobile interface, accessibility, tutorial and feel

**Status:** Open — unassigned. **Owner:** CEO to assign. **Platform:** Android first, portrait, Unity 6000.3.30f1 / URP unless a separately approved change is necessary.
**Delivery contract:** Pull current main; use a dedicated branch; include source and .meta pairs, tests, migration notes if applicable, screenshots/video for visible changes, asset/license manifest if applicable, exact commit and verification evidence. No placeholders in release, no unapproved UI relocation, no unrelated changes, no protected IP, no forced ads or pay-to-win. Do not mark verified without evidence. Reuse approved assets; ask before major scope changes.

**Priority:** P1
**Dependencies:** RB-01; coordinate RB-02/03/04/05/06/08

## Scope
Polish existing HUD without unapproved relocation. Apply the [CEO-approved visual direction](APPROVED_VISUAL_DIRECTION.md) in portrait, adapting the reference screens without assuming new mechanics or navigation changes; retain one-handed portrait controls, readable numbers and context help via small '?' buttons, simple overview with optional advanced panels, safe-area adaptive layouts, accessible contrast, text scaling, reduced motion and haptics toggles. Replace legacy text where appropriate with production text rendering. Show clear feedback for transactions, bottlenecks, errors, progress, rankings and purchases. First-run guide optional, with low/full/off. Create menus for company, store, build, staff, finance, market and rankings only as systems demand. Audit audio/VFX triggers and replace synth placeholders with coherent audio.

## Acceptance criteria
No clipped/overlapping text or controls on representative 16:9, 19.5:9 and 20:9 portrait screens; readable at phone scale; common actions within 1-2 taps; guided first sale and upgrade within ~60s in usability test; 9-10-year-old audience target assessed with appropriate supervised testers or proxy; no mandatory tutorial; audio settings persist; no visible debug or placeholder UI; CEO approves screenshots and navigation before layout changes.

## Handoff
Submit evidence and a dependency/status update. Any unimplemented acceptance criteria remain explicitly open; do not substitute a design or mockup for working gameplay.
