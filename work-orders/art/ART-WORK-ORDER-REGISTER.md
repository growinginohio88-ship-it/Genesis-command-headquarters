# Honor of Empires — Art Work Order Package Register

**Register ID:** ART-REGISTER-001  
**Art Department / integration owner:** ChatGPT  
**Creative Lead:** Muse  
**Independent visual QA:** Grok  
**Engineering execution:** Gemini and/or Claude as available, under ChatGPT's ENG-011 integration control  
**Final approval:** CEO  
**Last reconciled:** 2026-12-01

## Authority and approval update

This register is the canonical tracker for ART-WO-001 through ART-WO-018. The CEO has conditionally approved submitted work that conforms to the established Honor of Empires direction. This approval applies to the submitted packages identified below; it does not automatically approve unsubmitted work, unresolved corrections, or runtime integration.

The CEO's approval supersedes the old six-sample-only production hold for the delivered packages. It does not silently approve or replace the missing canonical Art Bible v0.2 document. Muse must use the approved visual language and raise any proposed art-direction change separately.

**Integration ownership is ChatGPT under ENG-011.** Gemini/Claude may execute explicitly assigned engineering tasks, but must not independently integrate or overwrite art assets. This supersedes the older line assigning engineering integration to Gemini.

## Production rules applying to every package

- Follow the latest CEO-approved visual direction and approved in-game references. Do not invent a new art direction.
- Audit existing assets first. Classify each as KEEP, OPTIMIZE, REWORK, or CREATE.
- Do not duplicate good existing artwork. Preserve originals and stable asset/entity IDs.
- Deliver source masters, optimized game derivatives, transparent backgrounds where appropriate, a complete manifest, and QA notes.
- Keep art production separate from runtime integration. Only ChatGPT integrates under ENG-011.
- Runtime builds should use optimized derivatives, not production masters or contact sheets. Preserve source masters in the production/archive location.
- No map geometry, canonical territory IDs, political borders, adjacency, or frozen map data may be changed by art work.
- Statuses: **Not Started / In Progress / Needs Audit / Needs Correction / Ready for Art Review / Approved / Ready for Integration / Integrated / Blocked**.
- A CEO-approved art package is not considered integrated until the manifest, runtime paths, resolver, build packaging, and rollback mapping are complete.

## Package register

