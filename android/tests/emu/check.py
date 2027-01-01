"""His phone app and Heba's on an emulator, the build before and the build after: how Android takes the app's own update (asks, or not), the ring over
the lock screen, the listener after a kill / an update / a restart, the place's service, «رجوع», the house's Wi-Fi door, the screens as pictures.
Run: check.py <folder of apks> <out folder> <phone|board|girls|tablet|one>   (an emulator is on; house.py stands for the house). Ends with the lines of RESULT."""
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
    b = o[i:i + 6000].split("* ServiceRecord", 1)[0]
    if re.search(r"^\s*app=null", b, re.M): return "waiting"   # (no process of it runs: Android starts a service it ended again after 1, 4, 16, 64 s)
    m = re.search(r"isForeground=(\w+)", b); k = re.search(r"types=(\S+)", b)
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
def posts():
    try: return open(os.path.join(H, "posts.log")).read()
    except OSError: return ""
def crashes(p): return len(re.findall(rf"FATAL EXCEPTION[\s\S]{{0,200}}?Process: {re.escape(p)}", adb("logcat", "-d", "-b", "crash")))

adb("wait-for-device"); adb("root"); time.sleep(3); adb("wait-for-device")
say("android", f"api {sh('getprop ro.build.version.sdk').strip()} ({sh('getprop ro.build.version.sdk_full').strip()}) {sh('getprop ro.build.fingerprint').strip()}")
sh("settings put global package_verifier_user_consent -1; locksettings set-disabled false; svc wifi enable; settings put system screen_off_timeout 600000; settings put global window_animation_scale 0; settings put secure immersive_mode_confirmations confirmed; settings put global hide_error_dialogs 1; settings put secure show_ime_with_hard_keyboard 0"); unlock()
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
        P = "com.claudecall." + ("farida" if w == "phone" else w)
        for n in (1000, 1002):
            install(P, f"farida-{w}-{n}.apk"); unlock(); adb("logcat", "-c"); sh(f"monkey -p {P} -c android.intent.category.LAUNCHER 1"); time.sleep(20); shot(f"farida-{w}-{n}")
            say(f"{w} {n}", f"{top()} alive={'yes' if pid(P) else 'NO'} keep: {svc(P, '.KeepService')} crashes={crashes(P)}"); sh("input keyevent 4"); time.sleep(2); say(f"{w} {n} back", top()); sh(f"am force-stop {P}")
# ---- Jan 1, 2027: the one Farida (`-Pphone`) as the home's tablet, on its Android 10, as its owner; and as a person's phone on the newest
F = "com.claudecall.farida"
def post(**kw): json.dump({k.replace("_", "/"): v for k, v in kw.items()}, open(os.path.join(H, "post.json"), "w"))
def homes(): return sorted(set(re.findall(r"(com\.[\w.]+/[\w.]+)", sh("cmd package query-activities --brief -a android.intent.action.MAIN -c android.intent.category.HOME"))))
def home_is(): return next((l.strip() for l in sh("cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.HOME").splitlines() if "/" in l), "?")
def fell(): return crashes(F) + len(re.findall(re.escape(F) + r"(?!:ts)", " ".join(re.findall(r">>> (\S+) <<<", adb("logcat", "-d", "-b", "crash")))))   # (a native one too; not her Tailscale's own process: its library is for real ARM chips, and the emulator's translation stops at an instruction it doesn't know)
def owner(): m = re.search(r"Device Owner:[\s\S]{0,200}?ComponentInfo\{([^}]+)\}", sh("dumpsys device_policy")); return m[1] if m else "none"
def given(): return sorted(set(re.findall(r"android\.permission\.(\w+): granted=true", sh(f"dumpsys package {F}"))))
def shut_(): m = re.search(r"disabledComponents:\n((?:\s+com\.\S+\n)+)", sh(f"dumpsys package {F}")); return m[1].split() if m else []
def need(k, ok, got=""): say(("ok   " if ok else "FAIL ") + k, got); BAD.extend([] if ok else [k])
BAD = []

