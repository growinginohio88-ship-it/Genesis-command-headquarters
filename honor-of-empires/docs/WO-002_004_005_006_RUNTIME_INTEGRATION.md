# Runtime integration — ART-WO-002/004/005/006

The 46 uploaded candidate assets have been copied into the Honor of Empires runtime asset tree without deleting their originals under `work-orders/art/`.

- **WO-002 (6/6):** Added as a 17th deterministic cultural portrait option in each of the six existing Great Person culture groups. The original 16 portraits per group remain available. These are cultural sample portraits, not named historical identities.
- **WO-004 (24/24):** Routed through `unitCardArt()` for the matching land/air archetypes.
- **WO-005 (8/8):** Routed through `unitCardArt()` / `shipCardArt()` for the naval progression.
- **WO-006 (6/8):** Barracks, Council Hall (guild hall), Marketplace, Shrine, Temple and Workshop are routed through `buildingCardArt()`. Farmstead and Storehouse remain copied into runtime assets but are not assigned to a building ID because the current registry has no matching building. The existing Granary art is preserved.

## Remaining work

- Add explicit Farmstead and Storehouse building definitions only if they are approved game systems; do not silently repurpose unrelated building IDs.
- Named Great Person portrait work (WO-003) must be mapped to the canonical roster and approved character briefs; WO-002's six culture samples are not substitutes.
- Automated testing was deferred as instructed.
