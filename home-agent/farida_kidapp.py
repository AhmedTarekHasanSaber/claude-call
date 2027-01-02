"""Farida as a young one's own phone app (he asked Dec 30 for Layan's: «نفس الإمكانيات اللي موجودة على التابلت من حيث التفاعل مع الأطفال …
والألعاب … متشال منها … الطقس والأخبار والكاميرا … لوحة النجوم تتفرج عليه»). The same app as the tablet, built as `farida/ -Playan`; it says
its X-Farida-Key, which is the key of a device linked from «أماكني» (farida_devices.of: hers, one of hers, or one of his own). The house answers it as role «kid»: her own memory only,
her name's ears, her eyes (the phone's front camera: the people's faces to know them, never a change of them), her games, the moves, the stars board to look at (hers alone); never the house, the network, the news, the cameras, his
places, his orders; and nothing of hers is counted as the tablet's. RAM only here (no file of its own)."""
import collections
import re
import time

GET = {"/farida/home.json", "/farida/conf.json", "/farida/mind.json", "/farida/hb", "/farida/again", "/farida/name", "/farida/name/model.json",
       "/farida/moves.json", "/farida/genie.json", "/farida/genie/pic", "/farida/board.json", "/farida/apps.json",
       "/farida/ui.json", "/farida/ui.zip",   # (her page without an APK, signed: Dec 30)
       "/farida/people"}   # (her eyes know the people of the house, as the tablet's: he said Dec 30 «حتى التعرف على الاشخاص»; read only: her phone never writes them)
POST = {"/farida/diag", "/farida/hear", "/farida/talk", "/farida/mind", "/farida/think"}
CONF = ("key", "voice", "lang", "call", "v", "models", "hear", "talk", "apps", "count")   # apps: the apps' chip (Plex, the games …) on her phone too, he said Dec 30
S = {"asked": 0, "no": 0, "t": 0.0, "v": 0, "lines": collections.deque(maxlen=30), "said": {}}
R = {}   # each phone's own state, by its device (never one phone's build or ears' budget counted on another's)
# Dec 30, one Farida for every person: what a switch of his («أماكني») opens at the house; what isn't here follows no switch. A camera's link can carry a password: the home Wi-Fi alone.
NEED = {"/farida/hear": "mic", "/farida/name": "mic", "/farida/name/model.json": "mic", "/farida/again": "mic", "/farida/meet": "meet", "/farida/people": "face", "/farida/board.json": "board",
        "/farida/news": "news", "/farida/news.json": "news", "/farida/cams.json": "cams", "/farida/stills.json": "cams", "/farida/still": "cams", "/farida/speaker": "cams",
        "/farida/events": "cams", "/farida/event.jpg": "cams", "/farida/event.mp4": "cams"}   # (Dec 31, he: «اوبشن الكاميرات كله باكج واحدة»: open = the view AND what happens in front of the house comes up there too; shut = neither)
LAN = ("/farida/cams.json", "/farida/stills.json", "/farida/still", "/farida/speaker", "/farida/event")   # (Dec 31: the house's cameras on a person's phone: the home Wi-Fi alone, the pictures too)
SOON = ()   # switches shown to him as «قريب» (Dec 31, he asked for the four that were: the meetings, the bulletin, the cameras and the calendar their screens)


def of(dev): return R.setdefault(dev, {})


def who(key):
    """the device whose key this is (farida_devices), "" = not one of theirs"""
    import farida_devices
    return farida_devices.of(key)


def is_kid(key): return bool(who(key))


def _counts(k):
    """a sentence of her countdown, not of the stars (Jan 2, 2027: it comes by the same path, the apps let that one through)"""
    import farida_say
    return farida_say.is_count(k)


def need(path):
    """the switch a path stands behind, "" = none"""
    if re.fullmatch(r"/farida/board/[0-9a-f]{16}\.ogg", path): return "count" if _counts(path[14:30]) else "board"
    if re.fullmatch(r"/farida/news/[0-9a-f]{16}\.(?:ogg|jpg|more)", path): return "news"
    if re.fullmatch(r"/farida/meet/[0-9a-f]{12}", path): return "meet"
    if re.fullmatch(r"/farida/still/[A-Za-z0-9_\-]{1,40}\.jpg", path): return "cams"
    if re.fullmatch(r"/farida/event/[0-9a-f]{12}(?:-all)?\.(?:jpg|mp4)", path): return "cams"
    return NEED.get(path, "")


TAB = {"/farida/board": "board", "/farida/event": "cams"}   # (what the tablet's own paths are called at its gate)
def tab_gate(path, f):
    """Jan 1 («التحكم فامكانيتها من جهاز ال admin»): the home's tablet, when he shut something of it: None = it may, else (403, body). /farida/events is never shut (his orders to her go with it): the agent takes the cameras out of it"""
    n = TAB.get(path) or need(path)
    return (403, {"error": "closed from his phone", "off": n}) if n and path != "/farida/events" and not f.get(n) else None