def tablet():
    def face(s=40): return until(lambda: F in top(), s, 2)
    def offer(apk, v):
        shutil.copy(os.path.join(APKS, apk), os.path.join(H, "dist", "farida.apk")); json.dump({"app": v, "role": "tablet"}, open(os.path.join(H, "home.json"), "w"))
    def look(tag, door):
        unlock(); face(); g = given(); need(f"{tag}: she owns the tablet", owner() == F + "/.Admin" or owner() == f"{F}/{F}.Admin", owner())
        need(f"{tag}: she is its home", door in home_is(), home_is()); sh("am start -a android.settings.SETTINGS"); time.sleep(4); a = top(); sh("input keyevent 3"); time.sleep(4); need(f"{tag}: the home button opens her", F in top(), f"{a} -> {top()}")
        need(f"{tag}: AutoTap is on", F in sh("settings get secure enabled_accessibility_services"), sh("settings get secure enabled_accessibility_services").strip()); say(f"{tag}: her service", svc(F, ".KeepService"))
        say(f"{tag}: granted", " ".join(g)); p = pid(F); sh(f"kill -9 {p}"); time.sleep(3); need(f"{tag}: back by herself after her process is ended", face(60), top()); return g
    def wifi(tag):
        time.sleep(5); sh("svc wifi disable"); time.sleep(3); off = sh("dumpsys wifi | head -1").strip(); b = until(lambda: "enabled" in sh("dumpsys wifi | head -1") and "Wi-Fi is enabled" in sh("dumpsys wifi | head -1"), 45, 2)
        say(f"{tag}: the Wi-Fi switched off ({off})", "SHE OPENED IT" if b else "she couldn't open it"); sh("svc wifi enable"); time.sleep(12)
    def net(): return re.sub(r"\s+", " ", sh("ip -4 -o addr show wlan0 | cut -c1-60")).strip()
    def update(tag, apk, v):
        if not until(net, 60, 2): print("    no Wi-Fi yet, off and on:", sh("dumpsys wifi | head -1").strip()); sh("svc wifi disable"); time.sleep(4); sh("svc wifi enable"); until(net, 60, 2)   # (after a restart the emulator's own Wi-Fi is the test's to bring up: on the phone network she looks for no house)
        was = ver(F); offer(apk, v); n0 = len(hits()); sh(f"am force-stop {F}"); unlock(); sh(f"am start -n {F}/.MainActivity"); ok = until(lambda: ver(F) == v or asks(), 240, 3)
        if ver(F) != v: print("    why:", net() or "no Wi-Fi", "| asked the house:", sorted({x.split()[3].split("?")[0] + " " + x.split()[4] for x in hits()[n0:] if len(x.split()) > 4})[:12], "| kept:", [(k, pref(F, "farida", k)) for k in ("nas", "upd_v", "bad_v", "bad_n", "ask_v")], "\n      ".join([""] + [l[6:230] for l in adb("logcat", "-d", t=60).splitlines() if re.search(r"update|Updater|PackageInstaller|INSTALL_", l) and "claudecall" in l or " Farida " in l][-14:]))
        need(f"{tag}: {was} -> {v} by herself, no question", ver(F) == v and not asks(), f"on {ver(F)} {asks()}"); need(f"{tag}: her face came back alone", face(60), top()); time.sleep(20); shot("tablet-" + tag)
    offer("tablet-1000.apk", 1000); say("installed 1000", adb("install", "-r", os.path.join(APKS, "tablet-1000.apk"), t=300).strip()[-60:])
    say("owner", sh(f"dpm set-device-owner {F}/.Admin").strip()[:120])
    for c in (f"pm grant {F} android.permission.CAMERA", f"pm grant {F} android.permission.RECORD_AUDIO", f"pm grant {F} android.permission.WRITE_SECURE_SETTINGS", f"cmd package set-home-activity {F}/.MainActivity", f"dumpsys deviceidle whitelist +{F}",
              f"cmd appops set {F} RUN_ANY_IN_BACKGROUND allow", f"cmd appops set {F} REQUEST_INSTALL_PACKAGES allow", f"cmd appops set {F} SYSTEM_ALERT_WINDOW allow", f"settings put secure enabled_accessibility_services {F}/{F}.AutoTap", "settings put secure accessibility_enabled 1"): sh(c)   # (what the house gives the tablet: agent.py _farida_take_over)
    prefs(F, "farida", {"nas": "http://10.0.2.2:8973", "home24": "10.0.2.", "role": "tablet", "key": "a" * 64}); sh(f"settings put secure enabled_accessibility_services {F}/{F}.AutoTap"); sh(f"am start -S -n {F}/.MainActivity"); time.sleep(40); shot("tablet-before")
    sh(f"settings put secure enabled_accessibility_services {F}/{F}.AutoTap"); g0 = look("before (made for 9)", ".MainActivity"); wifi("before"); k0 = pref(F, "farida", "key")
    update("today, main's one APK", "was-1001.apk", 1001); look("today", ".Home"); need("today: her key is the same", pref(F, "farida", "key") == k0)
    update("the one APK", "one-1002.apk", 1002); need("the tablet is never asked what it is", pref(F, "kind", "k") in ("", "tablet") and not any("الجهاز ده إيه" in x for x in texts()), texts()[:4]); g1 = look("the one APK", ".Home"); wifi("the one APK")
    need("nothing granted was lost", not set(g0) - set(g1) - {"CHANGE_WIFI_STATE", "CALL_PHONE", "READ_CONTACTS", "ANSWER_PHONE_CALLS", "WRITE_SETTINGS", "WRITE_EXTERNAL_STORAGE"}, sorted(set(g0) - set(g1))); need("her key with the house is the same", k0 and pref(F, "farida", "key") == k0)
    need("nothing of her is shut", not [x for x in shut_() if "Admin" in x], shut_()); need("one door on the screen of apps", len(re.findall(re.escape(F), sh(f"cmd package query-activities --brief -a android.intent.action.MAIN -c android.intent.category.LAUNCHER {F}"))) <= 2, sh(f"cmd package query-activities --brief -a android.intent.action.MAIN -c android.intent.category.LAUNCHER {F}").strip()[-90:])
    adb("reboot"); time.sleep(10); adb("wait-for-device", t=200); until(lambda: sh("getprop sys.boot_completed").strip() == "1", 240, 3); adb("root"); time.sleep(5); adb("wait-for-device"); need("after a restart she is there", face(90), top()); need("after a restart: still the owner", F in owner(), owner())
    update("back to the tablet's own build", "tablet-1003.apk", 1003); look("back", ".MainActivity")
    update("forward again", "one-1004.apk", 1004); look("forward again", ".Home"); need("no crash at all", fell() == 0, fell())

