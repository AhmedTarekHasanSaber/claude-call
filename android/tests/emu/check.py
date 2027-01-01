"""His phone app and Heba's on an emulator, the build before and the build after: how Android takes the app's own update (asks, or not), the ring over
the lock screen, the listener after a kill / an update / a restart, the place's service, «رجوع», the house's Wi-Fi door, the screens as pictures.
Run: check.py <folder of apks> <out folder> <phone|board|girls>   (an emulator is on; house.py stands for the house). Ends with the lines of RESULT."""
import json, os, re, shutil, subprocess, sys, time, hashlib
APKS, OUT, WHAT = sys.argv[1], sys.argv[2], sys.argv[3]
REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..")); H = os.path.join(OUT, "house"); os.makedirs(os.path.join(H, "dist"), exist_ok=True)
R, T0 = [], time.time()
def say(k, v): R.append((k, str(v))); print(f"[{time.time()-T0:5.0f}s] {k}: {v}", flush=True)
def adb(*a, t=90):
    try: p = subprocess.run(["adb", *a], capture_output=True, timeout=t); return (p.stdout + p.stderr).decode("utf-8", "replace")
    except subprocess.TimeoutExpired: return "TIMEOUT"
def sh(c, t=90): return adb("shell", c, t=t)
def shot(n): open(os.path.join(OUT, n + ".png"), "wb").write(subprocess.run(["adb", "exec-out", "screencap", "-p"], capture_output=True, timeout=60).stdout)
def pics():
    for n in sorted(x for x in os.listdir(OUT) if x.endswith(".png")):
        try:
            subprocess.run(["convert", os.path.join(OUT, n), "-resize", "300x", "-quality", "55", os.path.join(OUT, n[:-4] + ".jpg")], check=True, timeout=30)
            import base64; print("PIC " + n[:-4] + " " + base64.b64encode(open(os.path.join(OUT, n[:-4] + ".jpg"), "rb").read()).decode())
        except Exception as e: print("PIC " + n + " " + str(e)[:80])
def until(f, s, step=1.0):
    e = time.time() + s
    while time.time() < e:
        v = f()
        if v: return v
        time.sleep(step)
    return f()
def ver(p): m = re.search(r"versionCode=(\d+)", sh(f"dumpsys package {p}")); return int(m[1]) if m else 0
def top(): m = re.search(r"(?:topResumedActivity|mResumedActivity|ResumedActivity)[=:].*? (\S+/\S+)", sh("dumpsys activity activities")); return m[1] if m else ""
def pid(p): return sh(f"pidof {p}").strip().split(" ")[0]
def svc(p, s):
    o = sh(f"dumpsys activity services {p}"); i = o.find(s)
    if i < 0: return "not running"
    b = o[i:i + 6000].split("* ServiceRecord", 1)[0]; m = re.search(r"isForeground=(\w+)", b); k = re.search(r"types=(\S+)", b)
    return f"foreground={m[1] if m else '?'} types={k[1] if k else '?'}"
def prefs(p, name, kv):
    sh(f"am force-stop {p}"); uid = sh(f"stat -c %u /data/data/{p}").strip()
    x = "<?xml version='1.0' encoding='utf-8' standalone='yes' ?>\n<map>\n" + "".join(
        f'<boolean name="{k}" value="{str(v).lower()}" />\n' if isinstance(v, bool) else f'<long name="{k}" value="{v}" />\n' if isinstance(v, int) else f'<string name="{k}">{v}</string>\n' for k, v in kv.items()) + "</map>\n"
    f = os.path.join(OUT, "p.xml"); open(f, "w").write(x); adb("push", f, "/data/local/tmp/p.xml"); d = f"/data/data/{p}/shared_prefs"
    sh(f"mkdir -p {d}; cp /data/local/tmp/p.xml {d}/{name}.xml; chown -R {uid}:{uid} {d}; chmod 771 {d}; chmod 660 {d}/{name}.xml; restorecon -R {d}")
