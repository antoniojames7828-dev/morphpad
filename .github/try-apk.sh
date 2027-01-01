#!/usr/bin/env bash
# Installs the APK on the running emulator, opens the controller test through
# the real buttons and fails if the app crashes or the 3D picture never starts.
set -euo pipefail
package=com.morphpad.gaminghub
mkdir -p shots
trap 'adb logcat -d > shots/logcat.txt || true' EXIT

adb install -r morphpad-debug.apk
adb logcat -c
adb shell am start -W -n "$package/.MainActivity"
sleep 15
adb exec-out screencap -p > shots/1-home.png

adb forward tcp:9222 "localabstract:webview_devtools_remote_$(adb shell pidof "$package" | tr -d '\r')"
node .github/try-apk.mjs
adb exec-out screencap -p > shots/3-after.png

adb shell pidof "$package" > /dev/null || { echo 'The app is no longer running'; exit 1; }
if adb logcat -d | grep -E "FATAL EXCEPTION|Uncaught (Type|Reference|Syntax)?Error"; then
  echo 'The app reported an error'; exit 1
fi
adb shell dumpsys window | grep -m1 -E 'mCurrentRotation|mRotation' || true
