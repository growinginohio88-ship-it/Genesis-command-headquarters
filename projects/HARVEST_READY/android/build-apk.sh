#!/usr/bin/env bash
# Manual APK build (no Gradle daemon): aapt2 + javac + d8 + zipalign + apksigner.
# Requires: JDK 17+, Android SDK platform 36 + build-tools 36.
# Set JAVA_HOME and ANDROID_SDK_ROOT, or edit defaults below.
#
# Signing: by default uses the standard persistent debug key (~/.android/debug.keystore),
# so test builds install over each other. For a release build set
#   KEYSTORE=/path/upload.jks KS_PASS=... KEY_ALIAS=... [KEY_PASS=...]
# (Play uploads should be an AAB from Gradle: ./gradlew bundleRelease.)
set -euo pipefail
cd "$(dirname "$0")"

JAVA_HOME="${JAVA_HOME:-$HOME/workspace/android-toolchain/jdk-17.0.21.1+2}"
ANDROID_SDK_ROOT="${ANDROID_SDK_ROOT:-$HOME/workspace/android-toolchain/sdk}"
BT="${BUILD_TOOLS:-$ANDROID_SDK_ROOT/build-tools/36.0.0}"
ANDROID_JAR="$ANDROID_SDK_ROOT/platforms/android-36/android.jar"
export PATH="$JAVA_HOME/bin:$PATH"

PKG=com.genesisentertainment.harvestready
VERSION_CODE=351
VERSION_NAME=3.5.1
OUT=build/manual
rm -rf "$OUT"
mkdir -p "$OUT/gen" "$OUT/classes" "$OUT/dex" "$OUT/stage"

echo "== manifest (inject package; Gradle uses namespace instead) =="
sed "s|<manifest xmlns:android=\"http://schemas.android.com/apk/res/android\">|<manifest xmlns:android=\"http://schemas.android.com/apk/res/android\" package=\"$PKG\">|" \
  app/src/main/AndroidManifest.xml > "$OUT/AndroidManifest.xml"
grep -q "package=\"$PKG\"" "$OUT/AndroidManifest.xml"

echo "== aapt2 compile + link (includes web assets) =="
"$BT/aapt2" compile --dir app/src/main/res -o "$OUT/res.zip"
"$BT/aapt2" link -o "$OUT/base.apk" -I "$ANDROID_JAR" \
  --manifest "$OUT/AndroidManifest.xml" \
  --java "$OUT/gen" \
  -A ../assets \
  --min-sdk-version 24 --target-sdk-version 36 \
  --version-code "$VERSION_CODE" --version-name "$VERSION_NAME" \
  "$OUT/res.zip"

echo "== javac =="
find app/src/main/java "$OUT/gen" -name "*.java" > "$OUT/sources.txt"
javac -encoding UTF-8 --release 17 -classpath "$ANDROID_JAR" -d "$OUT/classes" @"$OUT/sources.txt" 2>/dev/null \
  || javac -encoding UTF-8 -source 17 -target 17 -classpath "$ANDROID_JAR" -d "$OUT/classes" @"$OUT/sources.txt"

echo "== d8 =="
"$BT/d8" --lib "$ANDROID_JAR" --min-api 24 --output "$OUT/dex" \
  $(find "$OUT/classes" -name "*.class")

echo "== package =="
# aapt2 already stores resources.arsc uncompressed (required for targetSdk 30+:
# a compressed resources.arsc makes the APK refuse to install on Android 11+).
# Only add classes.dex; never re-zip the whole APK.
cp "$OUT/base.apk" "$OUT/unsigned.apk"
(cd "$OUT/dex" && zip -q ../unsigned.apk classes.dex)
"$BT/zipalign" -f -p 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"

echo "== check resources.arsc is stored, not deflated =="
if unzip -v "$OUT/aligned.apk" resources.arsc | grep -q "Defl"; then
  echo "ERROR: resources.arsc is compressed — APK would fail to install on Android 11+" >&2
  exit 1
fi

echo "== sign =="
if [[ -n "${KEYSTORE:-}" ]]; then
  "$BT/apksigner" sign --ks "$KEYSTORE" --ks-pass "pass:${KS_PASS:?}" \
    --ks-key-alias "${KEY_ALIAS:?}" --key-pass "pass:${KEY_PASS:-$KS_PASS}" \
    --out Harvest-Ready.apk "$OUT/aligned.apk"
else
  KS="$HOME/.android/debug.keystore"
  if [[ ! -f "$KS" ]]; then
    mkdir -p "$HOME/.android"
    keytool -genkeypair -keystore "$KS" -storepass android -keypass android \
      -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 \
      -dname "CN=Android Debug,O=Android,C=US" >/dev/null 2>&1
  fi
  "$BT/apksigner" sign --ks "$KS" --ks-pass pass:android --key-pass pass:android \
    --ks-key-alias androiddebugkey --out Harvest-Ready.apk "$OUT/aligned.apk"
fi
"$BT/apksigner" verify --verbose Harvest-Ready.apk | head -5
sha256sum Harvest-Ready.apk
ls -lh Harvest-Ready.apk