def pref(p, name, k): m = re.search(rf'name="{k}"(?: value="([^"]*)"|>([^<]*)<)', sh(f"cat /data/data/{p}/shared_prefs/{name}.xml")); return (m[1] or m[2]) if m else ""
def install(p, apk):
    a = adb("install", "-r", "-g", "--abi", "arm64-v8a", os.path.join(APKS, apk), t=300)
    if "Success" not in a: a = adb("install", "-r", "-g", os.path.join(APKS, apk), t=300)
    adb("push", os.path.join(APKS, apk), "/data/local/tmp/a.apk", t=200)
    b = sh(f"pm install -r -g -i {p} /data/local/tmp/a.apk", t=300)   # (its own installer of record, as on his phone: «installed by self»)
    who = re.search(rf"package:{re.escape(p)}\s+installer=(\S+)", sh("pm list packages -i")); say("installed " + apk, f"{a.strip()[-80:]!r} / {b.strip()[-80:]!r} installer={who[1] if who else '?'}")
def serve(name, apk, js):
    shutil.copy(os.path.join(APKS, apk), os.path.join(H, "dist", name)); b = open(os.path.join(H, "dist", name), "rb").read()
    json.dump({"versionCode": int(re.search(r"(\d+)\.apk", apk)[1]), "sha256": hashlib.sha256(b).hexdigest()}, open(os.path.join(H, "dist", js), "w"))
def q(*items): json.dump([{"t": time.time(), "m": m} for m in items], open(os.path.join(H, "q.json"), "w"))
def hits(): 
    try: return open(os.path.join(H, "hits.log")).read().splitlines()
    except Exception: return []
def asks():   # Android's own «update this app?» on the screen
    t = top(); return t if "nstaller" in t else ""
def texts(): sh("uiautomator dump /sdcard/u.xml", t=40); return [x for x in re.findall(r'text="([^"]+)"', sh("cat /sdcard/u.xml"))][:60]
def tap(what, last=False):   # a tap on the thing with this text, or of this class
    sh("uiautomator dump /sdcard/u.xml", t=40); n = re.findall(rf'<node [^>]*(?:text|content-desc|class)="{what}"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', sh("cat /sdcard/u.xml"))
    n = [tuple(map(int, x)) for x in n if x[0] != x[2]]
    if not n: return ""
    x = n[-1 if last else 0]; sh(f"input tap {(x[0] + x[2]) // 2} {(x[1] + x[3]) // 2}"); time.sleep(3); return f"{x}"
def kb(tag):   # the keyboard up over a field: is the field still seen?
    f = tap("android.widget.EditText", True)
    if not f: print("   on the screen:", texts()[:25])
    for k in range(25, 90, 4):   # (the page's fields aren't always told to uiautomator: looked for by touch)
        if f or "mInputShown=true" in sh("dumpsys input_method"): break
        m = re.search(r"(\d+)x(\d+)", sh("wm size")); sh(f"input tap {int(m[1]) // 2} {int(m[2]) * k // 100}"); time.sleep(1.2); up = "mInputShown=true" in sh("dumpsys input_method"); time.sleep(1); shot(tag); sh("uiautomator dump /sdcard/u.xml", t=40)
    e = re.findall(r'class="android.widget.EditText"[^>]*focused="true"[^>]*bounds="([^"]+)"', sh("cat /sdcard/u.xml")); im = re.search(r"InsetsSource[^\n]*type=ime[^\n]*frame=(\[[^ ]+\])", sh("dumpsys window InputMethod; dumpsys window insets; dumpsys window"))
    say(tag, f"field {f or 'none found'} keyboard={'up' if up else 'no'} field now {e[:1]} keyboard's place {im[1] if im else '?'}"); sh("input keyevent 4"); time.sleep(1)
def unlock(): sh("input keyevent 224; wm dismiss-keyguard; input keyevent 82"); time.sleep(1)
def crashes(p): return len(re.findall(rf"FATAL EXCEPTION[\s\S]{{0,200}}?Process: {re.escape(p)}", adb("logcat", "-d", "-b", "crash")))

