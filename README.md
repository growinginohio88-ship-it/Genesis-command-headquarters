# Genesis Entertainment — Command Headquarters

This repository is the shared working source of truth for Genesis Entertainment projects.

## Current project areas

- `honor-of-empires/` — Honor of Empires project files, build workflow, documentation, native/web code, and delivery records.
- `work-orders/` — engineering and art work orders.
- `tests/` — automated acceptance and integrity tests.
- `projects/` — project charters and planning records.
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
2. Preserve original masters, prior approved versions, and superseded packages in the archive. Do not overwrite canonical releases.
3. Every delivery should include a manifest and identify its exact inputs, outputs, and status.
4. Mark work as delivered, integrated, tested, approved, or release-certified only when that gate has actually passed.
5. Keep large binary masters and packaged releases out of ordinary source history when practical; use Git LFS or GitHub Releases where available.
6. ChatGPT Library is a temporary staging area, not the only copy. Do not delete a Library source until its GitHub copy has been verified.

## Visibility

This repository is currently public. Do not commit passwords, API keys, signing keys, private user data, or credentials. Treat all project content committed here as publicly viewable.
