"""His places by name, for every app of hers (he said Dec 28: «يبعت على السكرين بتاعة البيت … اللوكيشن بتاعي موجود فين، ويقول لهم مثلا بابا في الشغل … لما امشي من الشغل يقول لهم بابا مشي من الشغل، لما اوصل لكل مكان
من الاماكن اللي انا عارفها … وعايز السيتنج بتاع الاماكن ديت موجوده عندي على فريده موبايل»; AGREEMENTS «His places»). One copy, farida_car.PLACES (mode 600): {id: {p, at, name?, off?}}: home, work, shop, and the ones
he adds himself (p + 4 letters). What each one says when he arrives and when he leaves, a Google Maps link → its point, and the phone's list. A point is in no answer, no log, no error here."""
import base64, hashlib, hmac, json, math, os, re, secrets, threading, time, urllib.parse, urllib.request, uuid

import farida_apps
import farida_car
import farida_devices
import farida_kinds
import farida_map
import farida_route

BASE = {"home": "البيت", "work": "الشغل", "shop": "محل طلبات البيت"}
MAX = 20
KEY = re.compile(r"home|work|shop|p[0-9a-f]{4}")

def raw():
    try:
        with open(farida_car.PLACES) as fh: d = json.load(fh)
        return {k: v for k, v in d.items() if KEY.fullmatch(str(k)) and isinstance(v, dict)} if isinstance(d, dict) else {}
    except (OSError, ValueError, RecursionError): return {}

