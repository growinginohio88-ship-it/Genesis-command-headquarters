#!/usr/bin/env bash
# Emulator smoke test (GF1-T02, T06, T07 evidence). Runs with network disabled and the camera
# permission denied. Usage: tools/smoke_test.sh path/to/app-debug.apk OUTDIR
set -uo pipefail
APK="$1"; OUT="$2"; PKG=com.genesisentertainment.plantrecon
HERE="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$OUT"
LOG="$OUT/smoke_log.txt"; : > "$LOG"
FAIL=0
say() { echo "$*" | tee -a "$LOG"; }
pass() { say "PASS $*"; }
fail() { say "FAIL $*"; FAIL=1; }
shot() { adb exec-out screencap -p > "$OUT/$1.png"; }
dump() { rm -f "$OUT/ui.xml"; adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 && adb pull /sdcard/ui.xml "$OUT/ui.xml" >/dev/null 2>&1; }
has() { dump && python3 -I "$HERE/ui.py" has "$OUT/ui.xml" "$1"; }
tap() { dump || { fail "UI dump failed"; return 1; }; local xy; xy=$(python3 -I "$HERE/ui.py" find "$OUT/ui.xml" "$1") || { fail "tap: '$1' not found"; return 1; }; adb shell input tap $xy; sleep 2; }
alive() { adb shell pidof "$PKG" >/dev/null; }
expect() { if has "$1"; then pass "$2"; else fail "$2 (missing '$1')"; fi; }

adb install -r "$APK" >>"$LOG" 2>&1 || { fail "install"; exit 1; }
# Network off: airplane mode plus radios disabled.
adb shell cmd connectivity airplane-mode enable >>"$LOG" 2>&1 || adb shell settings put global airplane_mode_on 1
adb shell svc wifi disable; adb shell svc data disable
say "airplane_mode_on=$(adb shell settings get global airplane_mode_on | tr -d '\r')"
adb shell pm revoke "$PKG" android.permission.CAMERA >/dev/null 2>&1 || true
adb logcat -c

say "== T02 cold launch offline"
adb shell am start -W -n "$PKG/.MainActivity" | tee -a "$LOG"
sleep 3
alive && pass "process alive after launch" || fail "process died on launch"
expect "Explore a photo" "home screen shown first"
expect "CLOSED BETA" "closed-beta scope notice shown on Home"
shot 01_home_light

say "== T06 destinations"
tap "Identify"; expect "Take photo" "Identify opens"; shot 02_identify
tap "Home"; expect "Explore a photo" "Home returns before opening Plant Doctor"
tap "Doctor"; expect "Unavailable in this prototype" "Doctor opens and is labelled unavailable"; shot 03_doctor
tap "Browse"; expect "Browse the field guide" "Encyclopedia opens"; shot 04_encyclopedia
tap "Journal"; expect "Premium feature" "Journal opens locked for free user"; shot 05_journal_locked
tap "Home"; expect "Explore a photo" "Home tab returns"

say "== T06 debug premium journal unlock"
tap "Settings"; expect "Debug: simulate premium" "debug premium override shown"
tap "Simulate premium"; tap "Back"; tap "Journal"; expect "No saved identifications yet" "debug premium unlocks local journal"; shot 05_journal_unlocked
tap "Home"; tap "Settings"; tap "Simulate premium"; tap "Back"; tap "Journal"; expect "Premium feature" "journal locks again when debug premium is disabled"; tap "Home"

say "== T04 offline search and profile"
tap "Browse"
tap "hemlock" && { expect "Bulblet-bearing water hemlock" "broad hemlock search returns matching records"; shot 06_search_hemlock; }
if has "Clear search"; then tap "Clear search"; fi
tap "What are you looking for?" && { adb shell input text "Poison%shemlock"; adb shell input keyevent KEYCODE_ENTER; sleep 2; }
expect "Exact name: Poison hemlock" "exact common-name search resolves poison hemlock"
expect "Poison hemlock" "exact name lookup returns poison hemlock"
adb shell input keyevent KEYCODE_BACK; sleep 1
tap "Open profile: Poison hemlock" && { expect "Conium maculatum" "accepted species profile shows scientific name"; expect "Poison hemlock" "accepted species profile opens"; expect "Danger" "profile shows prominent danger notice"; expect "Potentially fatal" "profile shows hazard severity"; expect "Browse only" "unapproved catalog entry is not described as photo-recognition supported"; shot 07_profile_hemlock; }
adb shell input keyevent KEYCODE_BACK; sleep 2
expect "Browse the field guide" "back returns to encyclopedia"
tap "Home"
tap "What are you looking for?" && { adb shell input text "poisonous%splants%swith%swhite%sflowers%sin%swetlands"; adb shell input keyevent KEYCODE_ENTER; sleep 3; expect "Spotted water hemlock" "compound query from home"; expect "wetland" "parsed query summary shown"; shot 08_compound_query; }
adb shell input keyevent KEYCODE_BACK; sleep 1

