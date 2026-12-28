# Shared helpers for the emulator tests. Source it after setting OUT, PKG and HERE.
mkdir -p "$OUT"
LOG="$OUT/smoke_log.txt"; : > "$LOG"
FAIL=0
say() { echo "$*" | tee -a "$LOG"; }
pass() { say "PASS $*"; }
fail() { say "FAIL $*"; FAIL=1; }
shot() { adb exec-out screencap -p > "$OUT/$1.png"; }
snapshot() { rm -f "$OUT/ui.xml"; adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 && adb pull /sdcard/ui.xml "$OUT/ui.xml" >/dev/null 2>&1; }
# On a busy test machine Android's own launcher can freeze and cover the screen with a "not responding" box.
# Close that box for other apps. The same box for Plant Recon is a failure.
dump() {
  snapshot || return 1
  if python3 -I "$HERE/ui.py" has "$OUT/ui.xml" "Plant Recon isn't responding"; then
    fail "Plant Recon stopped responding"
    # Let it carry on, so one freeze does not hide every later check.
    adb shell input tap $(python3 -I "$HERE/ui.py" find "$OUT/ui.xml" "Wait"); sleep 3; return 1
  fi
  if python3 -I "$HERE/ui.py" has "$OUT/ui.xml" "isn't responding"; then
    say "NOTE closed a 'not responding' box from another app"
    adb shell input tap $(python3 -I "$HERE/ui.py" find "$OUT/ui.xml" "Close app"); sleep 3; snapshot
  fi
}
# A dead emulator is not an app failure, and every later adb call would hang until the job times out.
device() { [ "$(timeout 20 adb get-state 2>/dev/null | tr -d '\r')" = device ] || { say "RESULT: EMULATOR LOST"; exit 1; }; }
has() { device; dump && python3 -I "$HERE/ui.py" has "$OUT/ui.xml" "$1"; }
tap() { device; dump || { fail "UI dump failed"; return 1; }; local xy; xy=$(python3 -I "$HERE/ui.py" find "$OUT/ui.xml" "$1") || { fail "tap: '$1' not found"; return 1; }; adb shell input tap $xy; sleep 2; }
alive() { adb shell pidof "$PKG" >/dev/null; }
expect() { if has "$1"; then pass "$2"; else fail "$2 (missing '$1')"; python3 -I "$HERE/ui.py" list "$OUT/ui.xml" | cut -c1-400; fi; }

tap_any() { local l; for l in "$@"; do if has "$l"; then tap "$l"; return; fi; done; fail "none of these found: $*"; }
# Like expect, but scrolls down to look for it.
expect_below() { local i; for i in $(seq 12); do if has "$1"; then pass "$2"; return; fi; adb shell input swipe 540 1600 540 900 300; sleep 1; done; fail "$2 (missing '$1')"; }
# A new search from the top of the Encyclopedia, through the visible field.
search() {
  local i; for i in 1 2 3 4 5 6 7 8; do if has "Clear search" || has "Search plants"; then break; fi; adb shell input swipe 540 900 540 1900 200; sleep 1; done
  if has "Clear search"; then tap "Clear search"; fi
  tap "Search plants" || return
  adb shell input text "$1"; sleep 1
  # A slow emulated phone can lose injected key presses. Type the words again, up to three times, and say so in the log.
  local try; for try in 1 2 3; do
    if has "${1//%s/ }"; then break; fi
    say "NOTE typed '${1//%s/ }' but the screen shows: $(python3 -I "$HERE/ui.py" list "$OUT/ui.xml" | cut -c1-200)"
    tap "Clear search"; tap "Search plants"; adb shell input text "$1"; sleep 2
  done
  adb shell input keyevent KEYCODE_ENTER; sleep 3
}

# Typing uses key events. The on-screen keyboard is not under test, and drawing it in software takes the emulator down.
# "ime disable" is not enough: Android turns its default keyboard back on. So switch off the keyboard apps themselves.
keyboards_off() {
  for _ in $(seq 10); do KEYBOARDS=$(adb shell ime list -a -s | tr -d '\r' | cut -d/ -f1 | sort -u); [ -n "$KEYBOARDS" ] && break; sleep 2; done
  for k in $KEYBOARDS; do adb shell pm disable-user --user 0 "$k" >>"$LOG" 2>&1; done
  sleep 2; say "on-screen keyboards still on: $(adb shell ime list -s | tr -d '\r' | tr '\n' ' ')"
}
