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
    def look(tag, door, hand=True):
        unlock(); face(); g = given(); need(f"{tag}: she owns the tablet", owner() == F + "/.Admin" or owner() == f"{F}/{F}.Admin", owner())
        need(f"{tag}: she is its home", door in home_is(), home_is()); sh("am start -a android.settings.SETTINGS"); time.sleep(4); a = top(); sh("input keyevent 3"); time.sleep(4); need(f"{tag}: the home button opens her", F in top(), f"{a} -> {top()}")
        need(f"{tag}: AutoTap is on" if hand else f"{tag}: no accessibility service of hers at all", ("AutoTap" in sh("cmd package query-services --brief -a android.accessibilityservice.AccessibilityService").replace("\n", " ")) == hand, sh("settings get secure enabled_accessibility_services").strip()); say(f"{tag}: her service", svc(F, ".KeepService"))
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
    update("the one APK", "one-1002.apk", 1002); need("the tablet is never asked what it is", pref(F, "kind", "k") in ("", "tablet") and not any("الجهاز ده إيه" in x for x in texts()), texts()[:4]); g1 = look("the one APK", ".Home", False); wifi("the one APK")
    need("nothing granted was lost", not set(g0) - set(g1) - {"CHANGE_WIFI_STATE", "CALL_PHONE", "READ_CONTACTS", "ANSWER_PHONE_CALLS", "WRITE_SETTINGS", "WRITE_EXTERNAL_STORAGE"}, sorted(set(g0) - set(g1))); need("her key with the house is the same", k0 and pref(F, "farida", "key") == k0)
    need("nothing of her is shut", not [x for x in shut_() if "Admin" in x], shut_()); need("one door on the screen of apps", len(re.findall(re.escape(F), sh(f"cmd package query-activities --brief -a android.intent.action.MAIN -c android.intent.category.LAUNCHER {F}"))) <= 2, sh(f"cmd package query-activities --brief -a android.intent.action.MAIN -c android.intent.category.LAUNCHER {F}").strip()[-90:])
    adb("reboot"); time.sleep(10); adb("wait-for-device", t=200); until(lambda: sh("getprop sys.boot_completed").strip() == "1", 240, 3); adb("root"); time.sleep(5); adb("wait-for-device"); need("after a restart she is there", face(90), top()); need("after a restart: still the owner", F in owner(), owner())
    update("back to the tablet's own build", "tablet-1003.apk", 1003); look("back", ".MainActivity")
    update("forward again", "one-1004.apk", 1004); look("forward again", ".Home", False); need("no crash at all", fell() == 0, fell())

def open_(s=8): unlock(); sh(f"am start -n {F}/.MainActivity"); time.sleep(s)
SKIP = "الجهاز على واي فاي البيت؟ كمّل من غيره"
def code():   # (typed as a person does, and looked at before the button: a tap while the screen still turns goes nowhere)
    for n in range(4):
        open_(8 + 6 * n); until(lambda: F in top() or open_(3), 40, 2); until(lambda: tap("android.widget.EditText") or (tap(SKIP), "")[1], 90, 2); tap("android.widget.EditText"); sh("input text 123456"); time.sleep(2); t = texts()
        if any(x in ("123456", "١٢٣٤٥٦") for x in t) and (tap("اربطيني") or sh("input keyevent 4") or tap("اربطيني")): return True
        if n == 1: sh("input keyevent 61; input text 123456"); time.sleep(2); t = texts()   # (the field by the keyboard's Tab, where a tap doesn't reach it)
        if any(x in ("123456", "١٢٣٤٥٦") for x in t) and (tap("اربطيني") or sh("input keyevent 4") or tap("اربطيني")): return True
        print("    the code, again:", top(), t[6:22]); shot(f"one-code-{len(posts().splitlines())}-{n}"); print("      what she is:", [(x, pref(F, "farida", x)) for x in ("role", "wallpaperV", "kind")], pref(F, "kind", "k"), pref(F, "board", "paired"), "load", sh("cat /proc/loadavg").strip()); p = pid(F)
        print("      not answering:", [l[6:260] for l in adb("logcat", "-d", t=60).splitlines() if "ANR in" in l or "Input dispatching timed out" in l or " Reason: " in l][-4:]); print("      her main thread then:", "\n        ".join([""] + (lambda x: x[x.find('"main"'):][:2600] if '"main"' in x else x[:300])(sh("ls -t /data/anr | head -1 | sed 's#^#/data/anr/#' | xargs cat | head -c 400000", t=40)).splitlines()[:34])); print("      Android's word:", "\n        ".join([""] + [l[6:250] for l in adb("logcat", "-d", t=60).splitlines() if "claudecall" in l and re.search(r"START u0|Killing|has died|Displayed|Force finish|Force removing|ActivityTaskManager|Scheduling restart|am_kill|finish|W Farida|I Farida", l)][-45:]))
        print("      her log:", "\n        ".join([""] + [l[6:230] for l in adb("logcat", "-d", t=60).splitlines() if (p and f" {p} " in l) and not re.search(r"avc:|EGL|Codec|OpenGL", l)][-18:])); sh(f"am force-stop {F}")
    return False

