"""Farida as a young one's own phone app (he asked Dec 30 for Layan's: «نفس الإمكانيات اللي موجودة على التابلت من حيث التفاعل مع الأطفال …
والألعاب … متشال منها … الطقس والأخبار والكاميرا … لوحة النجوم تتفرج عليه»). The same app as the tablet, built as `farida/ -Playan`; it says
its X-Farida-Key, which is the key of her row in «أماكني» (farida_places.more_who). The house answers it as role «kid»: her own memory only,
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
CONF = ("key", "voice", "lang", "call", "v", "models", "hear", "talk", "apps")   # apps: the apps' chip (Plex, the games …) on her phone too, he said Dec 30
S = {"asked": 0, "no": 0, "t": 0.0, "v": 0, "lines": collections.deque(maxlen=30), "said": {}}


def who(key):
    """the row in «أماكني» whose phone this key is, "" = not a young one's phone"""
    import farida_places
    return farida_places.more_who(key)


def is_kid(key): return bool(who(key))


def gate(path, now=None):
    """None = her phone may ask for this, else (403, body)"""
    S["t"] = now or time.time()
    if path in GET or path in POST: S["asked"] += 1; return None
    if re.fullmatch(r"/farida/board/[0-9a-f]{16}\.ogg", path): S["asked"] += 1; return None   # (a star's reason in her voice, as the tablet's)
    S["no"] += 1
    return 403, {"error": "not for her", "role": "kid"}


def home(app=0):
    """home.json: no weather, no cameras, no network: what the tablet's page needs to start as hers"""
    return {"t": time.time(), "weather": None, "wx_at": 0, "app": int(app or 0), "net": None, "cams": [], "role": "kid"}


def conf(c):
    """her settings: the voice's key and voice, never the tablet's buttons, faces, meetings or his places"""
    out = {k: c[k] for k in CONF if k in c}; out["role"] = "kid"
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
            "bd": {}, "house": [], "self": _nobody_else(view.get("self"), names, pid), "lessons": _nobody_else(view.get("lessons"), names, pid), "gone": [], "at": view.get("at", 0), "role": "kid"}


def board(b, mine, same):
    """the stars board as the tablet shows it (he said Dec 30 «نفس الstructure اللي موجود في التابلت»: her stars and X's, a touch says why),
    when it is hers or nobody's yet; another child's board = an empty one for her (never its reasons); never a change"""
    if b.get("name") and not (mine and same(b.get("name"), mine)): return dict(b, items=[], star=0, x=0, last=None, mine=False)
    return dict(b, mine=True)


HEAR_MIN = 40   # a noisy place around her phone never stands in the way of the tablet's own ears
def noisy(now=None):
    now = now or time.time(); h = S.setdefault("hear", collections.deque(maxlen=HEAR_MIN))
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


def diag_in(obj, now=None):
    """her failures, in RAM (a few lines: the kind and its first words, never what was said to her)"""
    now = now or time.time(); n = 0
    if isinstance(obj, dict):
        d = obj.get("dev") if isinstance(obj.get("dev"), dict) else obj   # (Diag.java sends them under "dev")
        S["v"] = int(d.get("v") or 0) if str(d.get("v") or "").isdigit() else S["v"]
        st = "build %d, page %s, update: %s" % (S["v"], str(d.get("ui") or "-")[:12], re.sub(r"[\x00-\x1f]", " ", str(d.get("upd") or "-"))[:80])
        if st != S.get("st"): S["st"] = st; S["told"] = st   # (the house writes it to its diag once per change: agent.py)
        for e in (obj.get("errors") or obj.get("page_errors") or [])[:10] if isinstance(obj.get("errors") or obj.get("page_errors"), list) else []:
            t = re.sub(r"[\x00-\x1f]", " ", str(e if not isinstance(e, dict) else e.get("m") or e.get("msg") or e))[:160]
            if t: S["lines"].append((int(now), t)); n += 1
    return 200, {"ok": True, "kept": n}


def counts():
    return "farida kid: asked %d, refused %d, build %d, errors kept %d" % (S["asked"], S["no"], S["v"], len(S["lines"]))
