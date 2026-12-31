"""Farida knows Farida (Dec 31, his rule, CLAUDE.md): her name said in a room with two or three of her devices is answered by ONE of them, and her own
name out of another device's mouth is nobody's call. Every hearing of her name passes the house before she makes a sound (POST /farida/hear), so the house
decides there: numbers and moments only, in RAM; no words, no sound, nothing in a log but counts.
  claim(dev, home) when a burst arrives · settle(c, face, near, len) once her name was heard in it → "" (she answers) | "other" | "self" · done(c) always."""
import re, threading, time

SAME = 2.5      # seconds: two devices that hear the same call send it within this
WAIT = 1.2      # the most a device waits for another one that is still being listened to (alone in the house: not at all)
SAYS = 12.0     # the longest one sentence of hers may keep her name to herself
CLOSE = 18      # dB over the room: somebody right at this device: his «يا فريدة» is his, whatever she says elsewhere
FACE, SURE = 10, 15   # what a face in front and a name heard twice are worth beside the nearness in dB (a phone in his hand beats a tablet that only saw him)
_cv = threading.Condition()
_now, _won, _says = [], [], {}
N = {"alone": 0, "first": 0, "other": 0, "self": 0}

def claim(dev, home, ago=0, now=None):
    """ago: how long the burst had waited there before it was sent (ms): what counts is when it was said"""
    if not dev or not home: return None
    now = now or time.time(); ago = ago if isinstance(ago, (int, float)) and not isinstance(ago, bool) and 0 < ago < 20000 else 0
    c = {"dev": dev, "in": now, "t": now - ago / 1000, "score": None, "over": False}
    with _cv: _now.append(c); del _now[:-20]
    return c

def done(c):
    if not c: return
    with _cv:
        c["over"] = True; _now[:] = [x for x in _now if not x["over"] or time.time() - x["in"] < SAME + WAIT + 6]; _cv.notify_all()

def says(dev, home, ms, now=None):
    """a device says her own name in the next ms (she is talking there): the others don't take it for a call"""
    now = now or time.time()
    if dev and home: _says[dev] = (now, now + max(0.0, min(SAYS, ms / 1000)))

def _num(x):
    return float(x) if isinstance(x, (int, float)) and not isinstance(x, bool) and abs(x) < 200 else 0.0

def settle(c, face=False, near=None, sec=0.0, first=True, sure=True):
    """first: his words begin with her name (a call; «أنا فريدة» is not) · sure: heard twice"""
    if not c: return ""
    n = _num(near); c["a"], b = c["t"] - min(8.0, max(0.0, sec or 0.0)), c["t"]
    if not (first and (face or n >= CLOSE)) and any(d != c["dev"] and t0 <= b + .5 and t1 >= c["a"] - .5 for d, (t0, t1) in list(_says.items())): N["self"] += 1; return "self"
    with _cv:
        c["score"] = n + (FACE if face else 0) + (SURE if sure else 0); _cv.notify_all(); end = time.time() + WAIT
        peers = lambda: [x for x in _now if x["dev"] != c["dev"] and abs(x["t"] - c["t"]) <= SAME]
        won = lambda: any(w["dev"] != c["dev"] and (abs(w["t"] - c["t"]) <= SAME or (w["a"] <= b and w["t"] >= c["a"])) for w in _won)   # (or the same burst, still going on)
        met = bool(peers())
        while not won() and any(x["score"] is None and not x["over"] for x in peers()):
            left = end - time.time()
            if left <= 0: break
            _cv.wait(left)
        if won() or any(x["score"] is not None and (x["score"], -x["t"], x["dev"]) > (c["score"], -c["t"], c["dev"]) and x.get("why") is None for x in peers()): c["why"] = "other"; N["other"] += 1; return "other"
        _won.append(c); del _won[:-10]; N["first" if met else "alone"] += 1; return ""

# ---- how well each of her devices hears (Dec 31, his rule «the best mic, on every phone»): numbers only, since the house came up
_ears = {}

def heard(dev, why, name, alp=None, near=None, mic="", sec=None):
    if not dev: return
    e = _ears.setdefault(dev, {"n": 0, "names": 0, "unsure": 0, "none": 0, "alp": [], "near": [], "mic": ""}); e["n"] += 1
    e["names"] += bool(name); e["unsure"] += why == "unsure"; e["none"] += why in ("none", "quiet")
    for k, v in (("alp", alp if name else None), ("near", near)):
        if isinstance(v, (int, float)) and not isinstance(v, bool) and abs(v) < 200: e[k].append(v); del e[k][:-60]
    if isinstance(mic, str) and mic: e["mic"] = re.sub(r"[^A-Za-z0-9 ./-]", "", mic)[:120]

def ears():
    mid = lambda l: sorted(l)[len(l) // 2] if l else None
    return {d: {**{k: e[k] for k in ("n", "names", "unsure", "none", "mic")}, "alp": mid(e["alp"]), "near": mid(e["near"])} for d, e in sorted(_ears.items())}

def state(): return {**N, "devices": ears()}
