"""How long the way to work takes right now, for his morning bulletin (he said Dec 31: «زودلي عالنشره اخبار الطريق من البيت للشغل … بياخد وقت قد ايه و لو ده طبيعي او اعلي من
المعدل الطبيعي عشان اعرف لو في مشاكل فالطريق قبل مانزل», and the same for his wife's work).
· The live traffic is TomTom's (Routing API: free, 20,000 questions a month, no card; he said yes to it by phone the same day, with his own account). Everything else on the way stays at home.
· What goes out: two points and nothing else, no name, no word of whose. The home itself never does: the way begins at a point of the street START metres down the road (from the house's own map);
  no such way made yet = nothing is asked. The minutes to that point are added here.
· His key is on the NAS alone (mode 600), given in his own app at home; it is in no answer, no log, no error (an address of theirs carries it: never printed).
· «Normal» = what the same way takes at this hour of this day by TomTom's own history."""
import json, math, os, threading, time, urllib.error, urllib.request

import farida_map
import farida_places
import farida_route

FILE = os.environ.get("FARIDA_ROAD", "/data/farida_road.json")   # {key, to: {who: place}}
FAR = 90   # km
START, STALE, EVERY, CAP = 700, 25 * 60, 540, 600   # metres; s; s; questions a day at most
FROM, RUSH, TILL = 5.0, 10.5, 18.0   # (Dec 31, he watched the bulletin in the afternoon and the way wasn't there: till six in the evening, less often after the morning)
URL = "https://api.tomtom.com/routing/1/calculateRoute/%.4f,%.4f:%.4f,%.4f/json?traffic=true&computeTravelTimeFor=all&sectionType=traffic&travelMode=car&routeType=fastest&key=%s"
_lock = threading.Lock()
_st = {"day": "", "n": 0, "why": "", "last": {}}

def _load():
    try:
        with open(FILE, encoding="utf-8") as f: d = json.load(f)
        return d if isinstance(d, dict) else {}
    except (OSError, ValueError): return {}
def _save(d):
    with os.fdopen(os.open(FILE + ".tmp", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w", encoding="utf-8") as f: json.dump(d, f)
    os.replace(FILE + ".tmp", FILE)
def _ids(): return ["him", "her"] + [k for k in farida_places.MORE_IDS if k in farida_places._more]
def _to(d=None): d = _load() if d is None else d; return {"him": "work", **{k: v for k, v in (d.get("to") or {}).items() if k in _ids()}}
_name = lambda who: farida_places.who_name(who)
def people():
    """Jan 2, he said «عايز الاشخاص dynamic مش static»: whoever he adds to his persons has a way here too"""
    return [{"id": k, "name": _name(k)} for k in _ids()]
def _whose(who): return "لشغلك" if who == "him" else "لشغل " + _name(who) if who == "her" else "لمشوار " + _name(who)
NEWS = 6   # places of his told in the morning, at most: a card holds six, and the day's questions are counted
def _news(d=None):
    """Jan 2, his tick on a place («اعلم عليها لو عايز المسافه من البيت للمكان ده تظهر الصبح فنشره الاخبار»): the ids, in his list's order; a place he deleted isn't there"""
    l = (_load() if d is None else d).get("news") or []; return [k for k in farida_places.known() if k in l and k != "home"][:NEWS]
def _place(k): return next((x["name"] for x in farida_places.listed() if x["id"] == k), "") or "مكان"
def _for(n): return "ل" + n[1:] if n.startswith("ال") and not n.startswith("الل") else "ل" + n[2:] if n.startswith("الل") else "ل" + n
_seen = {"k": None}
def sync():
    """a person he deleted takes the place away with him: the next one added may be given the same id"""
    k = _ids()
    if k == _seen["k"] or farida_places._more_bad["why"]: return   # (the file of his persons can't be read: nobody is gone)
    with _lock:
        d = _load(); t = d.get("to") or {}; gone = [x for x in t if x not in k]
        if gone: d["to"] = {x: v for x, v in t.items() if x in k}; _save(d)
        _seen["k"] = k

def _latlon(x, y):
    n = 1 << farida_map.Z; return math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n)))), x / n * 360 - 180
def _start(home, dest, wait=20):
    """→ (a point of the way START metres from the home, the minutes to it) or None: the home itself is never the answer"""
    r = farida_route.way(tuple(home), tuple(dest), wait); p = (r or {}).get("pts") or []; l = list(zip(p[::2], p[1::2])); gone, last = 0.0, None
    for q in (_latlon(*x) for x in l):
        if last: gone += farida_map.away(last, q) * 1000
        if farida_map.away(home, q) * 1000 >= START: return (q, gone / 1000 / 22 * 60) if farida_map.away(q, dest) > 1 else None
        last = q
    return None

