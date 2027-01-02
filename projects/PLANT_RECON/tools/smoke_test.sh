#!/usr/bin/env bash
# Emulator smoke test (GF1-T02, T06, T07 evidence). Runs with network disabled and the camera
# permission denied. Usage: tools/smoke_test.sh path/to/app-debug.apk OUTDIR [PHOTOS]
# PHOTOS holds photos with known answers and photos.tsv (file, scientific name, 1 if it must be warned about). They go
# through the phone's own photo picker, so this also tests photo ID in a release build.
set -uo pipefail
APK="$1"; OUT="$2"; PHOTOS="${3:-}"; PKG=com.genesisentertainment.plantrecon
HERE="$(cd "$(dirname "$0")" && pwd)"
. "$HERE/emulator_lib.sh"

adb install -r "$APK" >>"$LOG" 2>&1 || { fail "install"; exit 1; }
# Network off: airplane mode plus radios disabled.
adb shell cmd connectivity airplane-mode enable >>"$LOG" 2>&1 || adb shell settings put global airplane_mode_on 1
adb shell svc wifi disable; adb shell svc data disable
say "airplane_mode_on=$(adb shell settings get global airplane_mode_on | tr -d '\r')"
adb shell pm revoke "$PKG" android.permission.CAMERA >/dev/null 2>&1 || true
keyboards_off
adb logcat -c
(adb logcat > "$OUT/logcat.txt" 2>/dev/null &)  # Kept outside the emulator, so it survives if the emulator dies.

say "== T02 cold launch offline"
adb shell am start -W -n "$PKG/.MainActivity" | tee -a "$LOG"
sleep 3
alive && pass "process alive after launch" || fail "process died on launch"
# The camera is the opening screen, so Android asks for camera permission at once. Refuse it.
# The first start on a busy test machine can take longer than Android waits for it.
for _ in $(seq 20); do if has "PLANT RECON" || has "to take"; then sleep 2; if has "to take"; then break; fi; fi; sleep 3; done
tap_any "Don’t allow" "Don't allow"
alive && pass "alive after permission denial" || fail "crash after permission denial"
if has "Welcome to Plant Recon"; then
  expect "Continue with Lite" "first launch offers a clear Lite choice"
  expect "Plant Recon Premium" "first launch explains Premium"
  tap "Continue with Lite"
fi
expect "PLANT RECON" "opens on Identify"
expect "Allow camera" "camera denial explained"
expect "Choose from gallery" "gallery still offered without the camera"; shot 01_identify_camera_denied

say "== T06 destinations"
tap "Encyclopedia"; expect "Search plants" "Encyclopedia opens"; shot 02_encyclopedia
tap "Journal"; expect "Plant Recon Premium" "Journal tab shows the Premium offer"; expect 'Unlock for $1.99' "one-time purchase price is shown"; expect "One-time purchase" "purchase is permanent, not a subscription"; shot 03_journal
if has "Write a post"; then fail "free Journal allows writing"; else pass "Journal writing is Premium-gated"; fi
tap "Identify"; expect "Allow camera" "Identify tab returns"
tap "Settings"; expect "Use my approximate location" "Settings opens"; tap "Back"; expect "PLANT RECON" "Back returns to Identify"

say "== T04 offline search and profile"
tap "Encyclopedia"
search "hemlock"; expect_below "Eastern hemlock" "broad hemlock search returns matching records"; shot 04_search_hemlock
search "Poison%shemlock"
expect "Exact name: Poison hemlock" "exact common-name search resolves poison hemlock"
tap "Open profile: Poison hemlock" && { expect "Conium maculatum" "accepted species profile shows scientific name"; expect "Danger" "profile shows prominent danger notice"; expect_below "Potentially fatal" "profile shows hazard severity"; shot 05_profile_hemlock; }
adb shell input keyevent KEYCODE_BACK; sleep 2
expect "Exact name: Poison hemlock" "back returns to the search"
search "poisonous%splants%swith%swhite%sflowers%sin%swetlands"
expect "wetland" "parsed query summary shown"; expect_below "Spotted water hemlock" "compound query finds water hemlock"; shot 06_compound_query

