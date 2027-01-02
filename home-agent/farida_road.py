"""How long the way to work takes right now, for his morning bulletin (he said Dec 31: «زودلي عالنشره اخبار الطريق من البيت للشغل … بياخد وقت قد ايه و لو ده طبيعي او اعلي من
المعدل الطبيعي عشان اعرف لو في مشاكل فالطريق قبل مانزل», and the same for his wife's work).
· The live traffic is TomTom's (Routing API: free, 20,000 questions a month, no card; he said yes to it by phone the same day, with his own account). Everything else on the way stays at home.
· What goes out: two points and nothing else, no name, no word of whose. The home itself never does: the way begins at a point of the street START metres down the road (from the house's own map);
  no such way made yet = nothing is asked. The minutes to that point are added here.
· His key is on the NAS alone (mode 600), given in his own app at home; it is in no answer, no log, no error (an address of theirs carries it: never printed).
· Each name has a check («عشان يسمح بنشره او لا فنشره الاخبار»), its place in the line («ارتب الاسامي فعرض النشره») and its way on the house's own map («خريطه تظهر الطريق مع كل اسم»), Jan 2.
· «Normal» = what the same way takes at this hour of this day by TomTom's own history."""
import hashlib, json, math, os, threading, time, urllib.error, urllib.request

import farida_map
import farida_places
import farida_roadmap
import farida_route

FILE = os.environ.get("FARIDA_ROAD", "/data/farida_road.json")   # {key, to: {who: place}, order: [who], off: [who]}
FAR = 90   # km
START, STALE, EVERY, CAP = 700, 25 * 60, 540, 400   # metres; s; s; questions a day at most
FROM, RUSH, TILL = 5.0, 10.5, 18.0   # (Dec 31, he watched the bulletin in the afternoon and the way wasn't there: till six in the evening, less often after the morning)
URL = "https://api.tomtom.com/routing/1/calculateRoute/%.4f,%.4f:%.4f,%.4f/json?traffic=true&computeTravelTimeFor=all&sectionType=traffic&travelMode=car&routeType=fastest&key=%s"
MORE = "&maxAlternatives=1&instructionsType=text&language=ar"   # a second way, and the streets' names of both (one question all the same)
_lock = threading.Lock()
_st = {"day": "", "n": 0, "why": "", "last": {}, "ways": {}, "new": False, "plain": False, "geo": {}, "pics": {}}   # geo: {place: {"his", "alt", "bad"}} and pics: {id: a way's picture}, in RAM alone as well; ways: {place: (when, the answer, its points)}, in RAM alone

def _load():
    try:
        with open(FILE, encoding="utf-8") as f: d = json.load(f)
        return d if isinstance(d, dict) else {}
    except (OSError, ValueError): return {}
def _save(d):
    with os.fdopen(os.open(FILE + ".tmp", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w", encoding="utf-8") as f: json.dump(d, f)
    os.replace(FILE + ".tmp", FILE)
def _ids(d=None):
    """everyone, in the order he put them; whoever he didn't place comes after, as before"""
    l = ["him", "her"] + [k for k in farida_places.MORE_IDS if k in farida_places._more]; o = [k for k in ((_load() if d is None else d).get("order") or []) if k in l]; return o + [k for k in l if k not in o]
def _off(d=None): return (_load() if d is None else d).get("off") or []
def _to(d=None): d = _load() if d is None else d; return {"him": "work", **{k: v for k, v in (d.get("to") or {}).items() if k in _ids(d)}}
_name = lambda who: farida_places.who_name(who)
def people():
    """Jan 2, he said «عايز الاشخاص dynamic مش static»: whoever he adds to his persons has a way here too"""
    d = _load(); off = _off(d); m = _st.get("miss") or {}; w = lambda k: "" if k not in m or k in off else f"مكان {_name(k) or 'شغلك'} بعيد أوي عن البيت، ابعت اللينك تاني" if "km away" in m[k] else "الطريق لسه مش جاهز"
    return [{"id": k, "name": _name(k), "on": k not in off, **({"why": w(k)} if w(k) else {})} for k in _ids(d)]   # (why: ticked, and no way to show)
def _whose(who): return "لشغلك" if who == "him" else "لشغل " + _name(who) if who == "her" else "لمشوار " + _name(who)
_seen = {"k": None}
def sync():
    """a person he deleted takes the place away with him: the next one added may be given the same id"""
    k = sorted(_ids())
    if k == _seen["k"] or farida_places._more_bad["why"]: return   # (the file of his persons can't be read: nobody is gone)
    with _lock:
        d = _load(); gone = [x for x in [*(d.get("to") or {}), *(d.get("order") or []), *_off(d)] if x not in k]
        if gone: d.update(to={x: v for x, v in (d.get("to") or {}).items() if x in k}, order=[x for x in d.get("order") or [] if x in k], off=[x for x in _off(d) if x in k]); _save(d)
        _seen["k"] = k

def _latlon(x, y):
    n = 1 << farida_map.Z; return math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n)))), x / n * 360 - 180