def gate(path, now=None, f=None, lan=True, post=False):
    """None = this phone may ask for it, else (403, body). f = its switches (farida_places.switches); none given = what a phone had before them"""
    import farida_places
    f = farida_places.SW_DEF if f is None else f; S["t"] = now or time.time(); n = need(path)
    if post: ok = path in POST and (not n or bool(f.get(n))) or path == "/farida/board" and f.get("board") == 2 or path == "/farida/news" and lan and bool(f.get("news"))   # (Dec 31: only to put it on the TV or take it off: agent.py)
    elif n: ok = bool(f.get(n)) and (lan or not path.startswith(LAN))
    else: ok = path in GET or path in POST
    if ok: S["asked"] += 1; return None
    S["no"] += 1
    return 403, {"error": "not for her", "role": "kid", **({"off": n} if n and not f.get(n) else {})}


def home(app=0, wx=None):
    """home.json: no cameras, no network, no weather page: what the tablet's page needs to start as hers. `wx` = only the sky and the degrees of now, beside
    the date on her face (Jan 2, he: «أول حاجة تحت التاريخ ومعاه الطقس»)"""
    n = (wx or {}).get("now") or {}; w = {"t": n["t"], "kind": str(n.get("kind") or "")} if n.get("t") is not None else None
    return {"t": time.time(), "weather": {x: wx[x] for x in ("now", "hours", "days", "air") if x in wx} if w else None, "wx_at": time.time() if w else 0, "app": int(app or 0), "net": None, "cams": [], "role": "kid", "wx": w}


def me(more, names, view, p):
    """whose phone this is, for her own page alone (Dec 31, he: «النسخه تفهم انها نسخه …ها»): the person he chose on the row, else the row's name"""
    if more.get("own"): return {"n": str(more.get("name") or "صاحب البيت")[:40], "nick": "", "g": 0, "own": 1}   # (Jan 1: a device of his own)
    kid = (view.get("kids") or {}).get(p) or [None, None]; g = kid[1] if len(kid) > 1 and kid[1] in (0, 1) else more.get("g") if more.get("g") in (0, 1) else None
    return {"n": str((names.get(p) or {}).get("name") or more.get("name") or "")[:40], "nick": str((view.get("nicks") or {}).get(p) or "")[:24] if p else "", "g": g}


def conf(c, f=None, meet=None, mine=None):
    """her settings: the voice's key and voice, never the tablet's buttons, faces, meetings or his places; f = her switches, which her page follows as they change"""
    out = {k: c[k] for k in CONF if k in c}; out["role"] = "kid"
    if f and f.get("meet"): out.update(meet or {})   # (his switch: the house's meetings, the same on every copy)
    if f is not None: out["f"] = {k: v for k, v in f.items() if k not in SOON}
    if mine and mine.get("n"): out["me"] = mine
    if isinstance(c.get("name"), dict): out["name"] = {"rec": None, "mv": c["name"].get("mv", 0)}
    return out


def _nobody_else(lines, names, pid):
    """Farida's lines of herself and what she learnt, without any that names somebody of the house who isn't her"""
    who = [str(v.get("name") or "").strip() for k, v in (names or {}).items() if k != pid and isinstance(v, dict)]
    who += [n.split()[0] for n in who if len(n.split()) > 1]
    text = lambda l: l if isinstance(l, str) else str((l or {}).get("t") or (l or {}).get("fact") or l) if isinstance(l, dict) else str(l)
    return [l for l in lines or [] if not any(len(n) > 1 and re.search(rf"(?<!\w)[ولبف]?{re.escape(n)}(?!\w)", text(l)) for n in who)]


def mind(view, names, pid):
    """her memory: what the house knows of HER and of Farida herself; nothing of him, of the house or of anybody else"""
    ppl = view.get("people") or {}
    me = ppl.get(pid) or {} if pid else {}
    return {"people": ({pid: {"facts": me.get("facts") or [], "bond": me.get("bond") or [], "ask": me.get("ask") or []}} if pid else {}),
            "names": ({pid: [str((names.get(pid) or {}).get("name") or "")[:40], (names.get(pid) or {}).get("role") or ""]} if pid and pid in names else {}),
            "kids": ({pid: (view.get("kids") or {})[pid]} if pid and pid in (view.get("kids") or {}) else {}),
            "nicks": ({pid: (view.get("nicks") or {})[pid]} if pid and (view.get("nicks") or {}).get(pid) else {}),
            "bd": {}, "house": [], "self": _nobody_else(view.get("self"), names, pid), "lessons": _nobody_else(view.get("lessons"), names, pid), "gone": [], "at": view.get("at", 0), "role": "kid"}


def board(b, mine, same):
    """the stars board as the tablet shows it (he said Dec 30 «نفس الstructure اللي موجود في التابلت»: her stars and X's, a touch says why),
    when it is hers or nobody's yet; another child's board = an empty one for her (never its reasons); never a change"""
    if b.get("name") and not (mine and same(b.get("name"), mine)): return dict(b, items=[], star=0, x=0, last=None, mine=False)
    return dict(b, mine=True)