search "mushrooms%sin%sohio"
expect "Ohio" "a search by state is understood"
# Only the packaged app, which is the one tested with photos, has the full catalog with mushrooms. The copy in the repository has two fungi and no state records.
if [ -n "$PHOTOS" ]; then expect_below "Chicken of the woods" "mushrooms seen in Ohio are listed"; fi
shot 06b_state_query

say "== T05 missing safety data"
search "sugar%smaple"
expect "Exact name: sugar maple" "new query replaces previous query"
tap "Open profile: Sugar maple" && { expect_below "Not assessed yet" "missing safety data is not presented as safe"; shot 07_profile_not_assessed; }
adb shell input keyevent KEYCODE_BACK; sleep 2

say "== Rotation"
tap "Identify"
adb shell settings put system accelerometer_rotation 0; adb shell settings put system user_rotation 1; sleep 3
alive && pass "alive after rotation" || fail "crash on rotation"; expect "PLANT RECON" "Identify state kept after rotation"; shot 08_landscape
adb shell settings put system user_rotation 0; sleep 2

say "== Dark mode"
adb shell cmd uimode night yes; sleep 3
alive && pass "alive after dark mode switch" || fail "crash on dark mode"; tap "Encyclopedia"; shot 09_encyclopedia_dark
adb shell cmd uimode night no

say "== T07 network isolation"
device; adb shell dumpsys package "$PKG" > "$OUT/package.txt"
if ! grep -q "$PKG" "$OUT/package.txt"; then fail "package details unavailable"
elif ! grep -q "android.permission.INTERNET" "$OUT/package.txt"; then fail "INTERNET permission missing for optional ads and Play Billing"
elif ! grep -q "android.permission.ACCESS_NETWORK_STATE" "$OUT/package.txt"; then fail "ACCESS_NETWORK_STATE permission missing for offline ad gate"
elif grep -E "android.permission.(READ_EXTERNAL_STORAGE|READ_MEDIA_IMAGES|ACCESS_FINE_LOCATION|ACCESS_BACKGROUND_LOCATION)" "$OUT/package.txt"; then fail "unexpected storage or precise/background location permission"
else pass "network permissions are present only for ads and Play Billing"; fi
if has "Test Ad" || has "Advertisement" || has "AdChoices"; then fail "an advertisement appeared in airplane mode"; else pass "no advertisement appears offline"; fi

if [ -n "$PHOTOS" ]; then
  say "== Photo ID through the gallery"
  tap "Identify"
  while IFS=$'\t' read -r -u 3 file name danger; do
    adb shell rm -f "/sdcard/Pictures/*"
    adb push "$PHOTOS/$file" "/sdcard/Pictures/$file" >/dev/null
    adb shell content call --uri content://media --method scan_volume --arg external_primary >/dev/null; sleep 3
    tap "Choose from gallery"; sleep 4
    tap "Photo taken" || { python3 -I "$HERE/ui.py" list "$OUT/ui.xml"; adb shell input keyevent KEYCODE_BACK; sleep 2; continue; }
    for _ in $(seq 20); do sleep 2; if has "Unlock Journal" || has "Most likely" || has "Possible hazard" || has "Result"; then break; fi; done
    shot "photo_${file%.*}"
    if [ "$danger" = 1 ]; then
      if has "Possible hazard" || has "Dangerous plant"; then pass "warns about $name"; else fail "no warning for $name"; fi
    elif has "Possible hazard" || has "Dangerous plant"; then fail "false alarm for $name"; else pass "no false alarm for $name"; fi
    expect_below "% likely" "shows the chance for $name"
    expect_below "$name" "names $name"
    expect_below "Next most likely" "offers the next choices for $name"; shot "photo_${file%.*}_more"
    python3 -I "$HERE/ui.py" list "$OUT/ui.xml" | tee -a "$LOG"
    adb shell input keyevent KEYCODE_BACK; sleep 2
    if has "Test Ad" || has "Advertisement" || has "AdChoices"; then fail "an advertisement appeared after an offline identification"; else pass "offline identification did not queue an ad"; fi
  done 3< "$PHOTOS/photos.tsv"
fi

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
