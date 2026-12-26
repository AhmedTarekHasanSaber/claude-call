"""«فريدة» in his car (he asked Dec 26: «عايز فريدة تشتغل في العربية وأنا سايق»; AGREEMENTS «فريدة in the car»): the house lets in ONE more device, by its own key, with the role «car».
· It is let in only after `house farida pair car` (10 minutes, the home Wi-Fi only): the first new key in them. Never by itself (the tablet's place is another thing: farida.json).
· The role is the house's word: her app there shows and does what fits a car because home.json / conf.json say «car». The box itself has no name of its own.
· What it may ask is a list (GET, POST): her settings, the house's reports, her name's second hearing, an answer from the house. No cameras, no clips, no children's star, no voices, no
  faces, no meeting. Since build 129 (he said on the phone, Dec 26: «الذاكرة والأوامر») her memory to READ (nothing said in the car is written into it) and orders for the house:
  no camera in the box tells who speaks, so `allow` is the lock, here and not in her page: never a camera, and what cuts, deletes or moves something only with «أكيد؟» answered.
· Its state is its own: never the tablet's place on the Wi-Fi, never her problems, her numbers or her commands. RAM only but the key's hash (/data/farida_car.json, written once).
No place, no plate, no name here or in a log."""
import collections, hashlib, hmac, json, os, re, threading, time, uuid

FILE, WINDOW = "/data/farida_car.json", 600
GET = {"/farida/conf.json", "/farida/hb", "/farida/out", "/farida/again", "/farida/name/model.json", "/farida/mind.json"}
POST = {"/farida/diag", "/farida/hear", "/farida/think", "/farida/cmd", "/farida/devices"}
CONF = ("key", "voice", "lang", "call", "v", "models", "hear", "talk")
_lock = threading.Lock()
S = {"till": 0.0, "t": 0.0, "via": "", "v": 0, "ts": "", "dev": {}, "lines": collections.deque(maxlen=30), "asked": 0, "no": 0, "polled": 0.0, "rep": collections.deque(maxlen=8), "tk": {}, "ears": {"n": 0, "kb": 0, "names": 0, "sure": 0, "why": {}, "ms": collections.deque(maxlen=21)}, "hour": collections.deque(maxlen=12)}

def _hash(key): return hashlib.sha256(key.encode()).hexdigest() if re.fullmatch(r"[0-9a-f]{32,128}", str(key or "")) else ""

def _load():
    try:
        with open(FILE) as fh: d = json.load(fh)
        return d if isinstance(d, dict) else {}
    except (OSError, ValueError, RecursionError): return {}

def arm(now=None):
    now = now or time.time(); S["till"] = now + WINDOW
    return f"the car's place is open for {WINDOW // 60} min: the first new Farida that asks from the home Wi-Fi or his tailnet is the car's" + (" (the one let in before stays till then)" if _load().get("key") else "")

def forget():
    S["till"] = 0.0
    with _lock:
        try: os.remove(FILE)
        except OSError: pass
    return "the car's Farida is let out: it needs `pair car` again"

def is_car(key):
    h = _hash(key); k = str(_load().get("key") or "") if h else ""
    return bool(h and k and hmac.compare_digest(k.encode(), h.encode()))

