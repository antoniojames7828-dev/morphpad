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
    echo '--- what was on top'
    adb shell dumpsys window | grep -E 'mCurrentFocus|mFocusedApp' || true
    echo '--- what the phone reported'
    grep -E 'Capacitor|chromium|AndroidRuntime|ANR in|GameScreen' shots/logcat.txt | tail -60 || true
  fi
}
trap finish EXIT

# No graphics chip here, so use a small screen. Real phones are far quicker.
adb shell wm size 720x1560
adb shell wm density 320
adb shell settings put secure show_ime_with_hard_keyboard 1
# Slow system apps must not put their own messages over ours.
adb shell settings put global hide_error_dialogs 1
# Android's own "Viewing full screen" message takes the buttons until it is tapped away.
adb shell settings put secure immersive_mode_confirmations confirmed
adb shell input keyevent KEYCODE_WAKEUP
adb shell wm dismiss-keyguard

adb install -r morphpad-debug.apk
adb logcat -c
adb shell am start -W -n "$package/.MainActivity"
sleep 15
# The phone's own launcher is too slow here and puts "not responding" over the app.
adb shell am force-stop com.google.android.apps.nexuslauncher
adb shell dumpsys window | grep mCurrentFocus

adb forward tcp:9222 "localabstract:webview_devtools_remote_$(adb shell pidof "$package" | tr -d '\r')"
node .github/try-apk.mjs
adb exec-out screencap -p > shots/11-after.png

adb shell pidof "$package" > /dev/null || { echo 'The app is no longer running'; exit 1; }
if adb logcat -d | grep -E "FATAL EXCEPTION|Uncaught (Type|Reference|Syntax)?Error"; then
  echo 'The app reported an error'; exit 1
fi
adb shell dumpsys window | grep -m1 -E 'mCurrentRotation|mRotation' || true
