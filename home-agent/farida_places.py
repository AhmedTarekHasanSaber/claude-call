"""His places by name, for every app of hers (he said Dec 28: «يبعت على السكرين بتاعة البيت … اللوكيشن بتاعي موجود فين، ويقول لهم مثلا بابا في الشغل … لما امشي من الشغل يقول لهم بابا مشي من الشغل، لما اوصل لكل مكان
من الاماكن اللي انا عارفها … وعايز السيتنج بتاع الاماكن ديت موجوده عندي على فريده موبايل»; AGREEMENTS «His places»). One copy, farida_car.PLACES (mode 600): {id: {p, at, name?, off?}}: home, work, shop, and the ones
he adds himself (p + 4 letters). What each one says when he arrives and when he leaves, a Google Maps link → its point, and the phone's list. A point is in no answer, no log, no error here."""
import json, math, os, re, threading, time, urllib.parse, urllib.request, uuid

import farida_car
import farida_map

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
def told(k, go=False, who="him"): return _on(raw().get(k) or {}, go, who) and (who == "him" or her_on())   # his switch: this one is said at home

NEAR = "near"   # Dec 28: «قبل ما اوصل للمكان بمثلا 5 كيلو يأناونس إن أنا مثلا داخل على المكان أو خارج منه … كده الأناونسمنت بيطلع بعد ما بكون وصلت»
WHO = ("him", "her")   # Dec 28: «وعايز نفس الابديت … على الابلكيشن اللي على موبايل» his wife's: the same places, her own words («ماما داخلة على …»)

def say(k, go=False, v=None, who="him"):
    """the line for the house: arrived, NEAR = on his way in, True = on his way out: his own words when he wrote some, for him or for her (what is said before he is there is always the house's)"""
    v = v if v is not None else raw().get(k) or {}; own = str(v.get(LEGS[who][go is True][1]) or "")
    return own if own and go != NEAR else auto(k, go, name(k, v), who)

def auto(k, go, n, who="him"):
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
def her_on():
    try:
        with open(_her()) as fh: return bool(json.load(fh).get("on", True))
    except (OSError, ValueError, AttributeError): return True
