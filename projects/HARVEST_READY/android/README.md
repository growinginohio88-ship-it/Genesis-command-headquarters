# Harvest Ready — Android shell

Offline WebView app wrapping `../assets`. Served from a synthetic secure
origin (`https://appassets.androidplatform.net/assets/`, intercepted locally)
so the in-app camera (getUserMedia) works. **No INTERNET permission** —
photos and journal never leave the device. Only permission: CAMERA.

- `app/src/main/java/.../MainActivity.java` — WebView, asset interception,
  camera permission grant (video only, trusted origin), gallery + native
  camera file chooser, web-aware back button.
- Build: `./build-apk.sh` (JDK 17 + SDK platform/build-tools 35; manual
  aapt2/javac/d8 pipeline, no Gradle daemon needed). Gradle files also
  included for Android Studio (`assembleDebug` syncs `../assets`).
- `Harvest-Ready.apk` is debug-signed for sideload testing. Play release
  needs a signed AAB with your own upload key, target SDK check at upload,
  sample-photo licensing, and a physical-device pass (camera grant/deny,
  gallery, rotation, process death, airplane mode).
