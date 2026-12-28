# ART-WO-032: conflict paintings and missing portraits

**Date:** 27 December 2026. **Asked by:** CEO. **Status:** delivered and in the game (27 December 2026). All 74 paintings and 174 portraits are in place. One flag in `cf_fashoda_start.webp` was made plain green, because a white eagle on red could be mistaken for a real party sign.

| Part | Files | Size in the package | List |
|---|---:|---:|---|
| 1. Event paintings | 74 | about 1.6 MB | `art-manifests/ART-WO-032_events.csv` |
| 2. Portraits | 174 | about 0.4 MB | `art-manifests/ART-WO-032_portraits.csv` |

Sizes are measured averages of today's art after the build's own compression (21.6 KB and 2.5 KB a picture).

## Part 1: event paintings

- 24 conflicts, 2 paintings each: `cf_<id>_start.webp` (the crisis) and `cf_<id>_turn.webp` (what it became).
- 1 painting for the onlooker's card, `cf_watch.webp`.
- 25 quarrels, 1 painting each: `fr_<id>.webp`.
- **Format:** 800 x 450 WebP, painted in the style of the present event art. Keep the upper middle calm and dark: the title lies on it.
- **Folder:** `web/src/assets/events/`.
- **Never:** real persons, real logos or party signs, readable text, dead bodies in close view. Flags only where the brief asks, and then of invented design.
- **Order:** the nine 2026 conflicts first, then the weapons file, then the older ages, then the quarrels.

## Part 2: portraits

The game picks a face by people, so a nation with few faces shows the same person again and again.

| People | New men | New women |
|---|---:|---:|
| East Asian (Chinese, Japanese, Korean, Vietnamese, Mongol) | 51 | 38 |
| South Asian | 27 | 19 |
| African | 12 | 7 |
| Southeast Asian, Pacific, Indigenous American | 11 | 5 |
| Middle Eastern and Mediterranean | 0 | 4 |

- **Format:** 192 x 256 WebP from a master of 768 x 1024, same light and framing as the present set.
- **Dress:** of the age and of the people named in the list. In the East Asian set, spread the faces over Chinese, Japanese, Korean, Vietnamese and Mongol dress.
- **Ages:** in each slot some young, some middle-aged, one old.
- **File name:** `gp_<era>_<dress group>_<m or f><number>.webp`, the next free number. Each new file needs its look letter (column `look`) in `web/src/data/portrait_looks.js`.
- **Order:** East Asian women, South Asian, East Asian men, the rest.

## When a batch arrives

1. Put the files in place and drop the borrowed picture: for an event, `art` in `conflict_events.js` or `ART` in `friction_events.js`; for a portrait, an entry in the manifest and its look letter.
2. Run the tests `conflict_events`, `runtime_asset_manifest`, `painted_people_integration`.
3. Check the package size before merging.
