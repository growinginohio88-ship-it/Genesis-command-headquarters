# ART-WO-025 - QA Report
Date: 2026-12-04 | Work order: ART-WO-025 | Producer: Muse (Gemini off the work, per CEO/user instruction)

## Counts (verified from files on disk)
- Great Person portraits delivered: 16 / 16
- Expansion late-quarry assets delivered: 8 / 8
- Animation concept sheets delivered: 4 / 4
- Total manifest rows: 28
- Missing files at build time: none

## Dimensions / file-open checks
- Every file in the manifest opened successfully with PIL and its dimensions, byte size and SHA-256 were recorded in ART_MANIFEST.csv.
- Portrait masters: PNG 1200x1600 (3:4), derivatives WebP 512x683. Quarry masters: PNG 1600x1600, derivatives WebP 512x512.
- Animation masters: PNG, width 1920, aspect preserved (sources were 2736x912, 2240x1120 and 2048x1152); derivatives WebP width 1280.
- Dimension mismatches: none
- Compact previews: every portrait was resized to actual 48x64 and 34x45 and saved under 05_QA/compact_previews/ for legibility checking. Faces, eyes and identifying silhouettes remained readable in the spot-checked set.

## Visual consistency (spot-checked by viewing the images)
- Checked in full: Fu Hao, Wu Ding, Marie Curie, Andean quarry, Sub-Saharan quarry, Circumpolar quarry, land-skirmish sheet, city-development sheet.
- All checked images match Ancient Historical Realism: painterly oil treatment, warm upper-left key light, graded navy/storm-blue portrait backgrounds, restrained gold/bronze, no text, no watermarks, no logos.
- Portraits are head-and-shoulders, face-forward or slight 3/4, face dominant in the upper-middle third, distinct faces and clothing per person/culture.
- Quarries are visibly quarries, not mines or factories: terraced stone faces, cut blocks, timber cranes/scaffolding, hand tools, levers, sledges/rollers, terrain contact and culture-specific landscape. The eight are distinct from each other.
- Animation sheets each show 4 keyframe panels in one consistent camera/setting, with a clear progression and a loop reset (land skirmish panel 4 returns to the approach). Panel numbers are small numerals only.

## Known limitations / honest notes
- Fu Hao: the first generation attempt failed in the image pipeline; a single retry succeeded using a reconstruction framing (Shang noblewoman/commander, c.1200 BCE, no surviving likeness claimed). Her shoulder protection is more elaborate bronze lamellar than the brief's restrained wording; it remains Shang-inspired and was accepted rather than regenerated.
- Marie Curie: reads slightly older than the brief's 30s-40s (closer to 50s in appearance); grounded in her historical photographs and accepted.
- Lalibela: labelled as historically informed reconstruction with hagiographic builder tradition, confidence Medium-High, per the briefs.
- Portraits of Wu Ding, Fu Hao, Chandragupta, Ashoka, Pericles, Songtsen Gampo, Lalibela, Ulugh Beg, Al-Khwarizmi, Ibn Khaldun and Justinian I are reconstructions — no verified contemporary likeness survives. The manifest says so for each; none is presented as an authentic portrait.
- Masters are opaque RGB PNGs. The source generator returned RGB WebP (1344x1792 portraits, 1600x1600 quarries); transparency was not genuinely useful for these framed/diorama images, so no alpha channel is claimed. If the runtime needs transparent cutouts for a specific slot, that is a separate derivative task.
- Animation: these are CONCEPT SHEETS ONLY, not final MP4 loops. No MP4 files are claimed. Final loops (Art Bible §11: land 4-6s, city 3-5s, 960x540 minimum, H.264, still fallback, reduced-motion) are a staged next step and need per-era production.

## Standards reconciliation
- Conflict found: the artwork request / poster say portrait masters 1600x1600 and derivatives 512x512, but the portrait briefs and Art Bible §6 say 3:4 (minimum 768x1024 master, 512x683 derivative). A square master would distort the 3:4 framing, so this delivery follows the briefs + Art Bible: portraits 1200x1600 / 512x683; quarries (square dioramas) 1600x1600 / 512x512, per Art Bible §8.
- Animation length conflict: poster says MP4 1920x1080, 8-12s; Art Bible §11 says 4-6s land / 3-5s city loops. Concept sheets are specified for the 4-6s / 3-5s loop lengths in the animation spec; final MP4 length to be confirmed at animation production.

## Existing-art verification — LIMITATION, not a pass
- No existing runtime asset files were included in the upload (no unit/ship illustrations, no ancient-building files, no CSVs listed in request §9: PORTRAIT_INVENTORY.csv, GREAT_PERSON_CANDIDATE_ROSTER.csv, GREAT_PERSON_PORTRAIT_ASSIGNMENT_MATRIX.csv, D14_LATE_QUARRY_REFERENCE_MATRIX.csv).
- Therefore the 32 unit/ship illustrations and 8 ancient buildings named in the poster could NOT be verified from files. This report does not claim they were checked, passed, or failed.
- What was checked: style consistency of the NEW art against the Art Bible and the example board in the poster (Caesar / Cleopatra / Confucius portraits, Legionary Infantry, Mediterranean War Galley, Council Hall, Late Quarry examples). The new art matches that language.
- Runtime integration was not changed and was not tested: no code, manifests, routing or fallbacks were altered; the D14 atlas fallback must be retained until engineering verifies direct-file coverage.

## Missing inputs
- The four CSVs above were not in the upload. Production proceeded from PORTRAIT_BRIEFS.md and GEMINI_RESEARCH_NOTES.md, which were present; no CSV contents were invented.
- No final MP4 animations, no runtime integration test, no CEO release certification — those are separate gates (Art Bible §14). Status of this delivery is DELIVERED, not APPROVED or RELEASE-CERTIFIED.