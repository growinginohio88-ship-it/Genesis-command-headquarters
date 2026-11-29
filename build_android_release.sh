#!/usr/bin/env bash
set -euo pipefail

echo "=== Honor of Empires 1.0 — Android API 36 release build ==="

# 1. Pull & wire the 32 new era tracks (2 Peace + 2 War per era).
#    A failed download is reported but does not stop the build: only tracks that arrived are wired in and credited.
#    Re-run the script later to fetch the rest (already-downloaded tracks are skipped).
if ! node tools/fetch_and_wire_music.mjs; then
  echo "WARNING: some music tracks did not download. Continuing with the tracks that did." >&2
fi

# 2. Apply AI App Icon & Feature Graphic if placed in store_assets/
if [[ -f "store_assets/app_icon.jpg" || -f "store_assets/app_icon.png" ]]; then
  ICON_FILE=$(ls store_assets/app_icon.* | head -n1)
  FEAT_FILE=$(ls store_assets/feature_graphic.* 2>/dev/null | head -n1 || true)
  if [[ -n "${FEAT_FILE}" ]]; then
    python3 tools/apply_store_art.py "${ICON_FILE}" "${FEAT_FILE}"
  else
    python3 tools/apply_store_art.py "${ICON_FILE}"
  fi
fi

# 3. Install Capacitor & verify full game build
npm install
npm run verify

# 4. Initialize/sync Capacitor Android project targeting API 36 (Android 16)
if [[ ! -d "android" ]]; then
  npm run android:init
else
  npm run android:assets
fi
cp android-templates/variables.gradle android/variables.gradle
# Capacitor 7's Android Gradle Plugin predates API 36; this silences its "untested compileSdk" warning.
grep -q "android.suppressUnsupportedCompileSdk" android/gradle.properties 2>/dev/null || echo "android.suppressUnsupportedCompileSdk=36" >> android/gradle.properties
npm run android:sync

# The game must sit in assets/public with Capacitor's config and plugin list beside it, or the app opens blank.
for f in android/app/src/main/assets/public/index.html android/app/src/main/assets/capacitor.config.json android/app/src/main/assets/capacitor.plugins.json; do
  [[ -f "$f" ]] || { echo "ERROR: $f is missing after 'cap sync' — the app would open to a blank screen." >&2; exit 1; }
done
grep -q "@capacitor/app" android/app/src/main/assets/capacitor.plugins.json || { echo "ERROR: Capacitor plugins were not synced (run npm install, then npm run android:sync)." >&2; exit 1; }
grep -q "@capacitor/screen-orientation" android/app/src/main/assets/capacitor.plugins.json || { echo "ERROR: the Screen Orientation plugin was not synced (run npm install, then npm run android:sync)." >&2; exit 1; }
# Capacitor's own JavaScript bridge. Gradle copies it into the app from the @capacitor/android library; without it the
# page cannot talk to Android (Capacitor.addListener does not exist) and, in 1.0, the menu went dead on launch.
[[ -f node_modules/@capacitor/android/capacitor/src/main/assets/native-bridge.js ]] || { echo "ERROR: node_modules/@capacitor/android is incomplete (native-bridge.js missing). Delete node_modules and run npm install." >&2; exit 1; }
# Version 1.0 (code 1). Raise versionCode by 1 for every later upload to Play.
sed -i.bak -E 's/versionCode [0-9]+/versionCode '"${HOE_VERSION_CODE:-1}"'/; s/versionName "[^"]*"/versionName "'"${HOE_VERSION_NAME:-1.0}"'"/' android/app/build.gradle && rm -f android/app/build.gradle.bak

# 5. Build the Android App Bundle (.aab).
#    Google Play only accepts a SIGNED bundle. Provide your upload key through environment variables:
#      HOE_KEYSTORE=/path/upload.jks HOE_KEYSTORE_PASS=... HOE_KEY_ALIAS=upload HOE_KEY_PASS=... ./build_android_release.sh
#    (create one once with: keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000)
if [[ -n "${HOE_KEYSTORE:-}" ]]; then
  npx cap build android --androidreleasetype AAB \
    --keystorepath "${HOE_KEYSTORE}" --keystorepass "${HOE_KEYSTORE_PASS:?set HOE_KEYSTORE_PASS}" \
    --keystorealias "${HOE_KEY_ALIAS:-upload}" --keystorealiaspass "${HOE_KEY_PASS:-${HOE_KEYSTORE_PASS}}"
  echo "Signed AAB: android/app/build/outputs/bundle/release/app-release-signed.aab"
elif [[ -f "android/gradlew" ]]; then
  chmod +x android/gradlew
  (cd android && ./gradlew bundleRelease)
  echo "UNSIGNED AAB built at: android/app/build/outputs/bundle/release/app-release.aab"
  echo "Google Play will reject an unsigned bundle. Re-run with HOE_KEYSTORE set (see above), or sign it in Android Studio: npm run android:open"
else
  echo "Open in Android Studio to sign and build the .aab: npm run android:open"
fi

# 6. Check what was built. Bundles must come from this script (cap sync + Gradle), never from hand-repacking an
#    older .aab/.apk: the 1.0 test build had its assets folder rebuilt by hand and lost Capacitor's native-bridge.js.
for AAB in android/app/build/outputs/bundle/release/app-release-signed.aab android/app/build/outputs/bundle/release/app-release.aab; do
  [[ -f "$AAB" ]] || continue
  python3 - "$AAB" <<'PY' || exit 1
import sys, zipfile
names = set(zipfile.ZipFile(sys.argv[1]).namelist())
need = ['base/assets/native-bridge.js', 'base/assets/capacitor.config.json', 'base/assets/capacitor.plugins.json', 'base/assets/public/index.html', 'base/assets/public/src/ui/main.js']
missing = [n for n in need if n not in names]
if missing:
    sys.exit(f"ERROR: {sys.argv[1]} is missing {', '.join(missing)} — do not upload it.")
print(f"Bundle check OK: {sys.argv[1]} carries Capacitor's bridge, config, plugin list and the game.")
PY
done
