"""«فريدة» in his car (he asked Dec 26: «عايز فريدة تشتغل في العربية وأنا سايق»; AGREEMENTS «فريدة in the car»): the house lets in ONE more device, by its own key, with the role «car».
· It is let in only after `house farida pair car` (10 minutes, the home Wi-Fi only): the first new key in them. Never by itself (the tablet's place is another thing: farida.json).
· The role is the house's word: her app there shows and does what fits a car because home.json / conf.json say «car». The box itself has no name of its own.
· What it may ask is a list (GET, POST): her settings, the house's reports, her name's second hearing, an answer from the house. No cameras, no clips, no children's star, no voices, no
  faces, no meeting. Since build 129 (he said on the phone, Dec 26: «الذاكرة والأوامر») her memory and orders for the house; her memory to read AND write since Dec 29 («فريده العربيه ليها full access . read and write»):
  no camera in the box tells who speaks, so `allow` is the lock, here and not in her page: never a camera, and what cuts, deletes or moves something only with «أكيد؟» answered.
· Its state is its own: never the tablet's place on the Wi-Fi, never her problems, her numbers or her commands. RAM only but the key's hash (/data/farida_car.json, written once).
No plate, no name here or in a log; a place only his last arrival, in RAM (he asked for it on the house's map, Dec 26)."""
import collections, hashlib, hmac, json, os, re, threading, time, uuid

FILE, WINDOW = "/data/farida_car.json", 600
GET = {"/farida/conf.json", "/farida/hb", "/farida/out", "/farida/again", "/farida/name/model.json", "/farida/mind.json", "/farida/ui.json", "/farida/ui.zip", "/farida/news"}   # (news = his bulletin, Dec 31: news.json, its sounds and pictures, never the cameras' part)
POST = {"/farida/diag", "/farida/hear", "/farida/think", "/farida/cmd", "/farida/devices", "/farida/carmsg", "/farida/talk", "/farida/mind"}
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

def let(h):
    """his code was typed on the box (farida_places.more_pair, _lock held): its key is the car's from now, and the open place is closed"""
    try:
        fd = os.open(FILE + ".tmp", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, "w") as fh: json.dump({"key": h, "at": time.strftime("%F %T")}, fh)
        os.replace(FILE + ".tmp", FILE)
    except OSError: return False
    S["till"] = 0.0; return True

def paired(): return bool(_load().get("key"))
def open_now(now=None): return (now or time.time()) < S["till"]

LAST, LAST_EVERY, BORN = "/data/farida_car_last.json", 900, time.time()   # Jan 1, 2027: «never seen» after a restart of the house was read as «179 didn't reach it», and it had: the time of her last word is kept (one tiny write a quarter of an hour at most, only while she talks to the house)
def _last_keep(now, via):
    if now - S.get("last_w", 0) < LAST_EVERY: return
    S["last_w"] = now
    try:
        with open(LAST + ".tmp", "w") as fh: json.dump({"t": int(now), "via": via}, fh)
        os.replace(LAST + ".tmp", LAST)
    except OSError: pass
def last(now=None):
    """her last word to the house in words, whatever restarted since (to a quarter of an hour)"""
    now = now or time.time(); t = S["t"]
    if not t:
        try:
            with open(LAST) as fh: t = json.load(fh)["t"]
        except (OSError, ValueError, KeyError, TypeError): t = 0
    return (f"her last word: {time.strftime('%m-%d %H:%M', time.localtime(t))}" if t else "no word of hers is kept") + f"; the house's own counts are from {time.strftime('%m-%d %H:%M', time.localtime(BORN))} on"

def seen(via, now=None, **k):
    """a word from the car; → minutes of silence before it when they were more than 10 (else 0)"""
    now = now or time.time(); was = S["t"]; S.update(t=now, via=via, **k); S["asked"] += 1; _last_keep(now, via)
    return round((now - was) / 60) if was and now - was > 600 else 0

def heard(code, ans, ms, n=0):
    """what her ears at home made of a burst from the car: numbers only"""
    e = S["ears"]; e["n"] += 1; e["kb"] += n // 1024; e["ms"].append(int(ms)); w = str(ans.get("why") or "") if code == 200 else str(code); e["why"][w] = e["why"].get(w, 0) + 1
    if code == 200 and ans.get("name"): e["names"] += 1; e["sure"] += int(bool(ans.get("sure")))

def gate(path):
    """None = the car may ask for this, else (403, body)"""
    if (path in GET or path in POST) and not farida_kinds.car_shut(path): return None   # (and what he shut of the car's, Jan 1, 2027)
    S["no"] += 1
    return 403, {"error": "not for the car", "role": "car"}