def _start(home, dest, wait=20):
    """→ (a point of the way START metres from the home, the minutes to it, the way till there) or None: the home itself is never the answer"""
    r = farida_route.way(tuple(home), tuple(dest), wait); p = (r or {}).get("pts") or []; l = list(zip(p[::2], p[1::2])); gone, last, been = 0.0, None, [tuple(home)]
    for q in (_latlon(*x) for x in l):
        been.append(q)
        if last: gone += farida_map.away(last, q) * 1000
        if farida_map.away(home, q) * 1000 >= START: return (q, gone / 1000 / 22 * 60, been) if farida_map.away(q, dest) > 1 else None
        last = q
    return None

def _ask(a, b, key, get=None):
    u = URL % (*a, *b, key)
    def one(u):
        if get: return get(u)
        with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "news-reader/1.0"}), timeout=15) as r: return json.loads(r.read(6_000_000))
    if _st["plain"]: return one(u)
    try: return one(u + MORE)
    except urllib.error.HTTPError as e:
        if e.code != 400: raise
        _st["plain"] = True; return one(u)   # (they don't take the second way or the names: the time alone, as before)

def _streets(r):
    """{a street's name: how many metres of the way are on it}, Arabic names only (they are read aloud)"""
    l = [x for x in ((r.get("guidance") or {}).get("instructions") or []) if isinstance(x, dict)]; out = {}
    for a, b in zip(l, l[1:]):
        n = " ".join(str(a.get("street") or "").split())[:40]
        if any("\u0621" <= c <= "\u064a" for c in n): out[n] = out.get(n, 0) + max(0, (b.get("routeOffsetInMeters") or 0) - (a.get("routeOffsetInMeters") or 0))
    return out
def _one(r, extra):
    s = r["summary"]; h = s.get("historicTrafficTravelTimeInSeconds"); l = [x for x in r.get("sections") or [] if x.get("sectionType") == "TRAFFIC"]
    causes = {c.get("mainCauseCode") for x in l for c in ((x.get("tec") or {}).get("causes") or [])}; cat = {x.get("simpleCategory") for x in l}
    why = "accident" if 2 in causes else "closed" if "ROAD_CLOSURE" in cat else "works" if "ROAD_WORK" in cat or 3 in causes else "jam" if "JAM" in cat or 1 in causes else ""
    return {"min": round(s["travelTimeInSeconds"] / 60 + extra), "usual": round(h / 60 + extra) if isinstance(h, (int, float)) and h > 0 else None, "km": round(s.get("lengthInMeters", 0) / 1000), "why": why}
def read(o, extra=0.0):
    """TomTom's answer → {min, usual | None, km, why: "" | "accident" | "closed" | "works" | "jam", [alt: {min, via}]}. They put the fastest way NOW first; his own is the one that is the faster on
    a usual day, so when that is their second, it is the one told, and the first is the other way worth taking"""
    l = o["routes"][:2]; x = [_one(r, extra) for r in l]
    if len(x) < 2 or not (x[0]["usual"] and x[1]["usual"] and x[1]["usual"] <= x[0]["usual"] - 2 and x[1]["min"] - x[0]["min"] >= max(5, .1 * x[1]["min"])): return x[0]
    a, b = _streets(l[0]), _streets(l[1]); x[1]["second"] = 1; new = {k: v for k, v in a.items() if k not in b and v >= 800}
    return {**x[1], "alt": {"min": x[0]["min"], "via": max(new, key=new.get) if new else ""}}

