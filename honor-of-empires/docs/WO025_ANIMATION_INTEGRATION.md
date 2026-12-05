# WO-025 animation runtime integration

Source: Muse's Approved animations package.zip, ten original MP4 SHA-256 checks verified against APPROVED_MANIFEST.csv. Source originals are preserved. Runtime derivatives are silent H.264 yuv420p at 960×540, with fast-start headers and matched 960×540 WebP posters. Total runtime media: 7,940,704 bytes. No duration edits.

| Clip | Seconds | Runtime routing |
|---|---:|---|
| ancient, bronze, iron, medieval, industrial, modern | 10 each | matching non-naval, non-air, non-siege battle report |
| renaissance | 5 | matching battle report; advance-only approved cut |
| city_development | 4 | completed medieval city-related news |
| city_capture | 4 | destructive medieval conquest only (sack/raze) |
| naval | 4 | medieval naval report only |

All media: web/src/assets/cinematics/wo025/{id}.mp4 and {id}.webp. Playback is once, not endless looping because the source seams were not certified. Still fallback is always present; system reduced-motion and user cinematic/motion preferences are respected. No extra turn modal is inserted. Future, air, siege and other-era naval reports retain the era illustration and report presentation instead of mismatched cinematics. Capture, air and naval map effects are driven by actual events; no invented attacks, damage, flight paths or simulation mutations.

## Remaining scope
Dedicated Future-era, air, other-era naval and per-era city cinematics are not supplied by this package. Map-side procedural effects provide functional coverage, not equivalent cinematic artwork. Complete physical-device visual acceptance and the separate 40 illustration acceptance audit remain outstanding. Do not claim release certification or lift ENG-012 or ART-WO-022 holds.


## Current status reconciliation — 2026-12-05

The approved WO-025 runtime integration is present on `main`. Concept sheets remain concepts; they do not count as final animated battle, city construction/capture, air-combat, or naval-combat coverage. Those dedicated animation gates remain open for the later review.


### Delivery distinction — 2026-12-05
Main contains all ten WO-025 clips and posters. The separately reported 30-clip WO-026 delivery is not verified in this runtime tree; recover its exact archives and manifest before commissioning duplicates. Existing future vector scenes provide functional coverage, not proof of dedicated cinematic footage.
