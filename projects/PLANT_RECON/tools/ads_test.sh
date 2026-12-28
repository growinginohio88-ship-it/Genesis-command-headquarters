#!/usr/bin/env bash
# Checks the free version's ads on an emulator with internet and Google Play services.
# Usage: tools/ads_test.sh TEST-PHONE.apk OUTDIR PHOTOS
# The APK must be built with Google's demo ad units. PHOTOS is the folder smoke_test.sh uses.
set -uo pipefail
APK="$1"; OUT="$2"; PHOTOS="$3"; PKG=com.genesisentertainment.plantrecon
HERE="$(cd "$(dirname "$0")" && pwd)"
. "$HERE/emulator_lib.sh"

# The app labels a loaded banner "Advertisement", and Google marks its demo ads "Test Ad".
# Match a whole label: the upgrade page mentions ads too.
ad_loaded() { device; dump && { python3 -I "$HERE/ui.py" find "$OUT/ui.xml" "Advertisement" || python3 -I "$HERE/ui.py" find "$OUT/ui.xml" "Test Ad"; } >/dev/null; }
# A demo ad can take a while to arrive on a cold emulator.
banner() { local i; for i in $(seq "${2:-15}"); do if ad_loaded; then pass "banner on $1"; return; fi; sleep 3; done; fail "no banner on $1"; python3 -I "$HERE/ui.py" list "$OUT/ui.xml" | cut -c1-600; }
no_banner() { sleep 5; if ad_loaded; then fail "banner on $1"; else pass "no banner on $1"; fi; }
front() { adb shell dumpsys activity activities | grep -m1 -E "topResumedActivity|mResumedActivity"; }
full_screen_ad() { front | grep -q "ads.mobile.sdk"; }
# Results can be longer than the screen.
below() { local i; for i in $(seq 8); do if python3 -I "$HERE/ui.py" find "$OUT/ui.xml" "$1" >/dev/null 2>&1 && has "$1"; then tap "$1"; return; fi; adb shell input swipe 540 1500 540 800 300; sleep 1; dump; done; fail "'$1' not found"; }
identify() {
  adb shell rm -f "/sdcard/Pictures/*"
  adb push "$PHOTOS/$1" "/sdcard/Pictures/$1" >/dev/null
  adb shell content call --uri content://media --method scan_volume --arg external_primary >/dev/null; sleep 3
  tap "Choose from gallery"; sleep 4; tap "Photo taken"
  local i; for i in $(seq 20); do sleep 2; if has "Closest match" || has "Dangerous plant" || has "Possible hazard"; then return; fi; done
  fail "no result for $1"
}

adb install -r "$APK" >>"$LOG" 2>&1 || { fail "install"; exit 1; }
# Android explains full-screen mode once, on top of the first full-screen ad.
adb shell settings put secure immersive_mode_confirmations confirmed
keyboards_off
adb logcat -c
(adb logcat > "$OUT/logcat.txt" 2>/dev/null &)
for _ in $(seq 30); do adb shell dumpsys connectivity | grep -q "VALIDATED" && break; sleep 2; done
# Google's own apps update themselves right after the emulator starts and can starve everything else.
for _ in $(seq 40); do [ "$(adb shell cut -d. -f1 /proc/loadavg | tr -d '\r')" -lt 4 ] && break; sleep 5; done
say "load before launch: $(adb shell cat /proc/loadavg | tr -d '\r')"
adb shell pm revoke "$PKG" android.permission.CAMERA >/dev/null 2>&1 || true

say "== First launch, online"
adb shell am start -W -n "$PKG/.MainActivity" | tee -a "$LOG"
for _ in $(seq 20); do if has "to take"; then break; fi; sleep 3; done
tap_any "Don’t allow" "Don't allow"
if has "Welcome to Plant Recon"; then tap "Continue with Lite"; fi
sleep 5; shot 01_after_welcome
no_banner "the camera page"

say "== Eligible pages"
tap "Encyclopedia"; shot 02_encyclopedia_before
banner "the Encyclopedia" 40; shot 03_encyclopedia
tap "Journal"; banner "the Journal upgrade page"; expect "Plant Recon Premium" "the upgrade offer is still readable"; shot 04_journal
tap "Identify"; no_banner "the camera page"
tap "Settings"; banner "Settings"; shot 05_settings; tap "Back"
tap "Encyclopedia"; search "sugar%smaple"
banner "search"; shot 06_search
tap "Open profile: Sugar maple"; banner "plant details"; shot 07_plant_details
adb shell input keyevent KEYCODE_BACK; sleep 2

say "== Full-screen ad after every second identification"
tap "Identify"
SAFE=(); DANGER=""
while IFS=$'\t' read -r file _ danger; do if [ "$danger" = 1 ]; then DANGER="$file"; else SAFE+=("$file"); fi; done < "$PHOTOS/photos.tsv"
for n in 1 2 3 4; do
  identify "${SAFE[$(( (n - 1) % ${#SAFE[@]} ))]}"
  if [ "$n" = 1 ]; then banner "a scan result"; shot 08_result; fi
  if full_screen_ad; then fail "full-screen ad covered result $n"; fi
  sleep 8  # Reading time, in which the next ad can load.
  below "New scan"; sleep 4
  if [ $((n % 2)) = 0 ]; then
    if full_screen_ad; then pass "full-screen ad after identification $n"; else fail "no full-screen ad after identification $n: $(front)"; fi
    shot "09_full_screen_ad_$n"
    for _ in $(seq 8); do
      full_screen_ad || break
      sleep 2; if has "Got it"; then tap "Got it"; fi
      adb shell input keyevent KEYCODE_BACK; sleep 2
    done
  elif full_screen_ad; then fail "full-screen ad after identification $n"; else pass "no full-screen ad after identification $n"; fi
  expect "Choose from gallery" "back at the camera page after scan $n"
done

say "== Dangerous plant"
identify "$DANGER"; no_banner "a danger warning"; shot 10_danger
adb shell input keyevent KEYCODE_BACK; sleep 3
if full_screen_ad; then fail "full-screen ad after a danger warning"; else pass "no full-screen ad after a danger warning"; fi

say "== Going offline"
tap "Encyclopedia"; banner "the Encyclopedia again"
adb shell cmd connectivity airplane-mode enable; adb shell svc wifi disable; adb shell svc data disable; sleep 5
no_banner "the Encyclopedia after going offline"; shot 11_offline

adb logcat -d -b crash > "$OUT/crash_log.txt" 2>&1
if grep -q "$PKG" "$OUT/crash_log.txt"; then fail "crash buffer mentions $PKG"; else pass "no crashes in crash buffer"; fi
adb shell cmd connectivity airplane-mode disable >/dev/null 2>&1 || true
say "RESULT: $([ $FAIL = 0 ] && echo ALL PASS || echo FAILURES)"
exit $FAIL
