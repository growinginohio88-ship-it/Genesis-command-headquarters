# Harvest Ready v3.5 (Android) — review

**Reviewed:** 2026-12-12 · **Input:** `Harvest-Ready_v3.5-Android 1.zip` (86 files, 4.1 MB)
**APK:** `Harvest-Ready.apk`, SHA-256 `b18b81d45761110647eee1a54e19f916fc3d7f2bdc89a734a58e8b8c13d7fc9a`

## How this was checked
- Unpacked the APK and parsed it (package `com.genesisentertainment.harvestready`, v3.5.0 / code 350, minSdk 24, targetSdk 35, only permission CAMERA, v1+v2+v3 signed with a generated "Android Debug" key).
- Confirmed the web assets inside the APK are byte-identical to `assets/`.
- Read `MainActivity.java`, the manifest, Gradle files and `build-apk.sh`.
- Ran `assets/index.html` in headless Chrome with a fake camera at 390×844 and 360×640: full flow (age gate → camera capture → gallery photo → skip → Q1–Q3 → result → save), plus all 160 week × pistil × loupe combinations through the scoring function.
- Not done: install on a real phone or emulator (none available here).

## Verdict
The web app mostly does what the changelog says, and the scoring guardrails hold. **The APK is not shippable as built**: it will most likely refuse to install on Android 11 and newer, and it targets an API level Play no longer accepts. There is also one broken button and a privacy gap in the native camera path.

## Blockers (fix before anyone installs or uploads)

1. **APK will fail to install on Android 11+.** `resources.arsc` is stored *compressed* (Deflate) in the APK. Any app targeting API 30+ must store it uncompressed and 4-byte aligned, or the installer rejects it (`INSTALL_PARSE_FAILED_RESOURCES_ARSC_COMPRESSED`). `apksigner verify` does not catch this, which is why the build log looked clean. Cause: `build-apk.sh` re-zips everything with `zip -qr`. Fix: build with Gradle/Android Studio, or in the script add `resources.arsc` with `zip -0` before `zipalign -p -f 4`.
2. **Target SDK 35 is too low for Play.** Since 31 Aug 2026, new apps and updates must target Android 16 (API 36). Bump `compileSdk`/`targetSdk` to 36 (and in `build-apk.sh`).
3. **Back button will stop working at target 36.** `MainActivity.onBackPressed()` is not called for apps targeting 36 (predictive back is on by default). Register an `OnBackInvokedCallback` (API 33+) and keep `onBackPressed` for older versions.
4. **Native camera photos go to the public Gallery, and it crashes on Android 7–9.** `openFileChooser()` inserts into `MediaStore.Images.Media.EXTERNAL_CONTENT_URI`:
   - On API 24–28 that needs `WRITE_EXTERNAL_STORAGE`, which isn't declared, so `insert()` throws `SecurityException`. It's outside the `try`, so the app crashes when the "phone camera app" fallback is tapped.
   - On API 29+ it leaves a `harvest-ready-*.jpg` entry in the user's Gallery on every attempt (even if they cancel or pick a gallery photo). Cannabis photos in the Gallery can sync to Google Photos, which contradicts "photos never leave the device".
   - The project's own `docs/ANDROID_CAMERA.md` says to use a `FileProvider` in app-private cache. The shell doesn't. Fix: follow that doc (cache dir + FileProvider, delete the file after reading it).
5. **"Check my plant" button on the Field Guide is broken.** It calls `resetState()`, which doesn't exist. Tapping it throws `ReferenceError: resetState is not defined` and nothing happens (reproduced in Chrome). Fix: call `startCheck()` instead. The same bug is in `source/app_logic.js`.
6. **Reference photos are third-party.** The credit line names Herbie's Head Shop, Overgrow, Essential & Pure and Dutchie. A credit is not a licence; the team's own changelog flags this. Replace them with your own photos or get written permission.
7. **Debug signing only, with a new key every build.** `build-apk.sh` generates a fresh keystore each run, so each test APK has a different signature and won't install over the previous one (testers must uninstall, which wipes the journal). For release, sign with a persistent upload key and ship an AAB.

## Claims checked

