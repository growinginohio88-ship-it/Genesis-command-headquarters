#!/usr/bin/env bash
# Device evaluation only: temporary model in debug app private storage; never in APK.
set -euo pipefail
TEST_APK="$1"; MODEL="$2"; OUT="$3"
PKG=com.genesisentertainment.plantrecon
mkdir -p "$OUT"
cleanup() {
  adb shell run-as "$PKG" rm -f files/iris9-evaluation.tflite >/dev/null 2>&1 || true
  adb shell cmd connectivity airplane-mode disable >/dev/null 2>&1 || true
}
trap cleanup EXIT
adb install -r "$TEST_APK"
adb shell run-as "$PKG" mkdir -p files
adb shell -T "run-as $PKG sh -c 'cat > files/iris9-evaluation.tflite'" < "$MODEL"
adb shell cmd connectivity airplane-mode enable
adb shell svc wifi disable
adb shell svc data disable
test "$(adb shell settings get global airplane_mode_on | tr -d '\r')" = 1
adb logcat -c
adb shell am instrument -w -r -e class "$PKG.recognition.IrisRuntimeTest" "$PKG.test/androidx.test.runner.AndroidJUnitRunner" | tee "$OUT/android_model_test.txt"
grep -Eq 'OK \(1 test\)' "$OUT/android_model_test.txt"
adb logcat -d -s PlantReconEvaluation:I > "$OUT/android_model_inference.txt"
grep -q 'PASS Android local model inference' "$OUT/android_model_inference.txt"

# Run the real activity-level Compose tests on the same offline emulator.
adb shell am force-stop "$PKG"
# The smoke test before this one refused the camera, so Android's permission box would cover the app. Grant what the install tests grant.
adb shell pm grant "$PKG" android.permission.CAMERA
adb shell pm grant "$PKG" android.permission.ACCESS_COARSE_LOCATION
adb shell am instrument -w -r -e class "$PKG.PlantReconUiNavigationTest" "$PKG.test/androidx.test.runner.AndroidJUnitRunner" | tee "$OUT/android_ui_test.txt"
grep -Fq 'OK (9 tests)' "$OUT/android_ui_test.txt"
