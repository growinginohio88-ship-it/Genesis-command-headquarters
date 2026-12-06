# Honor of Empires 1.1 (versionCode 3)

**Status updated 2026-12-05:** Main is the canonical integrated 1.1 source. PRs #124, #127 and #126 consolidate tactical battles, nation identity, unit upgrades, diplomacy/espionage, siege/raid mechanics, victory pacing, diagnostics and event art. Older overlapping PRs were closed rather than remerged. Beta certification remains pending; see [current project status](../PROJECT_STATUS/HONOR_OF_EMPIRES.md).

- `web/` is the game: Release 1.0 merged with Core Build 0.35, plus the fixes and art listed below.
- `native/` is the Capacitor 7 Android project setup (from Build 4.1): `package.json`, `capacitor.config.json`,
  `android-templates/variables.gradle` (API 36) and the app icon/splash sources in `resources/`.
- `build-workflow/build-honor-apk.yml` (in the repo: `.github/workflows/`) builds the app natively with Gradle on every
  relevant push to `main` or an `honor-of-empires/**` branch, launches it on an Android emulator, and fails unless it stays open.
  Review builds retain the unsigned AAB and debug-signed APK as Actions artifacts. Automated prerelease publishing is restricted to a private repository and dedicated release branches.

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
Verified full-media baseline (commit ad8c33e, Android run 47589790159): unsigned AAB 158,380,282 bytes; debug APK 162,022,897 bytes. Both exceeded the 100 MB target. Production optimization creates build-only image/video derivatives without deleting the original assets. The compact Play candidate keeps a curated offline soundtrack in base and delivers the remaining tracks as a fast-follow asset pack; a full-offline sideload build is selectable in the workflow. AAB total bytes, base-module bytes, standalone APK bytes and Play download size are different metrics; measure each candidate rather than claiming the target in advance. Play delivery must be tested on internal track before certification.