PLACES = "/data/farida_places.json"
def places():
    """the one shared copy for every app of hers (he said Dec 26: «معلومات مشتركه فالعقل الرئيسي»): {home|work|shop: {"p": "lat,lon", "at": ms}} (the ones he adds by name: farida_places). Whoever uses it keeps no copy, logs no point"""
    import farida_places
    return {k: v for k, v in farida_places.known().items() if k in ("home", "work", "shop")}

def place(words):
    """`house farida place home|work|shop <lat>,<lon>` (or `off`): where his home, his work and the shop he buys the house's things from are, as he sent them (Dec 26: three Google Maps links). On the NAS only (mode 600) and on the car's box; the point
    is never in an answer, a log or git, and only the car's own settings carry it"""
    m = re.fullmatch(r"(home|work|shop)(?:\s+(off|(-?\d{1,2}\.\d{3,8}),\s*(-?\d{1,3}\.\d{3,8})))?", str(words or "").strip())
    if not m: return "place: home | work | shop, then <lat>,<lon> or off (nothing = is it kept)"
    import farida_places
    k = m.group(1)
    if not m.group(2): return f"{k}: " + ("kept" if k in places() else "not kept")
    try: farida_places.drop(k) if m.group(2) == "off" else farida_places.save({"id": k, "la": m.group(3), "lo": m.group(4)})
    except ValueError: return "not a place"
    return f"{k}: " + ("kept; the car and the tablet take it with their next settings" if k in places() else "forgotten here")

def conf(c, cw=None):
    """(cw = how his switches stand on the box, as its page says with each ask) her settings, without what is the tablet's (its buttons, faces, meetings, apps, a recording of her name)"""
    out = {k: c[k] for k in CONF if k in c}; out["role"] = "car"
    if isinstance(c.get("name"), dict): out["name"] = {"rec": None, "mv": c["name"].get("mv", 0)}
    import farida_places
    p = farida_places.conf()
    if p: out["places"] = p
    farida_kinds.box(cw=cw); out["box"] = farida_kinds.box_conf() or {}   # (always there: a house that knows none of it says nothing, and the box then opens what was shut) Jan 2, 2027: his switches of what the box does by itself (farida_kinds.DOES)
    a = acts()
    if a: out["acts"] = a; S["fetched"] = max(S.get("fetched", 0), a[-1]["id"])
    return out

# ---- the car's own orders from the house (Dec 31, he said «لما اقول لاي فريده شغليلي النشره عالعربيه تشتغل بالظبط زي نشره التابلت بس علي العربيه»):
# its own list, never the tablet's (conf.acts, as the tablet's; an id is the time in ms, so a restart of the house never goes back under the box's last one). RAM only.
ACTS, ACT_AGE = collections.deque(maxlen=6), 90   # (an order nobody took in 90 s is gone: nothing plays later by itself)
NEWS_ACK = {}   # news_on's id → (did it begin, why not), said by the box
STATS = collections.deque(maxlen=3000)   # the box's numbers, one line each (CarStats.java): RAM only, never on the disks
def act(cmd, now=None):
    now = now or time.time(); i = max(int(now), (ACTS[-1]["id"] + 1) if ACTS else 0)   # (seconds, as the tablet's: a house restart never goes back under the box's last one)
    ACTS.append({"id": i, "cmd": str(cmd), "arg": "", "t": now}); return i
def acts(now=None):
    now = now or time.time(); return [{"id": x["id"], "cmd": x["cmd"], "arg": x["arg"]} for x in list(ACTS) if now - x["t"] < ACT_AGE]
def _unact(i):
    for x in list(ACTS):
        if x["id"] == i: ACTS.remove(x)

# Jan 2, 2027 (he said «كل خصائصهم ووظايفهم يتم التحكم فيها من الموبايل الرئيسي»): two orders from the car's row on his phone, by the same list: look for an update at once, and go behind the map.
# The box says what came of it (carmsg «did»); the row shows it (farida_kinds.say)
HIS = ("update", "behind")
_his_run = threading.Lock()
def his(cmd, first=None, wait=75, more=60, sleep=time.sleep):
    """first = what the house does before it (its own look for the new build: the box takes it from here)"""
    if cmd not in HIS: raise ValueError("الأمر ده مش موجود")
    if not paired(): raise ValueError("مفيش عربية مربوطة")
    if time.time() - S["t"] > 120: raise ValueError("العربية مش شغالة دلوقتي" + ("، وهي بتدوّر على التحديث لوحدها أول ما تشتغل" if cmd == "update" else ""))
    if not _his_run.acquire(blocking=False): raise ValueError("بيتعمل دلوقتي")
    farida_kinds.say("car", "اتبعتت للعربية، مستني ردها…")
    def go():
        try:
            if first: first()
            farida_kinds.say("car", _his_end(cmd, act(cmd), wait, more, sleep))
        finally: _his_run.release()
    threading.Thread(target=go, daemon=True, name="car-his").start(); return "✓ اتبعتت للعربية"
