"""The devices of hers that are nobody's pocket: his car's box and the TV (Jan 1, 2027, he said: «نفس التطبيق الواحد يبقى لكل الأجهزة بما فيهم التلفزيون والعربية … ياخد الصلاحيات من الـ control panel من جهاز الـ admin»).
Here: what each of them may do, as he switches it from his phone (rows «car» and «tv» among his devices), and which of her apps is on the TV: the one of before (com.claudecall.tv) or the one Farida.
· Everything is open till he shuts it, as it was before there was a switch. The lock is here in the house, not in the apps: a shut thing isn't sent, shown or answered.
· The car's three switches at its start (hotspot, USB and wireless debugging) go to the box with its settings, with the time he moved them: the box follows a newer word only, so what he chooses on
  the box itself stays too.
· The TV takes the one Farida on his word alone (`to_one`, `house tv one`): installed beside the app of before, which hands over what it holds and is put to sleep (kept: `back` wakes it).
· The TV is linked as every device (Jan 2, 2027): his code «اربط التلفزيون» typed on it; its key (the hash) is kept here. The house goes on knowing its TV by its address too, as ever.
farida_kinds.json (in /data, written on a change only): {"car": {n, f, at}, "tv": {n, f, at, one, key}}. Never a name of anybody, an address or a key in a log."""
import hashlib, hmac, json, os, re, threading, time, zipfile

FILE = "/data/farida_kinds.json"
CAR = [("hot", 1), ("usb", 1), ("adbw", 1), ("news", 1), ("cmd", 1), ("mind", 1), ("arrive", 1)]
TV = [("cams", 1), ("saver", 1), ("news", 1), ("arrive", 1), ("board", 1)]
KINDS = {"car": CAR, "tv": TV}
OLD, ONE, CLS = "com.claudecall.tv", "com.claudecall.farida", "com.claudecall.tv"
_lock = threading.Lock()
_d = {"read": None}


def _load():
    if _d["read"] is None:
        try:
            with open(FILE, encoding="utf-8") as fh: x = json.load(fh)
            _d["read"] = x if isinstance(x, dict) else {}
        except (OSError, ValueError, RecursionError): _d["read"] = {}
    return _d["read"]


