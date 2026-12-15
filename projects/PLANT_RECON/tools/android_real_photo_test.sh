#!/usr/bin/env bash
set -euo pipefail
APK="$1"; TEST="$2"; INPUT="$3"; OUT="$4"
PKG=com.genesisentertainment.plantrecon
mkdir -p "$OUT"
cleanup() {
  adb shell run-as "$PKG" rm -rf files/photo-path-evaluation >/dev/null 2>&1 || true
  adb shell cmd connectivity airplane-mode disable >/dev/null 2>&1 || true
}
trap cleanup EXIT
adb install -r "$APK"
adb install -r "$TEST"
adb shell run-as "$PKG" mkdir -p files/photo-path-evaluation
for file in "$INPUT"/*; do
  name=$(basename "$file")
  [[ "$name" =~ ^[a-zA-Z0-9_.-]+$ ]]
  adb shell -T "run-as $PKG sh -c 'cat > files/photo-path-evaluation/$name'" < "$file"
done
adb shell cmd connectivity airplane-mode enable
adb shell svc wifi disable
adb shell svc data disable
test "$(adb shell settings get global airplane_mode_on | tr -d '\r')" = 1
adb logcat -c
adb shell am instrument -w -r -e class "$PKG.recognition.RealPhotoPathTest" "$PKG.test/androidx.test.runner.AndroidJUnitRunner" | tee "$OUT/instrumentation.txt"
adb logcat -d -s PlantReconRealPhoto:I > "$OUT/observations.txt"
grep -q 'SUMMARY cases=' "$OUT/observations.txt"
grep -Eq 'OK \(1 test\)' "$OUT/instrumentation.txt"
