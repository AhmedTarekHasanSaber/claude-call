"""A person's Xiaomi phone on the NAS's USB cable, once (he said Dec 31 «ممكن نبدأ نجرب في موبايل [بنته] بكابل؟ هو شاومي»): Xiaomi's Android refuses updates that come without its
question, so the one Farida's own helper (AutoTap: only her own waiting update, only the install button) is turned on from here, and the newest build is put on over the cable.
Only when asked (`house farida phone usb`), never by itself; only a Xiaomi / Redmi / POCO that has the one Farida already; exactly one such phone; nothing of the phone's own is
read, no port is left open on it, and its permissions stay as its person chose them. What is said here: marks and numbers only."""
import re, subprocess, threading, time

PKG = "com.claudecall.farida"   # (Jan 1: the one APK keeps the tablet's name)
TAP = PKG + "/com.claudecall.farida.AutoTap"
HOST = "/volume1/docker/claude-home/data"
_st = {"busy": False, "at": 0, "out": ""}
_lock = threading.Lock()

SWITCHES = "on the phone, Developer options: «USB debugging (Security settings)» and «Install via USB» must both be on"

RUN = r"""export PATH=$PATH:/usr/local/bin:/var/packages/ContainerManager/target/usr/bin:/var/packages/Docker/target/usr/bin
IMG=$(docker inspect -f '{{.Config.Image}}' claude-home 2>/dev/null); [ -n "$IMG" ] || { echo "usb: no image"; exit 2; }
D=%s; APK=; [ -f $D/farida.apk ] && APK="-v $D/farida.apk:/f.apk:ro"
docker run -i --rm --privileged --net=none -v /dev/bus/usb:/dev/bus/usb -v $D/android:/root/.android $APK --entrypoint= "$IMG" sh -c 'cat >/tmp/s && sh /tmp/s </dev/null' 2>&1""" % HOST