| WO ID | Package | Scope / deliverables | Current status | Owner / next action |
|---|---|---|---|---|
| ART-WO-001 | Art Bible & Asset Inventory Control | Maintain approved visual standards, canonical asset inventory, stable IDs, naming, dimensions, and source-of-truth references. Reconcile the existing audit and coverage register. | Ready for Art Review | Muse delivered inventory/audit/manifest material. Reconcile the deliverables into one canonical inventory and add the Art Bible v0.2 source file to GitHub. |
| ART-WO-002 | Great People & Character Portraits | Complete portrait library across eras and cultures; upgrade only deficient masters and fill verified gaps. Preserve distinct identities, framing, and the approved gender/pose distribution. | Needs Correction / In Progress | Six initial portrait masters delivered; framing review remains. This is a pilot set, not the full portrait library. Correct framing and continue against the approved brief (no names; mostly forward-facing, varied angles; approximately 80% male). |
| ART-WO-003 | Ancient Era Military Units | Ancient-era unit illustrations and required unit portraits/sprites aligned to actual game data. | In Progress | Muse to complete the remaining Ancient roster coverage; ChatGPT/Grok review against actual unit IDs and mobile-scale use. |
| ART-WO-004 | Later-Era Military Units | Bronze, Iron, Medieval, Renaissance, Industrial, Modern, and Future-era unit artwork aligned to the playable roster. | Ready for Art Review | 24/24 reported delivered across two packages with 72 derivatives. Complete final roster/era coverage QA, including explicit Bronze coverage, before integration. |
| ART-WO-005 | Naval Units & Ships | Era-appropriate ships and naval unit artwork; verify roster coverage, silhouettes, naming, and game display requirements. | Approved | Eight naval assets delivered; Bronze Galley WebP correction verified. CEO previously signed off. Muse's final sign-off and integration mapping remain administrative/technical follow-ups. |
| ART-WO-006 | Buildings & City Improvements | Buildings and city improvements, starting with verified Ancient gaps and extending only where needed. | Approved | Eight Ancient building assets passed technical/visual review and are covered by the CEO's current conditional approval. Preserve existing good building art; do not expand without an inventory-backed gap. |
| ART-WO-007 | Wonders & Landmark Artwork | World/national wonders and landmark illustrations mapped to game content IDs. | Needs Audit | Existing inventory reports 24 wonder images with matching direct IDs. Audit quality, actual runtime references, and gaps before commissioning replacements. |
| ART-WO-008 | Resources, Goods & Strategic Materials | Resource icon library for resources actually used by the simulation. | Needs Audit | Inventory and current resolver audit required. Do not commission a new full resource set until missing/defective items are identified. |
| ART-WO-009 | Technology & Research Icons | Complete technology-tree icon coverage by branch and era with stable IDs and optimized derivatives. | In Progress | Approved eight era packages: 334 unique active tech IDs. The 334-ID crosswalk and exact path map are wired into `art.js`; new icons take precedence and the previous 32 painted plates remain as `onerror` fallback. All 334 256px WebP files validate against the Library archive. A one-file GitHub staging workflow now verifies and commits the 394-image bundle; WO-009 remains open until that bundle is uploaded once to the integration branch and the in-game tree is visually checked. |
| ART-WO-010 | Cultures, Nations, Flags & Emblems | Starting-culture and nation identity assets mapped to roster IDs, with procedural fallback retained for uncovered nations/eras. | In Progress | Approved Ancient set: 30 flags and 30 shield emblems, with a 30-entry runtime roster crosswalk. Exact flag/emblem path maps are wired into `art.js`; nation selection now has a shield-emblem presentation with the flag as a secondary marker. Procedural flags remain the fallback and all other roster/era entries are unchanged. All 60 images validate against the Library ZIP manifest; the same one-file staging workflow commits them with the tech icons. Final visual QA and closure await staging. |
| ART-WO-011 | Government, Diplomacy & Trade UI Assets | Government symbols, diplomatic status markers, treaty/trade iconography, and verified interface assets. | In Progress | Existing SVG icon system now has dedicated glyphs for eight diplomacy actions, nine diplomacy/status actions including royal marriage, and archetype symbols mapped across all 18 live government IDs. Government choice rows and nation dossiers use the symbols; treaty/status lines now have matching markers. Automated registry coverage tests added. Remaining: Android build + phone-scale visual QA before WO-018 sign-off. |
| ART-WO-012 | Event, Newspaper & Notification Artwork | Event illustrations, newspaper panels, notification icons, and reusable category artwork matching the established newspaper presentation. | In Progress | Audit confirms seven cinematic videos and eight era banners, but no dedicated still-illustration library or assets/events directory. Event popups and newspaper lead cards currently reuse the era banner. The 44-event catalog already has stable event IDs; Chronicle producers were not preserving them, and legacy positional news callbacks were incompatible with the current structured callback. ChatGPT has added stable eventId/title/subtitle/stage metadata and a compatibility adapter, plus a regression test. Next: Muse to produce the 12 category stills already specified in legacy ART-003; ChatGPT then wires ID/category-to-art mapping with era-banner fallback. |
| ART-WO-013 | Great People, Advisors & Leaders UI | Supporting character cutouts, advisor portraits, leader presentation assets, and UI treatments not covered by portrait masters. | Not Started | Coordinate with WO-002; do not duplicate portrait masters or create named portraits unless game data requires them. |
| ART-WO-014 | Map Army, Fleet & Strategic Markers | Map-scale army/naval sprites, selection/ownership markers, and strategic symbols. | Not Started | Audit current map sprite pipeline and Android zoom-scale requirements before creating anything. |
| ART-WO-015 | Era Artwork & Loading/Background Scenes | Era-specific illustrations and approved menu/loading/background scenes required by the game. | Needs Audit | Existing eight era banners and seven cinematics are recorded. Check actual use and quality before expanding. |
| ART-WO-016 | UI Frames, Buttons & Decorative Components | Missing or defective UI frames, banners, buttons, separators, badges, and ornamentation. | Not Started | Audit the frozen UI first; no broad redesign. |
| ART-WO-017 | Terrain & Environment Illustrations | Required terrain/building/environment illustrations not already supplied by the map renderer. | Needs Audit | Coordinate with map engineering. Do not duplicate procedural terrain, shaded relief, or frozen map rendering. |
| ART-WO-018 | Final Art QA & Integration Handoff | Validate approved assets, manifests, IDs, dimensions, alpha, formats, file sizes, licensing/source notes, runtime resolver mapping, and rollback-safe integration. | In Progress | ChatGPT owns the integration gate. Start with WO-009 and WO-010; accept WO-005/006 after their final manifests are reconciled. |

## WO-009 delivery audit — 2026-12-01

The eight uploaded archives contain the following master counts:

| Era | Masters | 256/128/64/48 PNG + 256 WebP |
|---|---:|---:|
| Ancient | 35 | 175 |
| Bronze | 34 | 170 |
| Iron | 44 | 220 |
| Medieval | 48 | 240 |
| Renaissance | 46 | 230 |
| Industrial | 43 | 215 |
| Modern | 39 | 195 |
| Future | 45 | 225 |
| **Total** | **334** | **1,670** |

