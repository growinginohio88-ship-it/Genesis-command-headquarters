# Harvest Ready — Android shell (v3.5.1)

Offline WebView app wrapping `../assets`. Served from a synthetic secure origin
(`https://appassets.androidplatform.net/assets/`, intercepted locally) so the in-app
camera (getUserMedia) works. **No INTERNET permission**; only CAMERA.

- `MainActivity.java` — WebView, asset interception, camera permission (video only,
  trusted origin), gallery picker, phone-camera-app capture, back handling
  (OnBackInvokedCallback on 13+, web app decides per screen via `window.hrBack`),
  edge-to-edge insets.
- `CaptureProvider.java` — tiny FileProvider replacement: camera-app photos go to
  app-private cache and are cleared on next launch. Nothing is written to the Gallery.

## Build
- Android Studio: open `android/`, run. `preBuild` syncs `../assets` into the APK.
  Release: `./gradlew bundleRelease` → signed AAB with your upload key (Play App Signing).
- Manual: `./build-apk.sh` (JDK 17+, SDK platform 36 + build-tools 36). Uses the
  persistent `~/.android/debug.keystore`; set `KEYSTORE`, `KS_PASS`, `KEY_ALIAS` to sign for release.
  The script fails if `resources.arsc` ends up compressed (that blocks install on Android 11+).

## Device test checklist
Android 8 or 9, Android 12–13, Android 15–16: install; age gate; in-app camera allow/deny;
"phone camera app" button (allow/deny); gallery; back on every screen; rotate; background
mid-camera and return; save/reopen journal after force-close; airplane mode; keyboard on
plant-name field; check no Harvest Ready photos appear in the Gallery.