def her_set(on):
    fd = os.open(_her() + ".tmp", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as fh: json.dump({"on": bool(on)}, fh)
    os.replace(_her() + ".tmp", _her())
    if not on:
        seen_drop("her")
        with _phl: _st["her"].update(at="", cand="", since=0.0, need=0, t=0.0, was=0.0, near={}); _way["her"].update(last=None, trail=[], far={}, near={}); _kept()
    return "✓ مكان موبايلها شغال" if on else "✓ مكان موبايلها اتقفل"
def her():   # for his page: his switch, and how long ago her phone spoke (minutes; None = never)
    t = _st["her"]["t"]; return {"on": her_on(), "ago": int((time.time() - t) / 60) if t else None}

def wrote(k, who="him"): return bool((raw().get(k) or {}).get(LEGS[who][False][1]))   # (his own words for arriving are said when he arrives, whatever was said before)

def lines():
    """every line that may be said (hers once her phone has spoken), for her voice to be ready"""
    return [say(k, g, None, w) for w in WHO if w == "him" or _st[w]["t"] for k in known() for g in (NEAR, True, False) if told(k, g is True, w)]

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

def find(text, step=None):
    """→ (lat, lon) or None"""
    t = str(text or "").strip()[:2000]; m = re.search(r"https?://\S+", t); u = m[0] if m else t
    for _ in range(5):
        d = urllib.parse.unquote(u)
        if m:
            x = urllib.parse.urlsplit(u); h = (x.hostname or "").lower()
            if x.scheme != "https" or not (h in SHORT or _google(h)): return None
        for r in _IN:
            g = r.search(d)
            if g:
                la, lo = float(g[1]), float(g[2]); return (la, lo) if -90 <= la <= 90 and -180 <= lo <= 180 else None
        if not m: return None
        u = (step or _next)(u)
        if not u: return None
    return None

# ---- his phone: the list, one saved, one taken away
def listed():
    d = raw(); ks = list(BASE) + sorted((k for k in d if k not in BASE and d[k].get("p")), key=lambda k: d[k].get("at", 0))
    def leg(k, v, go, w="him"): return {"on": _on(v, go, w), "text": str(v.get(LEGS[w][go][1]) or ""), "auto": auto(k, go or NEAR, name(k, v), w)}
    return [{"id": k, "name": name(k, v), "have": bool(v.get("p")), "on": _on(v, False) or _on(v, True), "own": k in BASE, "in": str(v.get("tin") or "") or say(k, NEAR, v), "out": say(k, True, v), "arrive": leg(k, v, False), "leave": leg(k, v, True), "her": {"arrive": leg(k, v, False, "her"), "leave": leg(k, v, True, "her")}} for k in ks for v in [d.get(k) or {}]]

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
        for who, go, w in ((x, g, p + y) for x, p in (("him", ""), ("her", "her_")) for g, y in ((False, "arrive"), (True, "leave"))):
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
        d[k] = {"p": "", "at": int((now or time.time()) * 1000)}   # (kept empty: her apps take it away too)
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
_st = {w: {"at": "", "cand": "", "since": 0.0, "need": 0, "t": 0.0, "was": 0.0, "near": {}} for w in WHO}; _phl = threading.Lock(); _ph = _st["him"]   # (near: said to be on his way into it, and when)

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
# ONE point each, the last; in RAM only (/dev/shm, 600), gone after two days or when her switch goes off; never a log, never a list, never ntfy. Hers only after she said yes to THIS on her own phone
# («map» in her fix: her first yes was for the announcements alone).
SEEN, SEEN_KEEP, _seen = "/dev/shm/farida-phone-seen.json", 48 * 3600, {}
def _seen_file(read=False):
    try:
        if read:
            with open(SEEN) as fh: d = json.load(fh)
            _seen.update({w: {"la": float(x["la"]), "lo": float(x["lo"]), "t": float(x["t"]), "lan": bool(x["lan"]), "src": str(x["src"])[:8]} for w, x in d.items() if w in WHO})
        else:
            fd = os.open(SEEN + ".tmp", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
            with os.fdopen(fd, "w") as fh: json.dump(_seen, fh)
            os.replace(SEEN + ".tmp", SEEN)
    except (OSError, ValueError, KeyError, TypeError, AttributeError): pass
def seen_drop(who):
    with _phl:
        if _seen.pop(who, None): _seen_file()
def seen_old(now=None):
    """two days old = gone, also when nobody opens the page (every hour, and when the file is read)"""
    with _phl:
        old = [w for w, x in _seen.items() if (now or time.time()) - x["t"] > SEEN_KEEP]
        for w in old: _seen.pop(w)
        if old: _seen_file()
def seen(o, lan=False, who="him", src="phone", now=None):
    """a fix → the last place of him / her"""
    if who == "her" and not o.get("map"): return seen_drop("her")   # (not yes, or no longer: whatever the fix is worth)
    f = _read(o)
    if not f or who not in WHO: return
    with _phl: _seen[who] = {"la": f[0][0], "lo": f[0][1], "t": (now or time.time()) - float(o.get("age") or 0), "lan": bool(lan), "src": src}; _seen_file()
def where(w=1000, h=900, now=None):
    """his page's map: {map, home, people}: dots on the picture, never a point"""
    now = now or time.time(); H = point("home"); people, pts = [], []; seen_old(now)
    for who in WHO:
        with _phl: x = dict(_seen[who]) if who in _seen else None
        o = {"who": who, "at": None, "home": False, "t": 0, "src": "", "place": "", "eta": "", "why": "off" if who == "her" and not her_on() else "" if x else "ask" if who == "her" and _st["her"]["t"] else "never"}; people.append(o)
        if x and not o["why"]:
            p = (x["la"], x["lo"]); d = {k: _dist(p, q) for k in known() for q in [point(k)] if q}; k = min(d, key=d.get) if d else ""; k = k if k and d[k] < R.get(k, 250) + 150 else ""
            home = bool(H) and (x["lan"] or k == "home"); p = H if home else p; km = farida_map.away(p, H) if H else 0
            o.update(home=home, t=round(x["t"]), src=x["src"], place="البيت" if home else name(k) if k else "", eta="" if home or not H else farida_map.by_car(km, now)); pts.append((o, p, km))
    v = farida_map.many([p for _, p, _ in pts], H, w, h)
    for o, p, km in pts:
        o["at"] = v["on"](p) if v else None
        if not o["at"]: o["why"] = "far" if v else "map"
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

_kept(True); _seen_file(True); seen_old()