def one():
    def kid(k): return pref(F, "board", k)
    def open_(s=8): unlock(); sh(f"am start -n {F}/.MainActivity"); time.sleep(s)
    def code():   # (typed as a person does, and looked at before the button: a tap while the screen still turns goes nowhere)
        for n in range(4):
            open_(8 + 6 * n); until(lambda: F in top() or open_(3), 40, 2); tap("android.widget.EditText"); tap("android.widget.EditText"); sh("input text 123456"); time.sleep(2); t = texts()
            if any(x in ("123456", "١٢٣٤٥٦") for x in t) and tap("اربطيني"): return True
            if n == 1: sh("input keyevent 61; input text 123456"); time.sleep(2); t = texts()   # (the field by the keyboard's Tab, where a tap doesn't reach it)
            if any(x in ("123456", "١٢٣٤٥٦") for x in t) and tap("اربطيني"): return True
            print("    the code, again:", top(), t[:6]); shot(f"one-code-{len(posts().splitlines())}-{n}"); print("      what she is:", [(x, pref(F, "farida", x)) for x in ("role", "wallpaperV", "kind")], pref(F, "kind", "k"), kid("paired"), "load", sh("cat /proc/loadavg").strip()); p = pid(F)
            print("      Android's word:", "\n        ".join([""] + [l[6:250] for l in adb("logcat", "-d", t=60).splitlines() if "claudecall" in l and re.search(r"START u0|Killing|has died|Displayed|Force finish|Force removing|ActivityTaskManager|Scheduling restart|am_kill|finish|W Farida|I Farida", l)][-45:]))
            print("      her log:", "\n        ".join([""] + [l[6:230] for l in adb("logcat", "-d", t=60).splitlines() if (p and f" {p} " in l) and not re.search(r"avc:|EGL|Codec|OpenGL", l)][-18:])); sh(f"am force-stop {F}")
        return False
    h0 = homes(); sh("wm user-rotation lock 0"); a = adb("install", "-r", "-g", "--abi", "arm64-v8a", os.path.join(APKS, "one-1002.apk"), t=400); adb("push", os.path.join(APKS, "one-1002.apk"), "/data/local/tmp/a.apk", t=200); say("installed", a.strip()[-80:] + " / " + sh(f"pm install -r -g -i {F} /data/local/tmp/a.apk", t=400).strip()[-60:]); sh(f"appops set {F} REQUEST_INSTALL_PACKAGES allow")
    need("a phone is never asked «which home?»", homes() == h0, homes()); need("nothing of the TV or the car is open on it", not parts(), parts()); open_(20); until(lambda: any("الجهاز ده إيه" in x for x in texts()), 40, 2); tap("تلفزيون"); time.sleep(3); shot("one-wrong"); need("a wrong tap on a phone asks again and chooses nothing", pref(F, "kind", "k") == "" and any("دوس عليها تاني" in x for x in texts()), texts()[:4])
    pick("موبايل", "one-pick"); time.sleep(20); tap("Got it"); t = texts(); shot("one-link"); need("a new phone asks for its code", any("الكود" in x or "اربطيني" in x for x in t), t[:5]); sh("input keyevent 3"); time.sleep(3); need("the home button is the phone's own", F not in top(), top())
    post(_board_pair=[200, {"ok": True, "only": "place"}], _board_fix=[200, {"ok": True, "on": False}]); code(); ok = until(lambda: kid("paired") == "true", 40, 2); shot("one-linked"); need("linked with a code", ok, texts()[:5])
    need("linked: the owner's door is shut, no home door", any("Admin" in x for x in shut_()) and homes() == h0, shut_()); open_(); need("linked: still a phone", pref(F, "farida", "role") == "", pref(F, "farida", "role"))
    shutil.copy(os.path.join(APKS, "one-1004.apk"), os.path.join(H, "dist", "farida.apk")); b = open(os.path.join(APKS, "one-1004.apk"), "rb").read(); json.dump({"versionCode": 1004, "sha256": hashlib.sha256(b).hexdigest()}, open(os.path.join(H, "dist", "farida-version.json"), "w"))
    time.sleep(31); sh(f"am force-stop {F}"); n0 = len(hits())
    for n in range(3):   # (she looks when she starts, then every ten minutes: a start where the house wasn't found yet waits for the next look, so she is started again)
        open_(8 + 10 * n); sh("input keyevent 3"); ok = until(lambda: ver(F) == 1004 or asks(), 110, 3)
        if ok: break
        print("    the update, again: she asked the house for", sorted({x.split()[3] + " " + x.split()[4] for x in hits()[n0:] if "/dist/" in x or "/cc/ping" in x})); sh(f"am force-stop {F}")
    need("a phone's update by itself", ver(F) == 1004 and not asks(), f"on {ver(F)} {asks()}"); need("still linked after it, still no home door", kid("paired") == "true" and homes() == h0)
    need("a phone never says it can be the tablet", '"dev":0' in posts().replace(" ", ""))
    post(_board_pair=[200, {"ok": True, "only": "place", "kind": "tablet"}]); sh(f"wm density 180; pm clear {F}"); [sh(f"pm grant {F} android.permission.{x}") for x in ("CAMERA", "RECORD_AUDIO", "ACCESS_FINE_LOCATION", "ACCESS_COARSE_LOCATION", "POST_NOTIFICATIONS")]; open_(12); pick("تابلت", "one-pick-tablet"); time.sleep(15); code(); need("a tablet's screen says it can", '"dev":1' in posts().replace(" ", "")); ok = until(lambda: pref(F, "farida", "role") == "tablet", 40, 2); need("his code «تابلت البيت» makes it the tablet", ok, kid("paired") or "not a phone's link")
    need("the tablet's home door is open now", any(x.endswith(".Home") for x in homes()), homes()); time.sleep(20); shot("one-as-tablet"); open_(); need("she runs as the tablet", F in top(), top()); need("no crash at all", fell() == 0, fell())
