# ART-WO-029: Great People Portrait Library (era-specific, culture-specific, no duplicates)

**Creative Lead:** Muse
**Visual QA:** Grok
**Engineering (resolver, manifest, allocator):** Claude, see `honor-of-empires/docs/GREAT_PEOPLE_PORTRAIT_PLAN.md`
**Final approval:** CEO
**Status:** Part 0 (layered pilot) approved by CEO 13 Dec 2026; Parts A and B wait for the pilot result.
**Supersedes:** the open portrait scope of ART-WO-002 (the six WO-002 pilot masters stay and are reviewed as KEEP candidates). Coordinates with ART-WO-013.

## Why

Players see the same face on many Great People, and faces from the wrong era or culture. The audit in the plan shows 74 of 184 culture/era combinations have one male face or none, and 110 borrow art from another culture or era. Only 16 of 1,170 historical figures have their own portrait.

## First step: layered pilot (Part 0, CEO-approved)

Era shows mostly in dress, hair and headwear, not in the face. Before committing to about 986 whole paintings, test a layered approach (as in Crusader Kings II) on one culture.

- Culture: Italic, all 7 bands.
- **Faces:** 10 era-neutral heads (8 male, 2 female; young, prime and elder), on one fixed head-and-neck alignment template, bare-headed with neutral short hair.
- **Hair and beard:** 6 layers, each with a grey variant for older people.
- **Costumes:** for each band, 3 role costumes (council/civil, general, clergy) including collar, shoulders and headwear, painted to sit on the template. 7 × 3 = 21.
- About 40 pieces in total. Deliver layers as aligned transparent PNGs (768×1024) plus 12 composited samples that the game would produce.
- Pass test: at 64 px and 192 px, the composites read as hand-painted (no visible seams or mismatched lighting) next to the `gp01`–`gp16` paintings. Grok and CEO review.

If the pilot passes, the full library becomes about 230 faces (10 per culture) plus about 210 costume layers (about 10 dress regions × 7 bands × 3 roles), roughly 450 pieces instead of about 1,300, with effectively no repeats. If it fails, Part A below proceeds as written.

## Scope

### Part A: Generic culture/era library

- 23 cultures × 7 era bands × (6 male + 2 female) = 1,288 slots.
- Per-slot counts, KEEP candidates and dress cues: **`ART-WO-029_generic_slots.csv`** (in this folder).
- About **986 new portraits** (741 male, 245 female). The rest come from existing paintings listed as KEEP candidates. Note: an early-era KEEP candidate is listed under both `antiquity` and `classical`; tag it to the one band it actually fits.
- Within each slot: 2 young, 3 prime, 1 elder male; one younger, one older female. Vary face shape, build, hair, beard, scars and expression so each face is distinct at 64 px.
- Dress, hair and jewellery must match **that culture in that band**. The cues in the CSV are starting points; the art reviewer has the final word on accuracy. Faces must be plausible for the region; never reuse one face with a new costume.
- People are fictional and unnamed. No real person's likeness in the generic library.

### Part B: Named legends, batch 1

- **323 named historical figures**: the signature Great Person of each roster nation. List: **`ART-WO-029_named_legends.csv`**, rows with `priority = batch1`. Rows marked `done` already have a portrait (16).
- Painted as a respectful, period-accurate reconstruction in the established painterly style, in the dress of their own lifetime. Use well-known depictions (coins, statues, period portraits, photographs for modern figures) for likeness where they exist; for figures with no known likeness, a plausible reconstruction, and say so in the QA notes.
- Mythic or legendary names on the list (for example Gilgamesh, Dangun, Maui) get a dignified, culture-correct depiction, not a cartoon.
- 30 of the batch 1 names belong to fictional future-era nations (for example "Director Vance", "Aino-AI Core"). These are original characters: paint them in near-future dress of their nation's culture; an AI figure gets a dignified holographic or synthetic portrait.
- Batch 2 (the other 338 roster figures, `priority = batch2`) is **not** commissioned until batch 1 passes review and the size budget.

### Part C (optional, only if the CEO approves after Part B): layered pilot

One culture (Italic), all 7 bands: 12 heads, 8 hair/beard layers with grey variants, 4 role costumes per band (council, general, clergy, scholar), on one fixed alignment template. Goal: prove whether layers keep the painterly look at phone size.

## Visual rules (all parts)

- Follow the approved Honor of Empires painterly portrait style of the existing `gp01`–`gp16` named portraits.
- Head-and-shoulders, 3:4 portrait, eyes on the upper third line, mostly forward-facing with varied angles (as in the WO-002 brief).
- Neutral dark background that sits inside the game's frames; no text, no frame, no flag painted in.
- Lighting consistent across a slot so faces can sit side by side in the council panel.
- No hue-shifted or mirrored duplicates. Each file is a different person.

## Deliverables and naming

- Masters: 768×1024 PNG, kept in the production archive, not in the build.
- Game derivatives: WebP, 192×256 for Part A (target about 8 KB), 256×341 for Part B (target about 14 KB).
- File names:
  - Part A: `HOE_GP_<CULTURE>_<BAND>_<M|F>_<NN>.webp`, for example `HOE_GP_ITALIC_CLASSICAL_M_03.webp`.
  - Part B: `HOE_GP_NAMED_<slug>.webp`, for example `HOE_GP_NAMED_julius_caesar.webp`.
- Manifest (JSON or CSV) with one row per file: `file, culture, band, presentation, age (young/prime/elder), named (figure or empty), source notes, status (KEEP/OPTIMIZE/REWORK/CREATE)`.
- QA notes and one contact sheet per culture showing all seven bands.

## Size budget

All shipped portraits together at most **14 MB**, measured on the final WebPs. Replaced old portraits are removed from the build. The APK must stay under 100 MB.

## Delivery order

1. KEEP/REWORK review of existing portraits against the CSV (no new art), so the real counts are known.
2. Part A for the worst slots first: `mesoamerican`, `american`, `andean`, `arctic`, `indic`, `sinitic`, `east_asian`, `bantu` (all bands), then the rest.
3. Part B batch 1, grouped by culture.
4. Part C only if approved.

## Acceptance

- Every slot in the CSV at its target with no file used in two slots.
- Grok's contact-sheet review passes: faces distinct at 64 px, dress matches culture and band.
- Size budget met.
- Integration under the plan's Phase 1 (manifest, strict fallback, allocator) with the coverage and duplicate tests green.