adb("wait-for-device"); adb("root"); time.sleep(3); adb("wait-for-device")
say("android", f"api {sh('getprop ro.build.version.sdk').strip()} ({sh('getprop ro.build.version.sdk_full').strip()}) {sh('getprop ro.build.fingerprint').strip()}")
sh("settings put global package_verifier_user_consent -1; locksettings set-disabled false; svc wifi enable; settings put system screen_off_timeout 600000; settings put global window_animation_scale 0"); unlock()
say("Android's floor for a silent own update", [l.strip()[:160] for l in sh("dumpsys platform_compat").splitlines() if "SILENT" in l][:4])
say("wi-fi", re.findall(r"inet (\S+) .*?(wlan0|eth0)", sh("ip -4 addr")))
house = subprocess.Popen([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), "house.py"), H, REPO])

def phone():
    P, LAN = "com.claudecall", "http://10.0.2.2:8973"; q()
    def set_(**kw): prefs(P, "cc", {"enabled": True, "lan_base": LAN, "home_secret": "not-a-real-one", "server": LAN + "/ntfy", "channel": "cc-check", "upd": int(time.time() * 1000), **kw})
    def perms(saw=True, batt=True):
        for a in ("SYSTEM_ALERT_WINDOW", "USE_FULL_SCREEN_INTENT", "REQUEST_INSTALL_PACKAGES"): sh(f"appops set {P} {a} {'allow' if saw or a != 'SYSTEM_ALERT_WINDOW' else 'deny'}")
        sh(f"dumpsys deviceidle whitelist {'+' if batt else '-'}{P}")
    def open_(): sh(f"am start -n {P}/.MainActivity"); time.sleep(7)
    def home(): sh("input keyevent 3"); time.sleep(2)
    def ring(tag, n):
        sh("input keyevent 223"); time.sleep(3); adb("logcat", "-c"); i = f"c{n}"
        q({"id": i, "title": "Check", "question": "a test call", "options": ["yes", "no"]})
        t = until(lambda: "CallActivity" in top() and top(), 20); time.sleep(11)   # (the page's hello, 8 s at most, then the ring)
        pw = re.search(r"mWakefulness=(\w+)", sh("dumpsys power")); au = sh("dumpsys audio"); uid = sh(f"stat -c %u /data/data/{P}").strip()
        pl = [l.strip() for l in au.splitlines() if "state:started" in l and ("USAGE_NOTIFICATION_RINGTONE" in l or f"u/pid:{uid}/" in l)]   # (without the overlay the notification itself rings, by the system)
        kg = re.search(r"mKeyguardShowing=(\w+)|KeyguardShowing=(\w+)|isKeyguardShowing=(\w+)", sh("dumpsys window policy; dumpsys activity activities"))
        say(f"ring {tag}", f"call screen={'yes' if t else 'NO'} screen={pw[1] if pw else '?'} lock={next((x for x in (kg.groups() if kg else ()) if x), '?')} ringing={len(pl)} {(re.search(r'usage=(\w+)', pl[0]) or [0, '?'])[1] if pl else ''} muted={bool(pl and re.search(r'muted(State|):(?!none|\[?\]?)', pl[0]))} hardening={len(re.findall('AudioHardening', au + adb('logcat', '-d')))}")
        if pl: print("   ", pl[0][:300])
        for l in [l for l in (au + adb("logcat", "-d")).splitlines() if "AudioHardening" in l][:3]: print("    hardening:", l.strip()[:260])
        shot(f"phone-ring-{tag}"); q({"id": i, "cancel": True}); time.sleep(8); say(f"ring {tag} cancelled", f"call screen={'still' if 'CallActivity' in top() else 'gone'}"); q(); unlock()
    def kill(tag):
        home(); time.sleep(8); a = pid(P); sh(f"kill -9 {a}"); b = until(lambda: pid(P) not in ("", a) and pid(P), 40)
        time.sleep(6); n = len(hits()); time.sleep(12); more = [x for x in hits()[n:] if "/cc/out/q" in x]
        say(f"killed {tag}", f"came back={'yes' if b else 'NO'} {svc(P, '.ListenService')} asks the house={len(more)} times in 12 s")
    def back(tag):
        sh(f"am start -n {P}/.MainActivity"); time.sleep(4); w = re.search(r"(\d+)x(\d+)", sh("wm size")); W, Hh = int(w[1]), int(w[2])
        a = texts(); sh(f"am start -a android.intent.action.MAIN -n {P}/.MainActivity --es route settings >/dev/null"); time.sleep(3)
        sh("input keyevent 4"); time.sleep(2); say(f"back {tag}", f"after «رجوع»: {top() or 'home'}"); return a
    def update(tag, apk, want):
        unlock(); open_(); home(); serve("claude-call.apk", apk, "version.json")
        time.sleep(35)   # (Android lets one app update itself silently once in 30 s; the real ones come an hour apart)
        q({"id": "v" + apk, "update": True}); v = until(lambda: ver(P) == want or asks() or pref(P, "cc", "upLast") in ("tap",) or pref(P, "cc", "upLast").startswith("fail"), 90, 2); time.sleep(5)
        got = ver(P); say(f"update {tag}", f"{'installed with no question' if got == want and pref(P, 'cc', 'upLast') != 'tap' else 'ANDROID ASKS' if pref(P, 'cc', 'upLast') == 'tap' else 'no'} (on {got}, Android said {pref(P, 'cc', 'upLast') or '-'}, sha {len([x for x in hits() if 'claude-call.apk' in x])} downloads)")
        if pref(P, "cc", "upLast") == "tap": open_(); shot("phone-asks-" + tag); say(f"  its screen {tag}", f"{top()} {texts()[:6]}"); home()
        q(); return got
    def whole(tag, n):
        unlock(); open_(); shot(f"phone-home-{tag}"); say(f"service {tag}", svc(P, ".ListenService")); say(f"house {tag}", sorted({x.split()[3] for x in hits() if "/cc/" in x})[:8]); ring(tag, n); perms(saw=False); ring(tag + "-no-overlay", n + 1); perms()
        kill(tag); perms(batt=False); kill(tag + "-battery-saved"); perms(saw=False, batt=False); kill(tag + "-battery-saved-no-overlay"); perms(); open_(); tap("الإعدادات"); shot(f"phone-settings-{tag}"); kb(f"phone-keyboard-{tag}"); back(tag); say(f"crashes {tag}", crashes(P))
    install(P, "phone-1000.apk"); set_(); perms()
    open_(); time.sleep(20); ring("warm-up", 90); set_()   # (the first page on a new emulator takes a minute)
    whole("before", 1); update("34-to-34", "phone-1001.apk", 1001)
    set_(); update("34-to-36", "phone-1002.apk", 1002)
    if ver(P) != 1002: install(P, "phone-1002.apk")
    time.sleep(8); say("service right after the update", svc(P, ".ListenService"))
    set_(); whole("after", 11); set_(); update("36-to-36", "phone-1003.apk", 1003)
    adb("reboot"); time.sleep(10); adb("wait-for-device", t=200); until(lambda: sh("getprop sys.boot_completed").strip() == "1", 240, 3); adb("root"); time.sleep(5); adb("wait-for-device")
    until(lambda: pid(P), 90, 3); time.sleep(15); say("service after a restart of the phone", svc(P, ".ListenService")); unlock(); ring("after-restart", 21); say("crashes in all", crashes(P))

