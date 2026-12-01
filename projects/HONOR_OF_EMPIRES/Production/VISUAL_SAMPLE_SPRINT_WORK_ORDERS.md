# Honor of Empires — Visual Sample Sprint (Art Bible v0.1)

**Purpose:** Complete the six visual samples required before the 52-asset pilot.
**Authority:** CEO of Genesis Entertainment
**Creative Lead:** Muse
**Art Department Director / integration:** ChatGPT
**Historical reference research:** Gemini
**Independent visual QA:** Grok
**Status:** SAMPLE SPRINT ONLY — no mass production authorized.

## Governing source and approval gate

The source of truth is **Honor of Empires Art Bible v0.1**, currently marked DRAFT / awaiting CEO approval.

The Art Bible §10 requires: Art Bible → six visual samples (one per category) → CEO review → refine → 52-asset pilot → quality review → approved library.

This sprint completes the six-sample stage only. Every deliverable is PROPOSED. Do not create the 52-asset pilot or additional production batches until the CEO approves the visual direction.

## Shared art direction — mandatory

Use the Art Bible v0.1 as written:
- Ancient Historical Realism: cinematic realistic painted illustration, visible painterly brushwork, naturalistic anatomy and materials.
- Believable historical objects and clothing; no fantasy, cartoon, photorealistic 3D, generic mobile-war-game look, anachronisms, glow, lens flare, neon, or text/watermarks.
- Signature palette: deep navy #0F1E33, storm blue #2E4A6B, aged gold #C9A227, bronze #8C6A3F, stone gray #8A8D91, parchment #E8DCC3, ivory #F2EAD8, earth brown #6B4F2E, natural green #4A6741, subdued red #8E3B2F.
- Single warm light source from upper left; cool blue shadows retain detail.
- One focal point, quiet background, clear silhouette and phone-scale readability.
- Culture before decoration. Historical reconstruction must be labeled; do not claim uncertain likenesses are authentic.
- No new palette colors or changes to the six peoples' established emblem identities without Muse proposing and CEO approving them.

## Muse — ART-SAMPLE-01: Creative Lead sample trio

**Role:** Lead visual direction and produce three of the six required category samples.

Produce exactly these three:

### 1. Great Person portrait
- Asset ID: HOE_PORTRAIT_GREAT_PERSON_001
- Subject: Woodland Elder, civic, mature.
- 768 × 1024 PNG, portrait 3:4.
- Head and shoulders, three-quarter view, calm authority, face is focal point.
- Graded deep-navy-to-storm-blue background with a subtle Woodland hint.
- Thin aged-gold frame and narrow bronze inner line baked in.
- Civic dress appropriate to the established Woodland people; one identifying object maximum.
- Artistic reconstruction; no named historical person or claim of verified likeness.

### 2. Ancient building
- Asset ID: HOE_BUILDING_GRANARY_ANCIENT
- 1024 × 768 PNG, landscape 4:3.
- One granary, three-quarter view from slightly above, front and one side visible.
- Period-appropriate Ancient-era materials and construction; no later classical roof tiles or grand marble orders.
- Warm upper-left light, defined ground plane and long soft lower-right shadow.
- Quiet graded sky background; no crowds or surrounding village.

### 3. Woodland people emblem
- Asset ID: HOE_EMBLEM_CULTURE_WOODLAND
- 1024 × 1024 PNG.
- Follow Art Bible §6 shield construction: heater shield, gold beveled trim, gold chief band, coronet, mantling, name scroll.
- Woodland field color green; tree as primary charge, two leaves secondary; per-chevron field division.
- Terrain feature only as the charge; preserve the established identity.

### Creative Lead responsibilities
- Review Gemini's three samples against the same visual bible and request corrections before presenting the complete six-sample set to the CEO.
- Keep all six samples coherent as one game.
- Do not change the Art Bible silently. List proposed amendments separately for CEO review.

## Gemini — ART-SAMPLE-02: Reference and sample trio

**Role:** Produce three complementary category samples and provide historical reference support. Coordinate creative consistency with Muse; do not edit Muse's files.

Produce exactly these three:

### 1. Ancient military unit
- Asset ID: HOE_UNIT_SPEARMAN_ANCIENT
- 1024 × 1024 PNG, square.
- Full-body standing guard pose, three-quarter view facing left, feet planted.
- Clear spear + shield silhouette; practical Ancient-era clothing and armor.
- Correct-size bronze weapon; no fantasy plate armor, spikes, horned helmets, oversized weapons, or glowing metal.
- Shield displays the relevant people's established charge, painted onto the shield rather than pasted on.
- Small grounded terrain patch and short lower-right shadow.
- Generate on plain parchment background per the Art Bible; do not claim transparency. Mark transparency pending post-processing/technical review.

### 2. Food resource icon
- Asset ID: HOE_ICON_RESOURCE_FOOD
- 1024 × 1024 PNG source.
- Circular medallion with parchment field, thin aged-gold border and narrow bronze outer line.
- One bold wheat-sheaf symbol, maximum three visual elements.
- Flat, front-on, no perspective, bevel, inner shadow, letters, numbers, or text.
- Include 64 × 64 and 48 × 48 review exports; confirm immediate readability at 48 px.

### 3. Bronze Working technology icon
- Asset ID: HOE_ICON_TECH_BRONZE_WORKING
- 1024 × 1024 PNG source.
- Same medallion construction as resource icons, but use the slightly darker parchment field specified for technology icons.
- Crucible with flame as the single bold symbol; maximum three visual elements.
- Flat, front-on, no perspective, bevel, inner shadow, letters, numbers, or text.
- Include 64 × 64 and 48 × 48 review exports; confirm readability at 48 px.

### Historical reference research
- Provide a short, sourced reference note for the Ancient-era spearman's equipment, weapon, shield, clothing, and materials.
- Clearly distinguish documented historical evidence from artistic interpretation.
- Do not overstate certainty or add details unsupported by the references.
- Keep the icons symbolic and legible; no archaeological scene is needed.

## File and delivery requirements

Each agent delivers individual sample files plus:
- Prompt/production notes sufficient to reproduce or revise each image.
- Any editable/source file available from the production process.
- A short list of deviations from the Art Bible and proposed refinements.
- A manifest row for each asset: Asset ID, filename, category, period, culture/people, dimensions, format, transparency status, approval status (PROPOSED), intended game location, source/reference notes.

Muse assembles one six-image contact sheet after first-pass review.

Suggested delivery folders (do not commit into game runtime assets yet):
- Muse: deliveries/art-samples/muse/
- Gemini: deliveries/art-samples/gemini/

Do not rename existing runtime files, modify art.js, alter game code, or place drafts into shipped asset folders. ChatGPT handles integration only after CEO approval and technical checks.

## Review gates

1. Muse checks all six samples for style consistency and first-pass quality.
2. Grok independently reviews visual style, faces, anatomy, historical plausibility, silhouette, readability, lighting, palette, and composition.
3. Claude performs technical review when available (dimensions, formats, transparency pipeline, optimization).
4. ChatGPT compiles the review and presents the contact sheet and manifest to the CEO.
5. CEO approves, requests refinements, or redirects the style.

## Acceptance checklist

- [ ] Exactly six category samples delivered — no mass-production batch.
- [ ] Every file matches its Art Bible dimensions and composition.
- [ ] Palette, lighting, material treatment, and painterly realism are consistent.
- [ ] Unit silhouette and 48 px icon readability pass.
- [ ] Historical claims are supported and reconstructions labeled.
- [ ] Manifest and contact sheet supplied.
- [ ] All files remain PROPOSED until CEO approval.
- [ ] No game code or existing runtime art changed.

**Important:** The 52-asset pilot and all larger art orders remain blocked until the CEO approves the six visual samples and Art Bible direction.


---

## CEO production-gate update — 2026-12-01

This document records the original six-sample sprint and its original no-mass-production gate. The CEO has since conditionally approved submitted art packages that fit the established game direction. That approval supersedes the six-sample-only hold **only for the delivered packages listed as Approved in `work-orders/art/ART-WORK-ORDER-REGISTER.md`**, including ART-WO-009 and ART-WO-010.

This does not automatically approve other unsubmitted batches, authorize a redesign, or certify the contents of an Art Bible v0.2 file that is not present in the current repository. All future status, scope, and approval decisions must follow the canonical ART-WO register and the current Art Implementation Readiness document.

ChatGPT remains the sole art runtime integration owner under ENG-011. Muse remains Creative Lead; Grok remains independent QA; Gemini/Claude execute only delegated engineering tasks.