Audit observations:
- 334 distinct master filenames; no duplicate master IDs across the eight archives.
- All 334 masters are 1024×1024 PNG.
- Every master has the five expected derivatives: 256, 128, 64, and 48px PNG plus 256px WebP.
- The 334 runtime WebP derivatives total approximately 6.55 MiB. Use these optimized WebPs in the Android runtime; retain masters and review exports outside the runtime bundle.
- The eight contact sheets show a coherent dark bronze/umber and embossed-gold medallion family. Muse's era QA notes report all icons passing set-sheet and 48px-strip review, with minor notes and corrected regenerations recorded.
- Individual era manifests retain stale intermediate progress statuses and do not collectively provide a reliable consolidated 334-ID manifest. The Future completion note claims 334/334, but its archive itself contains the 45 Future masters. The eight era archives together are the evidence for the full set.
- Existing `honor-of-empires/web/src/ui/art.js` still uses a 32-image keyword-based `techSquareArt()` resolver. WO-009 is not integrated yet.
- The live runtime registry is `honor-of-empires/web/src/data/rules.js` (`TECHS` / `TECH_BY_ID`), assembled from base, combat, bonus, and era-gate sources. The committed crosswalk `projects/HONOR_OF_EMPIRES/Production/manifests/ART-WO-009_Active_Tech_ID_Crosswalk.json` contains 334 unique active technology IDs and expected asset paths; per-era counts match the delivered masters exactly. Run an exact staged-file presence/SHA-256 check before integration. Use explicit technology-ID mapping and retain the current heuristic resolver as a safe fallback for unmatched IDs.

## WO-010 delivery audit — 2026-12-01

- Ancient flags archive: 30 numbered 1024×1024 masters, each with 256/128/64/48px PNG derivatives and a set sheet.
- Ancient emblems archive: 30 numbered 1024×1024 masters, 30 transparent cutouts, 256/128/64/48px PNG derivatives, and a set sheet.
- Asset IDs are contiguous from 001 through 030.
- Muse's QA notes say the 30 flags and 30 emblems were checked against the Ancient roster and that the shield designs correspond to the flags.
- The QA notes cite `Source/HonorOfEmpires-nations_1.1.csv`, but that CSV path is not present in the current GitHub repository. The runtime source `honor-of-empires/web/src/data/roster.js` contains the 30 Ancient roster entries, their roster IDs, names, colors, and flag descriptions. A 30-entry mapping manifest has been committed at `projects/HONOR_OF_EMPIRES/Production/manifests/ART-WO-010_Ancient_Roster_Mapping.json` using the runtime roster as source.
- Integrate these as explicit Ancient roster overrides only. Do not replace the procedural flag/heraldry engine for the remaining 225 roster entries or later transformations.

## Source-of-truth corrections and blockers

1. **Art Bible v0.2:** WO-009 QA cites Art Bible v0.2 §5/§5.2, but the canonical v0.2 file was not found in the current main branch. Add the actual approved source document; do not reconstruct it from QA notes. This is a source-of-truth follow-up for future art production and audit completeness, not a blocker to integrating the already CEO-approved WO-009/010 packages once their own manifests, staging, and runtime mapping are complete.
2. **Work-order numbering:** ART-WO-001 through ART-WO-018 in this register are the canonical art-package IDs. Older short-form ART-001…ART-005 tasks and the separate GitHub Issue #8 audit/axeman work must be cross-referenced, not treated as the same package IDs.
3. **Integration owner:** ChatGPT owns all art resolver/runtime integration under ENG-011. Gemini/Claude execute only explicitly delegated engineering subtasks.
4. **No binary runtime integration yet:** The uploaded archives are delivery evidence, not proof that their assets are in the repository's runtime asset folders. Staging, manifest generation, resolver mapping, build packaging, and rollback-safe verification remain.
5. **Do not overproduce:** Audit existing art and actual game-data coverage before commissioning WO-007/008/011–017 or expanding portraits, units, flags, and event art.

## Immediate execution sequence

1. Consolidate WO-009's 334 IDs and derivatives into one manifest; check all IDs against the active tech registry.
2. Build WO-010's 30-entry roster mapping from the runtime Ancient roster.
3. Stage only runtime-sized derivatives in the game asset tree; retain masters/source files in production storage.
4. Implement the WO-009 exact-ID resolver and WO-010 Ancient roster override under ENG-011, preserving existing fallbacks.
5. Add source-asset existence, resolver coverage, and mobile build-size checks to the existing test/build process.
6. Complete final QA and rollback mapping under WO-018; then mark packages Ready for Integration / Integrated as appropriate.
7. Reconcile remaining packages from WO-001 through WO-018 against the actual repository before commissioning additional art.