def one():
    def kid(k): return pref(F, "board", k)
    h0 = homes(); sh("wm user-rotation lock 0"); a = adb("install", "-r", "--abi", "arm64-v8a", os.path.join(APKS, "one-1002.apk"), t=400); adb("push", os.path.join(APKS, "one-1002.apk"), "/data/local/tmp/a.apk", t=200); say("installed", a.strip()[-80:] + " / " + sh(f"pm install -r -i {F} /data/local/tmp/a.apk", t=400).strip()[-60:]); sh(f"appops set {F} REQUEST_INSTALL_PACKAGES allow")
    need("a phone is never asked «which home?»", homes() == h0, homes()); need("nothing of the TV or the car is open on it", not parts(), parts()); open_(20); until(lambda: any("الجهاز ده إيه" in x for x in texts()), 40, 2); tap("تلفزيون"); time.sleep(3); shot("one-wrong"); need("a wrong tap on a phone asks again and chooses nothing", pref(F, "kind", "k") == "" and any("دوس عليها تاني" in x for x in texts()), texts()[:4])
    pick("موبايل", "one-pick"); time.sleep(20); tap("Got it"); t = texts(); shot("one-link"); need("a new phone: first the QR of her Tailscale", any("امسح الكود ده بموبايلك" in x for x in t), t[:5]); ok = until(lambda: any("مستنية تمسحه" in x for x in texts()), 120, 3); shot("one-qr"); say("Tailscale's own login page in it (her Tailscale is for real ARM chips: this emulator's translation ends it, so this is seen on a device only)", [ok, [texts()[:5], [l[6:200] for l in adb("logcat", "-d", t=60).splitlines() if "login.tailscale" in l][-2:]]]); sh("input keyevent 3"); time.sleep(3); need("the home button is the phone's own", F not in top(), top())
    # his order of a first start (23:43, Jan 1, 2027): she opens, the kind, the QR, a person, and only then her leaves
    need("nothing of Android's is asked before she is linked", "GrantPermissions" not in top() and not {"CAMERA", "RECORD_AUDIO", "ACCESS_FINE_LOCATION"} & set(given()) and not any(F in l and "requestPermissions" in l for l in adb("logcat", "-d", t=60).splitlines()), [top(), given()])
    # the house is out of reach on this network and answers at its Tailscale address alone (22:44, Jan 1, 2027: «عشان يشتغل حتي لو بره البيت»): the link works, and she learns where the house is on its own Wi-Fi
    for c in ("-t nat -A OUTPUT -d 100.64.0.0/10 -p tcp --dport 8973 -j DNAT --to-destination 10.0.2.2:8973", "-I OUTPUT -p tcp -m conntrack --ctorigdst 10.0.2.0/24 --dport 8973 -j REJECT"): say("iptables", sh("iptables " + c).strip() or "ok")
    post(_board_pair=[200, {"ok": True, "only": "place", "lan": "http://10.0.2.2:8973"}], _board_fix=[200, {"ok": True, "on": False}]); code(); ok = until(lambda: kid("paired") == "true", 40, 2); shot("one-linked"); need("linked with a code, away from the house's Wi-Fi", ok, texts()[:5]); asked = until(lambda: any("مكانك" in x for x in texts()) or "GrantPermissions" in top(), 60, 2); shot("one-asks"); need("linked: now she asks, one thing at a time", asked, [top(), texts()[:8]]); tap("بعدين"); asked = until(lambda: "GrantPermissions" in top(), 60, 2); shot("one-mic"); say("and Android's own question after his switches", [asked, texts()[:6]]); [sh(f"pm grant {F} android.permission.{x}") for x in ("CAMERA", "RECORD_AUDIO", "ACCESS_FINE_LOCATION", "ACCESS_COARSE_LOCATION", "POST_NOTIFICATIONS")]; sh("input keyevent 3"); need("and she knows the house's own address for when she is home", kid("nas") == "http://10.0.2.2:8973", kid("nas")); sh("iptables -D OUTPUT -p tcp -m conntrack --ctorigdst 10.0.2.0/24 --dport 8973 -j REJECT; iptables -t nat -D OUTPUT -d 100.64.0.0/10 -p tcp --dport 8973 -j DNAT --to-destination 10.0.2.2:8973")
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
def away():
    """Jan 2, 2027 («خليها عالواي فاي بس و اللي مستعجل يدوس عالاصدار و تشتغل من بره البيت التحديثات عادي»): a linked phone out of the house, which doesn't answer; «GitHub» is this machine's 8974"""
    G = os.path.join(H, "git"); os.makedirs(G, exist_ok=True); hub = subprocess.Popen([sys.executable, "-m", "http.server", "8974", "--bind", "0.0.0.0", "--directory", G], stdout=open(os.path.join(H, "git.log"), "w"), stderr=subprocess.STDOUT)
    def asked(w): return [l for l in open(os.path.join(H, "git.log")).read().splitlines() if w in l]
    def put(): a = adb("push", os.path.join(APKS, "one-1002.apk"), "/data/local/tmp/a.apk", t=200); return sh(f"am force-stop {F}; pm install -r -d -i {F} /data/local/tmp/a.apk", t=400).strip()[-80:]
    def forget(): sh(f"am force-stop {F}; sed -i -E '/name=.(upd_v|upd_t|ask_v|ask_t|bad_v|bad_n|bad_t).( |>)/d' /data/data/{F}/shared_prefs/farida.xml; rm -f /data/data/{F}/files/update-*.apk")
    def cell(): return until(lambda: js(F, "FaridaNative.diag ? JSON.parse(FaridaNative.diag()).net : ''") not in ("wifi", "eth"), 5, 1)
    sh("wm user-rotation lock 0"); adb("install", "-r", "--abi", "arm64-v8a", os.path.join(APKS, "one-1002.apk"), t=400); say("installed", put()); sh(f"appops set {F} REQUEST_INSTALL_PACKAGES allow"); [sh(f"pm grant {F} android.permission.{x}") for x in ("CAMERA", "RECORD_AUDIO", "ACCESS_FINE_LOCATION", "ACCESS_COARSE_LOCATION", "POST_NOTIFICATIONS")]
    open_(20); until(lambda: any("الجهاز ده إيه" in x for x in texts()), 40, 2); pick("موبايل", "away-pick"); time.sleep(15); post(_board_pair=[200, {"ok": True, "only": "place", "lan": "http://10.0.2.2:8973"}], _board_fix=[200, {"ok": True, "on": False}]); code(); need("linked at home", until(lambda: pref(F, "board", "paired") == "true", 40, 2), texts()[:5])
    say("the house is out of reach", sh("iptables -I OUTPUT -p tcp --dport 8973 -j REJECT; ip6tables -I OUTPUT -p tcp --dport 8973 -j REJECT").strip() or "ok"); sh("svc data enable; svc wifi disable"); time.sleep(12); say("the net", sh("dumpsys connectivity | grep -m1 'Active default network'").strip())
    for n in ("farida-ui.json", "farida-ui.zip"): shutil.copy(os.path.join(APKS, n), os.path.join(G, n))
    shutil.copy(os.path.join(APKS, "one-1004.apk"), os.path.join(G, "farida.apk")); b = open(os.path.join(APKS, "one-1004.apk"), "rb").read(); json.dump({"versionCode": 1004, "sha256": hashlib.sha256(b).hexdigest()}, open(os.path.join(G, "farida-version.json"), "w"))
    want = str(json.load(open(os.path.join(G, "farida-ui.json")))["versionCode"]); forget(); open_(10); ok = until(lambda: pref(F, "farida", "ui_v") == want, 170, 5); need("mobile data, no house: the page comes from GitHub", ok, [pref(F, "farida", "ui_v"), want, asked("farida-ui")[-3:]])
    need("mobile data: the build waits, not a byte of it taken", ver(F) == 1002 and not asked("farida.apk"), [ver(F), asked("farida.apk")[-2:]]); say("what an order from his phone hears there", js(F, "FaridaUI.checkUpdate()", 60)); time.sleep(5); need("an order from afar takes none either", ver(F) == 1002 and not asked("farida.apk"), asked("farida.apk")[-2:])
    if int(sh("getprop ro.build.version.sdk")) < 31:   # (Android 11 puts its question on the screen for every build: k2, 13:41: never by itself, only after a finger)
        sh("svc wifi enable"); until(lambda: "wlan0" in sh("ip -4 -o addr show wlan0"), 60, 2); sh(f"am force-stop {F}"); open_(12); ok = until(asks, 100, 3); need("another Wi-Fi: no question by itself, not a byte of it taken", not ok and ver(F) == 1002 and not asked("farida.apk"), [asks(), asked("farida.apk")[-2:]])
        say("an order from afar", js(F, "FaridaUI.checkUpdate()", 60)); time.sleep(8); need("an order from afar brings no question", not asks() and not asked("farida.apk")); open_(4); say("a finger on the version", js(F, "FaridaUI.checkUpdate(true)", 60)); need("a finger on the version: Android asks then", until(asks, 200, 3), top()); shot("away-asks"); need("no crash at all", fell() == 0, fell()); hub.terminate(); return
    say("a finger on the version", js(F, "FaridaUI.checkUpdate(true)", 60)); need("a finger on the version takes it on mobile data", until(lambda: ver(F) == 1004 or asks(), 240, 3) and ver(F) == 1004, f"on {ver(F)} {asks()} {asked('farida.apk')[-2:]}"); shot("away-after")
    say("back to the one of before", put()); forget(); n0 = len(asked("farida.apk")); sh("svc wifi enable"); until(lambda: "wlan0" in sh("ip -4 -o addr show wlan0"), 60, 2); time.sleep(8); say("the net", sh("dumpsys connectivity | grep -m1 'Active default network'").strip())
    for n in range(3):
        open_(8 + 10 * n); sh("input keyevent 3"); ok = until(lambda: ver(F) == 1004 or asks(), 120, 3)
        if ok: break
        sh(f"am force-stop {F}")
    need("another Wi-Fi, no house: the build by itself from GitHub", ver(F) == 1004 and not asks() and len(asked("farida.apk")) > n0, f"on {ver(F)} {asks()}"); need("still linked", pref(F, "board", "paired") == "true"); need("no crash at all", fell() == 0, fell()); hub.terminate()