say "== T05 missing safety data"
tap "Browse"
if has "Clear search"; then tap "Clear search"; fi
expect "Browse the field guide" "search field ready for a new query"
# Use a fresh field and the visible submit control rather than appending to a restored query.
tap "What are you looking for?" && { adb shell input text "sugar%smaple"; adb shell input keyevent KEYCODE_ENTER; sleep 3; }
expect "Exact name: sugar maple" "new query replaces previous query"
expect "Sugar maple" "name lookup returns sugar maple"
tap "Open profile: Sugar maple" && { expect "does not mean it is safe" "missing safety data is not presented as safe"; expect "Draft entry" "draft entry labelled"; shot 09_profile_not_assessed; }
adb shell input keyevent KEYCODE_BACK; sleep 1

say "== Permissions: camera denied"
tap "Identify"
tap "Take photo"
sleep 2; dump
if python3 -I "$HERE/ui.py" find "$OUT/ui.xml" "Don’t allow" >/dev/null || python3 -I "$HERE/ui.py" find "$OUT/ui.xml" "Don't allow" >/dev/null; then
  xy=$(python3 -I "$HERE/ui.py" find "$OUT/ui.xml" "Don’t allow" || python3 -I "$HERE/ui.py" find "$OUT/ui.xml" "Don't allow"); adb shell input tap $xy; sleep 2
fi
expect "Camera permission was not granted" "camera denial handled; gallery still offered"; shot 10_camera_denied
alive && pass "alive after permission denial" || fail "crash after permission denial"

say "== Rotation"
adb shell settings put system accelerometer_rotation 0; adb shell settings put system user_rotation 1; sleep 3
alive && pass "alive after rotation" || fail "crash on rotation"; expect "Take photo" "Identify state kept after rotation"; shot 11_landscape
adb shell settings put system user_rotation 0; sleep 2

say "== Dark mode"
adb shell cmd uimode night yes; sleep 3
alive && pass "alive after dark mode switch" || fail "crash on dark mode"; tap "Home"; shot 12_home_dark
adb shell cmd uimode night no

say "== Larger system text"
adb shell settings put system font_scale 1.3; sleep 3
alive && pass "alive at 1.3x font scale" || fail "crash at 1.3x font scale"
expect "Explore a photo" "primary photo action remains available at 1.3x font scale"
shot 13_home_font_130
adb shell settings put system font_scale 2.0; sleep 3
alive && pass "alive at 2.0x font scale" || fail "crash at 2.0x font scale"
expect "Plant Recon" "brand heading remains available at 2.0x font scale"
shot 14_home_font_200
adb shell settings put system font_scale 1.0; sleep 2

say "== T07 network isolation"
if adb shell dumpsys package "$PKG" | grep -q "android.permission.INTERNET"; then fail "INTERNET permission present"; else pass "no INTERNET permission requested or granted"; fi

say "== Measurements"
adb shell am force-stop "$PKG"; sleep 1
for i in 1 2 3; do adb shell am start -W -n "$PKG/.MainActivity" | grep -E "TotalTime" | sed "s/^/cold_start_$i /" | tee -a "$LOG"; sleep 3; adb shell am force-stop "$PKG"; sleep 1; done
adb shell am start -W -n "$PKG/.MainActivity" >/dev/null; sleep 3
adb shell dumpsys meminfo "$PKG" | grep -E "TOTAL PSS|TOTAL:" | head -2 | tee -a "$LOG"
adb shell du -sk /data/data/"$PKG" 2>/dev/null | tee -a "$LOG" || true
adb shell pm path "$PKG" | tee -a "$LOG"

adb logcat -d -b crash > "$OUT/crash_log.txt" 2>&1
if grep -q "$PKG" "$OUT/crash_log.txt"; then fail "crash buffer mentions $PKG"; else pass "no crashes in crash buffer"; fi
adb shell cmd connectivity airplane-mode disable >/dev/null 2>&1 || true
say "RESULT: $([ $FAIL = 0 ] && echo ALL PASS || echo FAILURES)"
exit $FAIL