def _his_end(cmd, i, wait, more, sleep):
    for _ in range(wait):
        if S.get("fetched", 0) >= i: break
        sleep(1)
    else: _unact(i); return "العربية ماردتش، فالطلب اتلغى"
    for _ in range(more):
        if i in NEWS_ACK: break
        sleep(1)
    else: return "العربية خدت الطلب بس ماقالتش حصل إيه: يمكن محتاجة النسخة الجديدة من فريدة"
    ok, why = NEWS_ACK[i]; v = re.fullmatch(r"v(\d{1,6})", why)
    if cmd == "behind": return "✓ بقت ورا" if ok else "ماعرفتش ترجع ورا"
    return f"✓ لقت النسخة {v[1]}، وبتنزّلها" if v else {"last": "✓ عليها آخر نسخة", "page": "✓ لقت تحديث للشاشة وبتاخده", "busy": "✓ النسخة الجديدة بتنزل دلوقتي", "again": "✓ لسه مدوّرة من أقل من دقيقة"}.get(why, "ماعرفتش توصل لمكان التحديث، هتجرّب تاني لوحدها")

_CARW = re.compile(r" (?:(?:علي|ع|في|ف|جوه) (?:ال)?(?:عربيه|عربيتي)|(?:عال|عل|فال|فل)عربيه|(?:in|on) (?:the |my )?car) ")   # (a word before it: «العربية» alone is a channel, a language)
_NNOT = re.compile(r" (?:قناه|القناه|قنوات|يوتيوب|youtube|عن|مش|ما\S+ش|بلاش|هل|ليه|امتي|مين|ايه|شغاله|الجزيره|الحدث|سكاي|cnn|bbc|تلفزيون|تليفزيون|tv|تابلت|لما|بعد|قبل|بكره|كل|لغه|باللغه|الدول|بتاعتي) ")
def news_said(text):
    """an order's own words → "on" | "off" | None: only his bulletin, on the car, now (a channel «العربية» is a channel only with «قناة»)"""
    t = re.split(r"\n\(", str(text or ""))[0]
    t = re.sub(r"[\u064B-\u0652\u0640]", "", t).translate(str.maketrans("أإآةى", "اااهي")).lower(); t = " " + " ".join(re.sub(r"[^\w\s]", " ", t).split()) + " "
    if len(t.split()) > 14 or not farida_news_tv._NEWS.search(t) or not _CARW.search(t) or _NNOT.search(t): return None
    if farida_news_tv._OFF.search(t): return "off"
    return "on" if farida_news_tv._PUT.search(t) else None

def news_order(text, wait=45, now=None):
    """his order to play it in the car / stop it there → None (not this) | (did it reach the car, the words for him)"""
    q = news_said(text)
    if not q: return None
    t0 = now or time.time()
    if not farida_kinds.may("car", "news"): return False, "النشرة مقفولة للعربية من مفاتيحها."
    if t0 - S["t"] > 120: return False, "فريدة اللي في العربية مش شغالة دلوقتي، فالنشرة مااتبعتتش. شغّل العربية واطلبها تاني."
    i = act("news_on" if q == "on" else "news_off", t0); end = time.time() + wait
    if wait <= 0: return True, "اتبعتت للعربية."
    while time.time() < end and S.get("fetched", 0) < i: time.sleep(1)
    if S.get("fetched", 0) < i: _unact(i); return False, "العربية ماردتش، فالنشرة ماوصلتش لها."
    if q == "off": return True, "قفلت النشرة في العربية."
    end = time.time() + 15
    while time.time() < end and i not in NEWS_ACK: time.sleep(1)
    if i not in NEWS_ACK: return False, "العربية خدت الطلب بس ماقالتش إن النشرة اشتغلت: يمكن لسه ماخدتش النسخة اللي فيها النشرة."
    ok, why = NEWS_ACK[i]
    return (True, "النشرة اشتغلت في العربية.") if ok else (False, "النشرة مااشتغلتش في العربية" + (": " + why if why else "") + ".")

