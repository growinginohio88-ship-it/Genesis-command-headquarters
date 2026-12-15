# RB-03 — Construction, store layouts and property

**Status:** Open — unassigned. **Owner:** CEO to assign. **Platform:** Android first, portrait, Unity 6000.3.30f1 / URP unless a separately approved change is necessary.
**Delivery contract:** Pull current main; use a dedicated branch; include source and .meta pairs, tests, migration notes if applicable, screenshots/video for visible changes, asset/license manifest if applicable, exact commit and verification evidence. No placeholders in release, no unapproved UI relocation, no unrelated changes, no protected IP, no forced ads or pay-to-win. Do not mark verified without evidence. Reuse approved assets; ask before major scope changes.

**Priority:** P1
**Dependencies:** RB-01; coordinate data contracts with RB-02

## Scope
Replace predetermined shelves with grid-based placement, rotate/move/sell tools, connected aisles, clear path previews, doors, tills, storage, departments, staff areas, decorations, expandable plots and varied building footprints. Simple templates plus advanced free layout. Add undo before purchase confirmation, construction preview, relocation safeguards, readable build menu and optional accessibility assistance. Support multiple store footprints and storefronts.

## Acceptance criteria
Valid layouts have reachable tills and shelves; blocked paths are explained before commit; no overlapping or out-of-bounds placement; furniture retains state after save/reload; relocation never silently destroys inventory; customer/staff routes update after edits; 3 store footprints and 3 viable layouts verified in device play.

## Handoff
Submit evidence and a dependency/status update. Any unimplemented acceptance criteria remain explicitly open; do not substitute a design or mockup for working gameplay.
