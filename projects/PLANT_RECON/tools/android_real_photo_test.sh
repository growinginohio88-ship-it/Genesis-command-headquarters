#!/usr/bin/env bash
set -euo pipefail
APK="$1"; TEST="$2"; INPUT="$3"; OUT="$4"
PKG=com.genesisentertainment.plantrecon
TEST_CLASS="${5:-RealPhotoPathTest}"
LOG_TAG=PlantReconRealPhoto
if [[ "$TEST_CLASS" == "ResearchPreviewTest" ]]; then LOG_TAG=PlantReconResearch; fi
if [[ "$TEST_CLASS" == "ProductionRecognitionTest" ]]; then LOG_TAG=PlantReconProduction; fi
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
adb shell am instrument -w -r -e class "$PKG.recognition.$TEST_CLASS" "$PKG.test/androidx.test.runner.AndroidJUnitRunner" | tee "$OUT/instrumentation.txt"
adb logcat -d -s "$LOG_TAG:I" > "$OUT/observations.txt"
# Echo per-photo observations into the CI job log so results are auditable without downloading artifacts.
echo "=== $LOG_TAG observations ==="
grep -E 'CASE |SUMMARY ' "$OUT/observations.txt" || true
grep -q 'SUMMARY cases=' "$OUT/observations.txt"
if [[ "$TEST_CLASS" == "ResearchPreviewTest" ]]; then
  grep -Eq 'OK \(2 tests\)' "$OUT/instrumentation.txt"
else
  grep -Eq 'OK \(1 test\)' "$OUT/instrumentation.txt"
fi
