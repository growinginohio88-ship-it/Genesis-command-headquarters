# HONOR OF EMPIRES — MUSE ART DEPARTMENT HANDOFF
**Prepared:** 1 December 2026  
**For:** Muse, Creative Lead  
**From:** Genesis Entertainment Art Department  
**Authority:** CEO retains final approval. ChatGPT coordinates art direction, work orders, QA and engineering handoff.

## 1. Mission
Complete and quality-control the game's historical art library. Work from the existing Art Bible and current source assets. Do not reinvent the art direction, regenerate categories wholesale, or create duplicates. The immediate goal is a coherent, historically credible and technically usable asset library across all eras and the six starting peoples.

## 2. Game context
Honor of Empires is a single-player, turn-based grand strategy game spanning eight broad eras from Ancient through futuristic. Core screens include the main menu and nation selection, Realm, Military, Research, Diplomacy/Trade, city/building views, Great Person assignment, map presentation, and newspaper-style events. Six starting peoples: Woodland, Mountain, Plains, Coastal, Desert and Arctic.

## 3. Governing art direction
The attached Art Bible v0.1 is the governing reference. Its status in the source document is DRAFT v0.1 / awaiting CEO approval; it explicitly does not authorize mass production on its own. Follow the already-established Ancient Historical Realism direction and approved CEO decisions. Do not silently change the Bible or palette.

Style: painterly, believable historical illustration; natural anatomy and materials; clear silhouettes; restrained palette; warm upper-left light; quiet backgrounds; phone-size readability. No fantasy, cartoon, generic mobile-war-game styling, glow, lens flare, neon, anachronisms, or invented historical certainty.

Palette:
- Deep navy #0F1E33
- Storm blue #2E4A6B
- Aged gold #C9A227
- Bronze #8C6A3F
- Stone gray #8A8D91
- Parchment #E8DCC3
- Ivory #F2EAD8
- Earth brown #6B4F2E
- Natural green #4A6741
- Subdued red #8E3B2F (accent only)

Lighting is consistently warm from upper left. Keep shadows detailed, cool and never pure black. Use painted texture, not photographic noise.

## 4. Asset construction standards
- Great Person portraits: 3:4 portrait master, e.g. 768x1024; head-and-shoulders, three-quarter toward viewer, face focal point, quiet graded navy/storm-blue background, identical gold/bronze frame. No repeated faces; vary at least four traits. Clothing and objects must fit role, culture and era.
- Military units: 1024x1024 square master, full-body, standing guard pose, three-quarter facing viewer's left, clear silhouette, historically correct equipment, small ground patch/shadow. Transparent game-ready version required; parchment-background generation must be cleaned and alpha-checked before delivery.
- Buildings: 4:3 landscape master, e.g. 1024x768; one building, three-quarter view slightly above, consistent scale/ground line, era/culture-correct architecture, quiet graded sky, contact shadow.
- Resource/technology icons: 1024x1024 square masters; circular gold-rimmed medallion on parchment. One bold symbol, maximum three visual elements, no text or numbers, must remain legible at 48px. Technology field is slightly darker than resource field.
- Culture emblems: fixed shield system and six charges/field colors as specified in Art Bible §6. Nation emblems must retain lineage to the originating people.
- All assets: preserve editable/source masters, use predictable IDs, include transparent PNG where required, and provide optimized WebP/PNG derivatives appropriate to actual game usage.

## 5. Work-order register — current known status
Statuses below reflect the latest project register and received package names. Do not mark an item fully approved solely because a ZIP exists.

| Work order | Scope / known deliverable | Current status |
|---|---|---|
| ART-WO-001 | Existing asset inventory, QA and manifests | Completed package received; listed ready for art review in latest register |
| ART-WO-002 | Six Great Person portrait masters, 768x1024 PNG/WebP | Completed package received; listed ready for art review in latest register |
| ART-WO-003 | Active art order | In progress. Retrieve its current detailed brief and exact remaining checklist from the live work-order thread before changing scope. Do not guess missing deliverables. |
| ART-WO-004 | 24 era unit assets; 1024x1024 masters, originals and derivatives; two-part delivery (Iron–Renaissance; Industrial–Future) | Both parts received. Final QA pending. |
| ART-WO-005 | Eight naval assets | Corrected package included. Bronze Galley WebP was corrected to 512x512. CEO signed; Muse final sign-off pending. |
| ART-WO-006 | Eight Ancient Era buildings; 1024x768 masters plus derivatives | Package received; technical/visual review passed; final approval pending. |
| ART-WO-007–018 | Future art work orders | Not started in latest register. Scope must be assigned from verified gaps; do not assume these IDs already have approved briefs. |

