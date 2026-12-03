# Art work orders — Honor of Empires 1.1

**Creative owner:** Muse  
**Research/reference support:** Gemini  
**Independent visual QA:** Grok  
**Runtime integration:** ChatGPT only under ENG-011  
**Baseline:** main 568c4c69ec8ef6f141a95793cb3eb6eb687cc7a0

## Shared art contract

- Audit current assets before creating replacements. Classify KEEP / OPTIMIZE / REWORK / CREATE.
- The six foundational peoples are the only foundational cultural identities: Woodland, Mountain, Plains, Coastal, Desert, Arctic People. Named cultures/subcultures inherit one of these.
- Cultural identity is consistent across cities, buildings, improvements, and units. Era progression and terrain variation layer on top.
- Deliver source masters, optimized runtime derivatives, contact sheets/in-context previews, manifest, and QA report.
- Every asset has a stable content ID, exact filename/path, dimensions, format, alpha status, source/master relationship, intended use, and review state.
- No runtime integration by Muse or Gemini. ChatGPT owns resolver and production integration.
- No changes to frozen map geometry, territory IDs, borders, adjacency, or map data.
- Do not delete an asset until source/master manifests are reconciled with runtime references.
- A delivered archive is not integrated until runtime paths, resolver, packaging, and rollback mapping pass.

---

## ART-WO-019 — Six-people cultural improvement artwork system

**Priority:** P1  
**Owner:** Muse  
**Research:** Gemini  
**Visual QA:** Grok  
**Integration:** ChatGPT  
**CEO decisions:** 11 and 24.

### Scope
Replace the eight regional families as the cultural identity system for improvements with the six foundational peoples. Era progression and terrain variations are layered on top.

### Required subjects and coverage
- Inventory all improvement subjects used by the live game, including the 16 core subjects reported in the audit.
- Create a subject × foundational people × era × relevant terrain coverage matrix.
- Each cultural group must be visibly distinct where the improvement's construction, tools, architecture, materials, or decoration would differ.
- Era progression must be readable across the eight eras.
- Terrain variants should be produced where terrain materially changes the structure or its environment; do not mechanically generate every possible combination without a visible reason.
- Mines and quarries must have distinct visual identities and separate runtime asset/resolver keys.
- Use consistent natural ground-contact shadows. Hard plinths are used only where they suit the subject; do not force every sprite onto a plinth.
- Keep the current building-derived map-decoration placement model for 1.1. Do not create a new independent placeable-improvement system.

### Deliverables
- Full coverage matrix with current asset, status, gap, and target path.
- Six-group style sheets and era progression references.
- Source masters and optimized derivatives for every approved gap.
- Contact sheets at map scale and close zoom.
- Manifest and per-asset QA notes.
- Mine/quarry distinct art and mapping.

### Acceptance
- Every active improvement subject resolves to the correct foundational people and era.
- No cultural identity is routed through the old eight regional families.
- Terrain variation is consistent and only present where visually meaningful.
- Mine and quarry are unmistakably distinct at phone/map scale.
- Ground shadows are consistent; plinths are used intentionally.
- No missing, duplicate, or misrouted runtime assets.

---

## ART-WO-020 — Unique unit artwork for all 364 unit definitions

**Priority:** P1  
**Owner:** Muse  
**Reference research:** Gemini  
**Independent visual QA:** Grok  
**Integration:** ChatGPT  
**CEO decision:** 25.

### Scope
Produce or verify one unique final artwork asset for every one of the 364 unit definition IDs. Shared art paths between different unit IDs are not permitted in the final resolver, even where units are related variants.

### Required process
1. Build a 364-row unit-ID-to-art matrix from the live unit registry.
2. Map every current image to the unit ID(s) it currently serves.
3. Mark existing unique artwork KEEP, OPTIMIZE, or REWORK; mark every shared/missing path CREATE.
4. Design units with era-appropriate equipment, silhouette, role, culture, and visual distinction.
5. Ensure related units are recognizably related but visually identifiable as separate units.
6. Include land, naval, siege, air, strategic, and Future-era units.
7. Do not assume the approximately 110 current art paths represent sufficient coverage. The target is 364 distinct final unit assets.
8. Coordinate the six pairs in ENG-027 so art does not prematurely lock in a duplicate/consolidation decision.

### Deliverables
- 364-row final coverage manifest with unit ID, display name, era, role, foundational people/culture treatment, source master, runtime derivative, path, and status.
- Source master and optimized runtime image for every unit.
- Era/role contact sheets and phone-scale readability sheets.
- QA report covering silhouette clarity, era accuracy, visual distinction, and consistency.
- Resolver mapping proposal for ChatGPT integration.

### Acceptance
- Exactly 364 active unit IDs resolve to 364 unique final artwork identities and distinct runtime paths.
- No two unit IDs point to the same final image file.
- Every unit is visually identifiable at its actual card/map scale.
- No missing unit, era, naval, or Future-era artwork.
- All assets pass technical and visual QA; manifest matches runtime files.

---

## ART-WO-021 — Diplomacy and government icon-set comparison

**Priority:** P1 review item  
**Owner:** Muse  
**Independent visual review:** Grok  
**Integration:** ChatGPT  
**CEO decision:** 23.

### Scope
Compare both complete candidate icon sets: the tested integrated inline SVG line-art set and the alternate painted SVG set. Do not choose or replace the runtime set until the complete comparison is available.