def _ask(a, b, key, get=None):
    u = URL % (*a, *b, key)
    if get: return get(u)
    with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "news-reader/1.0"}), timeout=15) as r: return json.loads(r.read(3_000_000))

def read(o, extra=0.0):
    """TomTom's answer → {min, usual | None, km, why: "" | "accident" | "closed" | "works" | "jam"}"""
    r = o["routes"][0]; s = r["summary"]; now = s["travelTimeInSeconds"] / 60 + extra; h = s.get("historicTrafficTravelTimeInSeconds"); l = [x for x in r.get("sections") or [] if x.get("sectionType") == "TRAFFIC"]
    causes = {c.get("mainCauseCode") for x in l for c in ((x.get("tec") or {}).get("causes") or [])}; cat = {x.get("simpleCategory") for x in l}
    why = "accident" if 2 in causes else "closed" if "ROAD_CLOSURE" in cat else "works" if "ROAD_WORK" in cat or 3 in causes else "jam" if "JAM" in cat or 1 in causes else ""
    return {"min": round(now), "usual": round(h / 60 + extra) if isinstance(h, (int, float)) and h > 0 else None, "km": round(s.get("lengthInMeters", 0) / 1000), "why": why}

def level(x):
    """"" not known | fast | ok | slow | bad"""
    if not x.get("usual"): return ""
    d, u = x["min"] - x["usual"], x["usual"]
    return "bad" if d >= max(15, .35 * u) else "slow" if d >= max(5, .12 * u) else "fast" if -d >= max(5, .15 * u) else "ok"

def once(now=None, get=None):
    """asks for everyone's way and his ticked places', one question each → {"t", "l": [{who | place, min, usual, km, why, lv}]} or None (no key, no way, no answer)"""
    now = now or time.time(); d = _load(); key = d.get("key"); H = farida_places.point("home"); out = []; day = time.strftime("%F", time.localtime(now)); miss = _st["miss"] = {}; street = None; seen = {}
    if _st["day"] != day: _st.update(day=day, n=0)
    if not key or not H: _st["why"] = "no key" if not key else "no home"; return None
    to = _to(d)
    for who, k in [*to.items(), *(("", k) for k in _news(d) if k != to.get("him"))]:   # (his work is told as «شغلك» already)
        b = farida_places.point(k) if k else None; me = {"who": who} if who else {"who": "", "place": k}; who = who or "@" + k
        if not b: continue
        if k in seen: out.append({**seen[k], **me}); continue
        far = farida_map.away(H, b)
        if far > FAR: _st["why"] = miss[who] = f"the place chosen is about {round(far, -1):.0f} km away"; continue   # (nobody goes there every morning: a wrong point, he is told in his app)
        s = _start(H, b) or street   # (our map has no way there: from the same point of the street the other way begins at, never from the home)
        if not s: _st["why"] = miss[who] = "no way of our own yet"; continue
        street = s
        if _st["n"] >= CAP: _st["why"] = "enough for today"; break
        _st["n"] += 1
        try: x = read(_ask(s[0], b, key, get), s[1])
        except urllib.error.HTTPError as e: _st["why"] = miss[who] = f"TomTom says {e.code}"; continue
        except Exception as e: _st["why"] = miss[who] = type(e).__name__; continue   # (never its text: the address carries the key)
        seen[k] = {**x, "lv": level(x)}; out.append({**seen[k], **me})
    if out: _st.update(why="", last={"t": int(now), "l": out})
    return _st["last"] if out else None

def every(now):
    """(STALE is 25 min) more than ten ways = a little less often: the day's questions last till the evening"""
    lt = time.localtime(now); d = _load(); n = len([v for v in _to(d).values() if v]) + len(_news(d)); return (EVERY if lt.tm_hour + lt.tm_min / 60 < RUSH else 1200) * max(1, n / 10)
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
def say(r):
    """what is read to him; the minutes to the nearest five (the same words again = the same recording)"""
    out = []
    for x in _here(r):
        n = _name(x["who"]) if x["who"] else _for(_place(x["place"])); to = "" if not x["who"] else "لشغلها" if x["who"] == "her" else "لمشوارها" if farida_places.who_fem(x["who"]) else "لمشواره"
        t = ("الطريق لشغلك دلوقتي بياخد حوالي " if x["who"] == "him" else ("والطريق " if out else "الطريق ") + n + (" حوالي " if out else " دلوقتي حوالي ") if not x["who"] else f"وطريق {n} {to} حوالي " if out else f"طريق {n} {to} دلوقتي حوالي ") + _time(x["min"]); d = abs(x["min"] - (x["usual"] or 0))
        t += {"": ".", "ok": "، وده الطبيعي في الوقت ده.", "fast": f"، أسرع من الطبيعي بحوالي {_time(d)}.", "slow": f"، أكتر من الطبيعي بحوالي {_time(d)}{WHY[x['why']]}.",
              "bad": f"، وده أعلى بكتير من الطبيعي، بحوالي {_time(d)} زيادة{WHY[x['why']]}. الأحسن النزول بدري."}[x["lv"]]
        out.append(t)
    return " ".join(out)