def board():
    P, LAN = "com.claudecall.board", "http://10.0.2.2:8973"
    def set_(**kw): prefs(P, "board", {"paired": True, "nas": LAN, "placeOk": True, "placeOn": True, "mapOk": "no", **kw})
    def open_(): sh(f"am start -n {P}/.Farida"); time.sleep(7)
    def whole(tag):
        unlock(); open_(); shot(f"board-{tag}"); say(f"place {tag}", svc(P, ".Place")); sh("input keyevent 4"); time.sleep(2); say(f"back {tag}", top()); open_(); a = pid(P); sh("input keyevent 3"); time.sleep(6)
        sh(f"kill -9 {a}"); b = until(lambda: pid(P) not in ("", a) and pid(P), 40); time.sleep(5); say(f"killed {tag}", f"came back={'yes' if b else 'NO'} {svc(P, '.Place')}")
        prefs(P, "board", {"paired": False, "nas": LAN}); open_(); shot(f"board-code-{tag}"); kb(f"board-keyboard-{tag}"); say(f"crashes {tag}", crashes(P))
    def update(tag, apk, want):
        set_(); serve("board.apk", apk, "board-version.json"); unlock(); open_(); sh("input keyevent 3")
        until(lambda: ver(P) == want or pref(P, "board", "needTap") == "true", 90, 2); time.sleep(5); g = ver(P)
        say(f"update {tag}", f"{'installed with no question' if g == want else 'ANDROID ASKS' if pref(P, 'board', 'needTap') == 'true' else 'no'} (on {g})")
        return g
    install(P, "board-1000.apk"); sh(f"appops set {P} REQUEST_INSTALL_PACKAGES allow"); set_(); whole("before"); update("34-to-34", "board-1001.apk", 1001)
    update("34-to-36", "board-1002.apk", 1002)
    if ver(P) != 1002: install(P, "board-1002.apk")
    set_(); whole("after"); say("hourly look", "planned" if "4511" in sh(f"dumpsys jobscheduler {P}") else "NO")
    set_(); unlock(); open_(); sh("input keyevent 3"); time.sleep(8); serve("board.apk", "board-1003.apk", "board-version.json")   # (left with nothing new; then a new one comes while it is closed)
    sh(f"am stop-app {P}; am kill {P}"); time.sleep(3); f = f"/data/data/{P}/shared_prefs/board.xml"; sh(f"sed -i '/name=\"upAt\"/d' {f}")   # (an hour has passed)
    sh(f"cmd jobscheduler run -f {P} 4511"); until(lambda: ver(P) == 1003, 90, 2); say("update 36-to-36 with the app closed", f"on {ver(P)} needTap={pref(P, 'board', 'needTap') or '-'}"); time.sleep(6); say("place right after it", svc(P, ".Place"))
    adb("reboot"); time.sleep(10); adb("wait-for-device", t=200); until(lambda: sh("getprop sys.boot_completed").strip() == "1", 240, 3); adb("root"); time.sleep(5); adb("wait-for-device"); time.sleep(25)
    say("place after a restart of the phone", svc(P, ".Place")); say("crashes in all", crashes(P))

def girls():
    for w in ("phone", "layan", "koky"):
        P = "com.claudecall." + ("faridaphone" if w == "phone" else w)
        for n in (1000, 1002):
            install(P, f"farida-{w}-{n}.apk"); unlock(); adb("logcat", "-c"); sh(f"monkey -p {P} -c android.intent.category.LAUNCHER 1"); time.sleep(20); shot(f"farida-{w}-{n}")
            say(f"{w} {n}", f"{top()} alive={'yes' if pid(P) else 'NO'} keep: {svc(P, '.KeepService')} crashes={crashes(P)}"); sh("input keyevent 4"); time.sleep(2); say(f"{w} {n} back", top()); sh(f"am force-stop {P}")
try: {"phone": phone, "board": board, "girls": girls}[WHAT]()
finally:
    open(os.path.join(OUT, "logcat.txt"), "w").write(adb("logcat", "-d", t=60)[-3_000_000:]); house.kill()
    pics(); print("\nRESULT " + WHAT); [print(f"  {k}: {v}") for k, v in R]