def take(key, lan, now=None):
    """a key that is not the tablet's: the car's (True), let in now if its place is open; else False"""
    if is_car(key): return True
    now = now or time.time(); h = _hash(key)
    if not h or not lan: return False
    with _lock:
        if is_car(key): return True   # (the same box asking twice at once)
        if not now < S["till"]: return False
        try:
            fd = os.open(FILE + ".tmp", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
            with os.fdopen(fd, "w") as fh: json.dump({"key": h, "at": time.strftime("%F %T")}, fh)
            os.replace(FILE + ".tmp", FILE)
        except OSError: return False   # (not written: its place stays open)
        S["till"] = 0.0
    return True

def open_now(now=None): return (now or time.time()) < S["till"]

def seen(via, now=None, **k):
    """a word from the car; → minutes of silence before it when they were more than 10 (else 0)"""
    now = now or time.time(); was = S["t"]; S.update(t=now, via=via, **k); S["asked"] += 1
    return round((now - was) / 60) if was and now - was > 600 else 0

def heard(code, ans, ms, n=0):
    """what her ears at home made of a burst from the car: numbers only"""
    e = S["ears"]; e["n"] += 1; e["kb"] += n // 1024; e["ms"].append(int(ms)); w = str(ans.get("why") or "") if code == 200 else str(code); e["why"][w] = e["why"].get(w, 0) + 1
    if code == 200 and ans.get("name"): e["names"] += 1; e["sure"] += int(bool(ans.get("sure")))

def gate(path):
    """None = the car may ask for this, else (403, body)"""
    if path in GET or path in POST: return None
    S["no"] += 1
    return 403, {"error": "not for the car", "role": "car"}

def conf(c):
    """her settings, without what is the tablet's (its buttons, faces, meetings, apps, a recording of her name)"""
    out = {k: c[k] for k in CONF if k in c}; out["role"] = "car"
    if isinstance(c.get("name"), dict): out["name"] = {"rec": None, "mv": c["name"].get("mv", 0)}
    return out

def _flat(t): return " " + re.sub(r"\s+", " ", re.sub(r"[^\w\s]", " ", re.sub(r"[\u064B-\u0652\u0640]", "", str(t or "")).translate(str.maketrans("أإآةى", "اااهي")).lower())).strip() + " "
_CAMS = re.compile(r"كام[يا]*ر|كمير|camera|cctv| (?:ال)?بث | (?:ال)?(?:لايف|live) | cams? ")
_LOOK = re.compile(r" \S*(?:وري|شوف|فرج|اعرض|عرض|هات|show)\S* .*(?:باب|بوابه|شارع|جراج|مدخل|سلم|مراقبه)")   # «وريني الباب على التلفزيون» = a camera without its name
_KEEP = re.compile(r" \S{0,2}(?:سجل|احفظ|افتكر|اكتب)\S* .*(?:ميلاد|معلومه|ذاكر|ان )")   # nothing said in the car goes into her memory
# What needs no «أكيد؟» is what is listed here, and all the rest asks (the other way round, a list of dangerous words, let «واقفلي النت» and «ابعتيله رسالة» through)
_ASK = re.compile(r" (?:ايه|امتي|فين|مين|كام|ليه|ازاي|هل|اخبار|حاله|what|who|when|how|is) ")
_FUN = re.compile(r"تلفز|تليفز|صوت|اغن|اغاني|موسيق|مزيك|فيلم|مسلسل|كرتون|نور |لمب|اضاء|ياسمينا| tv |music|light|movie|volume")
_DO = re.compile(r" \S{0,3}(?:شغل|وطي|علي|طفي|قفل|افتح|وقف|كمل|ولع|نور|play|pause|stop|turn|open)\S* ")
_HEAVY = re.compile(r"قطع|فصل|مسح|حذف|بلوك|حظر|منع|عطل|انقل|نقل|حرك|بعت|رساله|اتصل|اشتري|ادفع|فلوس|راوتر|انترنت|واي ?فاي|باسورد|باسوورد|كلمه (?:ال)?سر|سيرفر|مكتب|ديسك|باب|بوابه|سخان|غاز|بوتاجاز|تكييف|ستارت|فورمات|تحديث|غير|شيل"
                    r"| (?:و|ال|عن |ل)*نت | (?:ال)?ناس |nas|router|wi ?fi|internet|password|restart|reboot|delete|remove|block|format|send|desk|door|update")

def risky(path, obj):
    """what cuts, deletes, sends or moves something: only after «أكيد؟»"""
    if path == "/farida/devices":
        a = [str(x) for x in obj.get("args") or []] if isinstance(obj.get("args"), list) else []
        return obj.get("op") == "act" and (obj.get("what") in ("pause", "sched") or (obj.get("what") == "desk" and (a[:1] or [""])[0] not in ("status", "stop")))
    t = _flat(str(obj.get("text") or "") + " " + str(obj.get("said") or ""))
    return bool(_HEAVY.search(t)) or not (_ASK.search(t) or (_FUN.search(t) and _DO.search(t)))

def allow(path, obj):
    """an order from the car → None: do it, or (code, body): 403 never from there, 409 ask him «أكيد؟» first (then the same with "sure": true)"""
    if not isinstance(obj, dict): return 400, {"error": "not json"}
    if path == "/farida/devices" and ("set" in obj or not (obj.get("op") == "net" or (obj.get("op") == "act" and obj.get("what") in ("desk", "pause", "resume", "sched")))): S["no"] += 1; return 403, {"error": "ده مابيتعملش من العربية"}
    if path == "/farida/cmd":
        t = _flat(str(obj.get("text") or "") + " " + str(obj.get("said") or ""))
        if _CAMS.search(t) or _LOOK.search(t): S["no"] += 1; return 403, {"error": "الكاميرات مابتتفتحش من العربية"}
        if _KEEP.search(t): S["no"] += 1; return 403, {"error": "الحفظ في الذاكرة مش من العربية، يقولهالها في البيت"}
    return (409, {"error": "محتاجة تأكيد", "ask": True}) if risky(path, obj) and obj.get("sure") is not True else None

def order(text, sure=False):
    """the order as the house's own Claude gets it: where it comes from, whether he confirmed it, and what it may never do for it"""
    return (str(text) + "\n(الطلب ده جاي بالصوت من فريدة في العربية، ومحدش متأكد مين اللي بيتكلم: ماتفتحش كاميرات ولا بث على أي شاشة، ولا تبعت صور ولا كلمات سر ولا معلومات خاصة عن حد، وماتقربش من الـ VPN، وماتسجلش حاجة في ذاكرة فريدة. "
            + ("هو اتسأل «أكيد؟» وقال أيوه على الطلب ده بالظبط: اعمله هو بس ومتزودش عليه. " if sure else "هو مااتسألش «أكيد؟»: لو تنفيذه فيه مسح أو قطع أو قفل خدمة أو تغيير إعدادات ماتعملهوش، وقول إنه محتاج يتأكد. ")
            + "رد في جملة أو اتنين يتسمعوا وهو سايق.)")

def answer(text, cid="", now=None): S["rep"].append({"id": str(cid or ""), "t": now or time.time(), "kind": "answer", "text": str(text or "").strip()[:2500]})
def listens(now=None): return (now or time.time()) - S["polled"] < 60

def mind(view, names):
    """her memory for the car: what the tablet reads, with the names (the box knows no faces), and without what she would ask each one or how she is with them"""
    ppl = view.get("people") or {}
    return {"people": {k: {"facts": (v.get("facts") or [])[-14:]} for k, v in ppl.items() if k in names}, "names": {k: [str(n.get("name") or "")[:40], n.get("role") or ""] for k, n in names.items() if n.get("name")},
            "kids": view.get("kids") or {}, "bd": view.get("bd") or {}, "house": view.get("house") or [], "self": view.get("self") or [], "lessons": view.get("lessons") or [], "gone": [], "at": view.get("at", 0)}

def report(text, now=None):
    """a report of the house, for a car that asked in the last minute (its own list: the tablet's isn't touched, and never an answer to what was asked there)"""
    now = now or time.time()
    if now - S["polled"] < 60 and str(text or "").strip(): S["rep"].append({"id": uuid.uuid4().hex[:12], "t": now, "kind": "report", "text": str(text).strip()[:1500]})

def out(since, now=None):
    now = now or time.time(); S["polled"] = now
    try: since = float(since or 0)
    except ValueError: since = 0.0
    return [x for x in list(S["rep"]) if x["t"] > since and now - x["t"] <= 900]

def diag_in(obj, keys, mask, now=None):
    """its own report (device, errors) → (code, body, the errors that are new)"""
    if not isinstance(obj, dict): return 400, {"error": "not json"}, []
    now = now or time.time(); d = obj.get("dev") if isinstance(obj.get("dev"), dict) else {}; new = []
    if d: S["dev"] = {k: re.sub(r"[^A-Za-z0-9 ._/:%+()\-]", "", str(d[k]))[:40] for k in keys if d.get(k) is not None}
    for raw in (obj.get("errors") if isinstance(obj.get("errors"), list) else [])[:40]:
        m = mask(raw) if isinstance(raw, str) else ""
        if not m: continue
        same = next((x for x in S["lines"] if x["e"] == m), None)
        if same: same["n"] += 1; same["t"] = round(now)
        else:
            S["lines"].append({"t": round(now), "e": m, "n": 1})
            if len(S["hour"]) < 12 or now - S["hour"][0] > 3600: S["hour"].append(now); new.append(m)   # (12 an hour to the log, as the tablet's)
    return 200, {"ok": True, "role": "car", "ctl": {"seq": 0, "cmd": ""}}, new

def view(now=None):
    """`house farida car`"""
    now = now or time.time(); d = _load()
    return json.dumps({"paired": bool(d.get("key")), "paired_at": d.get("at", ""), "open_for_s": max(0, int(S["till"] - now)), "seen_ago_s": int(now - S["t"]) if S["t"] else None,
                       "via": S["via"], "app": S["v"], "tailscale": S["ts"], "asked": S["asked"], "refused": S["no"], "device": S["dev"], "talk": S["tk"], "ears": {**{k: v for k, v in S["ears"].items() if k != "ms"}, "ms": sorted(S["ears"]["ms"])[len(S["ears"]["ms"]) // 2] if S["ears"]["ms"] else None}, "errors": list(S["lines"])}, ensure_ascii=False)