def parts():   # the parts of the other kinds that Android offers now
    a = sh("cmd package query-activities --brief -a android.intent.action.VIEW -t video/mp4 -d http://x/a.mp4") + sh("cmd package query-services --brief -a android.service.dreams.DreamService") + sh("cmd package query-services --brief -a android.accessibilityservice.AccessibilityService")
    return sorted(set(x for x in re.findall(re.escape(F) + r"/(\S+)", a) if "AutoTap" not in x))
def open_parts(): m = re.search(r"enabledComponents:\n((?:\s+com\.\S+\n)+)", sh(f"dumpsys package {F}")); return m[1] if m else ""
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
    put = adb("install", "-r", "-g", os.path.join(APKS, "one-1002.apk"), t=400); say("installed one-1002.apk (the one file)", put.strip()[-90:]); say("webview", re.findall(r"Current WebView package[^\n]*", sh("dumpsys webviewupdate")))
    for c in (f"pm grant {F} android.permission.WRITE_SECURE_SETTINGS", f"appops set {F} WRITE_SETTINGS allow", "settings put global hidden_api_policy 1", f"dumpsys deviceidle whitelist +{F}", f"appops set {F} SYSTEM_ALERT_WINDOW allow"): sh(c)
    prefs(F, "farida", {"nas": "http://10.0.2.2:8973", "home24": "10.0.2.", "key": "c" * 64, "role": "car"}); prefs(F, "farida_car", {"dbgUsb": True, "dbgWifi": False, "hotspot": False}); prefs(F, "kind", {"k": "car"})
    Q0 = "JSON.stringify([!!document.getElementById('kidLink'), window.FaridaKid && FaridaKid.carNew, FaridaNative.role(), FaridaNative.carNew()])"; os.path.exists(os.path.join(H, "home.json")) and os.remove(os.path.join(H, "home.json"))
    LV = (("SYSTEM_ALERT_WINDOW", "اسمح لها تفتح الخرايط والأغاني"), ("GET_USAGE_STATS", "اسمح لها تعرف إن الخريطة قدامك"), ("REQUEST_INSTALL_PACKAGES", "اسمح لها تحدّث نفسها"), ("WRITE_SETTINGS", "اسمح لها تفتح الهوت سبوت"))
    sh("".join(f"appops set {F} {p} deny; " for p, _ in LV) + f"am start -n {F}/.MainActivity")
    LEAVE = lambda: any(w in texts() for _, w in LV) or "GrantPermissions" in top()
    need("a new box: the link first, as on every device", until(lambda: js(F, "!!document.getElementById('kidLink') && FaridaKid.carNew") is True, 60, 3), [texts()[:6], js(F, Q0)]); shot("car-first"); time.sleep(8); need("and nothing is asked of him before it", not LEAVE(), [top(), texts()[:6]])
    json.dump({"app": 1, "role": "car"}, open(os.path.join(H, "home.json"), "w")); need("the house says it is his car: her card is gone by itself", until(lambda: js(F, "!document.getElementById('kidLink') && !FaridaNative.carNew() && document.readyState === 'complete'") is True and pref(F, "farida", "carIn") == "true", 60, 3), [texts()[:6], js(F, Q0), pref(F, "farida", "carIn")])
    for p, w in LV: need("with no laptop: she asks for one leave at a time: " + p, until(lambda: w in texts(), 60, 3), texts()[:5]); shot("mic-leave-" + p); sh(f"input keyevent 4; appops set {F} {p} allow; am start -a android.settings.SETTINGS"); time.sleep(2); sh(f"am start -n {F}/.MainActivity"); time.sleep(2)
    time.sleep(6); need("and then no more", not any(w in texts() for _, w in LV), texts()[:5]); js(F, "localStorage.removeItem('farida_mic_own'); 1"); time.sleep(7); sh(f"am force-stop {F}"); time.sleep(2)
    Q = "JSON.stringify([Ears.state, document.visibilityState, FaridaNative.micNow(), Ears.hang.n, Ears.hang.last, Ears.n, Math.round(performance.now() / 1000), FaridaCar.on])"; MAIN = f"am start -n {F}/.MainActivity"
    def see(tag, n=1, step=6):
        for i in range(n): say(tag, [js(F, Q), top()[-40:]]); time.sleep(step if n > 1 else 0)
    on = lambda: js(F, "window.Ears && Ears.state === 'on' && Ears.n > 50") is True
    OWN = lambda: js(F, "Ears.hang.own"); HOME = "am start -a android.settings.SETTINGS"
    sh(MAIN); ok = until(on, 60, 2); need("in front, not touched: she hears, by her page's own request", ok and OWN() is False, js(F, Q)); sh(HOME); time.sleep(5); n0 = js(F, "Ears.n"); time.sleep(5); need("and behind another app", on() and js(F, "Ears.n") > n0, js(F, Q))
    sh(f"am force-stop {F}"); time.sleep(2); sh(MAIN + "; sleep 1; " + HOME); t0 = time.time(); ok = until(on, 90, 2); say("begun behind another app: seconds till she hears, and whose recording", [round(time.time() - t0), OWN(), top()[-40:]]); need("begun behind another app she hears too", ok, js(F, Q)); n0 = js(F, "Ears.n"); time.sleep(20); n1 = js(F, "Ears.n"); need("fifty looks a second go on coming", isinstance(n1, int) and isinstance(n0, int) and n1 - n0 > 700, [n0, n1, js(F, Q)])
    js(F, "window.__old = 1; Ears.hang.ms = 3000; Ears.rest(true); window.__g = navigator.mediaDevices.getUserMedia; navigator.mediaDevices.getUserMedia = () => new Promise(() => {}); localStorage.removeItem('farida_mic_own'); setTimeout(() => Ears.rest(false), 500); 1"); time.sleep(2); ok = until(on, 40, 2); need("a request of her page that nobody answers: Android's own recording", ok and OWN() is True, js(F, Q)); js(F, "Ears.rest(true)"); time.sleep(3); need("and it ends when she rests", "rec" not in str(js(F, "FaridaNative.micNow()")).replace("record", ""), js(F, Q))
    hal = [x.split()[0] for x in sh("ps -A -o PID,NAME").splitlines() if "hardware.audio" in x]; sh(f"am force-stop {F}"); time.sleep(2); sh("kill -STOP " + " ".join(hal)); sh(MAIN); time.sleep(45); see("the box's sound is held"); st = js(F, "Ears.state"); last = js(F, "Ears.hang.last"); say("meanwhile she is, and the box's own word", [st, last])   # (Android itself gives no answer then, once not even her page did, once it had begun its sound again: what counts is that she comes back, below)
    sh("kill -CONT " + " ".join(hal)); t0 = time.time(); ok = until(on, 200, 4); say("seconds till she hears again", [round(time.time() - t0), OWN()]); need("the box's sound is back: she hears again by herself", ok, js(F, Q))
    adb("reboot"); time.sleep(10); adb("wait-for-device", t=200); until(lambda: sh("getprop sys.boot_completed").strip() == "1", 240, 2); adb("root"); time.sleep(3); adb("wait-for-device"); sh(HOME); need("after a restart of the box she hears, with no touch", until(on, 150, 4), [js(F, Q), OWN(), top()[-40:]]); need("no crash at all", crashes(F) == 0, crashes(F))
    act = lambda o: js(F, "window.FaridaCarNative.act(" + json.dumps(json.dumps(o)) + ")")   # (what CarHands did, with no such service in the file: who is in front, opening from behind, the box's home)
    sh(HOME); time.sleep(6); need("she knows which app is in front", "com.android.settings" in str(act({"do": "top"})), act({"do": "top"})); need("the page is told that there is no hand on the screen", '"plain"' in str(act({"do": "hands"})) and js(F, "!window.FaridaCarTools || !/car_tap|car_screen/.test(JSON.stringify(FaridaCarTools))") is True, act({"do": "hands"}))
    a = act({"do": "app", "name": "contacts"}); need("from behind another app she opens one", until(lambda: "contacts" in top().lower(), 20, 2), [a, top()]); a = act({"do": "gesture", "what": "home"}); need("and the box's home", until(lambda: "auncher" in top(), 20, 2), [a, top()]); need("she says what she can't", '"ok":false' in str(act({"do": "gesture", "what": "back"})), act({"do": "gesture", "what": "back"}))
    shutil.copy(os.path.join(APKS, "one-1004.apk"), os.path.join(H, "dist", "farida.apk")); b = open(os.path.join(APKS, "one-1004.apk"), "rb").read(); json.dump({"versionCode": 1004, "sha256": hashlib.sha256(b).hexdigest()}, open(os.path.join(H, "dist", "farida-version.json"), "w"))
    for n in range(3):
        sh(f"am force-stop {F}"); time.sleep(3); sh(MAIN); ok = until(lambda: ver(F) == 1004 or asks(), 110, 3)
        if ok: break
    need("the car's update by itself, no question", ver(F) == 1004 and not asks(), f"on {ver(F)} {asks()}"); sh(MAIN); need("and she hears after it", until(on, 90, 3), js(F, Q)); need("no crash at the end", crashes(F) == 0, crashes(F))
    print("LOG\n" + "\n".join(l[6:230] for l in adb("logcat", "-d", t=60).splitlines() if re.search(r"Farida\s*:.*(diag|mic)|TimeCheck timeout", l))[-5000:])

