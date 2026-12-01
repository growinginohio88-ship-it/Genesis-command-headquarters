# Honor of Empires — Art Work Order Package Register

**Register ID:** ART-REGISTER-001  
**Owner:** ChatGPT, Art Production  
**Creative oversight:** Muse  
**Final approval:** CEO  
**Engineering integration:** Gemini  
**Purpose:** A single delegation register covering the complete game-art production pipeline. Each package can be assigned independently.

## Production rules applying to every package

- Follow the existing approved Art Bible and approved in-game references. Do not invent a new art direction.
- Produce individual usable game assets, never collages, contact sheets, posters, or promotional boards as substitutes.
- Audit existing assets first. Classify each as KEEP, OPTIMIZE, REWORK, or CREATE.
- Do not duplicate good existing artwork. Preserve originals and stable asset/entity IDs.
- Deliver source masters, optimized game derivatives, transparent backgrounds where appropriate, a manifest, and QA notes.
- Keep game integration separate. Nothing is integrated or overwritten without the required approval.
- Package statuses: **Not Started / In Progress / Ready for Art Review / Approved / Ready for Integration / Integrated**.

## Package register

| WO ID | Package | Scope / deliverables | Initial status | Delegation |
|---|---|---|---|---|
| ART-WO-001 | Art Bible & Asset Inventory Control | Maintain approved visual standards, canonical asset inventory, stable IDs, naming, dimensions, and source-of-truth references. Reconcile the existing audit and coverage register. | In Progress | Open |
| ART-WO-002 | Great People & Character Portraits | Complete portrait library across eras and cultures; audit existing portraits, upgrade only deficient masters, fill verified gaps, ensure consistent framing and distinct identities. | Not Started | Open |
| ART-WO-003 | Ancient Era Military Units | Ancient-era unit illustrations and any required unit portraits/sprites: spearman, slinger, chariot, militia, scout, archer, axeman, plus only other units confirmed by game data. | In Progress | Open |
| ART-WO-004 | Later-Era Military Units | Bronze, Iron, Medieval, Renaissance, Industrial, Modern, and Space-era unit artwork, aligned to the actual playable roster and historical start-date content. | Not Started | Open |
| ART-WO-005 | Naval Units & Ships | Era-appropriate ships and naval unit artwork; verify roster coverage, silhouettes, naming, and game display requirements. | Not Started | Open |
| ART-WO-006 | Buildings & City Improvements | Ancient through later-era buildings and city improvements; include verified missing Ancient buildings and era-specific upgrades. | Not Started | Open |
| ART-WO-007 | Wonders & Landmark Artwork | World/national wonders and landmark illustrations; preserve existing good assets and map each to the correct game content ID. | Not Started | Open |
| ART-WO-008 | Resources, Goods & Strategic Materials | Resource icon library (food, wood, stone, gold, bronze and all resources actually used by the simulation); consistent icon family and required sizes. | Not Started | Open |
| ART-WO-009 | Technology & Research Icons | Complete technology-tree icon coverage by branch and era; audit existing icons, fill missing entries, maintain consistent visual language and IDs. | Not Started | Open |
| ART-WO-010 | Cultures, Nations, Flags & Emblems | Six starting-culture identity assets plus later-era nation flags/COAs and any required faction emblems; respect nation data and avoid generic duplicate insignia. | Not Started | Open |
| ART-WO-011 | Government, Diplomacy & Trade UI Assets | Government symbols, diplomatic status markers, treaty/trade iconography, map agreement indicators, and other verified interface assets. | Not Started | Open |
| ART-WO-012 | Event, Newspaper & Notification Artwork | Event illustrations, newspaper masthead/panel assets, notification icons, and reusable event-category artwork; match the established newspaper presentation. | Not Started | Open |
| ART-WO-013 | Great People, Advisors & Leaders UI | Supporting character cutouts, advisor portraits, leader presentation assets, and any required character-specific UI treatments not covered by portrait masters. | Not Started | Open |
| ART-WO-014 | Map Army, Fleet & Strategic Markers | Individual map-scale army/naval sprites, selection/ownership markers, and strategic map symbols; ensure legibility at actual zoom levels and Android performance constraints. | Not Started | Open |
| ART-WO-015 | Era Artwork & Loading/Background Scenes | Era-specific illustrations and any approved menu/loading/background scenes required by the game; no new interface redesign. | Not Started | Open |
| ART-WO-016 | UI Frames, Buttons & Decorative Components | Missing or defective UI art components only: frames, banners, buttons, separators, badges, and ornamentation consistent with existing UI. | Not Started | Open |
| ART-WO-017 | Terrain & Environment Illustrations | Any required terrain/building/environment texture or illustration assets not already supplied by the map renderer; coordinate with engineering before creating duplicates of procedural rendering. | Not Started | Open |
| ART-WO-018 | Final Art QA & Integration Handoff | Validate every approved asset against game references, filenames, IDs, dimensions, alpha, formats, file sizes, licensing/source notes, and manifest; prepare integration-ready package and rollback-safe mapping. | Not Started | Open |

