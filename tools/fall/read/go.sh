#!/bin/sh
# what the box's assistant place can read for her, with no accessibility service: a little app of its own, never hers
set -e; cd "$(dirname "$0")"; T=$(ls -d $ANDROID_HOME/build-tools/* | sort -V | tail -1); J=$(ls -d $ANDROID_HOME/platforms/android-3[4-6]* | sort -V | head -1)/android.jar; O=$(mktemp -d); mkdir $O/c
$T/aapt2 compile --dir res -o $O/r.zip; $T/aapt2 link -I $J --manifest AndroidManifest.xml -o $O/a.apk $O/r.zip; javac -nowarn -source 8 -target 8 -classpath $J -d $O/c src/r/*.java 2>&1 | grep -v warning || true
$T/d8 --lib $J --min-api 29 --output $O $(find $O/c -name '*.class'); (cd $O && zip -q a.apk classes.dex); keytool -genkeypair -keystore $O/k.jks -alias k -storepass aaaaaa -keypass aaaaaa -keyalg RSA -validity 9 -dname CN=t 2>/dev/null; $T/zipalign 4 $O/a.apk $O/b.apk; $T/apksigner sign --ks $O/k.jks --ks-pass pass:aaaaaa $O/b.apk
adb install -r $O/b.apk; echo "the assistant before: $(adb shell cmd role get-role-holders android.app.role.ASSISTANT)"; adb shell cmd role add-role-holder android.app.role.ASSISTANT r.read; adb shell settings put secure assist_structure_enabled 1; sleep 4; echo "now: $(adb shell cmd role get-role-holders android.app.role.ASSISTANT) / $(adb shell settings get secure voice_interaction_service)"
adb shell pm grant r.read android.permission.WRITE_SECURE_SETTINGS; OLD=$(adb shell settings get secure default_input_method); echo "keyboard before: $OLD"; for i in 1 2 3 4 5 6 7 8; do adb shell ime enable r.read/r.Ime && break; sleep 4; done
adb root >/dev/null; sleep 3; adb wait-for-device; adb shell "echo 'chrome --disable-fre --no-default-browser-check --no-first-run' > /data/local/tmp/chrome-command-line; am set-debug-app --persistent com.android.chrome"
F() { adb shell dumpsys window | grep mCurrentFocus | tail -1 | sed 's/.*u0 //'; }
one() { echo "--- $1"; adb shell "$2" >/dev/null 2>&1; sleep 9; adb logcat -c; shift 2; echo "in front: $(F)"; for x in "$@"; do case "$x" in k*) adb shell am broadcast -a r.KEY --ei k ${x#k} >/dev/null; sleep 2;; *) adb shell "am broadcast -a r.TAP --es w '$x'" >/dev/null; for i in 1 2 3 4 5 6 7 8 9 10; do sleep 2; adb logcat -d -s READ:I | grep -qE "PRESSED|NOT FOUND|no way in" && break; done; sleep 3;; esac; adb logcat -d -s READ:I | sed 's/^.*READ *: //' | grep -v "^---" | tail -8 | cut -c1-260; adb logcat -c; echo "  after $x: $(F)"; done; adb shell am broadcast -a r.GO >/dev/null; sleep 2; adb logcat -d -s READ:I | sed 's/^.*READ *: //' | grep got | cut -c1-420; }
K() { echo "  keyboard now: $(adb shell settings get secure default_input_method)"; }
adb shell "input keyevent 224; wm dismiss-keyguard"
one "settings: words, back, scroll" "am start -a android.settings.SETTINGS" "Display" k4 "Apps" k4 k93 k93; K
one "a page in the browser" "am start -a android.intent.action.VIEW -d http://10.0.2.2:8099/" "More" k4; K
one "maps" "am start -a android.intent.action.VIEW -d 'geo:30.05,31.23?q=cafe'" "Skip"; adb shell dumpsys activity activities | grep -E "topResumed|ResumedActivity" | head -3
one "maps again" "am start -a android.intent.action.VIEW -d 'geo:30.05,31.23?q=cafe'" "Directions" k4
one "the home screen" "input keyevent 3" "Messages" k4 "Chrome"; K
echo "--- after a restart"; adb reboot; sleep 15; adb wait-for-device shell 'while [ "$(getprop sys.boot_completed)" != 1 ]; do sleep 2; done'; sleep 20; adb shell "input keyevent 224; wm dismiss-keyguard"; one "settings" "am start -a android.settings.SETTINGS" "Battery" k4; K