def car():
    A = sh("getprop ro.product.cpu.abilist"); say("chips", A.strip())
    def put(apk): a = adb("install", "-r", "-g", os.path.join(APKS, apk), t=400); say("installed " + apk, a.strip()[-90:]); return "Success" in a
    def give(p):   # install.ps1's own lines
        for c in (f"pm grant {p} android.permission.WRITE_SECURE_SETTINGS", f"appops set {p} WRITE_SETTINGS allow", "settings put global hidden_api_policy 1", f"dumpsys deviceidle whitelist +{p}", *([f"appops set {p} {x} allow" for x in ("SYSTEM_ALERT_WINDOW", "REQUEST_INSTALL_PACKAGES", "GET_USAGE_STATS")] if p == F else [])): sh(c)   # (the three leaves: the one Farida's alone)
    def hands(): return sh("settings get secure enabled_accessibility_services").strip()
    put("car-1000.apk"); give(CAR); prefs(CAR, "farida", {"nas": "http://10.0.2.2:8973", "home24": "10.0.2.", "key": "c" * 64}); prefs(CAR, "farida_car", {"dbgUsb": True, "dbgWifi": False, "hotspot": True}); raw(CAR, "files/tsnet/check.txt", "her-node")
    sh(f"am start -n {CAR}/com.claudecall.farida.MainActivity"); time.sleep(20); need("main's build of the car's app runs (what is on the box now)", CAR in top(), top()); put("car-1001.apk"); need("the next number of it goes over it, its key kept", ver(CAR) == 1001 and pref(CAR, "farida", "key") == "c" * 64, ver(CAR)); time.sleep(5)
    sh(f"am start -n {CAR}/com.claudecall.farida.MainActivity"); time.sleep(30); shot("car-before"); need("the car's app of before runs", CAR in top(), top()); need("its hands rest till he asks for something (182)", "CarHands" not in hands(), hands()); say("its service", svc(CAR, ".KeepService"))
    put("one-1002.apk"); give(F); need("the one Farida gave itself no part yet", not parts(), parts())
    sh(f"am start -n {F}/.Pick --es kind car"); ok = until(lambda: pref(F, "kind", "k") == "car", 60, 2); shot("car-picked"); ok or print("    why:", texts()[:5], "\n      ".join([""] + [l[6:260] for l in adb("logcat", "-d", t=60).splitlines() if "hand:" in l or ("claudecall" in l and re.search(r"Killing|has died|START u0|depends on provider|ActivityTaskManager|AndroidRuntime", l))][-40:])); need("it became the car by the cable's word", ok, [pref(F, "kind", "k"), texts()[:5]])
    hand = sh(f"cat /data/data/{CAR}/no_backup/mark_hand; ls -l /data/data/{CAR}/shared_prefs | grep -i hand"); need("the app of before wrote that it gave all", hand.startswith("gave"), hand)   # (Jan 1, 2027: one run of three lost this word, and five minutes later there would have been two of her)
    need("her key came over", pref(F, "farida", "key") == "c" * 64); need("his choices came over", pref(F, "farida_car", "dbgWifi") == "false" and pref(F, "farida_car", "hotspot") == "true"); need("her files came over", sh(f"cat /data/data/{F}/files/tsnet/check.txt").strip() == "her-node", pref(F, "kind", "took"))
    need("she runs as the car", until(lambda: F + "/.MainActivity" in top() or "GrantPermissions" in top(), 40, 2), top()); time.sleep(25); shot("car-after"); need("the car's parts are open and the TV's aren't", "CarSettings" in open_parts() and not [x for x in parts() if ".tv." in x], [open_parts(), parts()])
    need("no service of hers on the screen", F + "/" not in hands(), hands()); sh("settings put global adb_wifi_enabled 0"); say("the box's hotspot", sh("dumpsys wifi | grep -i -m3 'mWifiApState\\|SoftAp'").strip()[:200])
    say("its service", svc(F, ".KeepService")); still = lambda: svc(CAR, ".KeepService") in ("not running", "waiting") and svc(CAR, ".TsService") in ("not running", "waiting"); t0 = time.time(); ok = until(still, 60, 3) and (time.sleep(8) or still()); ok or print("    why:", sh(f"ps -A -o PID,ETIME,NAME | grep faridacar; cat /data/data/{CAR}/no_backup/mark_hand; echo; dumpsys activity services {CAR}")[:5000]); need("the app of before stands still", ok, [round(time.time() - t0), pid(CAR), svc(CAR, ".KeepService"), svc(CAR, ".TsService")])   # (Android starts a service it was told to keep once more, some seconds later; that one finds the mark and ends itself: waited for, then looked at again)
    sh(f"am start -n {CAR}/com.claudecall.farida.MainActivity"); need("its icon opens the one Farida", until(lambda: top().startswith(F + "/"), 20, 2), [top(), sh("dumpsys activity activities | grep -i -m6 claudecall").strip()[:600]])
    time.sleep(9); sh("input keyevent 3"); time.sleep(2); sh(f"am start -n {F}/.CarSettings"); ok = until(lambda: "CarSettings" in top(), 25, 1); time.sleep(3); shot("car-settings"); ok or print("    why:", top(), "\n      ".join([""] + [l[6:260] for l in adb("logcat", "-d", t=60).splitlines() if "claudecall" in l and re.search(r"Killing|has died|START u0|ActivityTaskManager|AndroidRuntime", l)][-25:])); need("the car's settings open", ok and "CarSettings" in top(), texts()[:6]); say("debugging as her settings read it", [x for x in texts() if "USB" in x and "Wireless" in x]); need("with the cable's leaves given nothing is asked of him there", not any("اسمح لها" in x for x in texts()), texts()[:8]); sh("input keyevent 4")
    p = pid(F); sh(f"kill -9 {p}"); need("back by herself after her process is ended", until(lambda: pid(F) not in ("", p), 60, 2)); need("no crash at all", fell() == 0, fell())
    adb("reboot"); time.sleep(10); adb("wait-for-device", t=200); until(lambda: sh("getprop sys.boot_completed").strip() == "1", 240, 3); adb("root"); time.sleep(5); adb("wait-for-device"); need("after a restart she is there", until(lambda: pid(F), 90, 3)); time.sleep(15); shot("car-restart")
    sh("am start -a android.settings.SETTINGS"); time.sleep(8); cap = [x.strip()[:150] for x in sh(f"dumpsys activity processes {F}").splitlines() if "apability" in x][:4]   # (something else in front, as Maps is: does she still have the mic (M) and the place (L)?)
    need("with something else in front her service may still hear", any(re.search(r"[cC]urCapability=\S*M", x) for x in cap), [cap, svc(F, ".KeepService")])
    need("after a restart the app of before still stands still", svc(CAR, ".KeepService") == "not running", svc(CAR, ".KeepService"))
    def old(): return CAR in top() or print("    why:", sh(f"date; date +%s; cat /data/data/{CAR}/no_backup/mark_hand; echo; ls /data/data/{CAR}/files | head -60; dumpsys package {F} | grep -m3 'enabled='"), "\n      ".join([""] + [l[6:250] for l in adb("logcat", "-d", t=60).splitlines() if "claudecall" in l and re.search(r"START u0|Killing|has died|ActivityTaskManager|AndroidRuntime|kill switch|hand:", l)][-60:])) or False   # (its screen up? else what it holds of the hand-over, and Android's word)
    sh(f"pm disable-user --user 0 {F}"); sh(f"am start -n {CAR}/com.claudecall.farida.MainActivity"); time.sleep(15); need("the way back by the cable: the one Farida asleep, the app of before is itself", old() and "foreground" in svc(CAR, ".KeepService"), [top(), svc(CAR, ".KeepService")])
    sh(f"am force-stop {CAR}; pm enable {F}"); sh(f"am start -n {F}/.MainActivity"); time.sleep(10); need("and forward again", F in top() and pref(F, "farida", "key") == "c" * 64, top())
    adb("uninstall", F); sh(f"am start -n {CAR}/com.claudecall.farida.MainActivity"); time.sleep(20); need("the way back: without the one Farida the app of before is itself again, with her key", old() and pref(CAR, "farida", "key") == "c" * 64, top())
    adb("uninstall", CAR); adb("install", os.path.join(APKS, "one-1002.apk"), t=400); unlock(); sh(f"am start -n {F}/.MainActivity"); pick("عربية", "car-new"); need("a box that doesn't look like a car asks once more", any("دوس عليها تاني" in x for x in texts()) and pref(F, "kind", "k") == "", texts()[:4]); tap("عربية"); until(lambda: pref(F, "kind", "k") == "car", 30)
    ok = until(lambda: any("امسح الكود ده بموبايلك" in x for x in texts()), 90, 3); shot("car-new-qr"); time.sleep(8); need("a new box: the QR first, and nothing of Android's is asked before the link", ok and "ermission" not in top() and "RECORD_AUDIO" not in given(), [top(), texts()[:6]])
    post(_board_pair=[200, {"ok": True, "only": "car", "kind": "car"}]); code(); need("a new box: linked as the car with his code", until(lambda: pref(F, "farida", "carIn") == "true", 40, 2), texts()[:6]); ok = until(lambda: "ermission" in top() or any("اسمح لها" in x for x in texts()), 60, 2); shot("car-new-asks"); say("what Android said", [l[6:200] for l in adb("logcat", "-d", t=60).splitlines() if "ermission" in l and ("farida" in l or "GrantPerm" in l)][-8:]); need("a new box: Android asks for the car's leave", ok, [top(), texts()[:4], given()])

