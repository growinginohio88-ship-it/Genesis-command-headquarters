# Harvest Ready — v3.6.0 (source)

Genesis Entertainment · by The Genesis Cultivator.

## Layout
- `assets/` — the app: offline web app (`index.html`), fonts, brand art, reference photos.
- `android/` — complete Android project (WebView shell). Build with Android Studio / `./gradlew`
  or `android/build-apk.sh`.
- `tests/` — scoring guardrail tests (Node).
- `tools/photo-eval.html` — accuracy harness for labelled photos.
- `docs/` — validation plan (`VALIDATION_PLAN.md`), changelog (`CHANGELOG_v2.md`, includes v3.5.1), latest review (`REVIEW_v3.5.md`),
  camera notes, and older review records kept for history.
- `source/` — historical v1 extraction only; not used by the current app.

## Build status (v3.6.0)
- Web app verified in Chrome (390×844, fake camera, gallery, multi-shot, zoom reader, all scoring cases).
- `node --test tests/scoring.test.mjs`: 9 exhaustive guardrail tests pass. CI: `.github/workflows/harvest-ready.yml`.
- APK v3.6.0 (target 36) builds with `android/build-apk.sh` and with Gradle; debug-signed. Not committed
  (build output) — CI uploads it as an artifact.
- Accuracy of photo readings is **not yet measured** on labelled photos: see `docs/VALIDATION_PLAN.md`
  and `tools/photo-eval.html`.
- Before release: physical-device pass, signed AAB with your upload key, licensed reference photos,
  privacy policy + Data safety form, cannabis listing/content-rating review.

## Storage policy
Do not commit signing keys, local configuration, or build outputs.
