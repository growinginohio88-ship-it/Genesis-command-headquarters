# Honor of Empires 1.1 — Final Art Completion Work Order
**Work order:** ART-WO-025 — Final Production Art Completion
**Issued:** 2026-12-04
**Review deadline:** 2026-12-05 00:00 local project time (midnight)
**Master reviewer:** Claude (CTO / Chief Engineer)
**Creative owner:** Muse (CCPO)
**Production support:** Gemini (CRIO)
**Independent visual QA:** Grok (CQRO)
**Runtime integration:** ChatGPT (CSO/COO, Chief Architect)
**Baseline:** current `main` at issue time; preserve the 807-territory canonical map and all existing approved assets.

## 1. Mission and definition of done

Close the remaining art-production gaps needed to present Honor of Empires 1.1 as one coherent, premium historical grand-strategy game. This order is deliberately limited to work that is not already integrated. Do not regenerate completed art, duplicate the 44 event stills, replace approved unit cards, or reopen completed art packages.

The midnight Claude review is a **master review of this work order, asset inventory, integration state, visual standards, dependencies and acceptance gates**. It is not a claim that every commissioned asset can be created, integrated and device-accepted by midnight.

## 2. Already integrated — do not duplicate

The following are on current main through the December 4 integrations and must be treated as delivered unless a concrete in-game defect is demonstrated:

- **PR #54:** 334 technology icons; 30 Ancient flags; 30 Ancient emblems; 144 foundational city images; 276 foundational improvement sprites; 305 new unit/ship card files; 29 diplomacy/government SVG glyphs; runtime routing and catalog tests; six WO-002 cultural portrait options; 24 WO-004 unit/air illustrations connected to card routes; eight WO-005 naval illustrations connected to card routes; eight WO-006 Ancient building illustrations connected; seven dedicated building SVG replacements; IMP-08 archive; D14 direct-file staging; ENG-027 identity protection.
- **PR #56:** Battle Theater overview presentation, animated front-line control, strength indicators, general panels, result treatment, era-sensitive impact SFX and reduced-motion behavior.
- **PR #57:** first ENG-016 AI/government mapping and legal diplomacy/covert-operation slice.
- **PR #59:** six foundational people layers, Great Person title logic, 12-turn diplomacy lifetime, Android Back behavior and horizontal world wrap.
- Existing art already in main: 44 event stills, 48 RTK13 army formations, eight era banners, 24 Wonder images, roads progression and seven short MP4 event treatments.
- All 364 current recruitment-card IDs resolve. Do not commission a replacement card set or change the approved cinematic card-art direction without a specific approved defect.

**Rule:** a work order being visually reviewed or a derivative being opaque does not mean the art is missing. The current resolver routes are already integrated. Remaining work below is final art treatment, missing named identity, or genuinely absent animation/coverage.

## 3. Active remaining art work

### ART-025A — Named Great Person portraits (P0)

**Purpose:** Complete WO-003. The six WO-002 cultural sample portraits are not named historical identities and do not close this order.

**Scope**
- Produce at least 16 distinct scholar/religious-leader portraits, assigned against the actual in-game Great Person roster IDs and approved character briefs.
- Target composition: approximately 80% male; mostly forward-facing with varied head angles, ages, facial structures, clothing and expression.
- Historically grounded subjects or clearly labelled historically informed reconstructions; no invented claim that a fictional face is a named historical person.
- Match the existing 3:4 portrait presentation, navy/bronze/gold frame language and face-focused crop.
- First create the roster-to-portrait assignment matrix. Do not guess names, roles, cultures or eras where the live roster does not support them.

**Technical delivery**
- Master: PNG, 768×1024 minimum, 3:4, sRGB.
- Runtime: WebP, 512×683, 3:4.
- One unique portrait per assigned roster identity; stable filename and content ID.
- Include contact sheet at full size and at actual compact-row display size.

**Acceptance**
- Every commissioned face maps to one exact live roster ID and role.
- No duplicates or near-duplicate faces; recognizable diversity in age, features, angle and clothing.
- No portrait is hidden, cropped incorrectly, or replaced by a generic fallback in the live Great Person UI.
- Manifest, source masters, derivatives and rights/source notes included.

### ART-025B — WO-004 land/air and WO-005 naval final visual treatment (P0)

**Purpose:** Finish acceptance of the already-integrated 24 land/air and eight naval illustrations. These are not missing recruitment cards.

