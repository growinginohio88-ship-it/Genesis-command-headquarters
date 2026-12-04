# Gemini Handoff — ART-WO-025 Production Inputs

**Owner:** Gemini (CRIO / production research support)  
**Project:** Honor of Empires 1.1  
**Source baseline:** `main` at handoff creation  
**Purpose:** Give Gemini the repository-backed inputs and precise first deliverables for ART-WO-025. This is a handoff package, not an authorization to generate final portraits or alter runtime code.

## Access and working rule

All listed source files are already in this repository. Do not ask the CEO to re-upload them. Work from this branch and the referenced `main` files. Do not modify runtime code, portrait routing, existing art, or main. Put research outputs and any proposed art briefs on this branch.

## What is already established

- Current art audit counts **101 portrait files** in the main runtime asset inventory.
- The active portrait forge uses six culture groups: woodland, mountain, plains, coastal, desert, arctic.
- Each group has 16 existing face files plus one WO-002 cultural sample route (17th slot); WO-002 samples are generic cultural portraits, not named historical identities.
- The forge deterministically selects a face from the group based on Great Person ID/name/role and applies one of eight presentation variants. These variants do not create new historical identities.
- The runtime portrait presentation is 3:4, with CSS frames of 48×64 px and compact 34×45 px. Portrait crop uses `object-fit:cover` and `object-position:center 34%`.
- Great People are dynamically spawned. The name source can include the current nation transformation's `greatPeople` list, regional culture people, or generated names. Their trait is selected from `GREAT_PERSON_TRAITS`; their role can become leader, general, governor, council, or none. Therefore do not treat every generated name as a guaranteed named historical person or infer a portrait identity from a trait alone.
- ART-WO-025A requires a roster-to-portrait assignment matrix before any new named historical portrait production. Target is at least 16 distinct scholar/religious-leader portraits, approximately 80% male, with historically grounded briefs and no invented identity claims.

## Required source files (read these first)

1. [Master Art Audit — inventory and portrait counts](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/blob/main/honor-of-empires/docs/ART_MASTER_AUDIT_2026-12-04.md)
2. [Final Art Completion Work Order — ART-WO-025](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/blob/main/projects/HONOR_OF_EMPIRES/Production/ART_WO_025_FINAL_ART_COMPLETION.md)
3. [Portrait Forge — exact selection algorithm and filenames](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/blob/main/honor-of-empires/web/src/ui/portrait_forge.js)
4. [Portrait resolver and Great Person display entry point](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/blob/main/honor-of-empires/web/src/ui/art.js)
5. [Nation roster — 255 entries; includes per-entry greatPeople fields](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/blob/main/honor-of-empires/web/src/data/roster.js)
6. [Nation transformation data — carries roster-derived Great People lines](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/blob/main/honor-of-empires/web/src/data/transformations.js)
7. [Culture names and Great Person traits](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/blob/main/honor-of-empires/web/src/data/cultures.js)
8. [Council roles, seats and Great Person pool logic](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/blob/main/honor-of-empires/web/src/sim/council.js)
9. [Great Person spawn logic](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/blob/main/honor-of-empires/web/src/sim/systems.js)
10. [Portrait presentation regression test](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/blob/main/tests/great_person_portrait_presentation.test.mjs)

Existing portrait files are under `honor-of-empires/web/src/assets/portraits/`. The six WO-002 sample files are `wo002_woodland.webp`, `wo002_mountain.webp`, `wo002_plains.webp`, `wo002_coastal.webp`, `wo002_desert.webp`, and `wo002_arctic.webp`. Existing 16-face files follow `{culture}_{01..16}.webp`.

## Gemini deliverables — do in this order

### G1. Verify and enumerate the live portrait inventory

- Enumerate every file in `web/src/assets/portraits/` from the repository tree.
- Reconcile the 96 active forge faces, six WO-002 sample files, and five retained legacy portraits named in the master audit. Explain the 101-file audit count versus any additional/archived files found; do not assume counts are interchangeable.
- For each active portrait, record filename, group, dimensions, format, file size, and whether it is selected by the current forge.
- Flag missing, duplicate, unreadable, or unreferenced files. Do not delete or rename anything.

### G2. Build the actual Great Person candidate roster

- Parse the 255-entry nation roster and each entry's `greatPeople` field.
- Reconcile how transformation data passes those names into `TRANSFORMATION_BY_ID` and how `spawnGreatPerson()` chooses names.
- Separate: (a) named historical candidates supplied by nation lines, (b) regional culture name pools, (c) procedurally generated names, and (d) veteran-officer promotions.
- For each credible historical candidate, capture exact spelling, roster/nation line, people group/culture context, likely era, known historical role, and source-quality/confidence note.
- Do not silently normalize uncertain identities. Mark contested, legendary, fictional, or weakly sourced figures explicitly.

