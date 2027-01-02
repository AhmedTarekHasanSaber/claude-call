"""Opens her on a phone and looks at her eyes: in front, behind the home screen, and back (argv: apks, out, the apk, rounds)"""
import sys
apks, out, apk, rounds = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]); sys.argv = ["check.py", apks, out, "one"]
__file__ = __import__("os").path.abspath("android/tests/emu/check.py")
src = open("android/tests/emu/check.py").read(); i = src.index('\ntry: {"car": car'); exec(compile(src[:i], "check.py", "exec"))
def log(buf="main"): return adb("logcat", "-d", "-b", buf, t=60)
try:
    sh("wm user-rotation lock 0"); say("installed", adb("install", "-r", "--abi", "arm64-v8a", os.path.join(APKS, apk), t=400).strip()[-40:]); open_(20); pick("موبايل", "fall-pick"); time.sleep(15)
    post(_board_pair=[200, {"ok": True, "only": "place", "lan": "http://10.0.2.2:8973"}], _board_fix=[200, {"ok": True, "on": False}]); [sh(f"pm grant {F} android.permission.{x}") for x in ("CAMERA", "RECORD_AUDIO", "ACCESS_FINE_LOCATION", "ACCESS_COARSE_LOCATION", "POST_NOTIFICATIONS")]
    prefs(F, "board", {"paired": False, "nas": "http://10.0.2.2:8973"}); code(); say("linked", until(lambda: pref(F, "board", "paired") == "true", 60, 2)); time.sleep(25); falls = refused = opened = 0
    Q = "JSON.stringify({cam: Senses.cam, src: !!Senses.video.srcObject, hidden: document.hidden, f: FaridaKid.f, no: FaridaKid.no('face'), age: Math.round(performance.now() / 1000), asleep: !!window.FaridaAsleep, paired: FaridaNative.kidPaired()})"
    con = lambda: len(re.findall(r'connect call \(PID \d+ "com\.claudecall\.farida"', log())); ref = lambda: len(re.findall(r"CameraAccessException: CAMERA_DISABLED", log()))
    for n in range(rounds):
        sh(f"am force-stop {F}"); adb("logcat", "-c"); adb("logcat", "-b", "crash", "-c"); open_(8)
        for k in range(8): time.sleep(7); v = js(F, Q); print(f"  {n + 1} in front", top()[-40:], v, "asked", con(), "refused", ref(), flush=True); 
        sh("input keyevent 3"); time.sleep(8); print(f"  {n + 1} behind", js(F, Q), "asked", con(), "refused", ref(), flush=True); open_(3)
        for k in range(3): time.sleep(5); print(f"  {n + 1} back", js(F, Q), "asked", con(), "refused", ref(), "FELL" if "destroyed mutex" in log("crash") else "", flush=True)
finally: house.kill()