## Known immediate Ancient Era gaps to reconcile

The previous ART-001 audit identified the following candidates for verification against the live build and Art Bible before creation: Scout; Spearman background isolation/rework; Ancient Temple; Workshop; Council Hall; Farmstead; and other missing/rework entries in the existing pilot coverage register. Do not assume an item is missing until checked against the current asset inventory and game resolver.

## Delegation instructions

The CEO may delegate any WO ID independently. A package owner should report only against that package, update its status, and deliver its files and manifest. Dependencies:
- WO-001 provides canonical inventory and standards to all packages.
- WO-002 through WO-017 may proceed in parallel once the relevant existing assets and game roster are checked.
- WO-018 is the final quality gate and does not replace CEO approval.

## Current ART-001 production note

The earlier ART-001 audit/production issue is tracked separately in GitHub Issue #8. Package 01 (Ancient Axeman) is a draft and is not approved or integration-ready. Do not treat the previous image-generation grids/collages as deliverable assets.


## Delivery reconciliation — 2026-12-01

The following status snapshot records the legacy ART-WO deliveries reviewed in recent handoffs. “Ready for Art Review” is not final Muse/CEO approval and does not authorize runtime integration.

| WO ID | Current status | Delivery and remaining action |
|---|---|---|
| ART-WO-001 — Art Bible & Asset Inventory Control | Ready for Art Review | Inventory package delivered with 55 records and six portrait records, derivatives, and preserved originals. Framing inconsistency was flagged; reconcile that issue before final approval. |
| ART-WO-002 — Great People & Character Portraits | Ready for Art Review | Portrait package delivered with six portraits, 768×1024 PNG/WebP derivatives, and preserved originals. Framing consistency remains a review item; no runtime integration implied. |
| ART-WO-003 — Ancient Era Military Units | In Progress | Ancient Axeman is a draft package; it is not approved or integration-ready. Complete the package against the actual Ancient roster and art review criteria. |
| ART-WO-004 — Later-Era Military Units | In Progress / Final QA Pending | Two-part delivery contains 24 masters (four per era across Iron–Future), 72 derivatives, and 48 originals. Manifests/directories and masters were inspected; accepted compromises are recorded, but final QA is still pending. Do not integrate yet. |
| ART-WO-005 — Naval Units & Ships | Ready for Art Review | Delivery contains eight naval masters, 24 derivatives, originals, contact sheet, manifest, and QA. Bronze Galley WebP dimensions were corrected and the package rechecked. CEO/user sign-off was given; Muse final sign-off remains pending. Do not integrate before the required final handoff. |
| ART-WO-006 — Buildings & City Improvements | Ready for Art Review | Eight Ancient building assets with masters, derivatives, originals, contact sheet, and manifest passed technical and visual review without further corrections. Final art approval remains the gate before integration. |
| ART-WO-007 through ART-WO-018 | Not Started / Ready to Assign | No completed delivery evidence is recorded here. Preserve the existing asset-first audit and no-duplication rules. |

### Separate 1.1 art production gate

The new ART-001–ART-005 production plan and the six-sample sprint in `projects/HONOR_OF_EMPIRES/Production/` are a **separate numbering series** from this ART-WO-001–018 register. The six sample assets remain PROPOSED under the draft Art Bible v0.1. The completed legacy ART-WO-004/005/006 deliveries do not approve the Art Bible, authorize the 52-asset pilot, or permit automatic runtime integration.