def tv():
    say("chips", sh("getprop ro.product.cpu.abilist").strip()); import base64, threading
    def put(apk): a = adb("install", "-r", "-g", os.path.join(APKS, apk), t=400); say("installed " + apk, a.strip()[-90:]); return "Success" in a
    R0 = "uid=0" in sh("id"); say("root", R0); kd = lambda: pref(F, "kind", "k") == "tv" if R0 else any(".tv." in x for x in parts())   # (a TV image that gives no root: what Android offers says it)
    put("oldtv-1000.apk"); R0 and prefs(TV, "tv", {"nas": "http://10.0.2.2:8973", "ss_last": "check", "ss_hide_wait": "kept"}); put("oldtv-1001.apk"); need("the next Claude TV goes over what the TV has now", ver(TV) == 1001 and (not R0 or pref(TV, "tv", "ss_last") == "check"), ver(TV)); put("one-1002.apk"); need("the one Farida gave itself no part yet", not parts(), parts())
    l = sh("cmd package query-activities --brief -a android.intent.action.MAIN -c android.intent.category.LEANBACK_LAUNCHER"); need("she is on the TV's home", F + "/" in l, re.findall(r"com\.claudecall\S+", l))
    sh(f"am start -n {F}/com.claudecall.farida.Pick --es kind tv"); need("it became a TV by the house's word", until(kd, 60, 2), texts()[:5]); not R0 or need("the TV's settings came over", pref(F, "tv", "ss_last") == "check" and pref(F, "tv", "nas") != "", pref(F, "kind", "took")); time.sleep(6); shot("tv-first")
    need("the TV's parts are open and the car's aren't", len([x for x in parts() if ".tv." in x]) >= 2 and "CarSettings" not in open_parts(), [parts(), open_parts()])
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
    # Jan 2, 2027: what it is, then his code, and only then her screen; her number on it and her new build on its way; the cameras shut from his phone
    def house_says(**k): json.dump({"/" + n.replace("__", "/") + ".json": v for n, v in k.items()}, open(os.path.join(H, "get.json"), "w"))
    def press(*k): [(sh(f"input keyevent {x}"), time.sleep(.6)) for x in k]
    def posts():
        try: return open(os.path.join(H, "posts.log"), encoding="utf-8").read().splitlines()
        except OSError: return []
    on = lambda w, s=20: bool(until(lambda: any(w in x for x in texts()), s, 1.5))
    need("then it asks for his code, and says where it is", on("اربط التلفزيون", 40) and top().startswith(F + "/") and "LiveActivity" not in top(), [top(), texts()[:8]]); shot("tv-code"); need("no QR and no Android question on a TV", not any("Tailscale" in x for x in texts()) and "ermission" not in top(), texts()[:8])
    json.dump({"/board/pair": [403, {"error": "الكود مش مظبوط أو عدّى وقته"}]}, open(os.path.join(H, "post.json"), "w")); n = len(posts()); press(8, 9, 10, 11, 67, 11, 12, 13); need("a wrong code is said on the screen", on("الكود مش مظبوط", 60), texts()[:8]); shot("tv-code-no")
    p = posts()[n:]; need("it was sent as a TV's, by the remote's digits", len(p) == 1 and '"kind":"tv"' in p[0] and '"code":"123456"' in p[0], p)
    house_says(live=[403, {"error": "shut", "shut": "cams"}], clips=[403, {"error": "shut", "shut": "cams"}], tv__app=[200, {"st": "", "v": 1002, "look": "", "cams": 0}]); json.dump({"/board/pair": [200, {"ok": True, "only": "tv", "kind": "tv"}]}, open(os.path.join(H, "post.json"), "w"))
    press(23, 21, 23, 19, 23, 22, 23, 20, 23, 23); need("the pad on the screen and OK: linked, and her screen", until(lambda: "LiveActivity" in top(), 60, 2), [top(), texts()[:8], posts()[-1:]]); need("the cameras he shut stay shut, with the reason", on("الكاميرات مقفولة على التلفزيون"), texts()[:8]); shot("tv-shut")
    need("her number alone on the screen", "الإصدار 1002" in texts(), texts()); house_says(live=[403, {"error": "shut", "shut": "cams"}], tv__app=[200, {"st": "", "v": 1002, "look": "mine", "cams": 0}]); press(21); shot("tv-number"); press(23); need("OK on it looks for a newer one", on("دي آخر نسخة"), texts()[:8])
    def coming(mb, look="go"): house_says(live=[403, {"error": "shut", "shut": "cams"}], tv__app=[200, {"st": mb if mb == "in" else f"{mb}000000/75000000", "v": 1003, "look": look, "cams": 0}])
    coming(27, ""); need("her new build on its way, in the words of every app", on("فريدة الجديدة بتنزل") and "36%" in texts() and "27 من 75 ميجا" in texts(), texts()[:10]); shot("tv-upd"); coming("in", ""); need("then it is put on", on("فريدة الجديدة بتتركّب") and "ثواني وراجعة" in texts(), texts()[:8]); shot("tv-upd-in")
    press(4); time.sleep(3); need("a key puts it away and her screen stays", "LiveActivity" in top() and not any("فريدة الجديدة" in x for x in texts()), [top(), texts()[:8]])
    press(4); sh(f"am start -n {F}/com.claudecall.farida.Tv"); time.sleep(6); need("linked: never asked again", "LiveActivity" in top(), [top(), texts()[:6]])
    house_says(live=[403, {"error": "the TV only", "gone": 1}], tv__app=[200, {"st": "", "v": 1002, "look": "", "cams": 0}]); press(4); time.sleep(3); press(4); time.sleep(2); sh(f"am start -n {F}/com.claudecall.farida.Tv"); need("its link undone on his phone: it says so", on("اتفك ربطه"), texts()[:8]); press(4); sh(f"am start -n {F}/com.claudecall.farida.Tv"); need("and asks for a code again", on("اربط التلفزيون", 30), [top(), texts()[:8]]); need("no crash in all of it", fell() == 0, fell())