SCRIPT = r"""P=__PKG__; T='__TAP__'
B="adb -P 5043"; $B start-server >/dev/null 2>&1; trap '$B kill-server >/dev/null 2>&1' EXIT
S=; n=0; said=
while [ $n -lt 60 ]; do
  n=$((n+1)); L=; c=0
  for x in $($B devices | awk '$2=="device"{print $1}'); do
    case "$($B -s $x shell getprop ro.product.manufacturer | tr -d '\r')" in [Xx]iaomi*|[Rr]edmi*|[Pp][Oo][Cc][Oo]*) L=$x; c=$((c+1));; esac
  done
  [ $c -gt 1 ] && { echo "usb: more than one"; exit 4; }
  [ $c = 1 ] && { S=$L; break; }
  [ -z "$said" ] && $B devices | grep -q unauthorized && { said=1; echo "usb: asks"; }
  sleep 3
done
[ -n "$S" ] || { echo "usb: none; it saw: $($B devices | awk 'NR>1&&NF>1{print $2}' | sort | uniq -c | tr '\n' ' '); $(for f in /sys/bus/usb/devices/*/idVendor; do cat "$f" 2>/dev/null; done | grep -v 1d6b | sort -u | tr '\n' ' ' | sed 's/^/makers on the cable: /')"; exit 3; }   # (2717 = Xiaomi is there, but its USB debugging is off or it only charges)
A="$B -s $S"; sh_() { $A shell "$@" 2>&1 | tr -d '\r'; }
v() { sh_ "dumpsys package $P | grep -m1 versionCode=" | sed -n 's/.*versionCode=\([0-9]*\).*/\1/p' | head -1; }
echo "usb: sdk=$(sh_ getprop ro.build.version.sdk)"
V=$(v); [ -n "$V" ] || { echo "usb: no farida on it"; exit 5; }
echo "usb: on=$V"
if [ -f /f.apk ] && [ "__WANT__" -gt "$V" ]; then echo "usb: install=$(timeout 280 $A install -r /f.apk 2>&1 | sed '/^Performing/d' | grep -m1 -oE 'Success|INSTALL_[A-Z_]+.*|.*rror.*' | cut -c1-120)"; echo "usb: after=$(v)"; fi
w() { o=$(sh_ "$@"); r=$(printf '%s\n' "$o" | grep -m1 -E 'Exception:|Error:|denied|Failure' || printf '%s\n' "$o" | tail -1); echo "${r:-ok}" | cut -c1-110; }
echo "usb: helper=$(w cmd appops set $P ACCESS_RESTRICTED_SETTINGS allow)"
echo "usb: source=$(w cmd appops set $P REQUEST_INSTALL_PACKAGES allow)"
echo "usb: doze=$(w dumpsys deviceidle whitelist +$P)"
echo "usb: background=$(w cmd appops set $P RUN_ANY_IN_BACKGROUND allow)"
echo "usb: autostart=$(w cmd appops set $P 10008 allow)"
echo "usb: secure=$(w pm grant $P android.permission.WRITE_SECURE_SETTINGS)"
C=$(sh_ settings get secure enabled_accessibility_services); G='null'
I=$(sh_ "dumpsys package $P"); if printf '%s' "$I" | grep -q versionCode= && ! printf '%s' "$I" | grep -q AutoTap; then echo "usb: tap=none in this build (from 182): Android asks, one tap for each update, when she is opened"
elif [ "$(printf '%s\n' "$C" | wc -l)" != 1 ] || ! printf '%s\n' "$C" | grep -qxE 'null|([A-Za-z0-9_.$]+/[A-Za-z0-9_.$]+:?)*'; then echo "usb: tap=no: the list wasn't read"
else
  case ":$C:" in *":$T:"*) ;; *) [ "$C" = null ] && C=; C="${C%:}"; sh_ "settings put secure enabled_accessibility_services '${C:+$C:}$T'" | cut -c1-90;; esac
  sh_ settings put secure accessibility_enabled 1 | cut -c1-90
  case ":$(sh_ settings get secure enabled_accessibility_services):" in *":$T:"*) echo "usb: tap=on";; *) echo "usb: tap=no: the phone didn't keep it";; esac
fi
sh_ am start -n $P/com.claudecall.farida.MainActivity >/dev/null; sleep 6
echo "usb: bound=$(sh_ dumpsys accessibility | grep -c 'Bound services.*farida\|label=فريدة: تحديثاتها')"
echo "usb: done"
"""

def script(want): return SCRIPT.replace("__PKG__", PKG).replace("__TAP__", TAP).replace("__WANT__", str(int(want)))

def _clean(out):
    """only our own lines, no address or serial in them"""
    l = [x[5:] for x in out.splitlines() if x.startswith("usb: ")]
    s = "; ".join(re.sub(r"\b\d{1,3}(?:\.\d{1,3}){3}\b", "<ip>", x)[:140] for x in l) or "no answer from the NAS's USB"
    return s + ("; " + SWITCHES if re.search("SecurityException|USER_RESTRICTED", s) else "")

def run(want, diag, ssh=None):
    try:
        ssh = ssh or (lambda s: subprocess.run(["ssh", "-o", "BatchMode=yes", "nas", RUN], input=s, capture_output=True, text=True, errors="replace", timeout=600))
        p = ssh(script(want)); _st["out"] = _clean((p.stdout or "") + "\n" + (p.stderr or ""))
    except Exception as e: _st["out"] = "stopped: " + type(e).__name__
    finally: _st.update(busy=False, at=time.time())
    diag("farida phone on the cable: " + _st["out"]); return _st["out"]

def cmd(what, want, diag, thread=threading.Thread):
    if what != "usb":
        return "looking now" if _st["busy"] else (f"{int(time.time() - _st['at'])} s ago: {_st['out']}" if _st["at"] else "never done: `house farida phone usb` with the phone on the NAS's cable")
    with _lock:
        if _st["busy"]: return "already looking"
        _st["busy"] = True
    thread(target=run, args=(want, diag), daemon=True).start()
    return f"looks for the phone on the cable for 3 minutes, build {want}; then `house farida phone`. " + SWITCHES