def _geo(o, x, s):
    """the lines of his way, of the one worth taking when there is one, and where it stands still (TomTom's delays from «moderate» up)"""
    pts = lambda r: [(float(p["latitude"]), float(p["longitude"])) for g in r.get("legs") or [] for p in g.get("points") or []]; l = o["routes"]; r = l[1 if x.get("second") else 0]; w = pts(r)
    bad = [w[a:b + 1] for z in r.get("sections") or [] if z.get("sectionType") == "TRAFFIC" and (z.get("magnitudeOfDelay") or 0) >= 2 for a, b in [(z.get("startPointIndex") or 0, z.get("endPointIndex") or 0)] if b > a]
    return {"his": list(s) + w, "alt": list(s) + pts(l[0]) if x.get("second") else None, "bad": [b for b in bad if len(b) > 1][:20]}

def level(x):
    """"" not known | fast | ok | slow | bad"""
    if not x.get("usual"): return ""
    d, u = x["min"] - x["usual"], x["usual"]
    return "bad" if d >= max(15, .35 * u) else "slow" if d >= max(5, .12 * u) else "fast" if -d >= max(5, .15 * u) else "ok"

def once(now=None, get=None, only=None):
    """asks for everyone's way, one question each place → {"t", "l": [{who, min, usual, km, why, lv}]} or None (no key, no way, no answer); only = that one alone, whether he is in the bulletin or not"""
    now = now or time.time(); d = _load(); key = d.get("key"); H = farida_places.point("home"); out = []; day = time.strftime("%F", time.localtime(now)); miss = {}; street = None; seen = {}; off = _off(d)
    if not only: _st["miss"] = miss
    if _st["day"] != day: _st.update(day=day, n=0)
    if not key or not H: _st["why"] = "no key" if not key else "no home"; return None
    to = _to(d)
    for who in _ids(d):
        k = to.get(who); b = farida_places.point(k) if k else None
        if not b or (who != only if only else who in off): continue
        if k in seen: out.append({**seen[k], "who": who}); continue
        far = farida_map.away(H, b)
        if far > FAR: _st["why"] = miss[who] = f"the place chosen is about {round(far, -1):.0f} km away"; continue   # (nobody goes there every morning: a wrong point, he is told in his app)
        s = _start(H, b) or street   # (our map has no way there: from the same point of the street the other way begins at, never from the home)
        if not s: _st["why"] = miss[who] = "no way of our own yet"; continue
        street = s
        if _st["n"] >= CAP: _st["why"] = "enough for today"; break
        _st["n"] += 1
        try: o = _ask(s[0], b, key, get); x = read(o, s[1])
        except urllib.error.HTTPError as e: _st["why"] = miss[who] = f"TomTom says {e.code}"; continue
        except Exception as e: _st["why"] = miss[who] = type(e).__name__; continue   # (never its text: the address carries the key)
        seen[k] = {**x, "lv": level(x)}; out.append({**seen[k], "who": who})
        try: _st["ways"][k] = (now, seen[k], s[2] + [(float(p["latitude"]), float(p["longitude"])) for g in o["routes"][0].get("legs") or [] for p in g.get("points") or []], b)
        except (KeyError, TypeError, ValueError): _st["ways"].pop(k, None)
        try: _st["geo"][k] = _geo(o, x, s[2])
        except (KeyError, TypeError, ValueError, AttributeError): _st["geo"].pop(k, None)
    for k in [k for k, v in _st["ways"].items() if now - v[0] > STALE]: del _st["ways"][k]; _st["geo"].pop(k, None)
    if out and not only: _st.update(why="", last={"t": int(now), "l": out})
    return {"t": int(now), "l": out} if out else None