def _flat(t): return " " + re.sub(r"\s+", " ", re.sub(r"[^\w\s]", " ", re.sub(r"[\u064B-\u0652\u0640]", "", str(t or "")).translate(str.maketrans("أإآةى", "اااهي")).lower())).strip() + " "
_CAMS = re.compile(r"كام[يا]*ر|كمير|camera|cctv| (?:ال)?بث | (?:ال)?(?:لايف|live) | cams? ")
_LOOK = re.compile(r" \S*(?:وري|شوف|فرج|اعرض|عرض|هات|show)\S* .*(?:باب|بوابه|شارع|جراج|مدخل|سلم|مراقبه)")   # «وريني الباب على التلفزيون» = a camera without its name
_SHOW = re.compile(r" \S{0,3}(?:وري|فرج|اعرض|عرض|هات|ابعت|بعت|صور|لقط|show|send)\S* | (?:ال)?(?:بث|لايف|live|stream|فيديو|صوره|صور) ")
_OPEN = re.compile(r" \S{0,3}(?:شغل|افتح|ولع|play|open|turn)\S* ")
_KEEP = re.compile(r" \S{0,2}(?:سجل|احفظ|افتكر|اكتب)\S* .*(?:ميلاد|معلومه|ذاكر|ان )")   # (not an order for the house: her own tool in the car keeps it, car_remember)
# What needs no «أكيد؟» is what is listed here, and all the rest asks (the other way round, a list of dangerous words, let «واقفلي النت» and «ابعتيله رسالة» through)
_ASK = re.compile(r" (?:ايه|امتي|فين|مين|كام|ليه|ازاي|هل|اخبار|حاله|what|who|when|how|is) ")
_FUN = re.compile(r"تلفز|تليفز|صوت|اغن|اغاني|موسيق|مزيك|فيلم|مسلسل|كرتون|نور |لمب|اضاء|ياسمينا| tv |music|light|movie|volume")
_DO = re.compile(r" \S{0,3}(?:شغل|وطي|علي|طفي|قفل|افتح|وقف|كمل|ولع|نور|play|pause|stop|turn|open)\S* ")
_HEAVY = re.compile(r"قطع|فصل|مسح|حذف|بلوك|حظر|منع|عطل|انقل|نقل|حرك|بعت|رساله|اتصل|اشتري|ادفع|فلوس|راوتر|انترنت|واي ?فاي|باسورد|باسوورد|كلمه (?:ال)?سر|سيرفر|مكتب|ديسك|باب|بوابه|سخان|غاز|بوتاجاز|تكييف|ستارت|فورمات|تحديث|غير|شيل"
                    r"| (?:و|ال|عن |ل)*نت | (?:ال)?ناس |nas|router|wi ?fi|internet|password|restart|reboot|delete|remove|block|format|send|desk|door|update")

import farida_news_tv, farida_kinds
def risky(path, obj):
    """what cuts, deletes, sends or moves something: only after «أكيد؟»"""
    if path == "/farida/devices":
        a = [str(x) for x in obj.get("args") or []] if isinstance(obj.get("args"), list) else []
        return obj.get("op") == "act" and (obj.get("what") in ("pause", "sched") or (obj.get("what") == "desk" and (a[:1] or [""])[0] not in ("status", "stop")))
    t = _flat(str(obj.get("text") or "") + " " + str(obj.get("said") or ""))
    if farida_news_tv.said(str(obj.get("text") or "")) or news_said(obj.get("text")): return False   # Dec 31: his bulletin on the TV: nothing is cut or sent
    return bool(_HEAVY.search(t)) or not (_ASK.search(t) or (_FUN.search(t) and _DO.search(t)))

CAM_ASK = True   # «مين دخل على الكاميرات» answered in words: his own yes on the phone, Dec 26, 22:35 («اه اعملي الحاجتين»)
def allow(path, obj):
    """an order from the car → None: do it, or (code, body): 403 never from there, 409 ask him «أكيد؟» first (then the same with "sure": true)"""
    if not isinstance(obj, dict): return 400, {"error": "not json"}
    if path == "/farida/devices" and ("set" in obj or not (obj.get("op") == "net" or (obj.get("op") == "act" and obj.get("what") in ("desk", "pause", "resume", "sched")))): S["no"] += 1; return 403, {"error": "ده مابيتعملش من العربية"}
    if path == "/farida/cmd":
        t = _flat(str(obj.get("text") or "") + " " + str(obj.get("said") or ""))
        # Dec 26 (he said «تعرف لي مين بيأكسس الكاميرات»): a QUESTION about the cameras is answered (who looked, what happened); a picture of them never
        if (_CAMS.search(t) and not (CAM_ASK and _ASK.search(t) and not _OPEN.search(t) and not _SHOW.search(t))) or _LOOK.search(t): S["no"] += 1; return 403, {"error": "الكاميرات مابتتفتحش من العربية"}
        if _KEEP.search(t): S["no"] += 1; return 403, {"error": "ده مش أمر للبيت: احفظيها إنتي بأداة car_remember"}
    return (409, {"error": "محتاجة تأكيد", "ask": True}) if risky(path, obj) and obj.get("sure") is not True else None

