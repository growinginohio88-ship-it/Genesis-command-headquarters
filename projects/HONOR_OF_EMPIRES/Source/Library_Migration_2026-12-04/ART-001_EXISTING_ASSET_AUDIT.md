# Honor of Empires — ART-001 Existing Asset Audit

**Prepared:** 30 November 2026  
**Audited source:** `HonorOfEmpires_Build_4.1_Enhanced_Partial.zip`  
**Reference standard:** `Honor of Empires Art Bible v0.1` and `ART-SAMPLE-02` handoff package  
**Purpose:** Identify what already exists, what is reusable, and where actual production effort should go. This is an audit only; no game assets or source build were modified.

## Executive finding

The project does not need a new art direction or another promotional concept board. Build 4.1 already contains **292 raster art files** across the major gameplay categories. The immediate need is to audit and normalize the existing library against the established Art Bible, fill confirmed content gaps, and prepare assets in the correct production formats. Do not regenerate assets merely because a category exists.

## Existing inventory

| Category | Files | Current dimensions observed | Initial finding |
|---|---:|---|---|
| Great Person portraits | 101 | 96 × 160×160; 5 × 320×426 | Large usable library, but most portraits are square thumbnails rather than Art Bible 3:4 masters |
| Military units | 58 | 40 × 256×256; 18 × 384×384 | Broad coverage; below the 1024×1024 Art Bible master spec; check era/culture accuracy and style consistency |
| Buildings | 37 | 30 × 256×256; 4 × 512×288; 3 × 320×200 | Broad coverage; mixed aspect ratios and likely mixed presentation styles |
| Technology icons | 32 | 256×256 | Existing coverage; compare icon medallion treatment and historical era correctness to approved sample |
| Wonders | 24 | 640×360 | Strong existing category coverage |
| Era illustrations | 8 | 640×360 and 800×450 | All eight era slots represented |
| Map army sprites | 12 | PNG | Friendly/enemy variants for six era groupings |
| Map ship sprites | 6 | PNG 128×128 | Existing map-scale ship assets |
| Ship artwork | 10 | 256×256 | Existing naval artwork |
| App icons | 3 | PNG | Existing app icon set |
| Key art | 1 | 960×540 | Existing key art |
| **Total** | **292** |  |  |

## Established direction — preserve, do not reinvent

The Art Bible v0.1 defines **Ancient Historical Realism**: painterly, believable historical illustration; restrained fixed palette; warm upper-left light; natural materials; clear silhouettes; quiet backgrounds; no fantasy, cartoon, generic mobile-war-game styling, glow, or anachronisms. Its palette includes deep navy `#0F1E33`, storm blue `#2E4A6B`, aged gold `#C9A227`, bronze `#8C6A3F`, stone gray `#8A8D91`, parchment `#E8DCC3`, ivory `#F2EAD8`, earth brown `#6B4F2E`, natural green `#4A6741`, and subdued red `#8E3B2F`.

The `ART-SAMPLE-02` package contains three individual proposed masters: Ancient Spearman, Food Resource Icon, and Bronze Working Technology Icon, plus a contact sheet and HUD mockup. Its manifest explicitly says the package is proposed, not integrated, and does not authorize mass production. The spear sample has a historical-reference report and specific post-approval alpha-isolation steps.

## Confirmed production issues / gaps

1. **Portrait master mismatch:** the Art Bible calls for 3:4 portrait masters (example 768×1024), but 96 of 101 current portraits are 160×160. These should not be blindly upscaled and treated as compliant masters. Keep them as existing thumbnails/reference assets while identifying which need proper portrait masters.
2. **Unit master mismatch:** the Art Bible calls for 1024×1024 full-body standing unit masters. Current unit images are 256×256 or 384×384. Audit actual framing, silhouette, alpha/background treatment, equipment and era fit before deciding which to replace or rebuild.
3. **Building dimensions and framing:** current building images use mixed sizes/aspect ratios. Define a consistent in-game display treatment and source-master requirement; do not assume every building needs regeneration.
4. **Resource icons:** no dedicated `src/assets/resources/` raster folder was found in the Build 4.1 archive. ART-SAMPLE-02 supplies a proposed Food icon, but the Ancient Era resource set still needs an inventory of all resource identifiers and their current UI fallbacks before commissioning anything else.
5. **Culture emblems:** no dedicated culture-emblem raster folder was found. `src/ui/art.js` contains procedural SVG flag/emblem generation. Determine whether this is sufficient for the game’s six starter-culture identity needs or whether separate approved emblem masters are required for specific screens.
6. **Technology icon coverage:** 32 files exist, so compare the actual tech tree IDs against this set before adding icons. Avoid duplicate art for already-covered technologies.
7. **Event/newspaper illustrations:** no dedicated event illustration category was found in the asset tree. This is a likely new production category, subject to checking event UI and fallback behavior.
8. **Visual consistency:** the contact-sheet spot check shows a mix of portrait crops, scene-style unit/building illustrations, and at least one visibly generic placeholder-like building image. A full visual QA pass is needed before any asset is labeled approved.

## Revised work sequence

### Phase A — inventory and mapping (now)
- Build a file-by-file manifest with category, dimensions, alpha channel, file size, intended entity ID, and current UI usage.
- Map every unit, building, technology, wonder, portrait and resource ID in game data to its actual asset path.
- Flag missing paths, orphaned files, duplicates, placeholder images and inconsistent era assignments.

### Phase B — quality triage
- Classify existing files: **KEEP**, **OPTIMIZE**, **REWORK**, or **MISSING**.
- Preserve all existing artwork and original source files; never overwrite approved assets during triage.
- Prioritize actual UI-facing Ancient Era gaps and low-resolution master problems, not broad category expansion.

### Phase C — targeted production
- Produce only assets marked MISSING or REWORK after Phase B.
- Follow the already-established Art Bible and the accepted refined Bronze Age spearman reference.
- Deliver individual files with predictable IDs, transparent backgrounds where required, correct master dimensions, and optimized in-game derivatives.

### Phase D — integration handoff
- Supply an asset manifest, source masters, optimized derivatives, preview contact sheet, and a precise path-to-entity mapping for engineering.
- Keep art approval and game integration as separate gates. No build changes are included in this work order.

## Immediate priority

The next useful deliverable is the **file-by-file asset-to-game-data audit**, starting with Ancient Era units, buildings, resources, technologies, and Great Person portraits. That will establish the true missing list and prevent duplicate art production.

**Status:** Audit complete at archive/category/dimension level; full per-file visual and data-reference mapping remains the next production task.