CAR, TV = "com.claudecall.faridacar", "com.claudecall.tv"
def parts():   # the parts of the other kinds that Android offers now
    a = sh("cmd package query-activities --brief -a android.intent.action.VIEW -t video/mp4 -d http://x/a.mp4") + sh("cmd package query-services --brief -a android.service.dreams.DreamService") + sh("cmd package query-services --brief -a android.accessibilityservice.AccessibilityService")
    return sorted(set(x for x in re.findall(re.escape(F) + r"/(\S+)", a) if "AutoTap" not in x))
def pick(word, name):
    t = until(lambda: any("الجهاز ده إيه" in x for x in texts()) and texts(), 40, 2) or texts(); shot(name); need(f"a new device is asked what it is ({word})", any("الجهاز ده إيه" in x for x in t), t[:8]); tap(word); time.sleep(4)
def raw(p, d, text):   # a file of an app's own
    u = sh(f"stat -c %u /data/data/{p}").strip(); g = f"/data/data/{p}/{d}"; sh(f"mkdir -p $(dirname {g}); echo -n {text} > {g}; chown -R {u}:{u} /data/data/{p}/files; restorecon -R /data/data/{p}/files")

class Web:   # her page, asked from outside (an emulator of this kind lets every WebView be looked into): one question, one answer, with no library
    def __init__(w, p):
        import socket, base64, urllib.request
        a = pid(p); adb("forward", "tcp:9333", f"localabstract:webview_devtools_remote_{a}"); l = json.load(urllib.request.urlopen("http://127.0.0.1:9333/json", timeout=10)); u = next(x for x in l if x.get("type") == "page")["webSocketDebuggerUrl"]
        w.s = socket.create_connection(("127.0.0.1", 9333), 20); w.s.sendall(f"GET /{u.split('/', 3)[3]} HTTP/1.1\r\nHost: 127.0.0.1:9333\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: {base64.b64encode(os.urandom(16)).decode()}\r\nSec-WebSocket-Version: 13\r\n\r\n".encode())
        h = b""
        while not h.endswith(b"\r\n\r\n"): h += w.s.recv(1)
        w.n = 0
    def get(w, n):
        b = b""
        while len(b) < n:
            x = w.s.recv(n - len(b))
            if not x: raise OSError("closed")
            b += x
        return b
    def js(w, e, t=40):
        import struct
        w.n += 1; d = json.dumps({"id": w.n, "method": "Runtime.evaluate", "params": {"expression": e, "awaitPromise": True, "returnByValue": True}}).encode(); m = os.urandom(4); k = len(d)
        w.s.settimeout(t); w.s.sendall(b"\x81" + (bytes([0x80 | k]) if k < 126 else b"\xfe" + struct.pack(">H", k) if k < 65536 else b"\xff" + struct.pack(">Q", k)) + m + bytes(c ^ m[i % 4] for i, c in enumerate(d)))
        while True:
            h = w.get(2); k = h[1] & 127; k = struct.unpack(">H", w.get(2))[0] if k == 126 else struct.unpack(">Q", w.get(8))[0] if k == 127 else k; b = w.get(k)
            if h[0] & 15 == 1:
                r = json.loads(b)
                if r.get("id") == w.n: r = r.get("result", {}); return r.get("result", {}).get("value", r.get("exceptionDetails", {}).get("text", r))
def js(p, e, t=40):
    try: w = Web(p); v = w.js(e, t); w.s.close(); return v
    except Exception as x: return "? " + type(x).__name__ + " " + str(x)[:80]

