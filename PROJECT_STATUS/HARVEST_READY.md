# Harvest Ready — Current Status

Last updated: 2026-12-13 — v3.6.0 integrated on main

## Canonical source
`projects/HARVEST_READY/`: offline web app (`assets/`), Android WebView project (`android/`),
scoring tests (`tests/`), photo accuracy harness (`tools/`), docs. `source/` is a historical v1 extraction only.

## Gates
| Gate | State |
|---|---|
| Master review of v3.5 package | Done (`docs/REVIEW_v3.5.md`); all blockers fixed in source |
| Scoring guardrails | Passing: `node --test projects/HARVEST_READY/tests/scoring.test.mjs` (9/9), in CI |
| Android build | Passing in CI (`.github/workflows/harvest-ready.yml`): Gradle debug APK, target API 36, install-format check |
| Browser verification | Done at 390×844 (all screens fit, camera/gallery/multi-shot/zoom/back/journal) |
| Physical-device test | **Not done** — checklist in `android/README.md` |
| Photo accuracy on labelled photos | **Not done** — `docs/VALIDATION_PLAN.md` Stage 2 |
| Release signing (upload key, AAB) | **Not done** — keys stay outside GitHub |
| Reference photo licensing | **Open** — 4 sample photos credited to third parties; license or replace |
| Privacy policy, Data safety, cannabis listing/content rating | **Open** |

## Current test build
- v3.6.0 (versionCode 360), debug-signed, built 2026-12-13 with `android/build-apk.sh`
  SHA-256 `56cf1fd0cf2e581d2b23b7ca7fac4c670e5b9539662233a2064f67d7c1eaef3c`.
  Stored in the project files (not in Git). CI also uploads a Gradle-built debug APK artifact per push.
- Not release-certified.
