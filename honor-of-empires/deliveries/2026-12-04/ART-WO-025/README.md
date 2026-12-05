# Honor of Empires — ART-WO-025 Delivery Package
Date: 2026-12-04 | Producer: Muse (Gemini off the work)

## What is in this package
- 16 Great Person portrait masters (PNG 1200x1600, 3:4) + WebP derivatives (512x683)
- 8 expansion late-quarry masters (PNG 1600x1600) + WebP derivatives (512x512)
- 4 animation concept/keyframe sheets (PNG, width 1920) + WebP previews — CONCEPT ONLY, not final MP4s
- 03_MANIFEST/ART_MANIFEST.csv — every asset with dimensions, byte sizes and SHA-256
- 04_CONTACT_SHEETS/ — portraits, quarries, animation concepts
- 05_QA/QA_REPORT.md — counts, dimension checks, visual notes, limitations
- 05_QA/compact_previews/ — each portrait at actual 48x64 and 34x45
- 05_QA/postprocess.py, build_package.py — reproducible post-processing scripts

## Folder structure (Art Bible §13)
- 01_SOURCE_MASTERS/ — canonical PNG masters (the generator's original WebP files are retained alongside them in the same folders)
- 02_RUNTIME_DERIVATIVES/ — WebP derivatives
- 03_MANIFEST/ — ART_MANIFEST.csv
- 04_CONTACT_SHEETS/ — labelled contact sheets
- 05_QA/ — QA report, compact previews, generation logs, scripts

## Standards note
Portraits follow the briefs + Art Bible §6 (3:4, 1200x1600 / 512x683), not the square 1600x1600 in the request document — see QA_REPORT.md for the reconciliation. Quarries are square 1600x1600 / 512x512 per Art Bible §8.

## Status
DELIVERED. Not yet VISUALLY ACCEPTED, INTEGRATED, TESTED, APPROVED or RELEASE-CERTIFIED — those gates need Grok QA, engineering integration and CEO sign-off. No code, routing, manifests or existing assets were changed. The D14 atlas fallback is retained.