**Scope**
- Review all 32 assets in their real unit-card and relevant battle/army presentation contexts.
- Current delivered derivatives are opaque RGB images, not transparent cutouts. Do not claim they have alpha or run destructive background removal.
- Muse must choose and document one treatment per intended UI slot: (1) retain as cinematic opaque card art with a designed in-game frame/background, or (2) commission a true transparent cutout master only where a renderer actually requires transparency.
- Preserve the approved art and card IDs. Any replacement must be additive until the new route passes.

**Acceptance**
- All 24 land/air and eight naval assets visibly render in their intended UI slots on current main.
- Subject separation, contrast, crop and background treatment are deliberate and consistent.
- Naval and land/air sets share the same premium art direction while retaining their distinct material language.
- Muse signs off; Grok independently reviews; ChatGPT records exact paths and verifies runtime.
- No blanket alpha conversion and no asset deletion.

### ART-025C — WO-006 Ancient building final visual acceptance (P1)

**Scope**
- Review all eight delivered Ancient building illustrations in the actual build/upgrade/building-card UI.
- Confirm the current runtime route and building definition for each. Council Hall art routes through the existing Guild Hall definition; Farmstead and Storehouse have buildable definitions; Granary remains separate.
- Confirm the visual distinction among Barracks, Council Hall/Guild Hall, Farmstead, Marketplace, Shrine, Storehouse, Temple and Workshop.
- Resolve any crop, style, naming or misleading building identity before acceptance.

**Acceptance**
- Eight of eight intended illustrations are visible in their correct live contexts.
- No image is hidden by stale CSS, wrong resolver path, placeholder or fallback.
- Building names, prerequisites and functions agree with the live building definitions.
- Muse/Grok sign-off and runtime path manifest attached.

### ART-025D — D14 per-people remaining coverage (P1)

**Purpose:** Complete only the verified gaps in the approved per-people transition. The earlier 40-target gap snapshot is stale: the December 4 integration staged the six foundational army-stack files, eight expansion battle-clash scenes, eight expansion airfield/starport facilities, 144 city files and 276 improvements.

**Known remaining direct-file gap**
- Eight expansion-culture late-quarry files: one each for Sub-Saharan, South Asian, Slavic, Steppe, Austronesian/Pacific, First Nations, Circumpolar and Andean.
- The current intentional legacy-atlas fallback for those late-quarry requests must remain until each replacement is accepted.

**Production rules**
- One canonical master per subject per people; no atlas-only repaint.
- Keep the legacy atlas fallback and all legacy-culture compatibility routes until their replacement coverage is proven. Do not delete or disable atlas sheets as part of this art order.
- Match the accepted six foundational late-quarry treatment and the relevant expansion culture architecture/materials. Mine and quarry must remain visibly distinct.
- Provide eight source masters and eight optimized runtime derivatives with manifest/hash/contact sheet.

**Acceptance**
- Eight expansion late-quarry direct-file routes resolve to the correct culture and actual file.
- Tests prove the new files are selected; no unintended cross-culture fallback.
- Atlas fallback remains available for any uncovered legacy group or optional subject.
- Equivalent quality and functionality to the existing accepted route is demonstrated before any fallback retirement.

### ART-025E — Animated presentation production (P1; staged batches)

**Purpose:** Complete the visual language promised for battles and major campaign events. PR #56's Battle Theater is the overview presentation; it is not the full animated skirmish, city development/capture, or dedicated air/naval animation system.

**Batch 1 — animated land skirmish**
- Create one era-appropriate loop for each of the eight eras: Ancient, Bronze, Iron, Medieval, Renaissance, Industrial, Modern and Future.
- Each loop shows two readable forces engaging with era-correct silhouettes, movement, weapons and effects; avoid graphic injury.
- Provide attacker/defender or friendly/enemy visual distinction without relying on color alone.
- Target 4–6 seconds, seamless loop, 16:9, 960×540 minimum, MP4 H.264 for Android WebView plus a still fallback.
- No text, HUD, logos or baked-in UI. Runtime overlays remain game-owned.

**Batch 2 — city development and capture**
- Produce eight era-specific construction/development treatments and eight era-specific capture/damage treatments.
- Show meaningful progression in architecture, materials, scaffolding/repair, banners and settlement scale.
- Keep the map city footprint and sprite silhouette readable at normal campaign zoom.
- Deliver short 3–5 second loops plus still fallbacks.

**Batch 3 — air and naval combat**
- Produce distinct naval engagement treatments for eras with naval combat and air engagement treatments for eras with aircraft.
- Reuse the game's existing era/unit data; do not invent aircraft or naval capabilities in eras that lack them.
- Focus on recognizable motion and impact, not spectacle. Keep effects legible on mobile and respect reduced-motion settings.
- Deliver 3–5 second loops plus still fallbacks.

