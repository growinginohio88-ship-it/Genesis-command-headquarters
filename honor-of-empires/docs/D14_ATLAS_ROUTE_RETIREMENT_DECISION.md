# D14 — Retain atlas compatibility for legacy art-culture groups

**Decision owner:** CEO  
**Decision:** RETIRE  
**Status:** Approved; transition in progress  
**Decision recorded:** 2026-12-04  
**CEO approval:** “Approved. Finish what ya need to do.”

## Binding architecture decision

Per-people files are the runtime source for the six foundational peoples and eight expansion cultures. The atlas route remains for legacy art-culture groups that do not have a per-people master set yet. This is an intentional compatibility split, not a second source for the 14 people groups.

The WO-024 v1.0 rule remains binding: **one canonical master per subject per people**. Where legacy atlas rectangles are used, they must be re-sliced from the same canonical masters when those masters are reconstructed; do not paint or maintain separate atlas-only versions. Existing legacy atlas sheets are frozen compatibility material and are not to be independently repainted.

## Why the atlas route is retained

The game still uses legacy art-culture groups for nations outside the six foundational and eight expansion people groups. Those groups do not yet have a complete per-people master set, so removing the atlas resolver would leave valid nations without their intended map art.

The 14 people groups now have direct files for the D14 coverage set:
- Six foundational peoples: 144 city files (six peoples × eight eras × three tiers), plus six army-stack fallback files. Their improvement and Wonder art remains direct.
- Eight expansion cultures: eight battle-clash scenes and eight airfield/starport scenes, now routed directly by `NEW_TYPE`.
- The 14 groups retain their existing direct improvement, city, army and Wonder paths. The D14 regression proves the new targets resolve to the canonical game culture IDs and real files.

The 24-image D14 pilot's city crops are excluded. The six army-stack images were background-isolated, normalized to 512×512 RGBA WebP, and recorded with source lineage. The 16 expansion files were normalized to the same runtime format and mapped to the eight actual `NEW_CULTURES` IDs.

The atlas route remains only for legacy art-culture IDs and intentional shared compatibility assets. It must not silently substitute a different people's artwork for any of the 14 direct-file groups.

## Required migration sequence

1. Inventory every live `sprite(sheet, culture, type, opts)` request by art culture, era, terrain and option-dependent variant.
2. Keep the six foundational and eight expansion people groups on direct per-people files; keep the atlas route only for legacy art-culture groups without complete per-people masters.
3. Keep one canonical master per subject per people. Re-slice any future legacy atlas rectangles from those same masters; never commission a separate atlas-only repaint.
4. Add regression coverage for every required direct-file subject and every intentional legacy atlas route. The D14 coverage test now verifies all 22 previously missing targets and the city matrix.
5. When legacy master sets are rebuilt, migrate their direct-file routes in a separate work order. Do not remove the atlas route or delete its frozen compatibility sheets before that coverage passes.
6. Pass offline web build, full reliability suite, Android packaging/emulator checks and actual in-game visual QA across all people groups, representative eras and zoom levels.

## Completion criteria

D14's target scope is complete when the 14 people groups use direct per-people files for every required target, the direct-file coverage test passes, all new assets have recorded source lineage and visual QA confirms there are no regressions. Atlas loading remains intentionally active for legacy art-culture groups until their canonical per-people masters are built. Do not count those legacy routes as missing D14 work.

## Related records

- WO-024 v1.0 Final: one master per subject per people; atlas rects re-sliced from the same masters.
- WO-023 Reconciliation Matrix: authoritative 344-row inventory and IMP-08 classifications.
- `honor-of-empires/docs/ART_WO_019_020_021c_INTEGRATION_AUDIT.md`: implementation status, IMP-08 reconciliation, and transition blockers.


## CEO clarification — conditional replacement, not premature removal

The CEO's December 4 approval was conditional: replace atlas-backed improvement imagery with individual per-people files **provided they preserve the same visual quality and functionality**; keep the atlas as a temporary fallback until those replacements are verified, then retire the superseded route. This does not authorize deleting the legacy compatibility route for unrelated cultures that still lack canonical per-people masters. The approved one-canonical-master-per-subject-per-people rule remains binding. The 22 direct-file targets now connected by the integration are not, by themselves, permission to remove fallback coverage outside their verified scope.
