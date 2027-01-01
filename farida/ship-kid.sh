#!/bin/sh
# Jan 1, 2027: `phone` is THE ONE APK (the home's tablet, the car and every phone; «هوا ملف واحد»), with the TV's file of the same build beside it: it goes into dist/farida.apk, and it is the only build that may go there. dist/farida-phone.*, layan.* and koky.* are left as they are (notes/devices/one-apk-built.md).
# farida/ship-kid.sh <phone|layan|koky> <versionCode> "<notes>": a young one's own build of the same Farida (-Playan / -Pkoky), into dist/<who>.apk + dist/<who>-version.json.
# Same number as the release (rule 11). `phone N` IS the tablet's build now: never build the plain one into dist/farida.apk beside it. Pack the page first (tools/farida_ui_pack.py).
# Needs ANDROID_HOME, CC_KEYSTORE and the keystore's password in the environment, as the tablet's build does.
set -e
cd "$(dirname "$0")/.."; W=$1; N=$2; case "$W" in phone) F=farida; P=com.claudecall.farida;; layan|koky) F=$W; P=com.claudecall.$W;; *) echo "phone, layan or koky"; exit 1;; esac; [ "$N" -gt 0 ]
[ ! -f "dist/$F-version.json" ] || [ "$(python3 -I -S -c "import json,sys;print(json.load(open(sys.argv[1]))['versionCode'])" "dist/$F-version.json")" -lt "$N" ] || [ -n "$OUT" ] || { echo "her number is already $N or above"; exit 1; }
# Jan 2, 2027: dist/farida.apk is what the home's TABLET takes by itself. From 183 this file holds no AutoTap, and nobody has seen that tablet (Huawei, Android 10) take the number AFTER such a file with no hand
# on it: it did on an emulator, as the device's owner. So `phone N` into dist/ waits for his word about the tablet (notes/devices/mega.md «التابلت مستني»); building into OUT is free.
[ "$W" != phone ] || [ -n "$OUT" ] || [ "$TABLET_OK" = 1 ] || { echo "phone: the tablet would take this file by itself, and that waits for his word (notes/devices/mega.md): OUT=<folder> builds it without publishing, TABLET_OK=1 publishes it"; exit 1; }
# OUT=<folder>: the files of this number are built, checked and left in that folder alone: nothing of dist/ is touched (Jan 1, 2027: he tries a file by hand before it is published)
A=farida/app/build/outputs/apk/release/app-release.apk
T=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
sign() { "$T/apksigner" verify --print-certs "$1" 2>/dev/null | grep -m1 "SHA-256 digest"; }
M=$(mktemp -d)   # (nothing goes into dist/ till every file of this number is built and checked)
build() {   # <name> [more -P…]
  n=$1; shift; android/gradlew -q -p farida assembleRelease -PversionCode="$N" -P"$W" "$@"
  "$T/aapt2" dump badging "$A" | grep -q "^package: name='$P' versionCode='$N'" || { echo "$n: not her build $N"; exit 1; }
  [ -n "$(sign "$A")" ] && [ "$(sign "$A")" = "$(sign "dist/farida.apk")" ] || { echo "$n: another signature: her phone would refuse it"; exit 1; }
  [ "$(du -m "$A" | cut -f1)" -le 88 ] || { echo "$n: $(du -m "$A" | cut -f1) MB: too near GitHub's 100 MB for one file, nothing was put in dist/ (what grew? unzip -lv)"; exit 1; }
  # Google's Play Protect refuses an app from a browser that holds one of these, open or shut (22:40, Jan 1, 2027, on a family phone)
  if "$T/aapt2" dump xmltree --file AndroidManifest.xml "$A" | grep -qE "AccessibilityService|ACCESSIBILITY_SERVICE|NotificationListener|NOTIFICATION_LISTENER|_SMS"; then echo "$n: a phone would refuse it"; exit 1; fi
  cp "$A" "$M/$n.apk"
}
build "$F"
if [ "$W" = phone ]; then
  [ "$TV32" = 0 ] || build farida-32 -Pabi=armeabi-v7a   # a 32-bit TV's file of the same build (notes/devices/mega.md): his TV is one; `TV32=0` leaves it out
fi
if [ -n "$OUT" ]; then mkdir -p "$OUT"; cp "$M"/*.apk "$OUT/"; (cd "$OUT" && sha256sum ./*.apk); exit 0; fi
for x in "$M"/*.apk; do cp "$x" dist/; done
python3 -I -S - "$F" "$N" "$3" <<'P'
import hashlib, json, os, sys
w = sys.argv[1]; kinds = {}
if w == "farida":   # the first number that can be a TV or the car too (Kind.java): the house and install.ps1 put it there only from this one.
    try: kinds = {"kinds": json.load(open("dist/farida-version.json", encoding="utf-8")).get("kinds") or int(sys.argv[2])}
    except (OSError, ValueError): kinds = {"kinds": int(sys.argv[2])}
def put(n, more): b = open(f"dist/{n}.apk", "rb").read(); json.dump({"versionCode": int(sys.argv[2]), "sha256": hashlib.sha256(b).hexdigest(), "size": len(b), **more}, open(f"dist/{n}-version.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
put(w, {"notes": sys.argv[3], **kinds})
if w == "farida" and os.environ.get("TV32") != "0": put("farida-32", {})
P
for x in "$M"/*.apk; do echo "$(basename "$x") $N: $(du -m "$x" | cut -f1) MB"; done
