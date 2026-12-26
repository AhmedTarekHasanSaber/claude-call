#!/bin/sh
# farida/ship-car.sh <versionCode> "<notes>": «فريدة كار», the car's own build of the same Farida (-Pcar), into dist/farida-car.apk + dist/farida-car-version.json.
# Run it after every tablet build, with the same number, before the «shipped» commit: his car's box updates itself from these two files only (Updater.java).
# Needs ANDROID_HOME, CC_KEYSTORE and the keystore's password in the environment, as the tablet's build does.
set -e
cd "$(dirname "$0")/.."; N=$1; [ "$N" -gt 0 ]
android/gradlew -q -p farida assembleRelease -PversionCode="$N" -Pcar
A=farida/app/build/outputs/apk/release/app-release.apk
T=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
"$T/aapt2" dump badging "$A" | grep -q "^package: name='com.claudecall.faridacar' versionCode='$N'" || { echo "not the car's build $N"; exit 1; }
sign() { "$T/apksigner" verify --print-certs "$1" 2>/dev/null | grep -m1 "SHA-256 digest"; }
[ -n "$(sign "$A")" ] && [ "$(sign "$A")" = "$(sign dist/farida-car.apk)" ] || { echo "another signature: the box would refuse it"; exit 1; }
cp "$A" dist/farida-car.apk
python3 -I -S - "$N" "$2" <<'P'
import hashlib, json, sys
json.dump({"versionCode": int(sys.argv[1]), "sha256": hashlib.sha256(open("dist/farida-car.apk", "rb").read()).hexdigest(), "notes": sys.argv[2]}, open("dist/farida-car-version.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
P
echo "car $N: $(du -m dist/farida-car.apk | cut -f1) MB"