def mic():   # the microphone in his car (Jan 1, 2027: «ears: the mic doesn't answer» 80 times running on the box): the one Farida as the car; the box's own sound held still (its audio service stopped), then let go
    put = adb("install", "-r", "-g", os.path.join(APKS, "one-1002.apk"), t=400); say("installed one-1002.apk", put.strip()[-90:]); say("webview", re.findall(r"Current WebView package[^\n]*", sh("dumpsys webviewupdate")))
    for c in (f"pm grant {F} android.permission.WRITE_SECURE_SETTINGS", f"appops set {F} WRITE_SETTINGS allow", "settings put global hidden_api_policy 1", f"dumpsys deviceidle whitelist +{F}", f"appops set {F} SYSTEM_ALERT_WINDOW allow"): sh(c)
    prefs(F, "farida", {"nas": "http://10.0.2.2:8973", "home24": "10.0.2.", "key": "c" * 64, "role": "car"}); prefs(F, "farida_car", {"dbgUsb": True, "dbgWifi": False, "hotspot": False}); prefs(F, "kind", {"k": "car"})
    Q = "JSON.stringify([Ears.state, document.visibilityState, FaridaNative.micNow(), Ears.hang.n, Ears.hang.last, Ears.n, Math.round(performance.now() / 1000), FaridaCar.on])"; MAIN = f"am start -n {F}/.MainActivity"
    def see(tag, n=1, step=6):
        for i in range(n): say(tag, [js(F, Q), top()[-40:]]); time.sleep(step if n > 1 else 0)
    on = lambda: js(F, "window.Ears && Ears.state === 'on' && Ears.n > 50") is True
    RAW = "(async () => { const t = performance.now(), no = (ms) => new Promise((r) => setTimeout(() => r('no answer'), ms)); const e = await Promise.race([navigator.mediaDevices.enumerateDevices().then((l) => 'devices ' + l.length), no(5000)]); const a = await Promise.race([navigator.mediaDevices.getUserMedia({audio: true}).then((s) => { s.getTracks().forEach((x) => x.stop()); return 'ok'; }, String), no(12000)]); return e + ' | ' + a + ' ' + Math.round(performance.now() - t); })()"
    def threads(tag):   # where every sound thread of hers stands
        for p in [pid(F)] + [x.split()[0] for x in sh("ps -A -o PID,NAME").splitlines() if "sandboxed_process" in x][:1]:
            o = sh(f"debuggerd -b {p}", t=60); print(f"THREADS {tag} {p}"); [print("\n".join(l[:170] for l in b.splitlines()[:26])) for b in re.split(r"\n\n", o) if re.search(r'"(AudioThread|Audio|AudioDevice|AudioOutput\w*|CrBrowserMain|VideoCapture\w*|Chrome_InProcGp|.*claudecall.*|CrRendererMain)', b.split("\n")[0] + (b.split("\n")[1] if "\n" in b else ""))]
    if os.environ.get("MIC_LOOK", "1"):
        ASK = lambda o, ms=9000: "(async () => { const t = performance.now(); const a = await Promise.race([navigator.mediaDevices.getUserMedia(%s).then((s) => { s.getTracks().forEach((x) => x.stop()); return 'ok'; }, String), new Promise((r) => setTimeout(() => r('no answer'), %d))]); return a + ' ' + Math.round(performance.now() - t) + ' ' + (window.FaridaNative ? FaridaNative.micNow() : ''); })()" % (o, ms)
        def fresh(tag, flags=""):
            sh(f"am force-stop {F}; logcat -c"); open(os.path.join(OUT, "wv"), "w").write("_ " + flags + "\n"); adb("push", os.path.join(OUT, "wv"), "/data/local/tmp/webview-command-line"); sh("chmod 644 /data/local/tmp/webview-command-line"); sh(MAIN); time.sleep(9); js(F, "location.href = '/nothing-here.html'"); time.sleep(2); say(tag + ": audio", js(F, ASK("{audio: true}")))
        fresh("logs", "--enable-logging --v=1 --vmodule=*media*=3,*user_media*=3,*permission*=3,*audio*=2,*aw_*=3")
        print("VERBOSE\n" + "\n".join(l[6:330] for l in adb("logcat", "-d", t=60).splitlines() if re.search(r"media_stream|user_media|media_devices|permission_|MST::|UMP::|MSM::|MSDH|MediaStream|GetUserMedia|audio_manager|audio_system", l, re.I))[-14000:])
        for n, o in (("video", "{video: true}"), ("plain audio", "{audio: {echoCancellation: false, noiseSuppression: false, autoGainControl: false}}")): js(F, "location.reload()"); time.sleep(3); say(n, js(F, ASK(o)))
        for g in ("--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--disable-features=AudioServiceOutOfProcess,AudioServiceSandbox", "--disable-features=UseAAudioDriver,AAudio", "--disable-features=PermissionsPolicy,MediaStreamUserMediaCaptureOnFocus,UserMediaCaptureOnFocus", "--enable-features=AudioServiceOutOfProcess"): fresh(g, g)
        sh("rm /data/local/tmp/webview-command-line"); return
    sh(MAIN); need("the car hears in front", until(on, 60, 3), js(F, Q)); sh("am start -a android.settings.SETTINGS"); time.sleep(5); n0 = js(F, "Ears.n"); time.sleep(5); need("and behind another app", on() and js(F, "Ears.n") > n0, js(F, Q))
    hal = [x.split()[0] for x in sh("ps -A -o PID,NAME").splitlines() if re.search(r"audio\S*service|hardware\.audio", x) and "audioserver" not in x]; say("the emulator's own sound", sh("ps -A -o PID,NAME | grep -i audio").split("\n"))
    sh(f"am force-stop {F}"); time.sleep(2); sh("kill -STOP " + " ".join(hal)); sh(MAIN); time.sleep(40); see("the box's sound is held", 4, 15); st = js(F, "Ears.state"); last = js(F, "Ears.hang.last"); need("while the box's sound is held she waits with one request and says whose fault it is", st != "on" and re.match(r"stuck|err", str(last)), [st, last])
    sh("kill -CONT " + " ".join(hal)); t0 = time.time(); ok = until(on, 150, 5); say("seconds till she hears again", round(time.time() - t0)); see("let go"); need("the box's sound is back: she hears again by herself", ok, js(F, Q))
    js(F, "window.__old = 1; Ears.hang.ms = Ears.hang.more = 3000; Ears.rest(true); navigator.mediaDevices.getUserMedia = () => new Promise(() => {}); setTimeout(() => Ears.rest(false), 300); 1"); ok = until(lambda: js(F, "!window.__old && window.Ears && Ears.state === 'on'") is True, 90, 4); need("her page alone is stuck: it begins again and hears", ok, js(F, Q)); need("no crash at all", crashes(F) == 0, crashes(F))
    print("LOG\n" + "\n".join(l[6:230] for l in adb("logcat", "-d", t=60).splitlines() if re.search(r"Farida\s*:.*(diag|mic)|audioserver|TimeCheck|AudioRecord", l))[-7000:])

