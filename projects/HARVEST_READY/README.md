# Harvest Ready

Genesis Entertainment — working source baseline from the supplied November 26, 2026 package.

## Layout
- `assets/`: editable offline web application, fonts and sample photos.
- `source/`: extracted native Android manifest, resources and JavaScript reference (not a complete Gradle project).
- `docs/`: original review records, including the original package README.

## Build status
Updated web assets have not been rebuilt or signed into an APK. The full Android project and original signing configuration are not supplied. Do not treat this import as a production release. See `docs/REVIEW_AND_UPDATE_NOTES.md` for verification gates.

## Storage policy
GitHub is the working source of truth; Google Drive stores the original backup package. Old APKs and extracted compiled DEX are excluded from this source-only import and remain in the original archive. Do not commit signing keys, local configuration, or build outputs.

## v2 (2026-12-11)
Simple/beautiful/accuracy pass: in-app camera + gallery, scoring guardrails, branded
interface, new icon. See `docs/CHANGELOG_v2.md` and `docs/ANDROID_CAMERA.md`.
Web assets verified in Chromium (fake camera, gallery uploads, guardrail cases);
APK rebuild + physical-device test still required before release.
