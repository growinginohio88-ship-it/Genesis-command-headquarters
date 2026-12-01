# Honor of Empires 1.1 — Art Requirements and Work Orders

**Baseline:** main commit 580e28706f0fda4be4a62f477bee5a1484dad5e2  
**Creative owner:** Muse  
**Integration owner:** ChatGPT  
**Independent visual QA:** Grok

## Existing art inventory

Counts are from the imported source tree. Presence has been checked where noted; visual quality and pixel dimensions have not yet been audited.

| Asset group | Existing count | Audit result |
|---|---:|---|
| Culture-specific map sprites | 544 | Eight groups × 68; all expected era core sprite paths checked present |
| Shared map sprite atlases | 17 | Existing atlas set |
| Generic Great Person portraits | 96 | Six people groups × 16 base portraits |
| Named portrait files | 5 | Small legacy set; current portrait resolver primarily uses generated portrait variants |
| Generic unit art | 58 | Existing fallback library |
| Dedicated unit cards | 47 | Explicit unit-card IDs in art.js; paths checked present |
| Dedicated ship cards | 7 | Explicit ship-card IDs; paths checked present |
| Building art | 37 | Existing building-card resolver with generic fallback |
| Tech icons | 32 | Existing heuristic resolver; not one image per technology |
| Wonder art | 24 | All 24 direct wonder IDs have matching image files |
| Era banners | 8 | One per era |
| Cinematics | 7 | Existing short cinematic assets |
| Map army sprites | 12 | Existing generic army sprites |
| Map ship sprites | 6 | Existing generic ship sprites |
| Additional ship art | 10 | Existing ship illustrations |
| Audio | 72 | All 69 playlist references and the menu track checked present |

The current art system also generates flags, heraldry, badges, portraits, map emblems, and some visual variants procedurally. Do not commission individual flags or 255 unique unit portraits unless ART-001 proves a real need.

## Art conclusions

### No immediate missing-file blocker found
- The main art resolver's 196 static image paths all exist.
- The 24 wonder image paths all exist.
- The 69 music playlist references and menu theme exist.
- All eight newer culture sprite sets are present.
- The 47 dedicated unit cards and 7 ship cards are present.

### Confirmed content limitation / quality opportunity
- Great People use 96 generic base portraits with generated variants. This is functional but can make named leaders, generals, scholars, diplomats, and governors feel visually repetitive.
- Event/news presentation has seven cinematics and era banners, but no dedicated still illustration library for the full range of event categories.
- Unit art uses dedicated cards for 47 unit IDs and generic fallbacks for the rest. This is not a missing-file failure, but the most recognizable units may benefit from a carefully selected expansion.
- No final Google Play feature graphic or screenshot pack is included in the game asset folders.
- File presence is not proof of quality. Muse must inspect the actual images for consistency, crop, legibility, alpha edges, compression artifacts, and visual fit on a phone.

## ART-001 — Asset audit and visual quality register

**Owner:** Muse  
**Reviewer:** Grok  
**Priority:** P0, before commissioning large new batches  
**Writable deliverables:** a report and manifest only; do not replace game assets.

### Tasks
1. Inspect every asset group listed above and compare it to the code resolver and expected naming convention.
2. Produce a machine-readable manifest with path, group, dimensions, format, byte size, transparency where applicable, and usage/resolver.
3. Identify missing references, duplicate assets, unused assets, incorrect aspect ratios, low-resolution images, inconsistent visual styles, and files too large for Android.
4. Review all eight culture map sprite groups across all eight eras at actual map-counter size.
5. Verify portrait crops, unit-card crops, building-card crops, wonder images, event cinematics, and era banners.
6. Identify the smallest high-impact list of genuine art gaps. Do not recommend regenerating assets that already pass.
7. Produce a priority-ranked pilot list for ART-002 through ART-004.

### Acceptance
- Every code-referenced image is either present or explicitly documented as a deliberate fallback.
- Every art issue has an exact path, screenshot/contact sheet, severity, and proposed correction.
- No existing asset is overwritten or removed.
- Deliver ART_ASSET_MANIFEST.csv and ART_VISUAL_AUDIT.md.

## ART-002 — Great Person portrait pilot

**Owner:** Muse  
**Priority:** P1  
**Batch size:** 24 portraits  
**Target path:** honor-of-empires/web/src/assets/portraits/named/

### Commission
Create six cultural families × four roles:
- Woodland: leader, general, scholar, diplomat
- Mountain: leader, general, scholar, diplomat
- Plains: leader, general, scholar, diplomat
- Coastal: leader, general, scholar, diplomat
- Desert: leader, general, scholar, diplomat
- Arctic: leader, general, scholar, diplomat

Suggested filenames: woodland_leader_01.webp, woodland_general_01.webp, woodland_scholar_01.webp, woodland_diplomat_01.webp, and the equivalent role names for the other five groups.

### Visual specification
- 1024 × 1024 square WebP, optimized for Android.
- Original painted historical portrait style consistent with the existing art bible and game UI.
- Head and shoulders visible; face readable at small portrait sizes.
- Distinct facial structure, age, clothing, materials, and silhouette across all 24.
- Era-neutral enough to be reused across the relevant culture family; no modern clothing unless explicitly requested by the art bible.
- No lettering, labels, watermarks, frames, or embedded UI.
- Avoid caricature and inaccurate cultural shorthand.

### Deliverables
24 final WebP files, editable source files, contact sheet, and a mapping manifest describing role/culture. Do not edit art.js; ChatGPT owns resolver integration after acceptance.

## ART-003 — Event and newspaper illustration pack