### G3. Produce the portrait assignment matrix

Create a CSV or Markdown table with at least these columns:

`portrait_slot`, `proposed_historical_person`, `exact_source_name`, `nation_or_transformation_id`, `people_group`, `culture_id`, `era`, `historical_role`, `scholar_or_religious_leader_basis`, `gender_presentation_target`, `existing_portrait_match`, `new_art_required`, `identity_confidence`, `source_notes`.

- Target at least 16 distinct named people, approximately 80% male overall, and include both scholars and religious leaders.
- Prioritize credible candidates whose historical identity is clear and whose culture/era representation is currently underserved.
- Check all 101 existing files before marking any candidate as needing a new portrait.
- Do not map one existing face to multiple named historical people and imply that it depicts each of them.
- Existing generic cultural portraits may remain generic fallbacks; do not relabel them as historical likenesses.
- If the data does not support 16 defensible candidates, report the shortfall and recommend the next best historically sound path rather than inventing people.

### G4. Write 16 production-ready portrait briefs (proposals only)

For each approved candidate proposal include:
- Historically defensible identity and date range; region/culture; known role.
- Portrait age appropriate to the subject's historically relevant period.
- Face shape, hair/beard, skin tone only where historically and evidentially supportable; clothing/materials/headwear appropriate to time and place.
- Camera: head-and-shoulders, face-forward or slight 3/4 angle, 3:4 composition, face dominant, clear silhouette at 34×45 px.
- Art direction: premium historical oil-painting finish, coherent with existing navy/bronze/gold presentation; natural painterly lighting, detailed but not photorealistic modern styling.
- Avoid anachronistic symbols, fantasy costume, stereotyped features, fabricated regalia, text, watermarks, or claims of exact likeness where no reliable portrait survives.
- Identify whether the proposed image should be labelled a historically informed reconstruction.

**Do not generate final portraits yet.** Muse's creative sign-off is a gate in ART-WO-025A. Prepare briefs and contact-sheet direction for Muse's approval first.

## Deliverables to commit on this branch

Place outputs in:

`projects/HONOR_OF_EMPIRES/Production/ART-WO-025/GEMINI/`

Required files:
- `PORTRAIT_INVENTORY.csv`
- `GREAT_PERSON_CANDIDATE_ROSTER.csv`
- `GREAT_PERSON_PORTRAIT_ASSIGNMENT_MATRIX.csv`
- `PORTRAIT_BRIEFS.md`
- `GEMINI_RESEARCH_NOTES.md`

Include source links, data extraction method, unresolved ambiguities, and a clear list of any requested Muse decisions. No binaries are required for this first research handoff.

## Secondary production research (after G1–G4)

Read the D14 work order and WO-019 manifest. Confirm the eight remaining expansion late-quarry subjects:
`sub_saharan`, `south_asian`, `slavic`, `steppe`, `austronesian_pacific`, `first_nations`, `circumpolar`, `andean`.

Identify the accepted foundational late-quarry source files and record exact paths, camera, scale, alpha, lighting, ground-contact and material references. The December 4 ART-WO-025 reconciliation says these eight expansion late-quarry direct-file assets remain the known gap. Do not generate them until the accepted foundational reference images have been visually inspected and Muse has confirmed the style target. Do not remove atlas fallback.

## Explicit non-goals / protections

- Do not recreate the 24 WO-004 land/air or eight WO-005 naval illustrations.
- Do not recreate the eight WO-006 Ancient building illustrations.
- Do not repaint the 96 active portrait-forge faces or the six WO-002 samples.
- Do not replace the 44 event stills, 48 army formations, eight era banners, 24 Wonders, 334 tech icons, 276 improvements, 305 new unit/ship cards, or the 29 interface glyphs.
- Do not modify `portrait_forge.js`, `art.js`, runtime manifests, tests, or any runtime route.
- Do not start the eight-era land-skirmish animation batch in this first research assignment; that is a separate staged production batch under ART-WO-025E.
- Do not commit to `main`. Submit the research package on this branch and report exact commit SHA plus any blockers.

## Acceptance checklist

- [ ] Inventory reconciles all current portrait files and the audit's 101-file count.
- [ ] Candidate roster is extracted from live data, not invented.
- [ ] At least 16 defensible candidates are mapped, or a documented evidence-based shortfall is returned.
- [ ] Every new-art request is checked against the existing inventory.
- [ ] Sixteen briefs meet the existing 3:4 visual language and historical accuracy rules.
- [ ] Muse approval questions are explicit.
- [ ] Eight D14 late-quarry reference paths are identified without creating replacement assets.
- [ ] Outputs committed to this branch; no main/runtime changes.