HEAR_MIN = 40   # a noisy place around her phone never stands in the way of the tablet's own ears
def noisy(now=None, row=""):
    now = now or time.time(); h = (of(row) if row else S).setdefault("hear", collections.deque(maxlen=HEAR_MIN))
    if len(h) == HEAR_MIN and now - h[0] < 60: return True
    h.append(now); return False


def hear(obj):
    """her name's ears: heard the same as the car's, and in none of the tablet's numbers; nothing around her is kept"""
    if isinstance(obj, dict):
        obj.pop("keep", None); obj.pop("who", None); obj["_car"] = True; obj["_lan"] = False
    return obj


def talk(obj):
    """the tablet page's finished talk → the phone talk's own form (farida_pal.talk: filed under her alone)"""
    if not isinstance(obj, dict): return obj
    lines = []
    for l in obj.get("lines") if isinstance(obj.get("lines"), list) else []:
        if not isinstance(l, dict) or not isinstance(l.get("t"), str): continue
        r = l.get("r"); r = "he" if r in ("he", "u", "user", "him") else "she" if r in ("she", "m", "model", "farida") else ""
        if r: lines.append({"r": r, "t": l["t"]})
    return {"id": str(obj.get("id") or "")[:40], "lines": lines, "mins": obj.get("mins")}


def mind_in(obj):
    """what she would add to her memory: one fact about HER (farida_pal.note's form), else nothing"""
    if not isinstance(obj, dict): return None
    for k in ("add", "forget"):
        v = obj.get(k)
        if isinstance(v, dict): v = v.get("fact")
        if isinstance(v, str) and v.strip(): return {k: v}
    return None


def diag_in(obj, now=None, row=""):
    """her failures, in RAM (a few lines: the kind and its first words, never what was said to her)"""
    now = now or time.time(); n = 0; o = of(row) if row else S
    if isinstance(obj, dict):
        d = obj.get("dev") if isinstance(obj.get("dev"), dict) else obj   # (Diag.java sends them under "dev")
        o["v"] = S["v"] = int(d.get("v") or 0) if str(d.get("v") or "").isdigit() else o.get("v", 0)
        st = "build %d, page %s, update: %s" % (o["v"], str(d.get("ui") or "-")[:12], re.sub(r"[\x00-\x1f]", " ", str(d.get("upd") or "-"))[:80])
        if re.fullmatch(r"[01](\.asks)?", str(d.get("src") or "")): st += ", installs: " + {"0": "not allowed yet", "0.asks": "not allowed yet, Android asks", "1": "by herself", "1.asks": "Android asks"}[d["src"]]   # (build 176)
        u, s = str(d.get("upd") or "")[:160], str(d.get("src") or "")[:8]
        if (u, s) != (o.get("upd"), o.get("src")): o.update(upd=u, src=s, upd_t=now)   # (Jan 2, 2027: why her build didn't go on, for her row: farida_upd)
        if st != o.get("st"): o["st"] = st; o["told"] = st   # (the house writes it to its diag once per change: agent.py)
        for e in (obj.get("errors") or obj.get("page_errors") or [])[:10] if isinstance(obj.get("errors") or obj.get("page_errors"), list) else []:
            t = re.sub(r"[\x00-\x1f]", " ", str(e if not isinstance(e, dict) else e.get("m") or e.get("msg") or e))[:160]
            if t: S["lines"].append((int(now), t)); n += 1
            if "the installer said" in t: o["told"] = "%s · android sdk %s · %s" % (o.get("told") or st, re.sub(r"\D", "", str(d.get("sdk") or ""))[:3] or "?", t)   # Dec 31: Android's own words for why a build didn't go on (three phones stayed on 171)
    return 200, {"ok": True, "kept": n}


def asks(obj):
    """does this phone's Android ask for every new build of hers? True / False, None = it doesn't say"""
    d = obj.get("dev") if isinstance(obj, dict) and isinstance(obj.get("dev"), dict) else obj if isinstance(obj, dict) else {}
    k, u = str(d.get("sdk") or ""), str(d.get("upd") or "")
    if k.isdigit() and 0 < int(k) < 31 or str(d.get("src") or "").endswith(".asks") or u.startswith("asks:"): return True
    return False if k.isdigit() else None


def pid(row, more, names, kids, same):
    """who of the people she knows this phone's owner is: his own choice on the row, else (as before) the young one of the same name; "" = nobody"""
    import farida_pal
    if (more or {}).get("own"): return next((k for k, v in names.items() if (v or {}).get("role") == "owner"), "")   # (Jan 1: his own device: his own memory; what is his alone still waits for his face or his voice, on the page)
    p = str((more or {}).get("pid") or "")
    if p: return p if p in names and (names[p] or {}).get("role") != "owner" else ""
    return farida_pal.pid_of((more or {}).get("name"), names, same, kids)


def counts():
    return "farida kid: asked %d, refused %d, build %d, errors kept %d" % (S["asked"], S["no"], S["v"], len(S["lines"]))