| Claim | Result |
|---|---|
| Clear loupe → always "Not yet" | ✅ 32/32 combinations |
| No trichome evidence → never "window"/"past" | ✅ caps at "Check trichomes" |
| "Past peak" only with mostly-amber loupe | ✅ |
| Loupe amber/mix but early week + pistils → conflict, not average | ✅ but only fires at week 5 (lowest option) |
| No INTERNET permission, fully offline | ✅ only CAMERA; non-local requests are blocked |
| Assets in APK match source | ✅ byte-identical |
| In-app camera, torch/zoom, gallery | ✅ in Chrome with fake camera; needs a real-device test |
| Every screen fits 390×844 with no scrolling | ⚠️ mostly. Results scrolls 915px (854 after saving) once a photo banner shows. On a 360×640 phone, home, photo, Q3 and results all scroll. And a real Android WebView has less height than 844 after the status and nav bars. |
| APK "apksigner v2/v3 verified" | ✅ true, but see blocker 1 |

## Accuracy issues in scoring (photo-only path)
- **A pale trichome photo can still yield "Ready to harvest".** With no loupe, week 12 + "almost all brown" pistils + a photo that reads *"mostly pale/cloudy, not amber-leaning"* (score 20) gives **window**. Week and pistils outweigh the trichome photo. Suggest: if the trichome photo reads below window level, cap at "Check trichomes".
- **The week-5 conflict check is skipped on the photo path.** Week 5 + almost-all-brown pistils + an amber-reading photo gives "Ready to harvest". Apply the same discordance rule.
- **Frost can read as white pistils.** The bud-photo pistil estimate is orange ÷ (orange + white). White trichome frost and white backgrounds count as "white pistils", so frosty ripe buds lean "young". The >40-point disagreement rule limits the damage, but consider masking near-white low-saturation pixels or lowering the bud photo's weight.

## Smaller bugs and improvements
- **Hardware back on the camera and results screens closes the app.** Neither screen has a `.back-row`, so the back script falls through to "exit". On camera, map back to `btnCamX`; on results, go to Q3 or Home.
- **Camera goes dead after switching apps.** `visibilitychange` stops the stream (good for privacy), but coming back leaves a black viewfinder that only says "still starting". Restart the camera when it becomes visible again if the camera screen is still showing.
- **One storage overflow wipes all journal photos.** When `localStorage` is full, `saveJournal()` strips thumbnails from *every* entry. 30 entries × 3 thumbnails of about 40 KB each approaches the WebView quota. Drop the oldest thumbnails first, or store thumbnails smaller (240 px).
- **Edge-to-edge at target 35/36.** `statusBarColor`/`navigationBarColor` in `styles.xml` are ignored, and content draws under the system bars. The CSS uses `env(safe-area-inset-*)`, but older WebView versions don't report those insets. Test on a device, or apply insets natively with padding.
- **`configChanges` is missing `screenLayout|smallestScreenSize`.** Foldables and split-screen will recreate the activity and lose the current screen (the draft survives).
- **Process death during the file picker** loses the callback, so the photo silently doesn't arrive. That's rare, and acceptable for now.
- **The docs are stale.** `README.md` still says "APK not rebuilt" and "v2". `source/` is an old extracted v1 shell (it mentions AgeGateActivity and INTERNET) and is now misleading. `docs/MUSE_REVIEW_PACKAGE.md` describes the old score/100 model and INTERNET permission. Archive these or label them "historical".
- **Housekeeping.** Add a Gradle wrapper so Android Studio builds reproducibly. Record the release APK/AAB hash in the changelog. Use a distinct round icon, or drop `roundIcon`.

## Release checklist (after the fixes)
1. Target and compile SDK 36, with predictive back handled.
2. Build an AAB with Gradle and sign it with your own upload key (enrol in Play App Signing).
3. Install on Android 8 (or 9), Android 12–13 and Android 16 devices. Test camera allow/deny, the phone-camera-app fallback, gallery, rotation, backgrounding mid-camera, airplane mode, and that the journal survives force-close.
4. Replace or license the four reference photos.
5. Write a privacy policy (local-only processing, no network, camera use) and complete the Data safety form ("no data collected").
6. Fill in the store listing and content rating honestly about cannabis. Play bans facilitating sales, not grow information, but expect the app to be restricted to 18+/regional and possibly to get manual review.