def car():
    A = sh("getprop ro.product.cpu.abilist"); say("chips", A.strip())
    def put(apk): a = adb("install", "-r", "-g", os.path.join(APKS, apk), t=400); say("installed " + apk, a.strip()[-90:]); return "Success" in a
    def give(p):   # install.ps1's own lines
        for c in (f"pm grant {p} android.permission.WRITE_SECURE_SETTINGS", f"appops set {p} WRITE_SETTINGS allow", "settings put global hidden_api_policy 1", f"dumpsys deviceidle whitelist +{p}"): sh(c)   # (never the leave to draw over others: the script gives none, so the test doesn't either)
    def hands(): return sh("settings get secure enabled_accessibility_services").strip()
    put("car-1000.apk"); give(CAR); prefs(CAR, "farida", {"nas": "http://10.0.2.2:8973", "home24": "10.0.2.", "key": "c" * 64}); prefs(CAR, "farida_car", {"dbgUsb": True, "dbgWifi": False, "hotspot": True}); raw(CAR, "files/tsnet/check.txt", "her-node")
    sh(f"am start -n {CAR}/com.claudecall.farida.MainActivity"); time.sleep(20); need("main's build of the car's app runs (what is on the box now)", CAR in top(), top()); put("car-1001.apk"); need("the next number of it goes over it, its key kept", ver(CAR) == 1001 and pref(CAR, "farida", "key") == "c" * 64, ver(CAR)); time.sleep(5)
    sh(f"am start -n {CAR}/com.claudecall.farida.MainActivity"); time.sleep(30); shot("car-before"); need("the car's app of before runs", CAR in top(), top()); need("its hands are on", "CarHands" in hands(), hands()); say("its service", svc(CAR, ".KeepService"))
    put("one-1002.apk"); give(F); need("the one Farida gave itself no part yet", not parts(), parts())
    sh(f"am start -n {F}/.Pick --es kind car"); ok = until(lambda: pref(F, "kind", "k") == "car", 60, 2); shot("car-picked"); ok or print("    why:", texts()[:5], "\n      ".join([""] + [l[6:260] for l in adb("logcat", "-d", t=60).splitlines() if "hand:" in l or ("claudecall" in l and re.search(r"Killing|has died|START u0|depends on provider|ActivityTaskManager|AndroidRuntime", l))][-40:])); need("it became the car by the cable's word", ok, [pref(F, "kind", "k"), texts()[:5]])
    hand = sh(f"cat /data/data/{CAR}/no_backup/mark_hand; ls -l /data/data/{CAR}/shared_prefs | grep -i hand"); need("the app of before wrote that it gave all", hand.startswith("gave"), hand)   # (Jan 1, 2027: one run of three lost this word, and five minutes later there would have been two of her)
    need("her key came over", pref(F, "farida", "key") == "c" * 64); need("his choices came over", pref(F, "farida_car", "dbgWifi") == "false" and pref(F, "farida_car", "hotspot") == "true"); need("her files came over", sh(f"cat /data/data/{F}/files/tsnet/check.txt").strip() == "her-node", pref(F, "kind", "took"))
    need("she runs as the car", until(lambda: F + "/.MainActivity" in top() or "GrantPermissions" in top(), 40, 2), top()); time.sleep(25); shot("car-after"); need("the car's parts are open and the TV's aren't", [x for x in parts() if "CarHands" in x] and not [x for x in parts() if ".tv." in x], parts())
    need("her hands are on by herself", F + "/com.claudecall.farida.CarHands" in hands() or F + "/.CarHands" in hands(), hands()); sh("settings put global adb_wifi_enabled 0"); say("the box's hotspot", sh("dumpsys wifi | grep -i -m3 'mWifiApState\\|SoftAp'").strip()[:200])
    say("its service", svc(F, ".KeepService")); still = lambda: svc(CAR, ".KeepService") in ("not running", "waiting") and svc(CAR, ".TsService") in ("not running", "waiting"); t0 = time.time(); ok = until(still, 60, 3) and (time.sleep(8) or still()); ok or print("    why:", sh(f"ps -A -o PID,ETIME,NAME | grep faridacar; cat /data/data/{CAR}/no_backup/mark_hand; echo; dumpsys activity services {CAR}")[:5000]); need("the app of before stands still", ok, [round(time.time() - t0), pid(CAR), svc(CAR, ".KeepService"), svc(CAR, ".TsService")])   # (Android starts a service it was told to keep once more, some seconds later; that one finds the mark and ends itself: waited for, then looked at again)
    sh(f"am start -n {CAR}/com.claudecall.farida.MainActivity"); need("its icon opens the one Farida", until(lambda: top().startswith(F + "/"), 20, 2), [top(), sh("dumpsys activity activities | grep -i -m6 claudecall").strip()[:600]])
    bound = lambda: [l.strip()[:200] for l in sh("dumpsys accessibility").splitlines() if "ound services" in l]; need("Android holds her hands (bound)", until(lambda: any("CarHands" in l or "فريدة" in l for l in bound()), 60, 3), bound())   # (asked with no look at the screen's words: uiautomator itself lets every accessibility service go while it reads)
    sh("input keyevent 3"); sh(f"am start -n {F}/.CarSettings"); time.sleep(4); shot("car-settings"); need("the car's settings open", "CarSettings" in top(), texts()[:6]); say("debugging as her settings read it", [x for x in texts() if "USB" in x and "Wireless" in x]); need("with the cable's leaves given nothing is asked of him there", not any("شغّل إيد فريدة" in x for x in texts()), texts()[:8]); sh("input keyevent 4")
    p = pid(F); sh(f"kill -9 {p}"); need("back by herself after her process is ended", until(lambda: pid(F) not in ("", p), 60, 2)); need("no crash at all", fell() == 0, fell())
    adb("reboot"); time.sleep(10); adb("wait-for-device", t=200); until(lambda: sh("getprop sys.boot_completed").strip() == "1", 240, 3); adb("root"); time.sleep(5); adb("wait-for-device"); need("after a restart she is there", until(lambda: pid(F), 90, 3)); time.sleep(15); shot("car-restart")
    sh("am start -a android.settings.SETTINGS"); time.sleep(8); cap = [x.strip()[:150] for x in sh(f"dumpsys activity processes {F}").splitlines() if "apability" in x][:4]   # (something else in front, as Maps is: does she still have the mic (M) and the place (L)?)
    need("with something else in front her service may still hear", any(re.search(r"[cC]urCapability=\S*M", x) for x in cap), [cap, svc(F, ".KeepService")])
    need("after a restart the app of before still stands still", svc(CAR, ".KeepService") == "not running", svc(CAR, ".KeepService"))
    def old(): return CAR in top() or print("    why:", sh(f"date; date +%s; cat /data/data/{CAR}/no_backup/mark_hand; echo; ls /data/data/{CAR}/files | head -60; dumpsys package {F} | grep -m3 'enabled='"), "\n      ".join([""] + [l[6:250] for l in adb("logcat", "-d", t=60).splitlines() if "claudecall" in l and re.search(r"START u0|Killing|has died|ActivityTaskManager|AndroidRuntime|kill switch|hand:", l)][-60:])) or False   # (its screen up? else what it holds of the hand-over, and Android's word)
    sh(f"pm disable-user --user 0 {F}"); sh(f"am start -n {CAR}/com.claudecall.farida.MainActivity"); time.sleep(15); need("the way back by the cable: the one Farida asleep, the app of before is itself", old() and "foreground" in svc(CAR, ".KeepService"), [top(), svc(CAR, ".KeepService")])
    sh(f"am force-stop {CAR}; pm enable {F}"); sh(f"am start -n {F}/.MainActivity"); time.sleep(10); need("and forward again", F in top() and pref(F, "farida", "key") == "c" * 64, top())
    adb("uninstall", F); sh(f"am start -n {CAR}/com.claudecall.farida.MainActivity"); time.sleep(20); need("the way back: without the one Farida the app of before is itself again, with her key", old() and pref(CAR, "farida", "key") == "c" * 64, top())
    adb("uninstall", CAR); adb("install", os.path.join(APKS, "one-1002.apk"), t=400); unlock(); sh(f"am start -n {F}/.MainActivity"); pick("عربية", "car-new"); need("a box that doesn't look like a car asks once more", any("دوس عليها تاني" in x for x in texts()) and pref(F, "kind", "k") == "", texts()[:4]); tap("عربية"); until(lambda: pref(F, "kind", "k") == "car", 30); ok = until(lambda: "ermission" in top(), 45, 2); shot("car-new-asks"); say("what Android said", [l[6:200] for l in adb("logcat", "-d", t=60).splitlines() if "ermission" in l and ("farida" in l or "GrantPerm" in l)][-8:]); need("a new box: Android asks for the car's leave", ok, [top(), texts()[:4], given()])