def every(now): lt = time.localtime(now); return EVERY if lt.tm_hour + lt.tm_min / 60 < RUSH else 1200   # (STALE is 25 min)
def due(now):
    """every day, Friday and Saturday too (Jan 1, he said «يظهر كل يوم»: the card wasn't there on a Friday), till the evening's bulletin takes the morning's place"""
    lt = time.localtime(now); return FROM <= lt.tm_hour + lt.tm_min / 60 < TILL and bool(_load().get("key"))

def _time(n):
    """«خمسة وأربعين دقيقة», «ساعة وربع»: to the nearest five"""
    from farida_news import count, words
    n = max(5, int(n / 5 + .5) * 5); h, m = divmod(n, 60)
    if not h: return "ربع ساعة" if m == 15 else "نص ساعة" if m == 30 else count(m, "دقيقة", "دقيقتين", "دقايق", "دقيقة")
    rest = {0: "", 15: " وربع", 20: " وتلت", 30: " ونص"}.get(m); return count(h, "ساعة", "ساعتين", "ساعات", "ساعة") + (rest if rest is not None else " و" + count(m, "دقيقة", "دقيقتين", "دقايق", "دقيقة"))
WHY = {"accident": " بسبب حادثة على الطريق", "closed": " عشان فيه جزء من الطريق مقفول", "works": " بسبب شغل في الطريق", "jam": " بسبب الزحمة", "": ""}
def _here(r): d = _load(); off = _off(d); l = _ids(d); return sorted((x for x in r["l"] if x["who"] in l and x["who"] not in off), key=lambda x: l.index(x["who"]))
def say(r, l=None):
    """what is read to him; the minutes to the nearest five (the same words again = the same recording)"""
    out = []
    for x in _here(r) if l is None else l:
        n = _name(x["who"]); to = "لشغلها" if x["who"] == "her" else "لمشوارها" if farida_places.who_fem(x["who"]) else "لمشواره"
        t = (("والطريق لشغلك حوالي " if out else "الطريق لشغلك دلوقتي بياخد حوالي ") if x["who"] == "him" else f"وطريق {n} {to} حوالي " if out else f"طريق {n} {to} دلوقتي حوالي ") + _time(x["min"]); d = abs(x["min"] - (x["usual"] or 0))
        t += {"": ".", "ok": "، وده الطبيعي في الوقت ده.", "fast": f"، أسرع من الطبيعي بحوالي {_time(d)}.", "slow": f"، أكتر من الطبيعي بحوالي {_time(d)}{WHY[x['why']]}.",
              "bad": f"، وده أعلى بكتير من الطبيعي، بحوالي {_time(d)} زيادة{WHY[x['why']]}. الأحسن النزول بدري."}[x["lv"]]
        if x.get("alt") and x["lv"] in ("slow", "bad"): t += f" فيه طريق تاني أسرع بحوالي {_time(x['min'] - x['alt']['min'])}" + (f"، من {x['alt']['via']}." if x["alt"]["via"] else ".")   # («ينصح بطريق مختلف لو الطريق ده وقته اطول من الطبيعي»)
        out.append(t)
    return " ".join(out)
def head(r):
    w = {x["lv"] for x in _here(r)}; return "الطريق زحمة أكتر من الطبيعي" if "bad" in w else "الطريق أبطأ من الطبيعي" if "slow" in w else "الطريق دلوقتي" if w == {""} else "الطريق طبيعي"
def _picture(x):
    """his way on the house's map → the picture's id, or "" (no map here yet, a place off it): the bulletin goes on without"""
    try:
        d = _load(); k = _to(d).get(x["who"]); g = _st["geo"].get(k); H, b = farida_places.point("home"), farida_places.point(k) if k else None
        if not g or not H or not b: return ""
        ends = lambda l: [H, *l, b]; l = [ends(g["his"]), ends(g["alt"]) if g["alt"] else []]; v = farida_map.many(l[0] + l[1], H, farida_roadmap.W, farida_roadmap.H)
        if not v: return ""
        def line(q): q = [p for p in map(v["on"], q) if p]; return farida_route._thin(q, .8) if len(q) > 2 else q
        o = {"map": v["map"], "home": v["on"](H), "at": v["on"](b), "way": line(l[0]), "alt": line(l[1]) if l[1] else None, "bad": [line(q) for q in g["bad"]]}
        if not o["home"] or not o["at"]: return ""
        n = "شغلك" if x["who"] == "him" else _name(x["who"]); i = hashlib.sha256(json.dumps([{**o, "map": 0}, x["lv"], n]).encode()).hexdigest()[:16]
        if i not in _st["pics"]:
            j = farida_roadmap.jpg(o, x["lv"], n)
            if not j: return ""
            _st["pics"][i] = j
            while len(_st["pics"]) > 14: del _st["pics"][next(iter(_st["pics"]))]   # (a bulletin that is on may still ask for the ones before)
        return i
    except Exception as e: _st["pic_why"] = type(e).__name__; return ""
