# Harvest Ready — v3.5.1 (source)

Genesis Entertainment · by The Genesis Cultivator.

## Layout
- `assets/` — the app: offline web app (`index.html`), fonts, brand art, reference photos.
- `android/` — complete Android project (WebView shell). Build with Android Studio / `./gradlew`
  or `android/build-apk.sh`.
- `docs/` — changelog (`CHANGELOG_v2.md`, includes v3.5.1), latest review (`REVIEW_v3.5.md`),
  camera notes, and older review records kept for history.
- `source/` — historical v1 extraction only; not used by the current app.

## Build status (v3.5.1)
- Web app fixed and verified in Chrome (390×844 and 360×640, fake camera, gallery, all scoring cases).
- Android shell updated (target API 36, back, camera privacy, edge-to-edge); Java compiles against
  the API 36 framework. **No APK is included**: rebuild with SDK platform 36 + build-tools 36.
- Before release: physical-device pass, signed AAB with your upload key, licensed reference photos,
  privacy policy + Data safety form, cannabis listing/content-rating review.

## Storage policy
Do not commit signing keys, local configuration, or build outputs.
