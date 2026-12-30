#!/bin/sh
# farida/ship-layan.sh <versionCode> "<notes>": the tablet's «فريدة» on a young one's own phone (-Playan, he asked Dec 30), into dist/layan.apk + dist/layan-version.json: over the app that is on it
# (com.claudecall.layan, the same signature), which takes it by itself from these two files. The same number as the release's (his rule 11). Needs ANDROID_HOME, CC_KEYSTORE and its password.
set -e
cd "$(dirname "$0")/.."; N=$1; [ "$N" -gt 0 ]
android/gradlew -q -p farida assembleRelease -PversionCode="$N" -Playan
A=farida/app/build/outputs/apk/release/app-release.apk
T=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
"$T/aapt2" dump badging "$A" | grep -q "^package: name='com.claudecall.layan' versionCode='$N'" || { echo "not her phone's build $N"; exit 1; }
"$T/aapt2" dump permissions "$A" | grep -Eq "CAMERA|CONTACTS|CALL_PHONE|SEND_SMS" && { echo "a permission he never gave for her phone"; exit 1; }
sign() { "$T/apksigner" verify --print-certs "$1" 2>/dev/null | grep -m1 "SHA-256 digest"; }
[ -n "$(sign "$A")" ] && [ "$(sign "$A")" = "$(sign dist/layan.apk)" ] || { echo "another signature: her phone would refuse it"; exit 1; }
cp "$A" dist/layan.apk
python3 -I -S - "$N" "$2" <<'P'
import hashlib, json, sys
json.dump({"versionCode": int(sys.argv[1]), "sha256": hashlib.sha256(open("dist/layan.apk", "rb").read()).hexdigest(), "notes": sys.argv[2]}, open("dist/layan-version.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
P
echo "layan $N: $(du -m dist/layan.apk | cut -f1) MB"