**Shared acceptance**
- Muse approves era accuracy and style; Grok reviews clarity, technical quality and repetition.
- All loops tested at actual game scale and on reduced-motion settings.
- No strobing, excessive flashes, gore, unreadable tiny motion or giant effects that obscure the map.
- Include file manifests, duration, dimensions, codec, alpha/opaque status and intended resolver/UI slot.
- ChatGPT owns all runtime wiring; no artist edits game code.

## 4. Explicitly held / not authorized by this order

### ART-WO-022 — 12 generic category/event illustrations
**HOLD remains binding.** The 44 event-specific stills are already integrated. A 12-image category package must first be compared directly against those 44 stills to identify true gaps and duplicates. The PR #24 handoff document is a production brief only; it does not authorize generation, cancellation or runtime integration. No production until the CEO separately lifts the hold.

### Legacy-culture atlas replacement
Do not commission a speculative full replacement set for every legacy culture under this order. Maintain the approved compatibility route. Any expansion beyond the eight known late-quarry files requires a verified resolver gap matrix and a separate scoped approval.

## 5. Production sequence and ownership

1. **Muse:** own creative direction, final treatment decisions for WO-004/005, WO-006 sign-off and art acceptance.
2. **Gemini:** prepare the WO-003 live roster assignment matrix and historical reference notes; then produce assigned assets only under Muse's approved briefs.
3. **Muse/Gemini:** produce ART-025A named portraits and ART-025D eight late-quarry assets.
4. **Muse:** determine whether WO-004/005 require opaque card-background refinements or any true cutouts; do not assume transparency is mandatory.
5. **Muse:** produce ART-025E in batches, starting with the eight era skirmish loops.
6. **Grok:** independent read-only visual QA and defect list; do not alter assets or runtime.
7. **ChatGPT:** integrate accepted packages, update manifests/resolvers, add regression tests, run offline build and reliability workflows, and prepare the visual acceptance pack.
8. **Claude:** master review of this order, coverage completeness, integration boundaries, and readiness to proceed. Claude is not asked to re-audit already merged work or duplicate production.

One writer per exact source path. All binary art arrives in a versioned ZIP with source masters, derivatives, contact sheets, manifest and QA report. No direct commits to main. Every integration uses a dedicated branch and PR.

## 6. Required Claude midnight review packet

The review packet must contain:

- This final work order and a one-page remaining-art summary.
- A table showing each task as integrated / awaiting visual sign-off / awaiting new art / held.
- Exact current-main paths for the 32 WO-004/005 images, eight WO-006 images, Great Person portrait resolver and D14 late-quarry resolver.
- WO-003 roster assignment matrix or a clearly identified missing input; do not invent the roster.
- The eight expansion late-quarry IDs, exact target filenames and resolver references.
- Contact sheets of already-integrated WO-004/005/006 assets in context, plus the existing 44 event stills to demonstrate no duplicate category commission.
- A proposed animation asset manifest covering eight era skirmish loops, eight city-development loops, eight city-capture loops and applicable air/naval treatments.
- Open decisions, explicit holds and risk notes.
- Evidence that no frozen map data, save schema, gameplay rules or existing approved art was changed during this documentation/order step.

## 7. Release-facing art exit criteria

Art is ready for final master acceptance when:
- Every live art resolver request has a valid intended asset or documented compatibility fallback.
- Named Great Person portraits are assigned and visible.
- WO-004/005/006 have in-context Muse/Grok acceptance.
- D14's eight known expansion late-quarry gaps are filled and verified; atlas compatibility remains safe for genuinely uncovered legacy content.
- The required battle/city/air/naval animation batches are delivered or explicitly accepted as a phased post-1.1 enhancement by the CEO.
- No delivered asset is hidden, misrouted, duplicated, clipped, visually inconsistent or silently substituted.
- Offline web build, package integrity and focused art resolver tests pass after integration.

**Important:** Passing this art work order does not by itself certify the whole game for release. Engineering work orders and ENG-012 remain separate gates. The CEO's ENG-012 extended campaign/physical-device QA hold is unchanged.

## 8. Review sign-off

- Muse — creative direction and asset acceptance: pending
- Gemini — source/roster research and production support: pending
- Grok — independent visual QA: pending
- Claude — master review of work order and completeness: pending
- ChatGPT — runtime integration and final manifest: pending
- CEO — approval of any held scope or material art-direction change: pending