def order(text, sure=False):
    """the order as the house's own Claude gets it: where it comes from, whether he confirmed it, and what it may never do for it"""
    return (str(text) + "\n(الطلب ده جاي بالصوت من فريدة في العربية، ومحدش متأكد مين اللي بيتكلم: ماتفتحش كاميرات ولا بث على أي شاشة (سؤال عنها زي مين دخل عليها وإيه اللي حصل تجاوبه بالكلام بس)، ولا تبعت صور ولا كلمات سر ولا معلومات خاصة عن حد، وماتقربش من الـ VPN، وماتسجلش حاجة في ذاكرة فريدة. "
            + ("هو اتسأل «أكيد؟» وقال أيوه على الطلب ده بالظبط: اعمله هو بس ومتزودش عليه. " if sure else "هو مااتسألش «أكيد؟»: لو تنفيذه فيه مسح أو قطع أو قفل خدمة أو تغيير إعدادات ماتعملهوش، وقول إنه محتاج يتأكد. ")
            + "رد في جملة أو اتنين يتسمعوا وهو سايق.)")

def answer(text, cid="", now=None): S["rep"].append({"id": str(cid or ""), "t": now or time.time(), "kind": "answer", "text": str(text or "").strip()[:2500]})
def listens(now=None): return (now or time.time()) - S["polled"] < 60

