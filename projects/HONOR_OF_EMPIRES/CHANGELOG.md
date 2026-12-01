# Honor of Empires — Changelog

All meaningful project-control and source changes are recorded here. Newest entries first.

## 2026-11-30 — 1.1 source intake review
- Recorded the SHA-256 and inventory of `HonorOfEmpires-1.1-source.zip`.
- Compared it with the earlier 1.1 test-source archive; no JavaScript source files differed.
- Verified 807 unique map territories, adjacency consistency and JavaScript syntax across 84 files.
- Documented native build workflow path assumptions and missing package-script helper files.
- Full source import and Android build remain pending; no game code or map data was modified.

## 2026-11-30 — Project control setup
- Established a dedicated project-control structure on branch `ops/honor-of-empires-project-control`.
- Added durable project status, delivery, archive, approved, source and work-in-progress guidance.
- Added one-file lock and exact file-manifest rules.
- Recorded current CEO guardrails: 807-territory map freeze, deterministic order decision pending, and Play upload-key isolation.
- No game source files were modified.
