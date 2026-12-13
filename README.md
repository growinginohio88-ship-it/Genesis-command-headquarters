# Genesis Entertainment — Command Headquarters

This repository is the shared working source of truth for Genesis Entertainment projects.

## Studio project directory

| Product | Working location | Status |
| --- | --- | --- |
| Honor of Empires | [Live source](honor-of-empires/), [project records](projects/HONOR_OF_EMPIRES/) | Main and current Phase 8 development line |
| Harvest Ready | [Project](projects/HARVEST_READY/), [status](PROJECT_STATUS/HARVEST_READY.md) | v3.6.0 source and Android project integrated; debug APK built in CI; device test and photo-accuracy study before release |
| Ask the Bible | [Project](projects/ASK_THE_BIBLE/) | Verified v10.0 offline source imported; Android build project recovery pending |
| Retail Baron | [Unity project](projects/RETAIL_BARON/) | Exact current source snapshot imported from the separate repository |
| Genesis Entertainment | [Studio records](projects/GENESIS_ENTERTAINMENT/) | Studio and website records |

The canonical working repository is this Headquarters monorepo. Honor of Empires remains in its existing live directory so that existing build workflows and collaborators are not disrupted. The project directories contain the other products and their records.

- `work-orders/` — engineering and art work orders.
- `tests/` — automated acceptance and integrity tests.
- `cloudflare/` — deployment-related material.
- `.github/` — repository automation.

## Honor of Empires

Start with:
- [Project README](honor-of-empires/README.md)
- [Current project status](PROJECT_STATUS/HONOR_OF_EMPIRES.md)
- [Build manifest for 1.1](honor-of-empires/builds/1.1/BUILD_MANIFEST.txt)
- [ART-WO-025 delivery record](honor-of-empires/deliveries/2026-12-04/ART-WO-025/README.md)
- [ART-WO-025 QA report](honor-of-empires/deliveries/2026-12-04/ART-WO-025/QA_REPORT.md)
- [Changelog](CHANGELOG/2026-12-04.md)

## File-handling rules

1. Keep current integrated source in the project source directories; do not treat a handoff ZIP as the live source unless it has been integrated and verified.
2. Retain only the approved master and current beta as active builds for each product. Preserve source history, approved assets, original masters and historical records; do not mistake old branches or art packages for active APK builds.
3. Every delivery should include a manifest and identify its exact inputs, outputs, and status.
4. Mark work as delivered, integrated, tested, approved, or release-certified only when that gate has actually passed.
5. Keep large binary masters and packaged releases out of ordinary source history when practical; use Git LFS or GitHub Releases where available.
6. Google Drive is the designated backup location for master and current beta packages and original assets. ChatGPT Library is temporary staging. Verify backup integrity and working source before deleting redundant files.
7. Master review precedes release builds; only approved release gates establish production readiness. Keep signing keys and secrets outside GitHub.
8. The separate Retail Baron repository is retained for historical recovery; new working changes belong in Headquarters. Do not remove branches or repositories until unique source history has been reconciled.

## Visibility

This repository is currently public. Do not commit passwords, API keys, signing keys, private user data, or credentials. Treat all project content committed here as publicly viewable.
