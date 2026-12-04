# Runtime integration — ART-WO-002/004/005/006

**Status:** Integrated into the Honor of Empires runtime in PR #54; this document supersedes the earlier partial-integration notes below.

The 46 uploaded candidate assets were copied into the game asset tree. Original uploads remain preserved under `work-orders/art/`; no source masters were deleted.

## Delivered runtime connections

- **WO-002 (6/6):** Added as a 17th deterministic cultural portrait option in each of the six existing Great Person culture groups. The original 16 portraits per group remain available. These are cultural sample portraits, not named historical identities.
- **WO-004 (24/24):** Connected to `unitCardArt()` through archetype aliases for the matching land/air unit progression.
- **WO-005 (8/8):** Connected to naval unit-card routing.
- **WO-006 (8/8):** All eight Ancient building illustrations are connected to `buildingCardArt()`. Council Hall art routes through the existing Guild Hall definition; Granary remains separate. Farmstead and Storehouse are now canonical Ancient buildable definitions rather than unassigned files.

## Ancient building definitions

- **Farmstead:** Ancient Era; requires Animal Husbandry; costs 25 wood / 10 stone; 15-year construction; +10% local food production.
- **Storehouse:** Ancient Era; requires Pottery; costs 35 wood / 15 stone; 15-year construction; +50 realm storage capacity per built Storehouse.

Both participate in the existing building registry, prerequisite, construction, queue and city-slot systems. Storehouse capacity is applied by the realm-wide storage-cap calculation. The existing Granary remains food-specific and unchanged.

## Art treatment and approval boundaries

- WO-004's 24 supplied runtime derivatives are 512×512 RGB and opaque, not transparent cutouts. Their archetype routes are connected, but final in-game background treatment and art sign-off remain separate acceptance items.
- WO-005's eight supplied runtime derivatives are also 512×512 RGB and opaque. Confirm intended naval-card background treatment and final sign-off; do not represent them as transparent.
- WO-002 cultural samples do not replace WO-003 named Great Person artwork. Use the existing Great Person roster, roles, trait data and portrait routing as the basis for the 16 scholar/religious-leader assignments. WO-003 remains in progress until the assignment matrix and distinct historically grounded faces are completed.
- ART-WO-022's 12 generic category illustrations remain on explicit CEO hold and are not integrated.

## Validation

PR #54's final integration branch passed:
- Focused runtime-art staging and resolver regressions (run 93).
- Offline web build and packaged-art integrity (run 88).
- Full repository reliability suite (run 700).

The earlier note that Farmstead and Storehouse were unassigned, or that automated testing was deferred, is superseded by this final integration and validation record.
