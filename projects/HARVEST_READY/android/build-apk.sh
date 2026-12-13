#!/usr/bin/env bash
# Manual APK build (no Gradle daemon): aapt2 + javac + d8 + zipalign + apksigner.
# Requires: JDK 17, Android SDK platform 35 + build-tools 35.
# Set JAVA_HOME and ANDROID_SDK_ROOT, or edit defaults below.
set -euo pipefail
cd "$(dirname "$0")"

JAVA_HOME="${JAVA_HOME:-$HOME/workspace/android-toolchain/jdk-17.0.21.1+2}"
ANDROID_SDK_ROOT="${ANDROID_SDK_ROOT:-$HOME/workspace/android-toolchain/sdk}"
BT="$ANDROID_SDK_ROOT/build-tools/35.0.0"
ANDROID_JAR="$ANDROID_SDK_ROOT/platforms/android-35/android.jar"
export PATH="$JAVA_HOME/bin:$PATH"

OUT=build/manual
rm -rf "$OUT"
mkdir -p "$OUT/res" "$OUT/gen" "$OUT/classes" "$OUT/apk/assets"

echo "== sync web assets =="
cp -r ../assets/. "$OUT/apk/assets/"

echo "== aapt2 compile + link =="
"$BT/aapt2" compile --dir app/src/main/res -o "$OUT/res.zip"
"$BT/aapt2" link -o "$OUT/base.apk" -I "$ANDROID_JAR" \
  --manifest app/src/main/AndroidManifest.xml \
  --java "$OUT/gen" \
  --min-sdk-version 24 --target-sdk-version 35 \
  --version-code 350 --version-name 3.5.0 \
  "$OUT/res.zip"

echo "== javac =="
find app/src/main/java "$OUT/gen" -name "*.java" > "$OUT/sources.txt"
javac -encoding UTF-8 -source 17 -target 17 -classpath "$ANDROID_JAR" -d "$OUT/classes" @"$OUT/sources.txt"

echo "== d8 =="
"$BT/d8" --lib "$ANDROID_JAR" --min-api 24 --output "$OUT/apk" \
  $(find "$OUT/classes" -name "*.class")

echo "== package =="
cd "$OUT/apk"
zip -qr ../unsigned.apk classes.dex assets
cd - >/dev/null
# merge resources/manifest from base.apk
cd "$OUT"
unzip -qo base.apk -d base-contents
cd base-contents && zip -qr ../unsigned.apk . -x "classes.dex" && cd ../../..
"$BT/zipalign" -f 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"

echo "== sign (debug key) =="
KEYSTORE="$OUT/debug.keystore"
keytool -genkeypair -keystore "$KEYSTORE" -storepass android -keypass android \
  -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 \
  -dname "CN=Android Debug,O=Genesis,C=US" >/dev/null 2>&1
"$BT/apksigner" sign --ks "$KEYSTORE" --ks-pass pass:android --key-pass pass:android \
  --out Harvest-Ready.apk "$OUT/aligned.apk"
"$BT/apksigner" verify --verbose Harvest-Ready.apk | head -5
ls -lh Harvest-Ready.apk