**Owner:** Muse  
**Priority:** P2  
**Batch size:** 12 still illustrations  
**Target path:** honor-of-empires/web/src/assets/events/

Create one cohesive 16:9 illustration for each of these high-level categories:
1. Founding and settlement
2. Exploration and discovery
3. Trade and prosperity
4. Diplomacy and treaty
5. Rebellion and civil unrest
6. Plague and epidemic
7. Natural disaster
8. Siege and battlefield
9. Naval conflict
10. Great wonder completed
11. Religious/cultural milestone
12. Space-age breakthrough

Use the existing cinematic and era-banner art as the style reference. Images must be readable as small newspaper or event cards, with no embedded text. Deliver 12 WebP files, editable sources, a contact sheet, and an event-category mapping manifest. ChatGPT will wire accepted assets into the event/news UI.

## ART-004 — Priority unit and ship card expansion

**Owner:** Muse  
**Priority:** conditional P1/P2  
**Start only after ART-001 identifies real fallback pain points.

Do not create a full 255-nation unique-unit art set. Recommend no more than 12 additional cards in the first batch, chosen from units that are both frequently encountered and currently use generic fallback art. Use exact unit IDs from the source data as filenames under the existing cards/units or cards/ships conventions. The report must identify the corresponding unit ID, existing fallback, and reason for priority.

Deliver editable sources, optimized WebP finals, a mapping manifest, and a contact sheet. ChatGPT will update the resolver.

## ART-005 — Google Play store presentation

**Owner:** Muse  
**Priority:** P2; wait for UI freeze and release-candidate screenshots.

Deliver:
- Feature graphic: 1024 × 500.
- App icon master: 512 × 512, consistent with the final Android launcher icon.
- Eight portrait phone screenshots at 1080 × 1920 using real, approved gameplay captures.
- Optional short promo video only after the UI and gameplay footage are final.

Do not fake gameplay screens or advertise unfinished features. Store copy and screenshots must match the actual release build.

## Production rules for all art

- Preserve the established Honor of Empires visual language: historical, cinematic, premium, legible at mobile scale.
- Do not change the frozen map, political boundaries, terrain, or canonical territory art.
- All new assets require source files, optimized finals, a manifest, and a contact sheet.
- Muse owns creative direction; ChatGPT owns code integration and asset registration; Grok checks consistency and technical quality.
- No large art expansion begins before ART-001 identifies the highest-value gaps.


---

## Production gate clarification — Art Bible v0.1 (2026-12-01)

The Art Bible v0.1 is currently marked DRAFT / awaiting CEO approval. Its §10 production sequence controls the art department. The earlier proposed ART-002 (24 portraits) and ART-003 (12 event illustrations) are **not authorized to begin as production batches yet**. They are future candidate batches only and must not bypass the six-sample review and CEO approval gate.

The immediate assignment is the six-sample sprint documented in VISUAL_SAMPLE_SPRINT_WORK_ORDERS.md:
- Muse: Great Person portrait, Ancient Granary, Woodland emblem.
- Gemini: Ancient Spearman, Food resource icon, Bronze Working technology icon, plus sourced Ancient-era equipment references.

All six assets must remain PROPOSED. No runtime integration, asset replacement, or 52-asset pilot begins until the CEO approves the visual direction. This clarification supersedes any earlier wording in this document that could be read as authorizing immediate mass production.


---

## CEO approval and canonical work-order update — 2026-12-01

The CEO has conditionally approved submitted art that fits the established Honor of Empires direction. This approval supersedes the earlier six-sample-only production hold **for the delivered packages specifically approved in the canonical ART-WO register**. It does not authorize unsubmitted mass-production batches or silently approve an unseen Art Bible revision.

The canonical package IDs are now **ART-WO-001 through ART-WO-018**, tracked in `work-orders/art/ART-WORK-ORDER-REGISTER.md`. The short-form ART-001…ART-005 labels in this historical requirements document are legacy task labels, not canonical package IDs. The separate Ancient Axeman prototype tracked in GitHub Issue #8 is also not the same thing as ART-WO-001 or the audit task.

Current source of truth for status and scope:
- `work-orders/art/ART-WORK-ORDER-REGISTER.md`
- `projects/HONOR_OF_EMPIRES/Production/ART_IMPLEMENTATION_READINESS_2026-12-01.md`

### Approved deliveries now moving toward integration

- **ART-WO-009:** 334 technology icons across Ancient, Bronze, Iron, Medieval, Renaissance, Industrial, Modern, and Future. CEO-approved for integration preparation. The current `art.js` technology resolver still uses the legacy 32-image keyword family; exact-ID mapping and a consolidated 334-ID manifest remain required.
- **ART-WO-010:** 30 Ancient flags and 30 Ancient shield emblems. CEO-approved for integration preparation. Map IDs to the 30 Ancient entries in the live runtime roster and preserve procedural fallback for all other nations/eras.
- **ART-WO-005 and ART-WO-006:** approval and status are recorded in the canonical work-order register based on the CEO's prior sign-off and current approval direction.

### Integration ownership

Muse owns creative production. Grok performs independent QA. ChatGPT owns all art resolver changes, runtime asset registration, integration, and final art handoff under ENG-011. Gemini/Claude may execute only explicitly delegated engineering subtasks. This supersedes any older integration-owner wording in this document.

### Canonical Art Bible source

WO-009 QA notes cite Art Bible v0.2, but the actual canonical v0.2 source file was not found in the current GitHub main branch during reconciliation. Add the real approved document to the repository; do not reconstruct it from QA notes. The CEO's approval of the submitted packages is not a substitute for storing the source document.
