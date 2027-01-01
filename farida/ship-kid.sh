#!/bin/sh
# Jan 1, 2027: `phone` is THE ONE APK (the home's tablet and every phone): it goes into dist/farida.apk, and it is the only build that may go there. dist/farida-phone.*, layan.* and koky.* are left as they are (notes/devices/one-apk-built.md).
# farida/ship-kid.sh <phone|layan|koky> <versionCode> "<notes>": a young one's own build of the same Farida (-Playan / -Pkoky), into dist/<who>.apk + dist/<who>-version.json.
# Same number as the release (rule 11). `phone N` IS the tablet's build now: never build the plain one into dist/farida.apk beside it. Pack the page first (tools/farida_ui_pack.py).
# Needs ANDROID_HOME, CC_KEYSTORE and the keystore's password in the environment, as the tablet's build does.
set -e
cd "$(dirname "$0")/.."; W=$1; N=$2; case "$W" in phone) F=farida; P=com.claudecall.farida;; layan|koky) F=$W; P=com.claudecall.$W;; *) echo "phone, layan or koky"; exit 1;; esac; [ "$N" -gt 0 ]
[ ! -f "dist/$F-version.json" ] || [ "$(python3 -I -S -c "import json,sys;print(json.load(open(sys.argv[1]))['versionCode'])" "dist/$F-version.json")" -lt "$N" ] || { echo "her number is already $N or above"; exit 1; }
android/gradlew -q -p farida assembleRelease -PversionCode="$N" -P"$W"
A=farida/app/build/outputs/apk/release/app-release.apk
T=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
"$T/aapt2" dump badging "$A" | grep -q "^package: name='$P' versionCode='$N'" || { echo "not her build $N"; exit 1; }
sign() { "$T/apksigner" verify --print-certs "$1" 2>/dev/null | grep -m1 "SHA-256 digest"; }
[ -n "$(sign "$A")" ] && [ "$(sign "$A")" = "$(sign "dist/farida.apk")" ] || { echo "another signature: her phone would refuse it"; exit 1; }
[ "$(du -m "$A" | cut -f1)" -le 88 ] || { echo "$(du -m "$A" | cut -f1) MB: too near GitHub's 100 MB for one file, nothing was put in dist/ (what grew? unzip -lv)"; exit 1; }
M=$(mktemp -d); cp "$A" "$M/$F.apk"   # (nothing goes into dist/ till every file of this number is built and checked)
# a 32-bit TV's file of the same build (notes/devices/mega.md): only once it is needed (`TV32=1` the first time, then while it is there)
if [ "$W" = phone ] && { [ -n "$TV32" ] || [ -f dist/farida-32.apk ]; }; then
  android/gradlew -q -p farida assembleRelease -PversionCode="$N" -Pphone -Pabi=armeabi-v7a
  [ "$(sign "$A")" = "$(sign dist/farida.apk)" ] && cp "$A" "$M/farida-32.apk" || { echo "farida-32: another signature"; exit 1; }
fi
cp "$M/$F.apk" "dist/$F.apk"
python3 -I -S - "$F" "$N" "$3" <<'P'
import hashlib, json, os, sys
w = sys.argv[1]; kinds = {}
if w == "farida":   # the first number that can be a TV or the car too (Kind.java): the house and install.ps1 put it there only from this one
    try: kinds = {"kinds": json.load(open("dist/farida-version.json", encoding="utf-8")).get("kinds") or int(sys.argv[2])}
    except (OSError, ValueError): kinds = {"kinds": int(sys.argv[2])}
json.dump({"versionCode": int(sys.argv[2]), "sha256": hashlib.sha256(open(f"dist/{w}.apk", "rb").read()).hexdigest(), "size": os.path.getsize(f"dist/{w}.apk"), "notes": sys.argv[3], **kinds}, open(f"dist/{w}-version.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
P
echo "$W $N: $(du -m "dist/$F.apk" | cut -f1) MB"
if [ -f "$M/farida-32.apk" ]; then
  cp "$M/farida-32.apk" dist/farida-32.apk
  python3 -I -S -c "import hashlib,json,sys;b=open('dist/farida-32.apk','rb').read();json.dump({'versionCode':int(sys.argv[1]),'sha256':hashlib.sha256(b).hexdigest(),'size':len(b)},open('dist/farida-32-version.json','w'),indent=1)" "$N"
  echo "farida-32 $N: $(du -m dist/farida-32.apk | cut -f1) MB"
fi
rm -rf "$M"
