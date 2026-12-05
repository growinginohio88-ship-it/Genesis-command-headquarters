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

CIN-017–021 (space elevator, orbital ring, generation ark, Dyson Swarm, Global Mind) and CIN-022–030 (historical candidates) require the separate delivery and duplication reconciliation. This archive has not been transferred into GitHub's binary runtime tree: the available connector accepts text/base64 inputs but does not provide a mounted-file binary upload bridge. Do not mark WO-026 integrated until the actual runtime media and routes exist.
