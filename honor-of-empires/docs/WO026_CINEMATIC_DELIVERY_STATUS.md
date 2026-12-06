# ART-WO-026 — recovered cinematic delivery

2026-12-05. CEO authorized required pushes and approvals.

## Verified archive
Original upload: ART-WO-026 cinematic animations package.zip
SHA-256: 56c550f6ba6bc34334a344ec89cb79e63abe1ff95a3c2a1c5ea9e94b58f7eafe
115,916,422 bytes. Contains CIN-001–016, not CIN-017–030.
All sixteen MP4s were independently probed and match the manifest byte sizes and SHA-256 checksums; 5.000 seconds, 1920×1080, H.264, 24 fps, no audio. Each pair of PNG still/reduced-motion files is byte-identical, so use one poster per clip in runtime. The producer documents upscaled 720p masters, not native 1080p, and non-seamless five-second cuts. Original raw masters are not present in this ZIP.

| ID | Intended future-era scene |
|---|---|
| CIN-001 | Ground battle |
| CIN-002 | Air battle |
| CIN-003 | Naval battle |
| CIN-004 | Orbital battle |
| CIN-005 | Orbital deployment |
| CIN-006 | Orbital bombardment |
| CIN-007 | Ion cannon |
| CIN-008 | Orbital blockade |
| CIN-009 | Future city development |
| CIN-010 | Future city conquest |
| CIN-011 | Future siege |
| CIN-012 | Space launch |
| CIN-013 | Lunar colonization |
| CIN-014 | Planetary colonization |
| CIN-015 | Asteroid mining |
| CIN-016 | Hyperspace travel |

## Disposition
Technical file acceptance for 16/16 delivered clips; visual/runtime acceptance is separate. Keep WO-025 historical cinematics and existing functional vector fallbacks. Do not use futuristic battle footage in historical eras. Store one poster per clip, optimize mobile copies without overwriting originals, and preserve original delivery hashes. Do not register missing file paths as playable assets.

CIN-017–030 have now been recovered from the CEO's second archive. All 14 MP4s independently probed: 10.000 seconds, 1280×720, H.264 at 24 fps, embedded AAC. Source archive SHA-256: 69c0499b7e30eada0c7e1efda5c5d2187db9747a117fb419a38282789765f93b. A 34,453,539-byte runtime ZIP was generated with all 14 trimmed to precisely five seconds, audio removed, 800×450 WebP posters and per-file source/runtime checksums. The first five seconds were selected; visual timing/quality and historical duplicate reconciliation remain open. Originals preserved. All 30 source videos are recovered; no additional WO-026 source delivery required. Original source archives are preserved separately. The normalized runtime delivery has since been installed (see below).

## Complete compact runtime candidate (pre-packaging)
Both deliveries converted to one 30-clip set: 800×450, 24 fps, H.264, muted, 5.000 seconds; one WebP poster per clip. Earlier 10s videos use first 5s. Originals preserved. ZIP: Honor-of-Empires-WO026-Complete-Runtime.zip; 22,437,662 bytes; SHA-256 7c697c8d08ab4adf231c04615c5899badcdf4a7f9265c059c9999d269aeefea8. 63 entries, ZIP integrity and all 60 binary hashes checked locally. Contains filled wo026_media_manifest.js to replace empty registry when media installed. Code routes and native checksum gate committed; technical acceptance is not visual acceptance.

## Installed and verified on main
CEO uploaded the approved archive, and the staging filename was normalized without changing its blob. Installer run 47589766016 passed archive SHA-256, ZIP integrity and every per-file hash, committed ad8c33e92de250f7b148831d997800c122bba9b7, and removed the staging copy. Tree readback confirms 30 videos, 30 posters, manifest and README (22,468,644 bytes total in the media directory) plus 30-entry registry. Routing is connected to historical/future battle reports, orbital operations, future city events and structured space-program news. Retain WO-025 and vector fallbacks. Source archive run 47589792310 passed. Full-media Android run 47589790159 was pending at this checkpoint; visual playback, historical suitability and physical-device acceptance remain open.
