"""His places by name, for every app of hers (he said Dec 28: «يبعت على السكرين بتاعة البيت … اللوكيشن بتاعي موجود فين، ويقول لهم مثلا بابا في الشغل … لما امشي من الشغل يقول لهم بابا مشي من الشغل، لما اوصل لكل مكان
من الاماكن اللي انا عارفها … وعايز السيتنج بتاع الاماكن ديت موجوده عندي على فريده موبايل»; AGREEMENTS «His places»). One copy, farida_car.PLACES (mode 600): {id: {p, at, name?, off?}}: home, work, shop, and the ones
he adds himself (p + 4 letters). What each one says when he arrives and when he leaves, a Google Maps link → its point, and the phone's list. A point is in no answer, no log, no error here."""
import json, math, os, re, threading, time, urllib.parse, urllib.request, uuid

import farida_car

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
def _on(v, go): return not v.get("off") and not v.get(LEG[bool(go)][0])
def told(k, go=False): return _on(raw().get(k) or {}, go)   # his switch: this one is said at home

def say(k, go=False, v=None):
    """the line for the house: arrived, or (go) left: his own words when he wrote some"""
    v = v if v is not None else raw().get(k) or {}
    return str(v.get(LEG[bool(go)][1]) or "") or auto(k, go, name(k, v))

def auto(k, go, n):
    if k == "shop" and n == BASE["shop"]: return "بابا خلّص الطلبات ومشي" if go else "بابا بيشتري الطلبات"
    if k == "home" and go: return "بابا نزل من البيت"
    return f"بابا مشي من {n}" if go else f"بابا وصل {n}"

def lines(): return [say(k, g) for k in known() for g in (False, True) if told(k, g)]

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
    def leg(k, v, go): return {"on": _on(v, go), "text": str(v.get(LEG[go][1]) or ""), "auto": auto(k, go, name(k, v))}
    return [{"id": k, "name": name(k, v), "have": bool(v.get("p")), "on": _on(v, False) or _on(v, True), "own": k in BASE, "in": say(k, False, v), "out": say(k, True, v), "arrive": leg(k, v, False), "leave": leg(k, v, True)} for k in ks for v in [d.get(k) or {}]]

def save(o, step=None, now=None):
    """{id?, name?, link? | la+lo?, on?, arrive_on?, leave_on?, arrive_text?, leave_text? ("" = automatic)} → what to tell him"""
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
        for go, w in ((False, "arrive"), (True, "leave")):
            no, t = LEG[go]
            if w + "_on" in o:
                if v.pop("off", None): v.update(noin=1, noout=1)   # (the one old switch was both)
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
# A phone that moves sends again within two minutes, so a place holds when nothing said otherwise for HOLD: passing by isn't arriving, one wild fix isn't leaving.
# Leaving needs a second fix that agrees, or HOLD_OUT with nothing against it (the phone's next word may come late).
R, HOLD, HOLD_OUT, HOLD_LAN, FRESH = {"home": 200}, 240, 420, 20, 20 * 60
KEEP = "/dev/shm/farida-phone-at.json"   # RAM: the word and the times only, so an update of the agent in the middle of a move loses nothing
_ph = {"at": "", "cand": "", "since": 0.0, "need": 0, "t": 0.0, "was": 0.0}; _phl = threading.Lock()

def _kept(read=False):
    try:
        if read:
            with open(KEEP) as fh: d = json.load(fh)
            if all(type(d.get(k)) is type(v) or isinstance(v, (int, float)) and isinstance(d.get(k), (int, float)) for k, v in _ph.items()): _ph.update({k: d[k] for k in _ph})
        else:
            fd = os.open(KEEP + ".tmp", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
            with os.fdopen(fd, "w") as fh: json.dump(_ph, fh)
            os.replace(KEEP + ".tmp", KEEP)
    except (OSError, ValueError, AttributeError): pass

def phone_judges(now=None): return bool(_ph["at"]) and (now or time.time()) - _ph["t"] < FRESH   # her tablet and the car say nothing then

def _dist(a, b):
    f1, f2 = math.radians(a[0]), math.radians(b[0]); h = math.sin((f2 - f1) / 2) ** 2 + math.cos(f1) * math.cos(f2) * math.sin(math.radians(b[1] - a[1]) / 2) ** 2
    return 2 * 6371000 * math.asin(min(1.0, math.sqrt(h)))

def fix(o, lan=False, now=None):
    """a fix of his phone → (the place's id, "out" or "" = can't tell; seconds to wait before settle())"""
    now = now or time.time()
    try: at, acc, age = (float(o["la"]), float(o["lo"])), float(o.get("acc") or 0), float(o.get("age") or 0)
    except (KeyError, TypeError, ValueError): return "", 0
    if not (-90 <= at[0] <= 90 and -180 <= at[1] <= 180 and 0 <= acc <= 1000 and 0 <= age <= 300): return "", 0   # (a NaN fails too)
    d = {k: _dist(at, p) for k in known() for p in [point(k)] if p}; near = sorted((x, k) for k, x in d.items() if x < R.get(k, 250) and acc <= R.get(k, 250))
    with _phl:
        cur = _ph["at"]; r = R.get(cur, 250) + 150
        if lan and "home" in d: w = "home"   # (the house itself answered him on its own Wi-Fi)
        elif cur in d and d[cur] < r and acc <= r: w = cur   # (where he is ends 150 m past its edge: a fix wanders)
        elif near: w = near[0][1]
        elif all(x - acc > R.get(k, 250) + (150 if k == cur else 0) for k, x in d.items()): w = "out"
        else: return "", 0
        was, _ph["t"] = _ph["t"], now
        if w == cur or not cur: _ph.update(at=w, cand=""); _kept(); return w, 0   # (the first time it is known: no news)
        if not _ph["cand"]: _ph["was"] = was   # (the phone's last word before this move: what was said since then, the others said)
        if w != _ph["cand"]: _ph.update(cand=w, since=now, need=HOLD_LAN if lan else HOLD_OUT if w == "out" else HOLD)
        elif w == "out" and now - _ph["since"] >= 100: _ph["need"] = min(_ph["need"], now - _ph["since"])
        _kept(); return w, max(1, _ph["since"] + _ph["need"] - now)

def settle(now=None):
    """→ ("arrive" | "leave", place) once what the phone said held, else None"""
    now = now or time.time()
    with _phl:
        c, cur = _ph["cand"], _ph["at"]
        if not c or now - _ph["since"] < _ph["need"] - .5: return None
        _ph.update(at=c, cand=""); _kept()
        if now - _ph["since"] > 1800: return None   # (old news: the agent was down)
        return ("leave", cur) if c == "out" else ("arrive", c)

_kept(True)