Recent portrait-art direction that must be preserved where applicable: minimum 16 faces for the requested scholar/religious-leader character batch; approximately 80% male; distinct faces, mostly forward-facing with varied angles; avoid repetitive rows of statue-like busts; use historically grounded people/reconstructions for selected cultures and eras. Confirm the live WO-003 brief before treating this as its exact scope.

## 6. What Muse is being asked to do
1. Open and inspect the supplied WO-001/002, WO-004 (both parts), WO-005 corrected and WO-006 archives.
2. Compare every delivered asset against the Art Bible and the exact work-order manifest.
3. Finish WO-003 using its existing brief and latest CEO direction; do not change its scope without asking.
4. Complete final QA and sign-off recommendations for WO-004, WO-005 and WO-006.
5. Report defects by filename/asset ID, with a specific correction, rather than returning broad aesthetic feedback.
6. Identify which assets are KEEP, OPTIMIZE, REWORK or MISSING. Do not regenerate assets simply because the category exists.
7. Preserve originals and source masters. Never overwrite approved art during triage.
8. Deliver corrected work orders as complete, clearly named ZIP packages with individual files, source masters, optimized derivatives, manifest, preview contact sheet and a concise QA report.
9. Keep art creation separate from game integration. Do not edit game code, change paths, or claim assets are integrated. Engineering will handle integration after approval.

## 7. Existing library and production gaps
The ART-001 audit of Build 4.1 Enhanced Partial found 292 raster files across major categories: 101 portraits, 58 units, 37 buildings, 32 technology icons, 24 wonders, 8 era illustrations, 12 map-army sprites, 6 map-ship sprites, 10 ship artworks, 3 app icons and 1 key art. This is an audit of that specific Build 4.1 archive, not a universal count for every later build.

The audit identified:
- Most portraits were 160x160 thumbnails rather than compliant 3:4 masters (96 of 101).
- Unit art was mostly 256x256 or 384x384 rather than 1024x1024 masters.
- Building art had mixed dimensions/aspect ratios.
- Resource icon coverage and current UI fallbacks needed mapping.
- Culture identity was partly generated procedurally in code; verify whether six separate emblem masters are actually needed.
- 32 tech images already existed; map tech IDs before commissioning more.
- Event/newspaper illustrations may be a gap, but verify the current event UI and fallback first.
- Existing placeholder-like or inconsistent art must be triaged, not blindly retained.

The separate Muse Phase 0 assessment of the 1.1 source counted a different inventory (including 563 map sprites and additional asset categories). Do not merge the two audits' counts; they examine different source packages.

## 8. Priority production sequence
A. Finish open work and approvals: WO-003, WO-004 QA, WO-005 final sign-off, WO-006 final approval.  
B. Reconcile the current 1.1 asset library against the ART-001 audit and 52-asset pilot tracker.  
C. Produce only confirmed missing/rework Ancient Era assets.  
D. Build the complete six-people emblem set only if confirmed required by actual UI.  
E. Map resource and technology IDs to existing files; fill only real gaps.  
F. Review wonders, era illustrations, map sprites and event illustrations for consistency and actual game usage.  
G. Prepare later-era expansions only after the relevant current asset inventory and era briefs are confirmed.

## 9. Required delivery format for every work order
Each package must contain:
- `/masters/` — highest-quality source masters, retained unchanged after approval.
- `/game/` — optimized production derivatives with agreed dimensions/format.
- `/previews/` — contact sheet and any in-context preview.
- `manifest.csv` — stable asset ID, filename, category, era, people/culture, dimensions, format, alpha status, source/master relation, intended use and status.
- `QA_REPORT.md` — pass/fail by asset, exact defects, fixes performed, unresolved items and approval recommendation.
- `README.md` — work-order ID, scope, contents, version/date and any dependencies.

Never include only a contact sheet. Individual usable assets and their manifest are mandatory.

## 10. Decision boundaries
Muse may make routine artistic execution decisions within the approved Bible and work order. Muse must not silently change the game's overall style, alter the six peoples' established identity system, change asset IDs/contracts, replace approved masters, or expand scope. Escalate major visual-direction changes and uncertain historical claims. CEO has final approval; ChatGPT coordinates technical QA and engineering handoff.

## 11. Package contents
This handoff ZIP includes:
- Art Bible v0.1
- ART-001 existing asset audit
- ART-001 52-asset pilot coverage CSV
- Resource icon contact sheet
- Visual sample, Woodland Legacy sample and Ancient Spearman reference
- ART-SAMPLE-02 sample package
- WO-001/002 complete submission archive
- WO-004 parts 1 and 2
- WO-005 corrected naval package
- WO-006 Ancient buildings package
- Muse Phase 0 production and quality assessment for 1.1

**Important:** The archives are source handoff material. Muse should inspect their contents and report actual pass/fail findings; inclusion does not itself confer final approval or authorize integration.