def write(d):
    fd = os.open(farida_car.PLACES + ".tmp", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as fh: json.dump(d, fh, ensure_ascii=False)
    os.replace(farida_car.PLACES + ".tmp", farida_car.PLACES)

def known(): return {k: v for k, v in raw().items() if v.get("p")}
def name(k, v=None): return str((v if v is not None else raw().get(k) or {}).get("name") or BASE.get(k) or "")
def point(k):
    m = re.fullmatch(r"(-?\d+\.\d+),(-?\d+\.\d+)", str((known().get(k) or {}).get("p") or "")); return (float(m[1]), float(m[2])) if m else None
LEG = {False: ("noin", "tin"), True: ("noout", "tout")}   # arriving, leaving: his switch, his own words (Dec 28: «كل مكان … أبلّغ عند الوصول … أبلّغ عند المغادرة … automatic أو أكتب أنا custom»)
LEGS = {"him": LEG, "her": {go: tuple("h" + x for x in y) for go, y in LEG.items()}}   # hers in the same page of HIS app (Dec 28: «التحكم الكامل من farida mobile app»)
def _on(v, go, who="him"): return not (who == "him" and v.get("off")) and not v.get(LEGS[who][bool(go)][0])
def on(who): return True if who == "him" else her_on() if who == "her" else bool((_more.get(who) or {}).get("on", True)) and who in _more   # (his switch for that whole phone)
def told(k, go=False, who="him"): return _on(raw().get(k) or {}, go, who) and on(who)   # his switch: this one is said at home

NEAR = "near"   # Dec 28: «قبل ما اوصل للمكان بمثلا 5 كيلو يأناونس إن أنا مثلا داخل على المكان أو خارج منه … كده الأناونسمنت بيطلع بعد ما بكون وصلت»
WHO = ["him", "her"]   # (and whom he adds: k1 … k4, «more» below) Dec 28: «وعايز نفس الابديت … على الابلكيشن اللي على موبايل» his wife's: the same places, her own words («ماما داخلة على …»)

def say(k, go=False, v=None, who="him"):
    """the line for the house: arrived, NEAR = on his way in, True = on his way out: his own words when he wrote some, for him or for her (what is said before he is there is always the house's)"""
    v = v if v is not None else raw().get(k) or {}; own = str(v.get(LEGS[who][go is True][1]) or "")
    return own if own and go != NEAR else auto(k, go, name(k, v), who)

# (Dec 30, his page of the persons: «اقدر اغير اسمهم») his own names for the first two, {him, her}, mode 600 beside the places; none = «بابا» / «ماما» as always
_names = {"d": None}
def _names_file(): return os.path.join(os.path.dirname(farida_car.PLACES), "farida_names.json")
def names():
    if _names["d"] is None or _names.get("f") != _names_file():
        try:
            with open(_names_file(), encoding="utf8") as fh: d = json.load(fh)
        except (OSError, ValueError): d = {}
        _names.update(d={k: str(v)[:20] for k, v in d.items() if k in ("him", "her") and v} if isinstance(d, dict) else {}, f=_names_file())
    return {k: _names["d"].get(k, "") for k in ("him", "her")}
def names_set(o):
    """{him: "…"} / {her: "…"}, "" = back to «بابا» / «ماما» → what to tell him"""
    with farida_car._lock:
        d = names()
        for k in ("him", "her"):
            if k in o: d[k] = " ".join(re.sub(r"[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069<>«»\"]", " ", str(o[k] or "")).split())[:20]
        fd = os.open(_names_file() + ".tmp", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, "w", encoding="utf8") as fh: json.dump({k: v for k, v in d.items() if v}, fh, ensure_ascii=False)
        os.replace(_names_file() + ".tmp", _names_file()); _names["d"] = None
    return "✓ اتحفظ"

def auto(k, go, n, who="him"):
    t = _auto(k, go, n, who); w = names().get(who)
    return w + t[4:] if w else t   # («بابا …» / «ماما …»: the same line with his name for them)
_TAA = ("جامعه", "مدرسه", "كليه", "شركه", "عياده", "حديقه", "مكتبه", "حضانه", "جمعيه", "صيدليه", "قريه", "مدينه", "محطه", "سفاره", "وزاره", "اكاديميه", "أكاديميه")
def _spelt(n):
    """Dec 30 (a «…ه» for «…ة» on the TV): the ة the keyboard left as ه, in the common words of places only (his own name of it is kept as he wrote it)"""
    return " ".join(x[:-1] + "ة" if x in _TAA or x[:2] == "ال" and x[2:] in _TAA else x for x in str(n).split(" "))
HE_H = {"طه", "عبده", "حمزه", "طلحه", "اسامه", "أسامه", "معاويه", "عطيه", "نزيه", "وجيه", "نبيه", "فقيه", "وجديه", "نبيه", "سيبويه", "شاه"}   # (boys' names written with a final «ه»)
def she(w):
    """a name he typed with no «بنت» chosen yet: a girl's when it ends as most girls' names do here («…ة»، «…ى»، «…اء»، and «…ه» as «نوره» is written)"""
    w = str(w or "").strip(); x = w.split(" ")[-1] if w else ""
    if w.endswith("الله") or w.endswith("ربه"): return False   # («عبدالله» / «عبد ربه»)
    return w[-1:] in ("ة", "ى") or w.endswith("اء") and len(w) > 3 or w[-1:] == "ه" and len(x) > 2 and x not in HE_H
def fem(k):
    """one he added is a girl: his own choice, or (none made yet) her name"""
    o = _more.get(k) or {}; return o.get("g") == 1 or not o.get("gset") and she(o.get("name"))
def who_name(who):
    """the name said of one of the house: his own name for them, else «بابا» / «ماما», else the name he typed"""
    if who in _more: return _more[who]["name"]
    return names().get(who) or ("بابا" if who == "him" else "ماما")
def who_fem(who): return who == "her" or who in _more and fem(who)   # (Dec 30: one shared answer for «وصل / وصلت»)
def say_many(k, go, whos):
    """Dec 30 (he said «لو أكتر من حد اتحركوا لنفس المكان … announcement واحد»): one line for several at one place, the plural verb
    («ليان ونورة وصلوا البيت»); one alone = their own line"""
    whos = [w for w in dict.fromkeys(whos) if w in WHO]
    if len(whos) == 1: return say(k, go, None, whos[0])
    ns = [who_name(w) for w in whos]; who = "، ".join(ns[:-1]) + " و" + ns[-1]; n = _spelt(name(k))
    if go == NEAR: return f"{who} داخلين على {n}"
    if k == "home" and go: return f"{who} نزلوا من البيت"
    return f"{who} خارجين من {n}" if go else f"{who} وصلوا {n}"
def _auto(k, go, n, who):
    n = _spelt(n)
    if who in _more:   # Dec 29: one of the house he added, by the name he typed
        w, f = _more[who]["name"], fem(who)   # (Dec 30, his photo: a girl's arrival said «وصل»)
        if go == NEAR: return f"{w} {'داخلة' if f else 'داخل'} على {n}"
        if k == "home" and go: return f"{w} {'نزلت' if f else 'نزل'} من البيت"
        return f"{w} {'خارجة' if f else 'خارج'} من {n}" if go else f"{w} {'وصلت' if f else 'وصل'} {n}"
    m = who != "her"
    if k == "shop" and n == BASE["shop"]:
        if go == NEAR: return "بابا رايح يشتري الطلبات" if m else "ماما رايحة تشتري الطلبات"
        return ("بابا خلّص الطلبات ومشي" if m else "ماما خلّصت الطلبات ومشيت") if go else "بابا بيشتري الطلبات" if m else "ماما بتشتري الطلبات"
    if go == NEAR: return f"بابا داخل على {n}" if m else f"ماما داخلة على {n}"
    if k == "home" and go: return "بابا نزل من البيت" if m else "ماما نزلت من البيت"
    if go: return f"بابا خارج من {n}" if m else f"ماما خارجة من {n}"
    return f"بابا وصل {n}" if m else f"ماما وصلت {n}"

def _her():   # her phone as a whole: his switch, beside the places (mode 600)
    return os.path.join(os.path.dirname(farida_car.PLACES), "farida_her.json")
def _her_read():
    try:
        with open(_her()) as fh: d = json.load(fh)
        return d if isinstance(d, dict) else {}
    except (OSError, ValueError): return {}
def her_on(): d = _her_read(); return bool(d.get("on", True)) and not d.get("gone")
def her_gone(): return bool(_her_read().get("gone"))   # Dec 30 (he said «امسح هبه اللي فوق»): her slot taken off his page and the map; off with it
def her_set(on, gone=None):
    gone = her_gone() if gone is None else bool(gone); on = bool(on) and not gone
    fd = os.open(_her() + ".tmp", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as fh: json.dump({"on": on, **({"gone": True} if gone else {})}, fh)
    os.replace(_her() + ".tmp", _her())
    if not on:
        seen_drop("her")
        _forget("her")
    return "✓ اتمسح" if gone else "✓ مكان موبايلها شغال" if on else "✓ مكان موبايلها اتقفل"
def her():   # for his page: his switch, and how long ago her phone spoke (minutes; None = never); gone = he took her slot off
    t = _st["her"]["t"]; return {"on": her_on(), "ago": int((time.time() - t) / 60) if t else None, **({"gone": True} if her_gone() else {})}

def _forget(who): seen_drop(who); unheard(who)
def unheard(who):
    """what that phone was in the middle of saying (its last place on the map stays)"""
    with _phl:
        if who in _st: _st[who].update(_new()); _way[who].update(last=None, trail=[], far={}, near={}); _kept()

# ---- whom else of the house he adds (Dec 29: «ضيفلي شخصين كمان للاماكن», both with an Android phone). {id: {name, g: 1 girl / 0 boy, on, h: the hash of that phone's key}}, mode 600 beside the places;
# a name is in no log and not in git. That phone is let in by a code of his own page (6 digits, 10 min, 5 tries, on the home Wi-Fi) and reaches /board/fix ALONE: never the stars board, never the house.
MORE_IDS, _more, _codes = ("k1", "k2", "k3", "k4"), {}, {}
def _more_file(): return os.path.join(os.path.dirname(farida_car.PLACES), "farida_more.json")
_more_bad = {"why": ""}   # (Jan 1: the file is there and can't be read, nor its copy: nobody is unlinked for it, farida_devices.sick)
def _more_read():
    d, why = farida_devices.get_file(_more_file()); _more_bad["why"] = why
    if not why: _more.clear(); _more.update({k: v for k, v in d.items() if k in MORE_IDS and isinstance(v, dict) and v.get("name")})
    farida_devices.load(); _more_all()
def _more_all():
    WHO[2:] = [k for k in MORE_IDS if k in _more]
    for k in WHO[2:]:
        LEGS.setdefault(k, {go: tuple(k + x for x in y) for go, y in LEG.items()}); _st.setdefault(k, _new()); _way.setdefault(k, {"last": None, "path": 0.0, "trail": [], "far": {}, "near": {}})
def _more_write(): farida_devices.put_file(_more_file(), _more); _more_all()
# Dec 30 (his big ask: one Farida on every person's phone; what each one has is switched from «أماكني», with no APK): a row's switches and who it is of the people Farida knows.
# "f" {switch: 0 | 1, board: 0 nothing · 1 to look · 2 to change}; the location's switch is the row's old "on"; "pid" = the person of the faces (his choice, never the owner).
SW = ("board", "cams", "cal", "clock", "news", "meet", "mic", "spk", "face", "loc", "draw", "riddle", "joke", "story", "q20", "games",   # (these six: he asked at 23:20)
      "song", "photo", "apps", "pray", "sfx", "dress", "quip", "count", "wx", "study")   # (study: notes/devices/study.md, shut till he opens it) (quip = her comebacks and film lines, «الإفيهات والقفشات») (Dec 31, his goal: «every option» of a person's Farida is a switch of its own)
SW_DEF = {"board": 1, "cams": 0, "cal": 0, "clock": 0, "news": 0, "meet": 0, "mic": 1, "spk": 1, "face": 1, "draw": 1, "riddle": 1, "joke": 1, "story": 1, "q20": 1, "games": 1, "song": 1, "photo": 1, "apps": 1, "pray": 1, "sfx": 1, "dress": 1, "quip": 1, "count": 1, "wx": 1, "study": 0}   # (what a linked phone had before the switches)
# Dec 31 (he said «افصصها عشان اقدر اتحكم انهي برنامج يظهر وانهي برنامج ما يظهرش»): each app of her box is a switch, "app:<id>"; one he never touched goes as the old switch «apps» does
APP = "app:"
def _apps(f):
    d = f["apps"] if isinstance(f.get("apps"), int) else SW_DEF["apps"]; return {APP + i: int(f[APP + i]) if isinstance(f.get(APP + i), int) else d for i in farida_apps.IDS}
def sw_out(f, loc):
    """what is kept of the switches → all of them, each with its value"""
    f = f if isinstance(f, dict) else {}; return {**{x: int(f[x]) if isinstance(f.get(x), int) else d for x, d in SW_DEF.items()}, **_apps(f), "apps": int(any(_apps(f).values())), "loc": loc}
def sw_in(f, x, v):
    """one switch turned → what is kept"""
    f = dict(f or {}, **{x: int(v)}); return {y: z for y, z in f.items() if not y.startswith(APP)} if x == "apps" else f   # (the old one = all of them)
def switches(k):
    """{switch: 0 | 1 (board to 2)} of a person: their main device's, and what their next device begins with (each device's own: farida_devices.switches); {} = nobody's"""
    v = _more.get(k); return sw_out(v.get("f"), int(on(k))) if v else {}
def settled(k): return isinstance((_more.get(k) or {}).get("f"), dict)
def as_today(k, app):
    """a phone of today said which app it is: what it has now is written on its row once (Koky's: no stars board)"""
    if k not in _more or settled(k) or app not in ("layan", "koky", "phone"): return
    with farida_car._lock: _f_set(k, {"board": 1 if app == "layan" else 0}); _more_write(); farida_devices.keep()
def _f_set(k, f):
    _more[k]["f"] = f; farida_devices.main_f(k, f)   # (the person's row and the main device: always the same)
def switch(o):
    """his page: {id, k, v} → what to tell him; id = a person's (the main device) or one device's own"""
    k, x, v = str(o.get("id") or ""), str(o.get("k") or ""), o.get("v"); dev = k == farida_devices.TAB or farida_devices.who(k) != ""
    if k in farida_kinds.KINDS and not dev: return farida_kinds.switch(k, x, v if isinstance(v, (bool, int)) else 0)   # Jan 1, 2027: the car's box, the TV
    if k not in _more and not dev: raise ValueError("الشخص ده مش موجود")
    if x not in SW and not (x.startswith(APP) and x[len(APP):] in farida_apps.IDS) or isinstance(v, float) or not isinstance(v, (bool, int)) or not 0 <= int(v) <= (2 if x == "board" else 1): raise ValueError("زرار مش معروف")
    if dev: return farida_devices.switch(k, x, int(v))
    with farida_car._lock:
        farida_devices.well()
        if x == "loc": _more[k]["on"] = bool(v)
        else: _f_set(k, sw_in(_more[k].get("f"), x, v))
        _more_write(); farida_devices.keep()
    if x == "loc" and not v: _forget(k)
    return "✓ اتفتح" if v else "✓ اتقفل"
def tie(o, people):
    """his page: {id, pid} = this phone's owner is that person of the faces ("" = nobody). people = {pid: {role}}"""
    k, p = str(o.get("id") or ""), str(o.get("pid") or "")
    if k not in _more: raise ValueError("الشخص ده مش موجود")
    if p and (p not in people or (people[p] or {}).get("role") == "owner"): raise ValueError("اختار حد من اللي فريدة عارفاهم")
    with farida_car._lock:
        farida_devices.well()
        for r in _more.values():
            if p and r.get("pid") == p: r.pop("pid")   # (one person is one row)
        _more[k].pop("pid", None)
        if p: _more[k]["pid"] = p
        _more_write()
    return "✓ اتربط"
def adopt(k, h):
    """the phone that has the stars board (its key's hash) is this row's: it keeps its board, and everything else of hers is off till he opens it"""
    if k not in _more: raise ValueError("الشخص ده مش موجود")
    if not re.fullmatch(r"[0-9a-f]{64}", str(h or "")): raise ValueError("مفيش موبايل واحد عليه لوحة النجوم")
    with farida_car._lock:
        farida_devices.well()
        if not settled(k): _f_set(k, {**{x: 0 for x in SW_DEF}, "board": 2})
        farida_devices.let_in({"head": k}, h)
    return "✓ اتربط"
def more(now=None, runs=None):
    """for his page: [{id, name, g, on, linked, ago (minutes since that phone spoke; None = never)}]"""
    now = now or time.time(); return [{"id": k, "name": _more[k]["name"], "g": int(fem(k)), "on": on(k), "linked": bool(_more[k].get("h")), "f": switches(k), "pid": _more[k].get("pid") or "", "devs": farida_devices.out(k, runs, now), "ago": int((now - _st[k]["t"]) / 60) if _st[k]["t"] else None} for k in WHO[2:]]
def more_op(o, now=None):
    """his page: {set: {id?, name?, g?, on?}} | {del: id} | {code: id} → (what to tell him, the code or "")"""
    now = now or time.time()
    with farida_car._lock:
        farida_devices.well()
        if isinstance(o.get("set"), dict):
            s = o["set"]; k = str(s.get("id") or ""); n = " ".join(re.sub(r"[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069<>«»\"]", " ", str(s.get("name") or "")).split())[:20]
            if k and k not in _more: raise ValueError("الشخص ده مش موجود")
            if not k:
                if not n: raise ValueError("اكتب الاسم")
                k = next((x for x in MORE_IDS if x not in _more), "")
                if not k: raise ValueError("كفاية كده أشخاص، امسح واحد الأول")
                _more[k] = {"name": n, "g": 0, "on": True}
            if n: _more[k]["name"] = n
            if "g" in s: _more[k].update(g=1 if s["g"] else 0, gset=1)   # (his own choice beats the guess from the name)
            if "on" in s: _more[k]["on"] = bool(s["on"])
            _more_write(); off = not _more[k]["on"]
        else:
            k = str(o.get("del") or o.get("code") or "")
            if k not in _more: raise ValueError("الشخص ده مش موجود")
            if o.get("code"): return "", code_new(k, {"head": k}, now)   # (his app of before the devices: the person's one phone, a new one in its place)
            _pic_off(k); _more.pop(k); [_codes.pop(x) for x in list(_codes) if k in (_codes[x]["to"].get("who"), _codes[x]["to"].get("head"), farida_devices.who(_codes[x]["to"].get("dev") or ""))]; farida_devices.person_gone(k); d = raw(); off = True
            for v in d.values():
                for no, t in LEGS[k].values(): v.pop(no, None); v.pop(t, None)
            _more_write(); farida_devices.keep(); write(d)
    if off: _forget(k)
    return "✓ اتمسح" if o.get("del") else "✓ اتحفظ", ""
def _hash(key): return hashlib.sha256(str(key).encode()).hexdigest()
def code_new(k, to, now=None):
    """six digits for ten minutes; to = what they open (farida_devices.let_in). One for each thing at a time, and no more than four waiting together"""
    now = now or time.time(); _codes.pop(k, None)
    for x in sorted(_codes, key=lambda x: _codes[x]["at"])[:-3]: _codes.pop(x)
    while True:
        c = "%06d" % secrets.randbelow(1000000)
        if all(c != x["c"] for x in _codes.values()): break
    _codes[k] = {"c": c, "at": now, "tries": 0, "to": to}; return c
def more_pair(code, key, now=None, new=False, kind=""):
    """a phone on the home Wi-Fi with a code of his → the device it is from now (farida_devices), "" = not a code of his. new = the app knows it may be told that it is the home's tablet"""
    now = now or time.time(); code = re.sub(r"[^0-9]", "", str(code or "")); key = str(key or "")
    if not re.fullmatch(r"[0-9a-f]{32,128}", key) or len(code) != 6 or farida_devices.sick(): return ""
    own = lambda x: x if str(x) in farida_kinds.KINDS else ""
    with farida_car._lock:
        for k, c in list(_codes.items()):
            t = c["to"]; w = t.get("who") or t.get("head") or farida_devices.who(t.get("dev"))
            if now - c["at"] > 600 or c["tries"] >= 5 or w != farida_devices.HIM and w not in _more: _codes.pop(k); continue
            if hmac.compare_digest(c["c"].encode(), code.encode()):
                if own(t.get("kind")) != own(kind): return ""   # (the car's or the TV's code on a phone, or a person's on one of them: it stays for the right one)
                if t.get("kind") == "tablet" and not new: return ""   # (an app that can't be the tablet: the code stays for the one that can)
                _codes.pop(k); return farida_devices.let_in(t, _hash(key))   # (one phone is one person)
            c["tries"] += 1
    return ""
def more_who(key):
    """whose phone this key is (a person of his page), "" = nobody's, or a device of his own"""
    k = farida_devices.who(farida_devices.of(key)); return k if k in _more else ""

# ---- the pictures he puts in «أماكني» (Dec 29: «الصور اللي برفعها للشخصيات والأماكن مش بتظهر على الشاشة»: they stayed on his phone alone). One small JPEG a person or a place, mode 600, at home only:
# the TV and her tablet draw them on the arrival card. Never in a log, never outside. {key: the stamp of the bytes}: his phone sends whatever isn't here.
def _pic_dir(): return os.path.join(os.path.dirname(farida_car.PLACES), "farida_places_pics")
def _pic_key(k):
    k = "him" if k == "me" else str(k or "")
    return k if k in WHO else k[3:] if re.fullmatch(r"pl:[a-z0-9]{1,16}", k) and (k[3:] in BASE or k[3:] in raw()) else ""
def _pic_file(k): return os.path.join(_pic_dir(), ("who-" if k in WHO else "at-") + k + ".jpg")
def pic_jpg(k):
    """a person's (him, her, k1 …) or a place's (home, work, p…) picture, b"" = none"""
    if not re.fullmatch(r"[a-z0-9]{1,16}", str(k or "")): return b""
    try:
        with open(_pic_file(k), "rb") as fh: return fh.read()
    except OSError: return b""
def pics():
    """as his phone names them → the stamp of each one the house has"""
    ks = [(x, x) for x in WHO] + [("pl:" + x, x) for x in dict.fromkeys([*BASE, *raw()])]
    return {n: hashlib.sha256(b).hexdigest()[:8] for n, x in ks for b in [pic_jpg(x)] if b}
def pic_put(o):
    """{k: him | me | her | k1… | pl:<place>, jpg: base64 (or a data: URL), "" = taken away} → what to tell him"""
    k = _pic_key(o.get("k"))
    if not k: raise ValueError("مش عارفة الصورة دي لمين")
    t = str(o.get("jpg") or "")
    if not t: _pic_off(k); return "✓ الصورة اتشالت"
    try: b = base64.b64decode(t.split(",", 1)[-1], validate=True) if len(t) < 300_000 else b""
    except ValueError: b = b""
    if not (b[:3] == b"\xff\xd8\xff" and b[-2:] == b"\xff\xd9" and len(b) <= 200_000): raise ValueError("الصورة دي مش بتفتح")
    if b == pic_jpg(k): return "✓ الصورة وصلت البيت"   # (nothing is written twice)
    with farida_car._lock:
        os.makedirs(_pic_dir(), mode=0o700, exist_ok=True); f = _pic_file(k)
        with os.fdopen(os.open(f + ".tmp", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "wb") as fh: fh.write(b)
        os.replace(f + ".tmp", f)
    return "✓ الصورة وصلت البيت"
def _pic_off(k):
    try: os.remove(_pic_file(k))
    except OSError: pass

def wrote(k, who="him"): return bool((raw().get(k) or {}).get(LEGS[who][False][1]))   # (his own words for arriving are said when he arrives, whatever was said before)

def lines():
    """every line that may be said, for her voice to be ready: his first, then hers and everybody's he added, whether their phone has spoken yet or not (Dec 29: his try of a new one's place came up on the TV with no sound)"""
    return [say(k, g, None, w) for w in WHO if on(w) for k in known() for g in (NEAR, True, False) if told(k, g is True, w)]

def conf():
    """for her own apps' settings (the tablet's and the car's): the points and when each was given; an empty one = he took it away"""
    return {k: {"p": str(v.get("p") or ""), "at": int(v.get("at") or 0)} for k, v in raw().items()}

# ---- a link of Google Maps, or «lat,lon» → the point
_N = r"(-?\d{1,3}\.\d{3,})"
_IN = [re.compile(x) for x in (r"!3d" + _N + r"!4d" + _N, r"[?&](?:q|query|ll|destination|daddr)=(?:loc:)?" + _N + r",\s*\+?" + _N, r"/(?:search|place|dir)/(?:[^@]*/)?" + _N + r",\s*\+?" + _N, r"@" + _N + r"," + _N, r"^\s*" + _N + r"\s*,\s*" + _N + r"\s*$")]
SHORT = ("maps.app.goo.gl", "goo.gl")
def _google(h): return bool(re.fullmatch(r"(?:(?:www|maps)\.)?google\.(?:com|com\.[a-z]{2}|co\.[a-z]{2}|[a-z]{2})", h or ""))

class _Stay(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k): return None

def _next(u):
    """where a short link goes, one step (Google's own addresses only)"""
    try: urllib.request.build_opener(_Stay).open(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"}), timeout=8).close(); return ""
    except urllib.error.HTTPError as e:
        with e: return str(e.headers.get("Location") or "") if e.code in (301, 302, 303, 307, 308) else ""
    except (OSError, ValueError): return ""

# Jan 2 (his school link came back «مافيهوش مكان واضح»): Google's share link now often goes to /maps/place/<plus code> <address>/data=…
# with no number in it. A plus code is a point by itself (Open Location Code); a short one («5J45+4VV») is read near the home. Here, offline.
_OLC = "23456789CFGHJMPQRVWX"
_PLUS = re.compile(r"(?:^|/place/|[\s,])([%s]{2,8}\+[%s]{0,3})(?=$|[\s,/])" % (_OLC, _OLC), re.I)
def _olc_full(c):
    """a full plus code → its centre"""
    c = c.upper().replace("+", "").rstrip("0")[:10]; la = lo = 0.0; r = 20.0
    for i in range(0, len(c), 2):
        la += _OLC.index(c[i]) * r
        if i + 1 < len(c): lo += _OLC.index(c[i + 1]) * r
        if i + 2 < len(c): r /= 20
    return la - 90 + r / 2, lo - 180 + r / 2
def plus(code, near=None):
    """«8FVC9G8F+6X» or «9G8F+6X» (near a point: the home's, else Cairo) → (lat, lon) or None"""
    c = str(code or "").upper().strip(); n = c.find("+")
    if n < 2 or n > 8 or n % 2 or any(x not in _OLC for x in c.replace("+", "")): return None
    if n == 8: return _olc_full(c)
    rla, rlo = near or point("home") or (30.0444, 31.2357); pad = 8 - n; res = 20.0 ** (2 - pad / 2)
    # (the standard «nearest»: the reference's own first digits, then the one cell nearest to it)
    ref = ""; la, lo = rla + 90, rlo + 180; r = 20.0
    for _ in range(4):
        a, b = int(la // r), int(lo // r); ref += _OLC[min(a, 19)] + _OLC[min(b, 19)]; la -= a * r; lo -= b * r; r /= 20
    la, lo = _olc_full(ref[:pad] + c)
    if la - rla > res / 2: la -= res
    elif rla - la > res / 2: la += res
    if lo - rlo > res / 2: lo -= res
    elif rlo - lo > res / 2: lo += res
    return (la, lo) if -90 <= la <= 90 and -180 <= lo <= 180 else None

FAR_KM = 90
def _km(a, b):
    import math
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    return 6371 * 2 * math.asin(math.sqrt(math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2))

def find(text, step=None):
    """→ (lat, lon) or None"""
    t = str(text or "").strip()[:2000]; m = re.search(r"https?://\S+", t); u = m[0] if m else t
    for _ in range(5):
        d = urllib.parse.unquote(u)
        if m:
            x = urllib.parse.urlsplit(u); h = (x.hostname or "").lower()
            if x.scheme != "https" or not (h in SHORT or _google(h)): return None
        for i, r in enumerate(_IN):
            g = r.search(d)
            if g:
                la, lo = float(g[1]), float(g[2])
                if not (-90 <= la <= 90 and -180 <= lo <= 180): return None
                # Jan 2 (a place of his came out ~3520 km away): «@lat,lon» alone is where Google's map was looking (by the house's internet
                # address, the VPN's), not the place; taken only near the home, else the link is asked for again
                if r.pattern.startswith("@") and _km((la, lo), point("home") or (30.0444, 31.2357)) > FAR_KM: return None
                return (la, lo)
        g = _PLUS.search(urllib.parse.unquote(urllib.parse.urlsplit(u).path.replace("+", " ")) if m else t)   # (in a path «+» is a space, «%2B» the code's own)
        if g and plus(g[1]): return plus(g[1])
        if not m: return None
        u = (step or _next)(u)
        if not u: return None
    return None

# ---- his phone: the list, one saved, one taken away
def listed():
    d = raw(); ks = list(BASE) + sorted((k for k in d if k not in BASE and d[k].get("p")), key=lambda k: d[k].get("at", 0))
    def leg(k, v, go, w="him"): return {"on": _on(v, go, w), "text": str(v.get(LEGS[w][go][1]) or ""), "auto": auto(k, go or NEAR, name(k, v), w)}
    return [{"id": k, "name": name(k, v), "have": bool(v.get("p")), "on": _on(v, False) or _on(v, True), "own": k in BASE, "in": str(v.get("tin") or "") or say(k, NEAR, v), "out": say(k, True, v), "arrive": leg(k, v, False), "leave": leg(k, v, True), "her": {"arrive": leg(k, v, False, "her"), "leave": leg(k, v, True, "her")}, "more": {w: {"arrive": leg(k, v, False, w), "leave": leg(k, v, True, w)} for w in WHO[2:]}} for k in ks for v in [d.get(k) or {}]]

def save(o, step=None, now=None):
    """{id?, name?, link? | la+lo?, on?, arrive_on?, leave_on?, arrive_text?, leave_text? ("" = automatic), the same with her_ before it: his wife's} → what to tell him"""
    link = find(o["link"], step) if o.get("link") else None   # (Google may take its time: never under the lock)
    with farida_car._lock:
        d = raw(); k = str(o.get("id") or ""); new = not k
        if k and not (k in BASE or k in d): raise ValueError("المكان ده مش موجود")
        n = re.sub(r"[\u0000-\u001f<>«»\"]", " ", str(o.get("name") or "")); n = " ".join(n.split())[:40]
        if new:
            if not n: raise ValueError("اكتب اسم المكان")
            if len([1 for v in d.values() if v.get("p")]) >= MAX: raise ValueError("كفاية كده أماكن، امسح واحد الأول")
            k = next(x for x in ("p" + uuid.uuid4().hex[:4] for _ in range(99)) if x not in d)
        v = dict(d.get(k) or {}); at = None
        if o.get("link"):
            at = link
            if not at: raise ValueError("اللينك ده مافيهوش مكان واضح. افتح المكان في خرايط جوجل، واعمل مشاركة، وابعت اللينك")
        elif o.get("la") is not None:
            try: at = (float(o["la"]), float(o["lo"]))
            except (KeyError, TypeError, ValueError): raise ValueError("المكان مش واضح") from None
            if not (-90 <= at[0] <= 90 and -180 <= at[1] <= 180): raise ValueError("المكان مش واضح")
        if new and not at: raise ValueError("ابعت لينك المكان، أو احفظ المكان اللي إنت فيه")
        if at: v.update(p=f"{at[0]:.6f},{at[1]:.6f}", at=int((now or time.time()) * 1000))
        if n: v["name"] = n
        if v.get("name") == BASE.get(k): v.pop("name", None)
        if "on" in o:
            for x in ("off", "noin", "noout"): v.pop(x, None)
            if not o["on"]: v["off"] = 1
        for who, go, w in ((x, g, p + y) for x, p in [("him", "")] + [(x, x + "_") for x in WHO[1:]] for g, y in ((False, "arrive"), (True, "leave"))):
            no, t = LEGS[who][go]
            if w + "_on" in o:
                if who == "him" and v.pop("off", None): v.update(noin=1, noout=1)   # (the one old switch was both)
                v.pop(no, None) if o[w + "_on"] else v.update({no: 1})
            if w + "_text" in o:
                x = " ".join(re.sub(r"[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069<>«»\"]", " ", str(o[w + "_text"] or "")).split())[:120]
                v.update({t: x}) if x else v.pop(t, None)
        d[k] = v; write(d)
    return "✓ اتحفظ"

def drop(k, now=None):
    with farida_car._lock:
        d = raw()
        if not (d.get(k) or {}).get("p"): raise ValueError("المكان ده مش موجود")
        _pic_off(k); d[k] = {"p": "", "at": int((now or time.time()) * 1000)}   # (kept empty: her apps take it away too)
        for x in sorted((x for x in d if not d[x].get("p")), key=lambda x: d[x].get("at", 0))[:-20]: d.pop(x)
        write(d)
    return "✓ اتمسح"

# ---- where his phone is (Dec 28: «أصدق حاجة الموبايل، ولو مش available يبقى الباقيين»): op farida_fix every ~100 m he moves and every 15 min he doesn't. RAM only: the word of the place he is in and the time, never a point.
# A phone that moves sends again within two minutes, so a place holds when nothing said otherwise for HOLD (and LATE more where its last word was old: the next one is on its way): passing by isn't arriving, one wild fix isn't leaving.
# Leaving needs a second fix that agrees, or HOLD_OUT with nothing against it (the phone's next word may come late).
# (Dec 29, he said «وقت الوصول أو المغادرة بعد 4 دقايق كتير قوي، كفاية دقيقتين»: 120 s, it was 240 and 420; the phones send each minute while they move.)
# (Dec 28 later: «خارج منه» is said as he goes: one good fix 800 m away is enough.)
R, HOLD, HOLD_OUT, LATE, HOLD_CLEAR, HOLD_LAN, FRESH = {"home": 200}, 120, 120, 60, 3, 20, 20 * 60
KEEP = "/dev/shm/farida-phone-at.json"   # RAM: the words and the times only, so an update of the agent in the middle of a move loses nothing
def _new(): return {"at": "", "cand": "", "since": 0.0, "need": 0, "t": 0.0, "was": 0.0, "near": {}}
_st = {w: _new() for w in WHO}; _phl = threading.Lock(); _ph = _st["him"]   # (near: said to be on his way into it, and when)

def _kept(read=False):
    try:
        if read:
            with open(KEEP) as fh: f = json.load(fh)
            for w in WHO:
                d, s = f.get(w), _st[w]
                if isinstance(d, dict) and all(type(d.get(k)) is type(v) or isinstance(v, (int, float)) and isinstance(d.get(k), (int, float)) for k, v in s.items()): s.update({k: d[k] for k in s})
        else:
            fd = os.open(KEEP + ".tmp", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
            with os.fdopen(fd, "w") as fh: json.dump(_st, fh)
            os.replace(KEEP + ".tmp", KEEP)
    except (OSError, ValueError, AttributeError): pass

# ---- where each of them was last (Dec 29, he asked for a page in «أماكني»: «الخريطة والشخصيتين بابا و[ماما] موجودين فين على الخريطة بالنسبة للبيت، وتجيب الكرنت لوكيشن بتاعهم واخر مرة جاب اللوكيشن من كام ساعة»).
# ONE point each, the last; in RAM (/dev/shm, 600), gone only when its switch goes off or the person is deleted (never by age); never a log, never a list, never ntfy. Hers only after she said yes to THIS on her own phone
# («map» in her fix: her first yes was for the announcements alone).
SEEN, SEEN_KEEP, _seen = "/dev/shm/farida-phone-seen.json", None, {}   # (Dec 31, he said «ميختفيش ابدا»: no age limit, None = kept till a new one comes)
# Dec 30 (he asked: a phone that stops sending stays at its LAST place, «آخر مكان من N ساعة», on every screen, until a new one comes): the
# last point outlives the agent's restart too. RAM first; the disk copy (mode 600, beside his places) is written at most every 30 minutes, at
# once when one is taken away (her switch off, a person deleted), and when the agent stops. Never gone by age (Dec 31).
SEEN_DISK, SEEN_DISK_EVERY, _seen_disk = os.path.join(os.path.dirname(farida_car.PLACES), "farida_seen.json"), 1800, {"at": 0.0, "dirty": False}
def _seen_load(f):
    with open(f) as fh: d = json.load(fh)
    return {w: {"la": float(x["la"]), "lo": float(x["lo"]), "t": float(x["t"]), "lan": bool(x["lan"]), "src": str(x["src"])[:8]} for w, x in d.items() if w in WHO or re.fullmatch(r"k[1-4]", w)}
def _seen_put(f, d):
    fd = os.open(f + ".tmp", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as fh: json.dump(d, fh)
    os.replace(f + ".tmp", f)
def _seen_file(read=False, disk=False):
    try:
        if read:
            for f in (SEEN, SEEN_DISK):
                try: d = _seen_load(f)
                except (OSError, ValueError, KeyError, TypeError, AttributeError): continue
                for w, x in d.items():
                    if w not in _seen or x["t"] > _seen[w]["t"]: _seen[w] = x
            return
        _seen_put(SEEN, _seen); _seen_disk["dirty"] = True
        if disk or time.time() - _seen_disk["at"] >= SEEN_DISK_EVERY: seen_flush()
    except (OSError, ValueError, KeyError, TypeError, AttributeError): pass
def seen_flush():
    """the disk copy, if anything changed since the last one (the agent's stop, and every 30 minutes at most)"""
    if not _seen_disk["dirty"]: return
    try: _seen_put(SEEN_DISK, dict(_seen)); _seen_disk.update(at=time.time(), dirty=False)
    except (OSError, ValueError, TypeError): pass
def seen_drop(who):
    with _phl:
        if _seen.pop(who, None): _seen_file(disk=True)   # (taken away: off the disk at once too)
def seen_old(now=None):
    """an age limit, if one is ever set again (SEEN_KEEP None = none: the last place stays till a new one, Dec 31 «ميختفيش ابدا»)"""
    if not SEEN_KEEP: return
    with _phl:
        old = [w for w, x in _seen.items() if (now or time.time()) - x["t"] > SEEN_KEEP]
        for w in old: _seen.pop(w)
        if old: _seen_file(disk=True)
def seen(o, lan=False, who="him", src="phone", now=None):
    """a fix → the last place of him / her"""
    if who != "him" and not o.get("map"): return seen_drop(who)   # (not yes, or no longer: whatever the fix is worth)
    f = _read(o)
    if not f or who not in WHO: return
    with _phl: _seen[who] = {"la": f[0][0], "lo": f[0][1], "t": (now or time.time()) - float(o.get("age") or 0), "lan": bool(lan), "src": src}; _seen_file()
def way(p, now=None, wait=0, live=False):
    """the real way from a point to the home: {pts, km, mins} or None (farida_route; its minutes for this hour)"""
    H = point("home"); r = H and p and farida_route.way(tuple(p), tuple(H), wait, live); return {**r, "mins": farida_route.minutes(r, now)} if r else None
def ways_ready():
    """the ways of the places he saved, made before they are asked for"""
    for k in known():
        if k != "home" and point(k): way(point(k))
def where(w=1000, h=900, now=None):
    """his page's map: {map, home, people}: dots on the picture, never a point"""
    now = now or time.time(); H = point("home"); people, pts = [], []; seen_old(now); till = time.time() + 10   # (what all the ways together may take)
    for who in WHO:
        if who == "her" and her_gone(): continue   # (he took her slot off: not on the map)
        with _phl: x = dict(_seen[who]) if who in _seen else None
        o = {"who": who, "at": None, "home": False, "t": 0, "src": "", "place": "", "eta": "", "why": "off" if not on(who) else "" if x else "ask" if who != "him" and _st[who]["t"] else "never", **({"name": _more[who]["name"], "g": int(fem(who))} if who in _more else {"name": names()[who]} if names().get(who) else {})}; people.append(o)
        if x and not o["why"]:
            p = (x["la"], x["lo"]); d = {k: _dist(p, q) for k in known() for q in [point(k)] if q}; k = min(d, key=d.get) if d else ""; k = k if k and d[k] < R.get(k, 250) + 150 else ""
            home = bool(H) and (x["lan"] or k == "home"); p = H if home else p; km = farida_map.away(p, H) if H else 0
            o.update(home=home, t=round(x["t"]), src=x["src"], place="البيت" if home else name(k) if k else "", eta="" if home or not H else farida_map.by_car(km, now)); r = None if home or not H else way(point(k) if k else p, now=now, wait=max(0, min(6, till - time.time())), live=not k)
            if r: o["eta"] = farida_map._told(r["km"], r["mins"])
            pts.append((o, p, km, r))
    v = farida_map.many([p for _, p, _, _ in pts], H, w, h)
    for o, p, km, r in pts:
        o["at"] = v["on"](p) if v else None
        if not o["at"]: o["why"] = "far" if v else "map"
        elif r: o["way"] = v["dots"]([p, *zip(r["pts"][::2], r["pts"][1::2]), H])   # (the real way to the home, on the streets: [x, y, …])
    return {"map": v and v["map"], "home": v["on"](H) if v and H else None, "people": people,
            "places": [{"id": k, "at": a} for k in (known() if v else ()) if k != "home" for q in [point(k)] if q for a in [v["on"](q)] if a]}   # (Dec 29 «كل مكان يبقى ليه لوجو»: those on the picture)

def phone_judges(now=None): return bool(_ph["at"]) and (now or time.time()) - _ph["t"] < FRESH   # her tablet and the car say nothing then

PHONE = {"vc": 0}   # his app's version, as its own place message says (APK 51 on)
def heard(now=None):
    """for `house farida arrive`: how long ago each phone spoke (no place)"""
    now = now or time.time(); return ", ".join(f"{w}: " + (f"{(now - _st[w]['t']) / 60:.0f} min ago" if _st[w]["t"] else "never") for w in WHO) + (f"; his app {PHONE['vc']}" if PHONE["vc"] else "")

def _dist(a, b):
    f1, f2 = math.radians(a[0]), math.radians(b[0]); h = math.sin((f2 - f1) / 2) ** 2 + math.cos(f1) * math.cos(f2) * math.sin(math.radians(b[1] - a[1]) / 2) ** 2
    return 2 * 6371000 * math.asin(min(1.0, math.sqrt(h)))

def _read(o):
    try: at, acc, age = (float(o["la"]), float(o["lo"])), float(o.get("acc") or 0), float(o.get("age") or 0)
    except (KeyError, TypeError, ValueError): return None
    return (at, acc) if -90 <= at[0] <= 90 and -180 <= at[1] <= 180 and 0 <= acc <= 1000 and 0 <= age <= 300 else None   # (a NaN fails too)

# ---- on his way in. How far each place is, fix after fix, and how much of what he drove brought him nearer to it (1 = straight at it, 0 = past it). In this process's memory only, never a file.
RING, STRAIGHT, WINDOW, NEAR_KEEP = 5000, .6, 1000, 90 * 60
_way = {w: {"last": None, "path": 0.0, "trail": [], "far": {}, "near": {}} for w in WHO}

def coming(o, lan=False, who="him", now=None):
    """a fix → the place he is on his way into, once, about RING before it; "" = none. A place nearer than that to where he came from: when 60 % of the way back to it is left"""
    now = now or time.time(); f = _read(o)
    if not f: return ""
    with _phl:
        g, (at, acc) = _way[who], f
        if lan: g.update(last=None, trail=[], far={}, near={}); return ""   # (at home)
        if acc > 500: return ""
        d = {k: _dist(at, p) for k in known() for p in [point(k)] if p}; last, step = g["last"], 0.0
        if last:
            step = _dist(last[1], at)
            if step > 60 * max(1.0, now - last[0]) + 500 or now - last[0] > 1500: g["trail"] = []   # (a wild fix, or half an hour of silence: the way begins again)
        if last is None or step >= 50 or not g["trail"]: g.update(last=(now, at), path=g["path"] + step); g["trail"].append((g["path"], d))
        t = g["trail"]
        while len(t) > 2 and g["path"] - t[1][0] >= WINDOW: t.pop(0)
        said = _st[who]["near"]
        for k, x in d.items():
            if k in said and k not in g["near"]: g["near"][k] = (said[k], x)   # (the agent was updated on the way: it isn't said twice)
            if x < R.get(k, 250) + 150: g["far"][k] = 0; g["near"].pop(k, None)   # he is there
            else: g["far"][k] = max(g["far"].get(k, 0), x)
            n = g["near"].get(k)
            if n and (now - n[0] > NEAR_KEEP or x > n[1] + 2500): g["near"].pop(k); said.pop(k, None); g["far"][k] = x; farida_car.TOLD.pop((who, k, "near"), None); _kept()   # (he went elsewhere: a real arrival later is news)
        w = g["path"] - t[0][0]
        if w < WINDOW * .7 or _st[who]["at"] != "out" or any(x < R.get(k, 250) + 150 for k, x in d.items()): return ""   # (he is said to have left first; at a place now = not on his way)
        cr = {k: (t[0][1].get(k, x) - x) / w for k, x in d.items()}; big = [k for k in ("home", "work") if cr.get(k, 0) >= STRAIGHT and d[k] > R.get(k, 250) + 150]
        def ring(k):
            if big and k not in ("home", "work"): return 0   # (the shop on the road home: nobody can tell he will stop there; it is said when he does)
            return min(RING, .6 * g["far"].get(k, 0)) if g["far"].get(k, 0) >= 1500 else 0
        ok = [k for k, x in d.items() if k not in g["near"] and cr[k] >= STRAIGHT and R.get(k, 250) + 150 < x <= ring(k) and told(k, False, who)
              and not any(j != k and (j in big or k not in big) and cr[j] >= STRAIGHT and abs(y - x) <= RING for j, y in d.items())]   # (another place of his is on the same road, before it or behind it: which one, nobody knows yet; his home and his work before a shop)
        if not ok or any(now - n[0] < 1200 and d.get(k, 9e9) <= n[1] for k, n in g["near"].items()): return ""   # (one at a time: he is still on his way into the first)
        k = max(ok, key=lambda k: (k in big, cr[k])); g["near"][k] = (now, d[k]); said[k] = now; _kept(); return k

def fix(o, lan=False, now=None, who="him"):
    """a fix of his phone → (the place's id, "out" or "" = can't tell; seconds to wait before settle())"""
    now = now or time.time()
    f = _read(o); _ph = _st[who]
    if not f: return "", 0
    at, acc = f
    d = {k: _dist(at, p) for k in known() for p in [point(k)] if p}; near = sorted((x, k) for k, x in d.items() if x < R.get(k, 250) and acc <= R.get(k, 250))
    with _phl:
        cur = _ph["at"]; r = R.get(cur, 250) + 150
        if lan and "home" in d: w = "home"   # (the house itself answered him on its own Wi-Fi)
        elif cur in d and d[cur] < r and acc <= r: w = cur   # (where he is ends 150 m past its edge: a fix wanders)
        elif near: w = near[0][1]
        elif all(x - acc > R.get(k, 250) + (150 if k == cur else 0) for k, x in d.items()): w = "out"
        else:
            c = _ph["cand"]
            if c in d and d[c] > R.get(c, 250) + 150 + acc: _ph.update(cand=""); _kept()   # (between two places, but no more in that one: he drove past it)
            return "", 0
        was, _ph["t"] = _ph["t"], now
        if w == cur or not cur: _ph.update(at=w, cand=""); _kept(); return w, 0   # (the first time it is known: no news)
        if not _ph["cand"]: _ph["was"] = was   # (the phone's last word before this move: what was said since then, the others said)
        if w != _ph["cand"]: _ph.update(cand=w, since=now, need=HOLD_LAN if lan else HOLD_CLEAR if w == "out" and acc <= 50 and 800 < d.get(cur, 0) <= 60 * (now - was) + 500 else (HOLD_OUT if w == "out" else HOLD) + (LATE if now - was > 90 else 0))
        elif w == "out" and now - _ph["since"] >= 50: _ph["need"] = min(_ph["need"], now - _ph["since"])
        _kept(); return w, max(1, _ph["since"] + _ph["need"] - now)

def settle(now=None, who="him"):
    """→ ("arrive" | "leave", place) once what the phone said held, else None"""
    now = now or time.time(); _ph = _st[who]
    with _phl:
        c, cur = _ph["cand"], _ph["at"]
        if not c or now - _ph["since"] < _ph["need"] - .5: return None
        _ph.update(at=c, cand=""); _kept()
        if now - _ph["since"] > 1800: return None   # (old news: the agent was down)
        return ("leave", cur) if c == "out" else ("arrive", c)

_more_read(); _kept(True); _seen_file(True); seen_old()
import atexit as _ae_seen; _ae_seen.register(seen_flush)