def _save():
    os.makedirs(os.path.dirname(FILE), exist_ok=True)
    fd = os.open(FILE + ".tmp", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as fh: json.dump(_d["read"], fh, ensure_ascii=False)
    os.replace(FILE + ".tmp", FILE)


def row(k): return _load().get(k) or {}


def may(kind, x):
    """is this open there? (everything, till he shuts it)"""
    f = row(kind).get("f") or {}; return bool(f.get(x, dict(KINDS[kind]).get(x, 0)))


START = ("usb", "adbw", "hot")   # the car's three at its start: they live on the box, and it says how they stand
def switches(kind): return {x: int(may(kind, x)) for x, _ in KINDS[kind]}


def switch(kind, x, v, now=None):
    if kind not in KINDS or x not in dict(KINDS[kind]): raise ValueError("المفتاح ده مش موجود")
    with _lock:
        r = _load().setdefault(kind, {})
        if kind == "car" and x in START and _stands(): [r.get("f", {}).pop(y, None) for y in START]   # (it took those already, and may have moved on by his hand there: only the new one goes)
        r.setdefault("f", {})[x] = int(bool(v))
        if kind == "tv" or x in START: r["at"] = int((now or time.time()) * 1000)
        _save()
    return "✓ اتفتح" if v else "✓ اتقفل"


def name(kind, n):
    with _lock: _load().setdefault(kind, {})["n"] = n; _save()
    return "✓ اتحفظ"


SAID = {}   # how the last move of the TV ended, for its row (RAM)
def in_his_words(why):
    for k, w in (("is off", "التلفزيون مقفول: افتحه وجرّب تاني"), ("chips", "التلفزيون ده محتاج نسخة بشريحته، ولسه ما اتعملتش: القديم زي ما هو"), ("on the TV now", "فيه حاجة من بتوعنا شغالة عليه: جرّب بعد شوية"), ("comes first", "القديم محتاج يتحدّث الأول: استنى شوية وجرّب"), ("install", "مانزلتش على التلفزيون: القديم زي ما هو")):
        if k in why: return w
    return "ما اكتملتش: القديم زي ما هو"


BOX = {"cs": ""}   # (RAM: what the box said last)
def _stands():
    """the car's three as the box says they stand ("110.<the last word of his it took>"); {} while a newer word of his is on its way"""
    m = re.fullmatch(r"([01]{3})\.(\d{1,15})", BOX["cs"]); return dict(zip(START, map(int, m[1]))) if m and int(m[2]) >= int(row("car").get("at") or 0) else {}


def rows(car=None, tv=None, now=None, can=False):
    """for his page: [{id, kind, n, f, ago, v}] of the car (when one was let in) and the TV (when the house has one); car = (when it spoke last, its build), tv = the same"""
    now = now or time.time()
    def r(k, s): return {"id": k, "kind": k, "n": str(row(k).get("n") or ""), "main": False, "f": {**switches(k), **(_stands() if k == "car" else {})}, "ago": int((now - s[0]) / 60) if s[0] else None, "v": int(s[1] or 0), **({"one": int(one()), "can": int(can), "in": int(tv_in())} if k == "tv" else {}), **({"said": SAID[k]} if SAID.get(k) else {})}
    return ([r("car", car)] if car else []) + ([r("tv", tv)] if tv else [])


# ---- the car
def forget_car():
    """his «فك الربط» on the car's row: its key is out (farida_car), his switches and its name go too"""
    import farida_car
    farida_car.forget()
    with _lock: _load().pop("car", None); _save()


def car_conf():
    """what goes to the box with its settings: his three choices for its start, and when he moved them last ({} = he never did: the box's own stand)"""
    r = row("car"); f = {x: v for x, v in (r.get("f") or {}).items() if x in START}   # (only what he moved here)
    return {"at": r["at"], **f} if r.get("at") and f else {}


CAR_PATHS = {"/farida/news": "news", "/farida/cmd": "cmd", "/farida/devices": "cmd", "/farida/mind": "mind", "/farida/mind.json": "mind"}
def car_shut(path):
    """→ the switch he shut that this path of the car's needs, "" = open"""
    x = CAR_PATHS.get(path, ""); return x if x and not may("car", x) else ""


# ---- the TV: what of hers may come on it
TV_CMDS = {"live": "cams", "arrive": "arrive", "board": "board", "dreamnow": "saver", "photos": "saver", "photofix": "saver"}
def tv_shut(args):
    """a command for the TV (agent.tv) → the switch he shut that it needs, "" = open. Everything of hers that comes on it passes here"""
    c = str(args[0]) if args else ""
    x = TV_CMDS.get(c, "")
    if c in ("clipwith", "clip"): u = str(args[-1]); x = "news" if "/newstv/" in u else "" if ":32400/" in u else "cams"   # (a film of his own is his)
    return x if x and not may("tv", x) else ""


# its link: what the code gives is the TV's own asking (/live.json, /clips.json, /tv/app.json) from whatever address the router gives it. What the house does TO the TV (opens a screen, installs, the
# screensaver) goes over adb to its address, and no code gives that
def _hash(key): return hashlib.sha256(key.encode()).hexdigest() if re.fullmatch(r"[0-9a-f]{32,128}", str(key or "")) else ""
def tv_in(): return bool(row("tv").get("key"))
def is_tv(key):
    h, k = _hash(key), str(row("tv").get("key") or ""); return bool(h and k and hmac.compare_digest(k.encode(), h.encode()))
def tv_let(h):
    """his code was typed on the TV (farida_devices.let_in): this key is the TV's from now, the one before it isn't. False = it couldn't be written"""
    with _lock:
        r = _load().setdefault("tv", {}); was = r.get("key"); r["key"] = h
        try: _save()
        except OSError: r.pop("key") if was is None else r.update(key=was); return False
    return True
def tv_forget():
    """his «فك الربط»: the key alone; its switches, its name and which app is on it stay"""
    with _lock: _load().get("tv", {}).pop("key", None); _save()


def one(): return bool(row("tv").get("one"))
def pkg(): return ONE if one() else OLD
def comp(a): return f"{pkg()}/{CLS}.{a}"


def _ver(tv, p):
    t = str(tv("appver", p) or "").split("\n")[-1].strip(); return int(t) if t.isdigit() else 0


def _libs(apk):
    """the chips the APK has libVLC for"""
    try:
        with zipfile.ZipFile(apk) as z: return {n.split("/")[1] for n in z.namelist() if n.startswith("lib/") and n.endswith("/libvlc.so")}
    except (OSError, zipfile.BadZipFile): return set()


def to_one(tv, apk, v, first, log=lambda s: None, sleep=time.sleep):
    """first = the first number that can be a TV (dist/farida-version.json `kinds`, written by ship-kid.sh; 0 = this one can't). `house tv one`, his word only: the one Farida on the TV in place of Claude TV → (done, what happened). The TV has to be on. Nothing of the app of before is deleted"""
    if not first or v < first: return False, f"the one Farida the house holds ({v}) has no TV in it yet"
    if not str(tv("status") or "").startswith("on"): return False, "the TV is off"
    chips = str(tv("abi") or "").strip(); log(f"Farida TV: its chips: {chips or '?'}")
    if not set(chips.replace(" ", "").split(",")) & _libs(apk): return False, f"the one Farida has no library for this TV's chips ({chips or 'it did not say'}): Claude TV stays"
    if _ver(tv, OLD) and _ver(tv, OLD) < first: return False, f"Claude TV there is {_ver(tv, OLD)}: {first} hands over what it holds, so it comes first"
    if _ver(tv, ONE) < v:
        out = str(tv("install", apk, t=420) or "")
        if _ver(tv, ONE) < v: return False, "it didn't install: " + re.sub(r"\s+", " ", out)[-140:]
    tv("one-pick"); ok = False
    for n in range(30):
        sleep(2)
        if n == 15: tv("one-pick")   # (once more: an old set may be slow to begin)
        if "PhotoDream" in str(tv("one-state") or ""): ok = True; break   # (the TV's parts open only once it is a TV)
    if not ok: tv("close", ONE); return False, "it was installed but didn't become a TV: Claude TV stays"
    with _lock: _load().setdefault("tv", {})["one"] = 1; _save()
    tv("exempt"); tv("one-old", "sleep"); return True, f"the one Farida {v} is the TV's now; Claude TV sleeps there"


def back(tv):
    """`house tv back`: Claude TV again, with all it had"""
    tv("one-old", "wake")
    if not _ver(tv, OLD): return False, "Claude TV isn't on the TV"
    with _lock: _load().setdefault("tv", {}).pop("one", None); _save()
    tv("close", ONE); return True, "Claude TV is the TV's again"
