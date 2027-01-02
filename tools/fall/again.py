"""Opens her on a phone, goes to the home screen, waits: round after round, and counts how often her app fell and how often Android refused the camera (argv: apks, out, the apk, rounds)"""
import sys
apks, out, apk, rounds = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]); sys.argv = ["check.py", apks, out, "one"]
__file__ = __import__("os").path.abspath("android/tests/emu/check.py")
src = open("android/tests/emu/check.py").read(); i = src.index('\ntry: {"car": car'); exec(compile(src[:i], "check.py", "exec"))
def log(buf="main"): return adb("logcat", "-d", "-b", buf, t=60)
try:
    sh("wm user-rotation lock 0"); say("installed", adb("install", "-r", "--abi", "arm64-v8a", os.path.join(APKS, apk), t=400).strip()[-40:]); open_(20); pick("موبايل", "fall-pick"); time.sleep(15)
    post(_board_pair=[200, {"ok": True, "only": "place", "lan": "http://10.0.2.2:8973"}], _board_fix=[200, {"ok": True, "on": False}]); [sh(f"pm grant {F} android.permission.{x}") for x in ("CAMERA", "RECORD_AUDIO", "ACCESS_FINE_LOCATION", "ACCESS_COARSE_LOCATION", "POST_NOTIFICATIONS")]
    prefs(F, "board", {"paired": False, "nas": "http://10.0.2.2:8973"}); code(); say("linked", until(lambda: pref(F, "board", "paired") == "true", 60, 2)); time.sleep(25); falls = refused = opened = 0
    for n in range(rounds):
        sh(f"am force-stop {F}; rm -rf /data/data/{F}/app_webview"); adb("logcat", "-c"); adb("logcat", "-b", "crash", "-c"); open_(8 + n % 4); p = pid(F); sh("input keyevent 3"); time.sleep(32); L = log(); c = log("crash"); q = pid(F)
        r = L.count("openCamera: \n") or len(re.findall(r"CameraAccessException: CAMERA_DISABLED", L)); m = re.findall(r"F libc +: (.*)", c); m = [x for x in m if "tsnet" not in x]; o = len(re.findall(r"connect call \(PID \d+ \"com\.claudecall\.farida\"", L)) or len(re.findall(r"CameraService.*claudecall\.farida", L)); falls += bool(m); refused += r
        print(f"  round {n + 1}: refused behind another app {r}, camera lines {o}, process {p} -> {q}", "| FELL: " + m[0][:110] if m else "", flush=True)
    for n in range(3):   # she stays in front: her eyes do open; then the home button: they are closed, and open again when she is back
        sh(f"am force-stop {F}; rm -rf /data/data/{F}/app_webview"); adb("logcat", "-c"); adb("logcat", "-b", "crash", "-c"); open_(45); con = lambda: len(re.findall(r'connect call \(PID \d+ "com\.claudecall\.farida"', log())); a = con(); sh("input keyevent 3"); time.sleep(12); b = con(); cut = len(re.findall(r"disconnect: Disconnected client for camera \d+ for PID", log())); open_(12); print(f"  in front {n + 1}: opened {a}, more behind another app {b - a}, closed {cut}, opened when back {con() - b}, refused {len(re.findall(r'CameraAccessException: CAMERA_DISABLED', log()))}", "| FELL" if "destroyed mutex" in log("crash") else "", flush=True)
    say("rounds", rounds); say("refused", refused); say("FELL", falls)
finally: house.kill()
