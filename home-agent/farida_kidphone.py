"""The tablet's «فريدة» on a young one's own phone (he asked Dec 30: «الشاشة تكون بالعرض زي النسخة اللي موجودة على التابلت، وعايزها فيها نفس الإمكانيات … من حيث التفاعل
مع الأطفال والأكسسوارز والألعاب … متشال منها الطقس والأخبار والكاميرا … ومسموح لها زرار واحد بس اللي هو لوحة النجوم تتفرج عليه»). The same page as the tablet's asks the same
paths; the key is the one he let in with the code of her row in «أماكني», so the house knows whose phone it is, whatever the phone says. What such a phone may ask is what is listed
here and nothing else: no order to the house, no camera, no internet, no news, no weather, none of the others' memory, no stars but her own (to look at; the one she wins in the reading game is added by the house, five a day at most, as on the tablet).
Pure: the agent hands in what it reads. Counts only in the logs."""
import hashlib, json, re, threading, time

GET = {"/farida/home.json", "/farida/conf.json", "/farida/mind.json", "/farida/moves.json", "/farida/name/model.json", "/farida/again", "/farida/board.json", "/farida/genie.json", "/farida/genie/pic"}
POST = {"/farida/hear", "/farida/talk", "/farida/mind", "/farida/diag", "/farida/genie", "/farida/star"}
CONF = ("key", "voice", "lang", "v", "models", "hear", "talk")
S, _lock, HEAR_MIN = {}, threading.Lock(), 40   # {row: {"t", "via", "asked", "no", "v"}}; the bursts one phone may ask about in a minute


def seen(who, via, now=None, no=False, v=""):
    with _lock:
        s = S.setdefault(who, {"asked": 0, "no": 0, "v": ""}); s.update(t=now or time.time(), via=via); s["asked"] += 1; s["no"] += int(no)
        if str(v).isdigit(): s["v"] = str(v)[:6]


def noisy(who, now=None):
    now = now or time.time()
    with _lock:
        s = S.setdefault(who, {"asked": 0, "no": 0, "v": ""}); h = s["hear"] = [t for t in s.get("hear", []) if now - t < 60]
        if len(h) >= HEAR_MIN: return True
        h.append(now); return False


def allowed(path, post=False): return path in (POST if post else GET) or (not post and bool(re.fullmatch(r"/farida/board/[0-9a-f]{16}\.ogg", path)))


def conf(c, more, pid):
    """her settings: the voice's own and who she is. Never his name for himself, his buttons, his places, his apps"""
    out = {k: c[k] for k in CONF if k in c}; name = str(more.get("name") or "")[:40]
    out.update(role="kid", call=name, me={"id": pid, "name": name, "g": more.get("g") if more.get("g") in (0, 1) else None})
    if isinstance(c.get("name"), dict): out["name"] = {"rec": None, "mv": c["name"].get("mv", 0)}
    return out


def mind(view, pid):
    """what she knows of HER; nobody else's, not the house's, and not her lines of herself (they can name somebody)"""
    one = lambda k: {pid: view[k][pid]} if pid and pid in (view.get(k) or {}) else {}
    return {"people": one("people"), "nicks": one("nicks"), "bd": one("bd"), "kids": one("kids"), "house": [], "self": [], "lessons": [],
            "gone": [g for g in view.get("gone") or [] if pid and g.get("pid") == pid], "at": view.get("at", 0)}


def board(b, called, same, sig=""):
    """the stars board when it is hers (`called`: all she is called), else an empty one"""
    v = dict(b, mine=True) if b.get("name") and any(same(b["name"], n) for n in called) else {"mine": False, "name": "", "ver": 0, "week": 0, "star": 0, "x": 0, "last": None, "items": []}
    s = hashlib.sha1(json.dumps(v, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:12]
    return {"same": True, "sig": s} if sig == s else dict(v, sig=s)


def note(obj):
    """the page's {add | forget: {pid, fact}} → the pal's {add | forget: words}: whose it is isn't read"""
    for k in ("add", "forget"):
        a = obj.get(k) if isinstance(obj, dict) else None
        if isinstance(a, dict) and isinstance(a.get("fact"), str) and a["fact"].strip(): return {k: a["fact"]}
    return {}


def errors(who, obj, mask, now=None):
    """the page's failures, new ones only (12 an hour): her own problems reach the house by themselves"""
    now = now or time.time(); new = []
    with _lock: s = S.setdefault(who, {"asked": 0, "no": 0, "v": ""}); had = s.setdefault("err", {})
    for raw in (obj.get("errors") if isinstance(obj.get("errors"), list) else [])[:40]:
        m = mask(raw) if isinstance(raw, str) else ""
        if not m or now - had.get(m, 0) < 3600 or sum(now - t < 3600 for t in had.values()) >= 12: continue
        if len(had) > 60: had.clear()
        had[m] = now; new.append(m)
    return new


def counts(): return "farida kid: " + (", ".join(f"phone {i + 1}: asked {s['asked']}, refused {s['no']}, build {s['v'] or '?'}, {int(time.time() - s.get('t', 0))} s ago" for i, s in enumerate(list(S.values()))) or "no phone yet")