### Comparison criteria
- Fit with established gold/navy interface and overall art direction.
- Stroke weight, contrast, legibility, and semantic clarity at phone scale.
- Consistency across all diplomacy actions, treaty/status markers, and 18 live government archetypes.
- Clarity at small sizes and in light/dark or selected/unselected states.
- Visual coherence as a complete set, not isolated best examples.

### Deliverables
- Side-by-side complete sheets at native and phone sizes.
- In-context screenshots in diplomacy, government selection, and nation dossier screens.
- Per-icon pass/fail and correction notes.
- Muse recommendation with rationale; Grok independent review.
- No replacement until CEO selects the set.

### Acceptance
- Every live action, treaty/status marker, and government archetype is represented.
- Both candidates are compared on the same screens and sizes.
- No duplicate icon system is shipped.
- Existing tested runtime set remains the fallback until selection and QA.

---

## ART-WO-022 — Hold and compare the 12 category illustrations

**Priority:** HOLD — no production authorized  
**Owner:** Muse  
**Comparison support:** Gemini  
**Independent QA:** Grok  
**CEO decision:** 22.

### Scope
The 12 proposed category/event illustrations remain on hold until direct side-by-side comparison with the 44 event-specific stills in PR #21.

### Required comparison
- Compare each of the 12 proposed images/briefs against all relevant 44 delivered event stills.
- Identify exact duplicates, near-duplicates, category coverage gaps, and genuinely distinct uses.
- Evaluate whether any of the 12 would add a useful reusable category/header/fallback role.
- Recommend retain, repurpose, replace, or cancel per image, with evidence.

### Prohibited until follow-up approval
- No new production.
- No cancellation or deletion.
- No runtime mapping or integration.
- No assumption that PR #24 authorizes production.

### Acceptance
- Twelve-row comparison matrix with image references and recommended disposition.
- Contact sheet comparison with the 44 delivered stills.
- Grok review.
- CEO decision on any disputed or material scope change.

---

## ART-WO-023 — Improvement source/runtime asset reconciliation

**Priority:** P1 audit  
**Owner:** Muse  
**Technical asset inventory:** Gemini  
**Independent review:** Grok  
**CEO decision:** 24.

### Scope
Reconcile the reported 288 improvement source/master files against the 64 active runtime improvement sprites currently reported across eight regional families.

### Tasks
- Obtain the exact source/master archive manifest and hash inventory.
- Trace every file to a runtime path, source master, derivative, superseded version, or unused candidate.
- Verify the report that 64 of 288 are unused; do not assume the count is accurate until manifests match.
- Identify duplicates, obsolete versions, and genuinely unreferenced files.
- Separate mine and quarry assets and map keys.
- Apply the approved natural ground-contact/shadow standard and intentional plinth use.
- Do not delete, archive, or overwrite anything until Muse and Grok approve the classification and ChatGPT confirms runtime references.

### Deliverables
- 288-row (or corrected actual-count) reconciliation matrix.
- 64-runtime-sprite (or corrected actual-count) reference matrix.
- KEEP / OPTIMIZE / REWORK / ARCHIVE classification with reasons.
- Mine/quarry correction brief.
- Safe archive plan and rollback map.

### Acceptance
- Every file is accounted for.
- Every active runtime sprite has a valid source/master.
- No referenced asset is marked dead.
- No file is archived or deleted before final sign-off.
- Mine/quarry distinction is reflected in both art and resolver requirements.

---

## ART-WO-024 — Six foundational peoples visual standard / Art Bible update

**Priority:** P1 foundation  
**Owner:** Muse  
**Research support:** Gemini  
**Independent QA:** Grok  
**CEO approval:** final visual standard.

### Scope
Create the authoritative current visual standard for the six foundational peoples and their era/terrain variations. The old Art Bible v0.2 is referenced by prior audits but is not present in the current main repository. Do not reconstruct or claim to recover that missing file. Produce a new clearly versioned draft based on approved in-game references, verified delivered assets, and the 26 CEO decisions.

### Required sections
- Six foundational people identities and their shared/subculture rules.
- Cultural architecture and improvement art direction.
- Eight-era progression and terrain variation principles.
- Unit visual identity, uniqueness, silhouette, and role readability.
- Ground-contact/shadow and selective plinth standards.
- Gold/navy UI icon style and comparison criteria.
- Image dimensions, formats, alpha, naming, IDs, derivatives, and manifest requirements.
- Runtime vs source-master separation.
- Examples of KEEP / OPTIMIZE / REWORK / CREATE.
- Do-not-change rules for map geometry and runtime integration.

### Acceptance
- One versioned source-of-truth document in GitHub.
- Includes representative examples for all six groups and all eight eras.
- Consistent with existing approved assets and CEO decisions.
- Muse signs off, Grok reviews, CEO approves.
- No unapproved art-direction reset or replacement of accepted work.



## Delivery status — 2026-12-03

- **ART-WO-012/014:** 44 event stills and 48 RTK13 army sprites staged in PR #28; renderer integration merged in PR #29. Complete for the current approved scope.
- **Road progression:** integrated in PR #29; no new road-art production was required.
- **ART-WO-009/010:** 394 runtime images verified from the delivery archive (334 technology icons, 30 Ancient flags, 30 Ancient emblems); binary staging remains pending under PR #20.
- **ART-WO-018:** 144 city WebPs verified (six foundational peoples × eight eras × three tiers); binary staging and a fresh city-only resolver PR remain pending. Old PR #23 was closed as stale after its road code was superseded by PR #29.
- **ART-WO-022:** 12 category illustrations remain on hold pending comparison against the 44 event stills.
- Exact package hashes, paths, and staging steps: `ASSET_STAGING_HANDOFF.md`.
