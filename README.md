# Genesis Entertainment — Command Headquarters

This repository is the shared working source of truth for Genesis Entertainment projects.

## Studio project directory

**Start here:** [Current Headquarters index — source refs, latest verified artifacts, active reviews and storage policy](PROJECT_STATUS/HQ_CURRENT_INDEX.md).

| Product | Working location | Status |
| --- | --- | --- |
| Honor of Empires | [Live source](honor-of-empires/), [project records](projects/HONOR_OF_EMPIRES/) | Canonical Beta source on main; latest verified APK and exact source backup indexed |
| Harvest Ready | [Project](projects/HARVEST_READY/), [status](PROJECT_STATUS/HARVEST_READY.md) | Latest successful debug APK and unsigned AAB backed up; device/Play gates separate |
| Ask the Bible | [Main baseline](projects/ASK_THE_BIBLE/), [current update branch](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/tree/atb-update-001) | 1.1.4 QA candidate; draft PR #184; no native release certification |
| Retail Baron | [Unity project](projects/RETAIL_BARON/) | Main Unity source; incoming art in the designated Drive; Unity/device gates open |
| Plant Recon | [Current research source](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/tree/plant-recon/gf-003-research/projects/PLANT_RECON) | Full North American roster required; continental inventory begun, recognition unvalidated |
| The California Trail: 1849 | [Main baseline](The-California-Trail-1849/), [frontier integration branch](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/tree/p-integ-01-frontier-art) | v0.8 draft integration; asset gate pending |
| Gold Baron | [Concept](Gold-Baron/) | Future project, not in production |
| Genesis Command | [Desktop v0.1 branch](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/tree/genesis-command/desktop-v0.1) | Successful Windows installer candidate; PR #193 open |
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
6. Use only the CEO-designated single Google Drive for active master and current beta packages, assets, and backup files. Follow the private Drive `00_START_HERE.md` and the [current Headquarters index](PROJECT_STATUS/HQ_CURRENT_INDEX.md). Retired accounts are recovery-only. ChatGPT Library is temporary staging. Verify backup integrity and working source before deleting redundant files.
7. Master review precedes release builds; only approved release gates establish production readiness. Keep signing keys and secrets outside GitHub.
8. The separate Retail Baron repository is retained for historical recovery; new working changes belong in Headquarters. Do not remove branches or repositories until unique source history has been reconciled.

## Visibility

This repository is currently public. Do not commit passwords, API keys, signing keys, private user data, or credentials. Treat all project content committed here as publicly viewable.