def _gone(r):
    """whoever he ticked and has no way to show: said on the card, never just left out (Jan 2: «انا معلم عليها و مظهرتش»)"""
    m, d = _st.get("miss") or {}, _load(); got = {x["who"] for x in r["l"]}; off = _off(d)
    return [{"n": _whose(w)[1:], "t": "المكان المختار بعيد عن البيت، راجعه في «أماكني»" if "km away" in m[w] else "الطريق لسه مش جاهز"} for w in _ids(d) if w in m and w not in off and w not in got]
def card(r, pics=False):
    """for the screen: no place, no point; pics = with each one's map (m, in RAM) and how long his words are (c)"""
    l = _here(r); out = [{k: x[k] for k in ("who", "min", "usual", "km", "why", "lv")} | {"n": "شغلك" if x["who"] == "him" else _whose(x["who"])[1:]} | ({"alt": x["alt"]} if x.get("alt") and x["lv"] in ("slow", "bad") else {}) for x in l]
    if pics:
        for x, y in zip(l, out): y.update(m=_picture(x), c=len(say(None, [x])))
    g = _gone(r); return {"t": r["t"], "l": out, **({"no": g} if g else {})}

def changed():
    """he moved a name or its check: the bulletin makes its card again at once"""
    c, _st["new"] = _st["new"], False; return c

def way(who, w=1000, h=900, now=None, get=None):
    """«عايز خريطه تظهر الطريق مع كل اسم و لو في حاجه مش طبيعيه … يقول ايه هيا او ينصح بطريق مختلف»: his page's picture of one's way → {map, home, places, people: [{who, at, way}], say} or a word why not.
    Drawn by the house on its own tiles; the way is the one worth taking now. Its places are in no log"""
    now = now or time.time(); d = _load(); k = _to(d).get(who); H = farida_places.point("home"); b = farida_places.point(k) if k else None
    if who not in _ids(d): raise ValueError("الشخص ده مش موجود")
    if not b: return "اختار المكان الأول"
    x = _st["ways"].get(k)
    if not x or now - x[0] > 600 or x[3] != b:
        if not once(now, get, who):
            y = _st["why"]; return f"المكان بعيد عن البيت حوالي {y.split()[-3]} كيلو. راجع نقطته" if "km away" in y else "مفتاح TomTom لسه مش محطوط" if y == "no key" else "الطريق لسه مش جاهز: جرّب بعد شوية"
        x = _st["ways"].get(k)
    if not x: return "الطريق لسه مش جاهز: جرّب بعد شوية"
    pts = [farida_map.at(*p) for p in x[2]] + [farida_map.at(*b)]; pts = farida_route._thin(pts, 1e-3) if len(pts) > 2 else pts; line = [tuple(_latlon(*p)) for p in pts]; v = farida_map.many(line, H, w, h); at = v and v["on"](b)
    if not at: return "خريطة البيت مش واصلة للمكان ده"
    y = {**x[1], "who": who}; t = say(None, [y]) + (" ومفيش طريق تاني أسرع دلوقتي." if y["lv"] in ("slow", "bad") and not y.get("alt") and not _st["plain"] else "")
    return {"map": v["map"], "home": v["on"](H), "places": [{"id": k, "at": at}], "people": [{"who": who, "name": _name(who), "at": at, "home": False, "t": int(now), "why": "", "way": v["dots"]([H, *pts[1:-1], b])}], "say": t}