## Known Ancient Era gaps to reconcile

The earlier ART-001 audit identified candidate gaps including Scout; Spearman background isolation/rework; Ancient Temple; Workshop; Council Hall; Farmstead; and other entries in the pilot coverage register. Do not assume an item is missing until checked against the current asset inventory and game resolver.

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

## Muse handoff package

Detailed production/audit briefs for ART-WO-011 through ART-WO-017 are maintained in [ART_WO_011_017_MUSE_WORK_ORDER_HANDOFF_2026-12-02.md](../../projects/HONOR_OF_EMPIRES/Production/ART_WO_011_017_MUSE_WORK_ORDER_HANDOFF_2026-12-02.md). The handoff distinguishes verified gaps from audit-only work and keeps production separate from runtime integration.

## Integration audit update — 2026-12-02

### ART-WO-011 — Government, Diplomacy & Trade UI
- The existing UI already has a reusable SVG icon renderer and shared icon CSS classes. A separate raster icon package is not required for the verified diplomacy action gaps.
- The integration branch now adds inline, self-contained SVG glyphs for peace, war, denounce, trade, map exchange, intelligence sharing, alliance, and gold gifts. Matching diplomacy action buttons use these glyphs instead of emoji.
- This is an implementation checkpoint, not WO-011 completion. Government-type symbols and relationship/treaty status markers still require an explicit pass through the live UI before closing the order.
- Branch: honor-of-empires/art-wo-011-integration.

### ART-WO-012 — Event, Newspaper & Notification Artwork
- Runtime inventory: seven cinematic videos under honor-of-empires/web/src/assets/cinematics/; eight era banner assets resolved through eraBannerArt(); no honor-of-empires/web/src/assets/events/ directory or category-specific still-image set exists.
- Current event modal (game_ui.js) and newspaper lead card (newspaper.js) use the current era banner as their image. This is a real, visible gap relative to the planned reusable event-category illustration library.
- The historical event catalog contains 44 stable evt_* IDs. Chronicle event producers previously emitted legacy positional arguments to a structured-object callback, so event-trigger/resolution entries could be malformed and did not retain their event IDs. The integration branch normalizes legacy news callbacks and records eventId, title, subtitle, and event stage for historical event entries.
- Required Muse delivery remains the 12 category stills in legacy ART-003: founding/settlement; exploration/discovery; trade/prosperity; diplomacy/treaty; rebellion/civil unrest; plague/epidemic; natural disaster; siege/battlefield; naval conflict; great wonder completed; religious/cultural milestone; space-age breakthrough.
- Target runtime format: optimized 16:9 WebP under honor-of-empires/web/src/assets/events/, with individual files, source masters, manifest, contact sheet, and QA report. Use the existing era banner as fallback until an approved still exists.
- A new regression test covers event trigger and choice-resolution metadata; CI now runs it before the Android build.

## ART-WO-009 / ART-WO-010 runtime archive verification — 2026-12-02

- Located the previously delivered `ART_WO_009_010_RUNTIME_ASSETS_READY.zip` in the existing Library; no re-upload is needed.
- Archive contains 394 runtime images: 334 technology icons (256×256 WebP), 30 Ancient flags (256×256 PNG), and 30 Ancient shield emblems (256×256 PNG).
- Verified every manifest path exists inside the archive, all 394 SHA-256 values match, and all dimensions match the manifest. No extra source masters or review-only images are included in the runtime archive.
- Generated exact tech-ID, flag roster-ID, and emblem roster-ID path maps in `honor-of-empires/web/src/data/art_asset_paths.js`.
- Added runtime resolvers with safe fallbacks: technology icons fall back to the previous painted plates if the new files are absent; Ancient flags fall back to the existing procedural SVG; Ancient shield emblems are used only for the 30 mapped roster entries.
- The binary payload is verified in Library but is not yet committed to the repository. Do not mark WO-009/010 complete until the 394 image files are actually staged in the runtime tree and Android visual QA confirms the assets display correctly.
### One-time GitHub binary staging path
- A repository workflow now watches for `ART_WO_009_010_GITHUB_STAGING.zip` at the repository root on `honor-of-empires/art-wo-009-010-integration`.
- On upload, it runs `scripts/stage_art_wo_009_010.py`, verifies all 394 manifest paths, byte sizes, SHA-256 hashes, and image dimensions before copying, refuses to overwrite different existing files, removes the staging ZIP, and commits the runtime images plus a staging report.
- The staging script was locally exercised against the prepared 13.2 MB GitHub-layout ZIP and passed all 394 image checks. The remaining trigger is the one-time upload of that ZIP to the integration branch root.