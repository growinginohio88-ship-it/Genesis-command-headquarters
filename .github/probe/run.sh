#!/bin/bash
A=com.honorofempires.game; v=$1; sleep 45
adb install -r v_$v.apk >/dev/null; adb logcat -c
adb shell "perfetto -o /data/misc/perfetto-traces/t.pftrace -t 18s -b 64mb sched freq gfx view webview am dalvik" >/dev/null 2>&1 &
sleep 1; adb shell monkey -p $A -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1; sleep 21
adb logcat -d -v threadtime > log_$v.txt; adb exec-out screencap -p > shot_$v.png
adb root; sleep 3; adb pull /data/misc/perfetto-traces/t.pftrace $v.pftrace; exit 0
