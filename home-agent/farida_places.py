"""His places by name, for every app of hers (he said Dec 28: «يبعت على السكرين بتاعة البيت … اللوكيشن بتاعي موجود فين، ويقول لهم مثلا بابا في الشغل … لما امشي من الشغل يقول لهم بابا مشي من الشغل، لما اوصل لكل مكان
من الاماكن اللي انا عارفها … وعايز السيتنج بتاع الاماكن ديت موجوده عندي على فريده موبايل»; AGREEMENTS «His places»). One copy, farida_car.PLACES (mode 600): {id: {p, at, name?, off?}}: home, work, shop, and the ones
he adds himself (p + 4 letters). What each one says when he arrives and when he leaves, a Google Maps link → its point, and the phone's list. A point is in no answer, no log, no error here."""
import json, os, re, time, urllib.parse, urllib.request, uuid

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
def told(k): return not (raw().get(k) or {}).get("off")   # his switch: this one is said at home

def say(k, go=False, n=""):
    """the line for the house: arrived, or (go) left"""
    n = n or name(k)
    if k == "shop" and n == BASE["shop"]: return "بابا خلّص الطلبات ومشي" if go else "بابا بيشتري الطلبات"
    if k == "home" and go: return "بابا نزل من البيت"
    return f"بابا مشي من {n}" if go else f"بابا وصل {n}"

def lines(): return [say(k, g) for k in known() if told(k) for g in (False, True)]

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
    return [{"id": k, "name": name(k, d.get(k) or {}), "have": bool((d.get(k) or {}).get("p")), "on": not (d.get(k) or {}).get("off"), "own": k in BASE, "in": say(k, False, name(k, d.get(k) or {})), "out": say(k, True, name(k, d.get(k) or {}))} for k in ks]

def save(o, step=None, now=None):
    """{id?, name?, link? | la+lo?, on?} → what to tell him"""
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
        if "on" in o: v.pop("off", None) if o["on"] else v.update(off=1)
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
