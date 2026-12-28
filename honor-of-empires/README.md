# Honor of Empires, Alpha 1.1 Master

**Source of truth: `main`, folder `honor-of-empires/`. This is the Final Alpha (1.1), made the main version by the CEO on 24 December 2026.** Older `hoe/*` branches are superseded; do not build from them.

An offline grand strategy game for one player: 814 territories, eight eras from the Ancient world to the Future, and a tutorial campaign in the British Isles of 1300.

- Where the project stands: [project status](../PROJECT_STATUS/HONOR_OF_EMPIRES.md)
- What the CEO has decided, and what is still open: [decisions](docs/CEO_DECISIONS.md)
- What changed last: [change notes](../CHANGELOG/2026-12-23-alpha11-master-refinement.md)
- Rights: [images](docs/IMAGE_REGISTER.md) and [music](docs/MR2-AUDIO-RIGHTS-REGISTER.md)

- `web/` is the game: Release 1.0 merged with Core Build 0.35, plus the fixes and art listed below.
- `native/` is the Capacitor 7 Android project setup (from Build 4.1): `package.json`, `capacitor.config.json`,
  `android-templates/variables.gradle` (API 36) and the app icon/splash sources in `resources/`.
- `build-workflow/build-honor-apk.yml` (in the repo: `.github/workflows/`) builds the app natively with Gradle on every
  relevant push to `main`, launches it on an Android emulator, and fails unless it stays open.
  The APK, unsigned AAB, manifest, and live screenshots are Actions artifacts. When every check passes, the test APK replaces the one on the repository's `honor-of-empires-test` release. No store release is made. The standard Android package remains `com.honorofempires.game`.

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

## Before release

- Install the package on real phones and play it: touch, speed, sound, Android's Back button.
- Sign the bundle (below).
- Close the image register, and decide the open points in `docs/CEO_DECISIONS.md`.

## Google Play
Sign the bundle with the upload key that signed 1.0 (`honor_of_empires_upload.jks`, alias `upload`,
SHA-256 `DD:B1:71:62:…:5F:19:4A`). To sign on GitHub automatically, add repository secrets
`HOE_UPLOAD_KEYSTORE_B64`, `HOE_UPLOAD_STORE_PASS`, `HOE_UPLOAD_KEY_ALIAS` (a signing step can then be added to the workflow).
The package limit is 150 MB (CEO, 27 December 2026; it was 100 MB). The build still makes phone-sized copies, at a higher quality than before. New art and music may use the room that is left.