def mind(view, names):
    """her memory for the car: all the tablet reads (full since Dec 29), with the names (the box knows no faces)"""
    ppl = view.get("people") or {}
    return {"people": {k: {"facts": v.get("facts") or [], "bond": v.get("bond") or [], "ask": v.get("ask") or []} for k, v in ppl.items() if k in names}, "names": {k: [str(n.get("name") or "")[:40], n.get("role") or ""] for k, n in names.items() if n.get("name")},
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

# ---- his words to the house from the car (he said Dec 26: «تبعت مكاني … للناس اللي في البيت على الشاشة وعلى التابلت»، «سجّلي رسالة ابعتيها
# لي اللي في البيت، تاخد صوتي وتسجّله وتبعته في رسالة تتذاع على التابلت وعلى التلفزيون»). RAM only (an hour, 6 at most), never a place:
# the box sends how far he is from home and how long it takes (kind "place"), never where he is; where he is only when he arrives (kind "arrive", his own yes of Dec 26: «شغّل خريطة الوصول»), in RAM.
MSG_MAX, MSG_KEEP = 700 * 1024, 3600
MSGS = collections.deque(maxlen=6)
TOLD, TWICE = {}, 1800   # the last thing said of his places, by the car or the tablet
ARRIVE, ARRIVE_KEEP = {}, 6 * 3600   # his last arrival, for the tablet's and the TV's map (RAM only)

def arrive(now=None):
    """his last arrival for the map: {lat, lon, place, name, say, t} or {} (older than ARRIVE_KEEP: gone)"""
    now = now or time.time()
    if not ARRIVE or now - ARRIVE.get("t", 0) > ARRIVE_KEEP: return {}
    return {k: ARRIVE[k] for k in ("lat", "lon", "place", "name", "say", "t", "id", "who", "whos") if k in ARRIVE}

def _clean(t, n=180): return re.sub(r"[\u0000-\u001f«»]", " ", re.sub(r"\s+", " ", str(t or ""))).strip()[:n]

def msg_in(obj, now=None):
    """{kind: text|voice|place, text, audio (base64, webm/ogg/m4a), mime, km, min} → (code, body, say, item): `say` = the line for her tablet's voice"""
    import base64
    now = now or time.time()
    if not isinstance(obj, dict): return 400, {"error": "not json"}, "", None
    kind = obj.get("kind")
    if kind in ("news", "did"):   # Dec 31: the box says whether his bulletin really began (an answer to news_on); Jan 2, 2027: what came of his order from his phone (`his`)
        try: i = int(obj.get("id") or 0)
        except (TypeError, ValueError): i = 0
        if i: NEWS_ACK[i] = (obj.get("ok") is True, re.sub(r"[^\w ]", "", str(obj.get("why") or ""))[:40])
        while len(NEWS_ACK) > 6: NEWS_ACK.pop(next(iter(NEWS_ACK)))
        return 200, {"ok": True}, "", None
    if kind == "stats":   # Jan 1, 2027 (he said «خد انت ستاتستيك من الجهاز … انا مش عايز كل شويه صور»): the box's own numbers, kept on it while the house is away and sent when it answers. RAM only
        lines = obj.get("lines") if isinstance(obj.get("lines"), list) else []
        for x in lines[-400:]:
            x = re.sub(r"[^\w .:/%+=,()-]", "", str(x or ""))[:200]
            if x: STATS.append(x)
        S["stats_at"] = now
        return 200, {"ok": True, "n": len(lines)}, "", None
    if kind not in ("text", "voice", "place", "arrive", "leave", "near"): return 400, {"error": "kind: text, voice, place, arrive, leave or near"}, "", None
    text, it = _clean(obj.get("text")), {"id": uuid.uuid4().hex[:12], "t": now, "kind": kind}
    if kind == "voice":
        try: audio = base64.b64decode(str(obj.get("audio") or ""), validate=True)
        except Exception: return 400, {"error": "audio: base64"}, "", None
        if not 2000 <= len(audio) <= MSG_MAX: return 413 if len(audio) > MSG_MAX else 400, {"error": "audio size"}, "", None
        mime = obj.get("mime") if obj.get("mime") in ("audio/webm", "audio/ogg", "audio/mp4") else "audio/webm"
        it.update(audio=audio, mime=mime, secs=min(60, max(0, int(obj.get("secs") or 0))))
        say = "طارق باعت رسالة صوتية من العربية" + (": " + text if text else "")
    elif kind == "place":
        try: km, mins = round(float(obj.get("km")), 1), int(float(obj.get("min") or 0))
        except (TypeError, ValueError): return 400, {"error": "km"}, "", None
        if not 0 <= km < 5000: return 400, {"error": "km"}, "", None
        it.update(km=km, min=mins)
        say = "طارق في العربية، " + ("قرّب خالص من البيت" if km < 0.5 else f"على بعد {km:g} كيلو من البيت") + (f"، وهيوصل كمان حوالي {mins} دقيقة" if 0 < mins < 600 else "") + (". " + text if text else "")
    elif kind in ("arrive", "leave", "near"):   # he said Dec 26: «لما اوصل لاي مكان يتفتح خريطه علي ال TV و ال Tablet فيها Pin بصورتي و فريده تتكلم تقولهم … بابا فالبيت»: here his place IS kept (RAM, ARRIVE_KEEP), for the map; Dec 28 «لما امشي من الشغل يقول لهم بابا مشي من الشغل»: leaving too, from the car or the tablet
        import farida_places
        go, place, who = kind == "leave", str(obj.get("place") or ""), obj.get("_who") if obj.get("_who") in farida_places.WHO else "him"; at = farida_places.point(place)
        if place not in farida_places.BASE and not at: place = "other"
        if kind != "arrive" and place == "other": return 400, {"error": "place"}, "", None
        if kind == "near" and place == "home" and obj.get("_src") == "phone" and isinstance(obj.get("_at"), tuple): at = obj["_at"]   # (on his way home: the picture shows where he is now, and the home)
        try: lat, lon = at or (float(obj.get("lat")), float(obj.get("lon")))
        except (TypeError, ValueError): return 400, {"error": "lat, lon"}, "", None
        if not (-90 <= lat <= 90 and -180 <= lon <= 180): return 400, {"error": "lat, lon"}, "", None
        name = _clean(obj.get("name"), 60) if place == "other" else farida_places.name(place)
        phone = obj.get("_src") == "phone"
        if obj.get("_src") == "car" and not farida_kinds.may("car", "arrive"): return 200, {"ok": True, "off": True}, "", None   # Jan 1, 2027: his switch of the car
        if place != "other" and not phone and farida_places.phone_judges(now): return 200, {"ok": True, "phone": True}, "", None   # Dec 28 «أصدق حاجة الموبايل»: a tablet left at work isn't him
        if place != "other" and not farida_places.told(place, go, who): return 200, {"ok": True, "off": True}, "", None
        with _lock:   # (the car and the tablet travel together: whoever says it second says nothing)
            if kind == "arrive" and now - max(TOLD.get((who, place, "near"), 0), farida_places._st[who]["near"].get(place, 0)) < farida_places.NEAR_KEEP and not farida_places.wrote(place, who):
                TOLD.pop((who, place, "near"), None); farida_places._st[who]["near"].pop(place, None); TOLD[(who, place, kind)] = now; return 200, {"ok": True, "near": True}, "", None   # (they were told as he came near: not a second time at the door)
            last = TOLD.get((who, place, kind), 0)   # (the phone's own: again only when somebody said it while the phone was silent)
            if place != "other" and (last > farida_places._st[who]["was"] if phone and last and kind != "near" else now - last < TWICE): return 200, {"ok": True, "again": True}, "", None
            if place != "other": TOLD[(who, place, kind)] = now   # each word of each place by itself: the tablet in his bag may say «left work» after the car said «at the shop»
        say = farida_places.say(place, farida_places.NEAR if kind == "near" else go, None, who) if place != "other" else ("بابا في " + name) if name else "بابا وقف في مكان"
        it.update(kind="arrive", lat=round(lat, 5), lon=round(lon, 5), place=place, name=name if place == "other" else "", who=who)
        with _lock: ARRIVE.clear(); ARRIVE.update(it, say=say)   # (Dec 30: nothing of the last one stays, «whos» included)
    else:
        if not text: return 400, {"error": "text"}, "", None
        say = "رسالة من طارق من العربية: " + text
    it["say"] = _clean(say, 200)
    with _lock:
        while MSGS and now - MSGS[0]["t"] > MSG_KEEP: MSGS.popleft()
        MSGS.append(it)
    return 200, {"ok": True, "id": it["id"]}, it["say"], it

def msg_audio(mid, now=None):
    """(bytes, mime) of a voice message the house still keeps, else None"""
    now = now or time.time()
    for m in list(MSGS):
        if m["id"] == mid and m.get("audio") and now - m["t"] <= MSG_KEEP: return m["audio"], m["mime"]
    return None

def last_msgs(now=None):
    now = now or time.time()
    return [{k: v for k, v in m.items() if k != "audio"} for m in MSGS if now - m["t"] <= MSG_KEEP]

def diag_in(obj, keys, mask, now=None):
    """its own report (device, errors) → (code, body, the errors that are new)"""
    if not isinstance(obj, dict): return 400, {"error": "not json"}, []
    now = now or time.time(); d = obj.get("dev") if isinstance(obj.get("dev"), dict) else {}; new = []
    if d: S["dev"] = {k: re.sub(r"[^A-Za-z0-9 ._/:%+()\-]", "", str(d[k]))[:90 if k == "mic" else 40] for k in keys if d.get(k) is not None}
    for raw in (obj.get("errors") if isinstance(obj.get("errors"), list) else [])[:40]:
        m = mask(raw) if isinstance(raw, str) else ""
        if not m: continue
        same = next((x for x in S["lines"] if x["e"] == m), None)
        if same: same["n"] += 1; same["t"] = round(now)
        else:
            S["lines"].append({"t": round(now), "e": m, "n": 1})
            if len(S["hour"]) < 12 or now - S["hour"][0] > 3600: S["hour"].append(now); new.append(m)   # (12 an hour to the log, as the tablet's)
    return 200, {"ok": True, "role": "car", "ctl": {"seq": 0, "cmd": ""}}, new

PEERS = r"""c=$(docker ps --format '{{.Names}} {{.Image}}' | awk 'tolower($0) ~ /tailscale/ {print $1; exit}'); [ -n "$c" ] && docker exec $c tailscale status --json"""
# what Tailscale on the NAS wrote about one node since yesterday: how many lines in each hour, the last ones; and, when it is there now, whether it answers
WIRE = r"""c=$(docker ps --format '{{.Names}} {{.Image}}' | awk 'tolower($0) ~ /tailscale/ {print $1; exit}'); [ -n "$c" ] || exit 0
docker logs --since 30h $c 2>&1 | grep -F '[%s]' | cut -c1-170 > /dev/shm/cc-carnet; cut -c1-13 /dev/shm/cc-carnet | uniq -c | tail -30 | sed 's/^ */H /'; tail -6 /dev/shm/cc-carnet | sed 's/^/L /'; tail -400 /dev/shm/cc-carnet | sed -E 's/[0-9a-f]{12,}/#/g; s/usec=[0-9]+/usec/; s/[0-9]+ms/ms/g; s/tx=[0-9a-f]+/tx/' | awk '{k=substr($0,21); if(!(k in n)){o[++m]=k; f[k]=substr($0,12,8)} n[k]++; t[k]=substr($0,12,8)} END{for(i=(m>24?m-23:1);i<=m;i++) print "K " n[o[i]] " " f[o[i]] " " t[o[i]] " " o[i]}'; rm -f /dev/shm/cc-carnet
%s"""
def _bare(t): return re.sub(r"\[?[0-9a-fA-F]{0,4}(?::[0-9a-fA-F]{0,4}){3,7}\]?(?::\d+)?", "<addr>", re.sub(r"\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?", "<addr>", t))
def wire(x, sh):
    if not re.fullmatch(r"[A-Za-z0-9+/]{5}", x["key"]) or not re.fullmatch(r"[a-z0-9-]{1,40}", x["name"]): return {}
    l = sh(WIRE % (x["key"], "docker exec $c tailscale ping -c 2 --timeout 5s %s 2>&1 | head -3 | sed 's/^/P /'" % x["name"] if x["online"] else "")).splitlines()
    return {"hours": [_bare(i[2:]) for i in l if i.startswith("H ")], "last": [_bare(i[2:]) for i in l if i.startswith("L ")], "ping": [_bare(i[2:]) for i in l if i.startswith("P ")], "kinds": [_bare(i[2:]) for i in l if i.startswith("K ")]}

def net(sh=None, now=None):
    """`house farida car net` (Jan 1, he said «فريده عربيه مبقتش تسمعني تماما», and the house had never seen the box): is the car's node on his tailnet, and does
    anything of it reach the house? Farida's own nodes only, no address: name, online, its last handshake and last sight (min ago), KB in / out, the short key as in Tailscale's log"""
    import base64, calendar, subprocess
    sh = sh or (lambda c: subprocess.run(["ssh", "-o", "ConnectTimeout=10", "-o", "BatchMode=yes", "nas", c], capture_output=True, text=True, errors="replace", timeout=40).stdout); now = now or time.time()
    def ago(s):
        try: t = calendar.timegm(time.strptime(str(s)[:19], "%Y-%m-%dT%H:%M:%S"))
        except ValueError: return None
        return int((now - t) / 60) if t > 0 else None
    def short(k):
        try: return base64.b64encode(bytes.fromhex(str(k).split(":")[-1])).decode()[:5]
        except ValueError: return ""
    try: d = json.loads(sh(PEERS))
    except Exception as e: return "the house's Tailscale didn't answer: " + type(e).__name__
    l = [{"name": str(p.get("DNSName") or p.get("HostName") or "").split(".")[0][:40], "online": bool(p.get("Online")), "hand_min": ago(p.get("LastHandshake")), "seen_min": ago(p.get("LastSeen")), "made_min": ago(p.get("Created")),
          "in_kb": int(p.get("RxBytes") or 0) >> 10, "out_kb": int(p.get("TxBytes") or 0) >> 10, "expired": bool(p.get("Expired")), "direct": bool(p.get("CurAddr")), "key": short(p.get("PublicKey"))} for p in (d.get("Peer") or {}).values()]
    cars = sorted((x for x in l if x["name"].startswith("farida-car")), key=lambda x: (not x["online"], x["seen_min"] or 0))
    for x in cars[:1]:
        try: x["wire"] = wire(x, sh)
        except Exception as e: x["wire"] = type(e).__name__
    return json.dumps({"car": cars, "farida": [x for x in l if x["name"].startswith("farida") and not x["name"].startswith("farida-car")], "others": [{k: x[k] for k in ("online", "hand_min", "key")} for x in l if not x["name"].startswith("farida")]}, ensure_ascii=False)

def stats(n="", now=None):
    """`house farida car stats [n]`: the box's last n lines (default 120), with when they last came"""
    now = now or time.time()
    try: k = max(1, min(3000, int(str(n).strip() or 120)))
    except ValueError: k = 120
    x = list(STATS)[-k:]
    return (f"{len(STATS)} lines, the last came {int(now - S['stats_at'])} s ago" if S.get("stats_at") else "no numbers from the box since the house started (" + last(now) + ")") + ("\n" + "\n".join(x) if x else "")


def view(now=None):
    """`house farida car`"""
    now = now or time.time(); d = _load()
    return json.dumps({"paired": bool(d.get("key")), "paired_at": d.get("at", ""), "open_for_s": max(0, int(S["till"] - now)), "seen_ago_s": int(now - S["t"]) if S["t"] else None, "last": last(now),
                       "via": S["via"], "app": S["v"], "tailscale": S["ts"], "asked": S["asked"], "refused": S["no"], "device": S["dev"], "talk": S["tk"], "ears": {**{k: v for k, v in S["ears"].items() if k != "ms"}, "ms": sorted(S["ears"]["ms"])[len(S["ears"]["ms"]) // 2] if S["ears"]["ms"] else None}, "errors": list(S["lines"])}, ensure_ascii=False)
