# 2026-12-13 — Harvest Ready v3.5 review, v3.5.1 fixes, v3.6.0 photo-only pass

## Imported
- v3.5.0 Android package as supplied (web app v3.5, brand assets, Android WebView project, docs). APK excluded.

## Fixed (v3.5.1)
- The v3.5.0 APK could not install on Android 11+ (compressed resources.arsc) and targeted API 35; now target 36 and the build fails if resources.arsc is compressed.
- "Check trichomes now" became "May be ready — recheck trichomes"; a pale trichome photo can no longer give "Ready to harvest"; early-season conflict check covers photos.
- Field Guide "Check my plant" button, hardware Back (camera/results closed the app), Android 13+ back at target 36, camera-app photos no longer written to the public Gallery (and no crash on Android 7–9), edge-to-edge insets.

## Added (v3.6.0)
- Read-your-own zoomed trichome photo, up to 3 shots per signal, in-focus tiles only, live focus cue, magnification guidance.
- `assets/scoring.js` (pure scoring), `tests/scoring.test.mjs` (9 exhaustive guardrail tests), `tools/photo-eval.html` (labelled-photo accuracy harness), `docs/VALIDATION_PLAN.md`, CI workflow `harvest-ready.yml`.

## Not done
- Physical-device test, labelled-photo accuracy study, release signing, reference-photo licensing, store policy review.