def _here(r): l = _news(); return [x for x in r["l"] if x["who"] in _ids() or x.get("place") in l]
def two(r): return [dict(r, l=l) for l in ([x for x in _here(r) if x["who"]], [x for x in _here(r) if not x["who"]]) if l]   # the people's ways, then his places': a card each
def head(r):
    w = {x["lv"] for x in r["l"]}; return "الطريق زحمة أكتر من الطبيعي" if "bad" in w else "الطريق أبطأ من الطبيعي" if "slow" in w else "الطريق دلوقتي" if w == {""} else "الطريق طبيعي"
def card(r):
    """for the screen: no place, no point"""
    return {"t": r["t"], "l": [{k: x[k] for k in ("who", "min", "usual", "km", "why", "lv")} | {"n": "شغلك" if x["who"] == "him" else _whose(x["who"])[1:] if x["who"] else _place(x["place"])} for x in _here(r)]}

def key_text():
    """TomTom's key itself, for his backup file alone (agent.py's home door); "" = none. No other answer has it"""
    with _lock: return str(_load().get("key") or "")

def op(req):
    """his app at home: {} = how it is; {key: "…"} (tried at once; "" = taken away); {to: {who: place}}, who = him, her or anyone he added; {news: {place: 1 | 0}} → never the key"""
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
            d["to"] = t; _save(d); res = res or "✓ اتحفظ"
        if isinstance(req.get("news"), dict):
            l = _news(d); was = list(l)
            for p, v in req["news"].items():
                if p == "home" or p not in farida_places.known(): raise ValueError("المكان ده مش موجود")
                l = [x for x in l if x != p] + ([p] if v else [])
            if len(l) > NEWS and len(l) > len(was): raise ValueError("النشرة بتاخد 6 أماكن بالكتير. اقفل واحد منهم الأول")
            d["news"] = l; _save(d); res = res or "✓ اتحفظ"; H = farida_places.point("home")
            for p in l:
                if p not in was and H and (km := farida_map.away(H, farida_places.point(p))) > FAR: res += f"\n⚠️ «{_place(p)}» بعيد عن البيت حوالي {round(km, -1):.0f} كيلو، والنشرة بتقول لحد {FAR} بس"
    if d.get("key") and ("key" in req or req.get("try")):
        r = once(); res = ("✓ شغال: " + say(r)) if r else "المفتاح اتحفظ، بس TomTom لسه ماردّش" if "key" in req and "says 4" not in _st["why"] else "TomTom رفض المفتاح. راجعه وانسخه تاني" if "says 40" in _st["why"] else "TomTom ماردّش دلوقتي"
        for who, w in (_st.get("miss") or {}).items():
            if "km away" in w: res += ("\n" if res else "") + f"⚠️ المكان {'«' + _place(who[1:]) + '»' if who[0] == '@' else 'المختار ' + _whose(who)} بعيد عن البيت حوالي {w.split()[-3]} كيلو. راجع نقطته في «أماكني»"
    return {"key": bool(d.get("key")), "to": _to(d), "people": people(), "news": _news(d), "places": [{"id": x["id"], "name": x["name"]} for x in farida_places.listed() if x["have"] and x["id"] != "home"], "today": _st["n"], **({"result": res} if res else {})}

def cmd(what=""):
    """house farida road · road try · road him|her|k1… <place id>"""
    w = what.split()
    if len(w) == 2 and w[0] in _ids():
        try: op({"to": {w[0]: "" if w[1] == "-" else w[1]}})
        except ValueError: return "no such place"
    if w == ["try"]: once()
    d = _load(); return json.dumps({"key": bool(d.get("key")), "to": {k: bool(farida_places.point(v)) if v else False for k, v in _to(d).items()}, "news": len(_news(d)), "asked today": _st["n"], "why": _st["why"], "missing": _st.get("miss") or {}, "last": [{k: x[k] for k in ("who", "min", "usual", "why", "lv")} for x in (_st["last"].get("l") or [])]})
