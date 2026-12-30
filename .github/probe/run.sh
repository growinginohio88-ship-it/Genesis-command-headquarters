#!/bin/bash
A=com.honorofempires.game; sleep 60
adb uninstall $A >/dev/null 2>&1
for r in 1 2 3; do for v in blank old new nojs jsonly nohero; do
 adb install -r v_$v.apk >/dev/null; adb shell pm clear $A >/dev/null; sleep 4; adb logcat -c
 if [ $r = 3 ] && { [ $v = new ] || [ $v = blank ]; }; then adb shell "perfetto -o /data/misc/perfetto-traces/$v.pftrace -t 14s -b 64mb sched freq gfx view webview am dalvik" >/dev/null 2>&1 & sleep 1; fi
 adb shell monkey -p $A -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1; sleep 13
 adb logcat -d -v threadtime > log_${v}_$r.txt; [ $r = 1 ] && adb exec-out screencap -p > shot_$v.png
 adb shell am force-stop $A
done; done
sleep 3; adb root; sleep 3; for v in new blank; do adb pull /data/misc/perfetto-traces/$v.pftrace . ; done; exit 0
