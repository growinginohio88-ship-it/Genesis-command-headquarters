# Runtime asset cleanup — 2026-12-13

Baseline main: 43031b90b90a4a543f2d4e1b217bbb6ba701e450. Repository inventory: 3,911 game files, 188,093,654 bytes. Exact duplicate groups: 7, potential redundant storage 790,983 bytes (including intentional launcher/splash variants). The current 25-track packaging already excludes 45 music recordings (38,312,158 bytes). Source masters stay intact.

Changes: extend staging-only compression to large Phase 10.2 page hero illustrations at a higher quality profile with unchanged geometry and exact alpha; optimize independent map army/ship PNGs only if every decoded pixel matches. No changes to the atlas packs, portraits, advisor manifests, source files, or runtime path names. Existing compaction and strict 100 MB APK/AAB gates remain in effect. Inventory the actual staged directory, excluded files, identical media groups, formats, and static reference hints in the existing compact-media report. No speculative deletion.

Follow-up acceptance: inspect compact-media-report.json, verify visual quality on actual APK, check 100 MB gate and emulator. Resolve static hints against generated paths, historical saves, each era and culture and active manifests before removing code or art. Old portrait retirement belongs with the replacement integration; D14 legacy atlas compatibility remains live.
