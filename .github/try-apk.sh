#!/usr/bin/env bash
# Installs the APK on the running emulator, opens the controller test through
# the real buttons and fails if the app crashes or the 3D picture never starts.
set -euo pipefail
package=com.morphpad.gaminghub
mkdir -p shots
finish() {
  code=$?
  adb logcat -d > shots/logcat.txt || true
  if [ "$code" -ne 0 ]; then
    adb exec-out screencap -p > shots/failed.png || true
    echo '--- what the phone reported'
    grep -E 'Capacitor|chromium|AndroidRuntime|ANR in|GameScreen' shots/logcat.txt | tail -60 || true
  fi
}
trap finish EXIT

# No graphics chip here, so use a small screen. Real phones are far quicker.
adb shell wm size 720x1560
adb shell wm density 320
adb shell settings put secure show_ime_with_hard_keyboard 1

adb install -r morphpad-debug.apk
adb logcat -c
adb shell am start -W -n "$package/.MainActivity"
sleep 15

adb forward tcp:9222 "localabstract:webview_devtools_remote_$(adb shell pidof "$package" | tr -d '\r')"
node .github/try-apk.mjs
adb exec-out screencap -p > shots/5-after.png

adb shell pidof "$package" > /dev/null || { echo 'The app is no longer running'; exit 1; }
if adb logcat -d | grep -E "FATAL EXCEPTION|Uncaught (Type|Reference|Syntax)?Error"; then
  echo 'The app reported an error'; exit 1
fi
adb shell dumpsys window | grep -m1 -E 'mCurrentRotation|mRotation' || true