def key_text():
    """TomTom's key itself, for his backup file alone (agent.py's home door); "" = none. No other answer has it"""
    with _lock: return str(_load().get("key") or "")

def op(req):
    """his app at home: {} = how it is; {key: "…"} (tried at once; "" = taken away); {to: {who: place}}, who = him, her or anyone he added; {say: {who: 1 | 0}} = told in the morning; {order: [who]}; {map: who} → way; never the key"""
    res = ""; sync()
    with _lock:
        d = _load()
        if "key" in req:
            k = str(req.get("key") or "").strip()
            if k and not (16 <= len(k) <= 80 and k.isalnum()): raise ValueError("المفتاح ده شكله ناقص. انسخه كله من صفحة TomTom")
            if k: d["key"] = k; res = "✓ المفتاح اتحفظ في البيت"
            else: d.pop("key", None); res = "✓ المفتاح اتشال"
            _save(d)
        if isinstance(req.get("to"), dict):
            t = dict(d.get("to") or {})
            for w, p in req["to"].items():
                if w not in _ids(): raise ValueError("الشخص ده مش موجود")
                if p and p not in farida_places.known(): raise ValueError("المكان ده مش موجود")
                t[w] = p
            d["to"] = t; _save(d); res = res or "✓ اتحفظ"; _st["new"] = True
        if isinstance(req.get("say"), dict):
            if any(w not in _ids(d) for w in req["say"]): raise ValueError("الشخص ده مش موجود")
            d["off"] = [w for w in _ids(d) if not req["say"].get(w, w not in _off(d))]; _save(d); res = res or "✓ اتحفظ"; _st["new"] = True
        if isinstance(req.get("order"), list):
            l = list(dict.fromkeys(str(w) for w in req["order"]))
            if any(w not in _ids(d) for w in l): raise ValueError("الشخص ده مش موجود")
            d["order"] = l; d["order"] = _ids(d); _save(d); res = res or "✓ اتحفظ"; _st["new"] = True
    m = way(str(req["map"])) if req.get("map") else None
    if isinstance(m, str): res, m = m, None
    if d.get("key") and ("key" in req or req.get("try")):
        r = once(); res = ("✓ شغال: " + say(r)) if r else "المفتاح اتحفظ، بس TomTom لسه ماردّش" if "key" in req and "says 4" not in _st["why"] else "TomTom رفض المفتاح. راجعه وانسخه تاني" if "says 40" in _st["why"] else "TomTom ماردّش دلوقتي"
        for who, w in (_st.get("miss") or {}).items():
            if "km away" in w: res += ("\n" if res else "") + f"⚠️ المكان المختار {_whose(who)} بعيد عن البيت حوالي {w.split()[-3]} كيلو. راجع نقطته في «أماكني»"
    return {"key": bool(d.get("key")), "to": _to(d), "people": people(), "places": [{"id": x["id"], "name": x["name"]} for x in farida_places.listed() if x["have"] and x["id"] != "home"], "today": _st["n"], **({"maps": 1} if farida_map.have() else {}), **({"way": m} if m else {}), **({"result": res} if res else {})}

def cmd(what=""):
    """house farida road · road try · road him|her|k1… <place id>"""
    w = what.split()
    if len(w) == 2 and w[0] in _ids():
        try: op({"to": {w[0]: "" if w[1] == "-" else w[1]}})
        except ValueError: return "no such place"
    if w == ["try"]: once()
    d = _load(); return json.dumps({"key": bool(d.get("key")), "to": {k: bool(farida_places.point(v)) if v else False for k, v in _to(d).items()}, "order": _ids(d), "off": _off(d), "ways": len(_st["ways"]), "plain": _st["plain"], "asked today": _st["n"], "why": _st["why"], "missing": _st.get("miss") or {}, "maps drawn": len(_st["pics"]), **({"no map": _st["pic_why"]} if _st.get("pic_why") else {}), "last": [{k: x[k] for k in ("who", "min", "usual", "why", "lv")} for x in (_st["last"].get("l") or [])]})
