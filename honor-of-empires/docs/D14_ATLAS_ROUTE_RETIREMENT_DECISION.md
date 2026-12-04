# D14 — Retire the map-atlas runtime route

**Decision owner:** CEO  
**Decision:** RETIRE  
**Status:** Approved; transition in progress  
**Decision recorded:** 2026-12-04  
**CEO approval:** “Approved. Finish what ya need to do.”

## Binding architecture decision

Per-people files are the sole intended runtime source for map artwork across every nation. The atlas route is not a permanent parallel asset system.

The WO-024 v1.0 rule remains binding: **one canonical master per subject per people**. If atlas rectangles are temporarily needed during migration, they must be generated from those same masters. Do not paint or maintain separate atlas-only versions.

## Why atlas code remains temporarily

The current resolver still depends on atlas fallback for live art subjects that do not yet have direct per-people files. In particular:

- The six foundational people now have a direct city-tier resolver. The complete 144-file WO-018 runtime package is verified in the Library, but has not yet been staged in the repository; until those files are present, city rendering safely falls back to the atlas. Six per-people army-stack subjects remain outstanding.
- The eight expansion-culture routes use direct files for the subjects represented by `NEW_TYPE`, but 16 subject/culture slots still lack direct files: eight battle-clash and eight airfield/starport subjects. Unsupported requests continue to use the old-look atlas during migration.
- The canonical source masters referenced by WO-024 are not present in the production repository. Do not fabricate masters or pretend atlas crops are master assets.

Removing the atlas resolver before those gaps are closed would create missing or degraded map art. The current fallback is therefore a compatibility bridge, not a reversal of the RETIRE decision.



**Latest coverage update (2026-12-04):** The 40 D14 direct-file target slots comprise 24 foundational slots (six peoples × three city tiers + army stack) and 16 expansion slots (eight peoples × battle-clash + airfield/starport). The 144 WO-018 city images cover the 18 foundational city subject slots across eight eras. Once they are staged, 22 D14 subject/culture slots remain: six army stacks, eight battle-clashes and eight airfield/starports. The 24-image D14 pilot is 256×256 preliminary art and is not accepted as a production master; do not use it to close the remaining army-stack work.

## Required migration sequence

1. Inventory every live `sprite(sheet, culture, type, opts)` request by culture, era, terrain and option-dependent variant.
2. Map each request to one canonical per-people master and a direct runtime file. Record any intentional shared master explicitly.
3. Deliver missing masters and per-people derivatives; verify dimensions, hashes, transparency, naming and visual framing.
4. Generate any temporary atlas rectangles from the same masters only. Do not commission parallel atlas artwork.
5. Change the resolver so all required live requests load direct per-people files. Preserve an explicit placeholder for genuinely optional art rather than silently falling back to a different culture's atlas.
6. Add automated coverage proving that required live sprite requests resolve without loading atlas sheets.
7. Pass offline web build, full reliability suite, Android packaging/emulator checks and actual in-game visual QA across all peoples and representative eras/zoom levels.
8. In a separate cleanup commit, remove atlas loading, `ATLAS`, `map_atlas.js`, and obsolete atlas sheets. Retain a source archive only where repository retention policy requires it.

## Completion criteria

D14 is complete only when the production resolver no longer loads atlas sheets for any required live sprite request, the direct-file coverage test passes, all assets trace to canonical per-people masters, and visual QA confirms there are no regressions. Merely hiding the atlas code or deleting its files before coverage is complete does not satisfy the decision.

## Related records

- WO-024 v1.0 Final: one master per subject per people; atlas rects re-sliced from the same masters.
- WO-023 Reconciliation Matrix: authoritative 344-row inventory and IMP-08 classifications.
- `honor-of-empires/docs/ART_WO_019_020_021c_INTEGRATION_AUDIT.md`: implementation status, IMP-08 reconciliation, and transition blockers.
