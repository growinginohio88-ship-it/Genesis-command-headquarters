# Honor of Empires 1.1 Beta (versionCode 6)

**Status updated 2026-12-08:** The CEO approved Imperial V5 for the canonical Beta on `main`. This replaces the isolated UI prototypes; preserve the five navigation tabs, boxed sections, army rows and eight era themes. Physical-phone phased beta testing continues. The current build is produced by the main-only Android workflow. See [project status](../PROJECT_STATUS/HONOR_OF_EMPIRES.md).

**Alpha 1.1 acceptance fixes (2026-12-22):** on the branch `hoe/alpha-1.1-acceptance-fixes`, not merged. See [the change notes](../CHANGELOG/2026-12-22-alpha11-acceptance-fixes.md).

- `web/` is the game: Release 1.0 merged with Core Build 0.35, plus the fixes and art listed below.
- `native/` is the Capacitor 7 Android project setup (from Build 4.1): `package.json`, `capacitor.config.json`,
  `android-templates/variables.gradle` (API 36) and the app icon/splash sources in `resources/`.
- `build-workflow/build-honor-apk.yml` (in the repo: `.github/workflows/`) builds the app natively with Gradle on every
  relevant push to `main` only, launches it on an Android emulator, and fails unless it stays open.
  The canonical Beta APK, unsigned AAB, manifest, live screenshots and source-backup parts are Actions artifacts. No public release is published. The standard Android package remains `com.honorofempires.game`.

## Build it yourself
Node 20, JDK 21 and the Android SDK (platform 36):
```bash
cd native && npm ci
npm run build:web
npm run verify
# Optional repeatable seeded turn benchmark:
npm run pace -- --seed=20261201 --era=ancient --density=Medium --turns=50
npx cap add android && npx capacitor-assets generate --android
cp android-templates/variables.gradle android/variables.gradle
echo "android.suppressUnsupportedCompileSdk=36" >> android/gradle.properties
npx cap sync android
# set versionCode / versionName in android/app/build.gradle (raise versionCode by 1 for every Play upload)
cd android && ./gradlew bundleRelease
jarsigner -keystore honor_of_empires_upload.jks -sigalg SHA384withRSA -digestalg SHA-256 \
  -signedjar HonorOfEmpires-play.aab app/build/outputs/bundle/release/app-release.aab upload
```

## What the merge contains
- Base: Release 1.0 (all its systems: espionage, galactic war, council, religion, victory, Android back button, music 4.1…).
- From 0.35: jungle terrain and the 0.34 terrain rebalance, natural landmarks, national abilities and the 0.32 nation regrouping, peoples balance, map sprite renderer with status badges, map effects (with a Map Effects setting), era-framed event cards, Smithy/Radar/Shield Generator fixes.
- Kept from 1.0 on the map: historic battle markers, frontlines and encirclement rings, world wonder badges, basic counters option, battle taps.
- New: jungle is Woodland People land except island and sea coasts (no Coastal land inland); 36 boreal territories in Russia, Canada, Alaska and Scandinavia are now arctic; peoples: Coastal 163, Woodland 158, Mountain 154, Plains 154, Desert 108, Arctic 70.
- Fixed: national borders glowing along internal territory lines (unmatched shared edges).
- Art (Gemini round 3): 47 unit and 7 ship cards by exact unit id; map art for 8 more cultures (Sub-Saharan, South Asian, Slavic, Steppe, Pacific, First Nations, Circumpolar, Andean), with three city sizes.

## Current release gates

- Rebuild from current `main`; separately integrate any new, unmerged work.
- Run the Android API 36/device visual review.
- Validate the integrated four-phase tactical combat, diplomacy, espionage, sieges and raids; merged source is not release acceptance.
- Complete remaining art approvals and animation coverage before release certification.

## Google Play
Sign the bundle with the upload key that signed 1.0 (`honor_of_empires_upload.jks`, alias `upload`,
SHA-256 `DD:B1:71:62:…:5F:19:4A`). To sign on GitHub automatically, add repository secrets
`HOE_UPLOAD_KEYSTORE_B64`, `HOE_UPLOAD_STORE_PASS`, `HOE_UPLOAD_KEY_ALIAS` (a signing step can then be added to the workflow).
Music is ~32 kbps Opus so the app stays under 100 MB (Play download about 82 MB).