def tv():
    say("chips", sh("getprop ro.product.cpu.abilist").strip()); import base64, threading
    def put(apk): a = adb("install", "-r", "-g", os.path.join(APKS, apk), t=400); say("installed " + apk, a.strip()[-90:]); return "Success" in a
    R0 = "uid=0" in sh("id"); say("root", R0); kd = lambda: pref(F, "kind", "k") == "tv" if R0 else any(".tv." in x for x in parts())   # (a TV image that gives no root: what Android offers says it)
    put("oldtv-1000.apk"); R0 and prefs(TV, "tv", {"nas": "http://10.0.2.2:8973", "ss_last": "check", "ss_hide_wait": "kept"}); put("oldtv-1001.apk"); need("the next Claude TV goes over what the TV has now", ver(TV) == 1001 and (not R0 or pref(TV, "tv", "ss_last") == "check"), ver(TV)); put("one-1002.apk"); need("the one Farida gave itself no part yet", not parts(), parts())
    l = sh("cmd package query-activities --brief -a android.intent.action.MAIN -c android.intent.category.LEANBACK_LAUNCHER"); need("she is on the TV's home", F + "/" in l, re.findall(r"com\.claudecall\S+", l))
    sh(f"am start -n {F}/com.claudecall.farida.Pick --es kind tv"); need("it became a TV by the house's word", until(kd, 60, 2), texts()[:5]); not R0 or need("the TV's settings came over", pref(F, "tv", "ss_last") == "check" and pref(F, "tv", "nas") != "", pref(F, "kind", "took")); time.sleep(6); shot("tv-first")
    need("the TV's parts are open and the car's aren't", len([x for x in parts() if ".tv." in x]) >= 2 and not [x for x in parts() if "CarHands" in x], parts())
    cams = base64.b64encode(json.dumps([{"name": "Check", "url": "rtsp://10.0.2.2:8554/check"}]).encode()).decode()
    def scr(n, c, want): sh(c); time.sleep(6); shot("tv-" + n); need("the TV's screen: " + n, want in top(), top()); sh("input keyevent 4"); time.sleep(1)
    scr("cameras", f"am start -n {F}/{TV}.LiveActivity --es cams {cams}", "LiveActivity"); scr("clips", f"am start -n {F}/{TV}.ClipsActivity", "ClipsActivity"); scr("photos", f"am start -n {F}/{TV}.PhotoActivity --es nasset http://10.0.2.2:8973", "PhotoActivity")
    w = sh(f"am start -W -a android.intent.action.VIEW -d http://10.0.2.2:8973/a.mp4 -t video/mp4 -p {F}"); need("the TV's screen: a clip by its address", "ClipsActivity" in w, w.strip()[-200:]); time.sleep(3)   # (no such film here: it closes by itself)
    for n in ("ArriveActivity", "BoardActivity"): say("the TV's screen: " + n, sh(f"am start -n {F}/{TV}.{n}").strip()[-120:]); time.sleep(4); print("     ", top()); shot("tv-" + n)
    sh(f"settings put secure screensaver_enabled 1; settings put secure screensaver_components {F}/{TV}.PhotoDream; settings put secure screensaver_default_component {F}/{TV}.PhotoDream; cmd deviceidle whitelist +{F}; settings put global stay_on_while_plugged_in 0; settings put system screen_off_timeout 15000; settings put secure screensaver_activate_on_sleep 1; input keyevent 3"); print("    the dream:", sh("cmd dreams start-dreaming 2>&1").strip()[-160:], sh("am start -n com.android.systemui/.Somnambulator 2>&1").strip()[-120:]); d = until(lambda: (lambda x: x if "PhotoDream" in x.split("mCurrentDream")[-1] else "")(sh("dumpsys dreams")), 75, 3) or sh("dumpsys dreams"); print("    " + "\n    ".join(x.strip()[:150] for x in d.splitlines()[:30])); shot("tv-dream"); need("her photos are the TV's screensaver", F in d and "PhotoDream" in d, [x.strip()[:140] for x in d.splitlines() if "claudecall" in x][:3]); sh("input keyevent 4")
    if not (F in d and "PhotoDream" in d): print("    its log:", [l[6:220] for l in adb("logcat", "-d", t=60).splitlines() if "ream" in l and ("claudecall" in l or "DreamManager" in l or "DreamController" in l)][-12:])
    need("nothing of her face runs on a TV", svc(F, ".KeepService") == "not running" and svc(F, ".TsService") == "not running"); need("no crash at all", fell() == 0, fell())
    sh(f"am start -n {F}/com.claudecall.farida.MainActivity"); time.sleep(5); need("her own screen leads to the cameras", "LiveActivity" in top(), top())
    # the house's own way back and forward («رجّع التطبيق القديم»: tv.sh one-old): Claude TV awake again with all it held, its screen in front; then asleep again
    sh(f"pm disable-user --user 0 {TV}"); need("Claude TV sleeps beside her", TV not in sh("pm list packages -e " + TV), ""); sh(f"pm enable {TV}"); sh(f"am force-stop {F}"); sh(f"am start -n {TV}/.LiveActivity --es cams {cams}"); time.sleep(6); shot("tv-back")
    need("the way back: Claude TV's own screen, its settings there", top().startswith(TV + "/") and (not R0 or pref(TV, "tv", "ss_last") == "check"), top()); sh("input keyevent 4"); sh(f"pm disable-user --user 0 {TV}"); scr("forward again", f"am start -n {F}/{TV}.LiveActivity --es cams {cams}", "LiveActivity")
    sh(f"pm clear {F}"); sh(f"am start -n {F}/com.claudecall.farida.Tv"); t = until(lambda: any("الجهاز ده إيه" in x for x in texts()), 40, 2); shot("tv-pick"); need("a new TV asks, and its own button is lit", t and "focused=\"true\"" in sh("cat /sdcard/u.xml"), texts()[:8]); sh("input keyevent 23"); need("chosen with the remote alone", until(kd, 30), parts())
try: {"car": car, "mic": mic, "tv": tv, "phone": phone, "board": board, "girls": girls, "tablet": tablet, "one": one}[WHAT]()
finally:
    if WHAT in ("tablet", "one", "car", "tv"):   # (why she ended, every time she did, in the log itself)
        print("CRASHES\n" + "\n".join(l[:260] for l in adb("logcat", "-d", "-b", "crash", t=60).splitlines()[:90])); print("ENDS\n" + "\n".join(l.strip()[:260] for l in sh(f"dumpsys activity exit-info {F}").splitlines() if "reason=" in l or "description=" in l)[:5000])
    open(os.path.join(OUT, "logcat.txt"), "w").write(adb("logcat", "-d", t=60)[-3_000_000:]); house.kill()
    pics(); print("\nRESULT " + WHAT); [print(f"  {k}: {v}") for k, v in R]
if BAD: print("FAILED: " + "; ".join(BAD)); sys.exit(1)