try: {"car": car, "mic": mic, "tv": tv, "phone": phone, "board": board, "girls": girls, "tablet": tablet, "one": one, "away": away}[WHAT]()
finally:
    if WHAT in ("tablet", "one", "away", "car", "tv"):   # (why she ended, every time she did, in the log itself)
        for m in re.finditer(r"^(\S+ \S+)\.\d+ +(\d+) +(\d+) F (?:libc|AndroidRuntime) *: (?!.*\(tsnet\))(.*)$", adb("logcat", "-d", "-b", "crash", t=60), re.M):   # (a native fall whose own trace the page's engine keeps to itself: what was going on in those seconds, and the thread's name)
            a = [l for l in adb("logcat", "-d", t=60).splitlines() if f" {m[2]} " in l[:40] and not re.search(r"avc:|OpenGL", l)]; i = next((n for n, l in enumerate(a) if l.startswith(m[1]) and m[4][:30] in l), len(a)); print("BEFORE THE FALL", m[4][:120], "\n  " + "\n  ".join(x[:240] for x in a[max(0, i - 45):i + 4])); break
        print("CRASHES\n" + "\n".join(l[:260] for l in adb("logcat", "-d", "-b", "crash", t=60).splitlines()[:90])); print("ENDS\n" + "\n".join(l.strip()[:260] for l in sh(f"dumpsys activity exit-info {F}").splitlines() if "reason=" in l or "description=" in l)[:5000])
    open(os.path.join(OUT, "logcat.txt"), "w").write(adb("logcat", "-d", t=60)[-3_000_000:]); house.kill()
    pics(); print("\nRESULT " + WHAT); [print(f"  {k}: {v}") for k, v in R]
if BAD: print("FAILED: " + "; ".join(BAD)); sys.exit(1)
