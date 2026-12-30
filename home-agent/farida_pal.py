"""«فريدة» on the young ones' own phones (he asked Dec 29: a Farida who talks and jokes with each of his daughters on her phone «بشخصية حد كبير», the same person she is on the
tablet, «الداتا دي كلها بتصب في مكان واحد»; his yes on the phone the same evening). What a phone he let in with the code of its row in «أماكني» may ask, and nothing else:
· GET  /pal/me.json → her voice's settings and what she remembers of HER, the one whose phone it is
· POST /pal/talk    → a finished talk with her, for the one memory at home (the same digest as the tablet's)
· POST /pal/note    → a thing to remember or to forget about her
Never another one's facts, the house's, the cameras, the internet, the news or an order: there is no path for them here, whatever the page or the voice asks.
Pure: the agent hands in its doors. Names stay out of the logs (counts only)."""
import re, time

PATHS = {"/pal/me.json", "/pal/talk", "/pal/note"}
MAX = {"/pal/talk": 160 * 1024, "/pal/note": 4096}
_seen = []   # the last talks' own ids: one sent twice (the answer was lost on the way) is filed once
S = {"asked": 0, "talks": 0, "notes": 0, "no": 0, "mins": 0.0, "day": ""}


def _today(now):
    d = time.strftime("%F", time.localtime(now))
    if S["day"] != d: S.update(asked=0, talks=0, notes=0, no=0, mins=0.0, day=d)


def pid_of(name, names, same, kids):
    """who of the people she knows this phone's owner is, "" = nobody, or two of one name (then nothing is told: never somebody else's). A young one, or one of the family nobody said is
    grown: never an aunt or a guest of the same first name. kids = the mind view's"""
    young = lambda k, p: (kids.get(k) or [None])[0] or (p.get("role") == "family" and (kids.get(k) or [None])[0] is None)
    l = [k for k, p in names.items() if p.get("role") != "owner" and same(p.get("name"), name) and young(k, p)]
    return l[0] if len(l) == 1 else ""


def me(more, conf, names, view, same, now=None, pid=None):
    """GET /pal/me.json. more = her row in «أماكني» ({name, g})"""
    now = now or time.time(); _today(now); S["asked"] += 1; pid = pid_of(more.get("name"), names, same, view.get("kids") or {}) if pid is None else pid; p = (view.get("people") or {}).get(pid) or {}
    kid = (view.get("kids") or {}).get(pid) or [None, None]; bd = (view.get("bd") or {}).get(pid)
    girl = bool(kid[1]) if kid[1] is not None else more.get("g") == 1
    return {"key": conf.get("key") or "", "voice": conf.get("voice") or "Kore", "models": (conf.get("talk") or {}).get("models") or [], "min": (conf.get("talk") or {}).get("min") or 90, "name": more.get("name") or "", "girl": girl, "small": bool(kid[0]) and (len(kid) < 3 or kid[2] != 3),
            "known": bool(pid), "facts": list(p.get("facts") or [])[-40:], "bond": list(p.get("bond") or [])[-8:], "ask": list(p.get("ask") or [])[-3:], "nick": (view.get("nicks") or {}).get(pid) or "", "bd": bd or None}


def talk(obj, pid, take, now=None):
    """a talk of hers → the memory. Whatever the phone says of who it was with is not read: it is hers"""
    now = now or time.time(); _today(now)
    if not isinstance(obj, dict) or not isinstance(obj.get("lines"), list): return 400, {"error": "lines"}
    if not pid: S["no"] += 1; return 200, {"ok": True, "kept": False}   # (she isn't one of the people on the tablet yet: nothing is filed under nobody)
    tid = str(obj.get("id") or "")[:40]
    if tid and tid in _seen: return 200, {"ok": True, "dup": True}
    lines = [{"r": l["r"], "t": l.get("t")} for l in obj["lines"][:240] if isinstance(l, dict) and l.get("r") in ("he", "she") and isinstance(l.get("t"), str)]
    try: mins = max(0.0, min(60.0, float(obj.get("mins") or 0)))
    except (TypeError, ValueError): mins = 0.0
    S["talks"] += 1; S["mins"] += mins; r = take({"lines": lines, "who": [pid], "place": "home", "mins": mins, "pal": 1})   # pal: it may teach her about this one alone (agent `_mind_apply` only=)
    if tid and r[0] == 200: _seen.append(tid); del _seen[:-40]
    return r


def note(obj, pid, take, facts=(), like=None, now=None):
    """facts, like = what is remembered of her and the memory's own «the same thing?»: «forget» takes out what she named, never everything with a word in it, and says when there was no such thing"""
    now = now or time.time(); _today(now)
    act = next((k for k in ("add", "forget") if isinstance(obj, dict) and isinstance(obj.get(k), str)), "")
    if not act: return 400, {"error": "add or forget"}
    if not pid: S["no"] += 1; return 404, {"error": "لسه مش عارفاها في البيت"}
    if act == "forget" and like:
        n = sum(1 for f in facts if like(f, obj[act]))
        if not n: return 200, {"ok": True, "changed": False, "why": "none"}
        if n > 1 and len(obj[act].split()) < 3: return 200, {"ok": True, "changed": False, "why": "many"}
    S["notes"] += 1; return take({act: {"pid": pid, "fact": re.sub(r"\s+", " ", obj[act]).strip()[:200]}})


def counts(): _today(time.time()); return "farida pal: today asked %d, talks %d (%.0f min), notes %d, not known %d" % (S["asked"], S["talks"], S["mins"], S["notes"], S["no"])
