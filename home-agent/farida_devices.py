"""Every device of hers and whose it is (he asked Jan 1: «نسخه تانيه تنزل علي بقيه الاجهزه و تربطها باصحابها . حتي الادمن نفسه … ممكن يكون عنده اكتر من جهاز فاكتر من مكان … و كذلك بقيه افراد العائله», and «التحكم
فامكانيتها من جهاز ال admin»). A person of «أماكني» (farida_places._more, k1 … k4) or he himself ("him") has any number of devices; each one has its own key, name and switches.
farida_devices.json (mode 600, beside the places): {"v": 1, "d": {id: {who, n, h: the key's hash, f: its switches, at, main?, look? (his «حدّث دلوقتي» on its way: farida_upd)}}}, and "tab" = the home's tablet, whose key stays where it always was (farida.json).
· THE MAIN device of a person is the one that says where that person is, and the only one the older house knew: its key and its switches stay written in the person's own row («h», «f» of farida_more.json) too, so a
  house gone back to its older code still knows every phone it knew, and what that older code changed there is taken up here (`_settle`). Nothing linked is ever thrown out by either way.
· A file that can't be read is never an empty one: its copy (.bak) is used; neither readable = `sick()`: «later» (503) to a key nobody knows, never «not paired» (a phone takes a 403 of /board/fix as its own unlinking).
Never a name or a key in a log or in `view()`."""
import json, os, re, secrets, threading, time
import farida_board, farida_kinds, farida_upd

HIM, TAB, MAX, MAX_ONE = "him", "tab", 16, 6
_d, _st, _said = {}, {"sick": "", "try": 0.0}, {}
SEEN = {}   # {id: when it spoke last}: RAM
VIA, _via = {}, {"read": False}   # {id: {"lan": when, "ts": when}}: where it spoke to the house from (Jan 2, he asked that every phone takes its updates away from home too): RAM, written when one is first heard over Tailscale and on the way out
_rl = threading.RLock()
_tab = {"get": lambda: "", "set": lambda h: None, "run": lambda: (0, "")}   # the tablet's key (agent.py: farida.json); run = its build and its updater's last word


def file(): return os.path.join(os.path.dirname(_places()._more_file()), "farida_devices.json")


# ---- a small file that is never lost: written whole, on the disk before it takes the old one's place, and a copy beside it
def _via_file(): return os.path.join(os.path.dirname(file()), "farida_via.json")
def _via_read():
    if _via["read"]: return
    _via["read"] = True
    for i, v in (get_file(_via_file())[0] or {}).items():
        if isinstance(v, dict): VIA.setdefault(i, {k: t for k, t in v.items() if k in ("lan", "ts", "ask") and isinstance(t, (int, float)) or k == "ip" and isinstance(t, str)})
def via_keep():
    try: VIA and put_file(_via_file(), {i: dict(v) for i, v in list(VIA.items())})
    except (OSError, ValueError, RuntimeError): pass
def heard(i, how, now=None, ip=""):
    """a linked device spoke to the house over its Wi-Fi ("lan") or over Tailscale ("ts")"""
    _via_read(); v = VIA.setdefault(i, {}); new = how == "ts" and "ts" not in v; v[how] = now or time.time()
    if ip and v.get("ip") != ip: v["ip"] = ip; new = new or bool(v.get("ask"))
    if new: via_keep()
def asks(i, on):
    """Android puts its own question on this phone's screen for every new build (its number below 31, or it said so): kept"""
    _via_read(); v = VIA.setdefault(i, {})
    on = int(bool(on))
    if v.get("ask") != on: v["ask"] = on; via_keep()
def let(i, now=None):
    """he is beside it and wants it now: half an hour in which the house says there is a new build"""
    if i not in _d: return "no such device"
    _via["let"] = {**_via.get("let", {}), i: (now or time.time()) + 1800}; return f"{i}: a new build is told to it for 30 minutes: tap its version number"
def quiet(ip, now=None):
    """the phone at this address is told there is nothing new (Jan 2; his rule: no question of Android's on the children's phones): "" = no such phone. One that never said how its Android is waits for its own report, a few minutes"""
    _via_read(); i = next((i for i, v in list(VIA.items()) if ip and v.get("ip") == ip and v.get("ask", 1) and i in _d and i != TAB), "")
    import farida_kidapp   # (from 185 on the phone itself asks nothing till a finger on its version: it must hear of the build then)
    return "" if i and (_via.get("let", {}).get(i, 0) > (now or time.time()) or int(farida_kidapp.of(i).get("v") or 0) >= 185) else i
def _ago(s): return f"{s / 60:.0f} min" if s < 5400 else f"{s / 3600:.0f} h" if s < 172800 else f"{s / 86400:.0f} days"
def via_say(i, now=None):
    _via_read(); v = VIA.get(i) or {}; now = now or time.time()
    return "" if not v else f", now by {'Tailscale' if v.get('ts', 0) > v.get('lan', 0) else 'the home Wi-Fi'}, over Tailscale: " + (f"{_ago(now - v['ts'])} ago" if v.get("ts") else "never yet") + (", new builds HELD (Android asks): «farida devices let " + i + "»" if v.get("ask") else "")


def put_file(f, d):
    for x in (f, f + ".bak"):
        fd = os.open(x + ".tmp", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, "w", encoding="utf8") as fh: json.dump(d, fh, ensure_ascii=False); fh.flush(); os.fsync(fh.fileno())
        os.replace(x + ".tmp", x)


def get_file(f):
    """→ (what it holds, ""), ({}, "") when there never was one, (None, why) when it is there and can't be read (nor its copy)"""
    why = ""
    for x in (f, f + ".bak"):
        try:
            with open(x, encoding="utf8") as fh: d = json.load(fh)
            if isinstance(d, dict): return d, ""
            why = why or "not a list of them"
        except FileNotFoundError: continue
        except (OSError, ValueError, RecursionError) as e: why = why or type(e).__name__
    return (None, why) if why else ({}, "")


def _places():
    import farida_places   # (here, never above: that module reads this one while it loads)
    return farida_places


def sick(now=None):
    """the people's file or this one can't be read: why, "" = all is well. Looked at again every half minute"""
    if (_st["sick"] or _places()._more_bad["why"]) and (now or time.time()) - _st["try"] > 30 and _places().farida_car._lock.acquire(blocking=False):   # (never while something of his is being written: the next look, then)
        try: _st["try"] = now or time.time(); _places()._more_read()
        finally: _places().farida_car._lock.release()
    with _rl: return _places()._more_bad["why"] or _st["sick"]


def well():
    """before anything of his is written: never over a file that can't be read"""
    if sick(): raise ValueError("ملف الأجهزة في البيت مش بيتقري دلوقتي، فماغيّرتش حاجة")


# ---- reading, and making the two files one again
def load():
    """after farida_places read the people (its own _more_read calls this)"""
    with _rl:
        d, why = get_file(file()); _st["sick"] = why
        if why or _places()._more_bad["why"]: return   # (what is known stays known)
        _d.clear(); _d.update({i: v for i, v in (d.get("d") or {}).items() if isinstance(v, dict) and (i == TAB or re.fullmatch(r"d[0-9a-f]{6}", i) and re.fullmatch(r"[0-9a-f]{64}", str(v.get("h") or "")))} if isinstance(d.get("d") or {}, dict) else {})
        was = json.dumps(_d, sort_keys=True)
        if _settle(): _save()
        elif json.dumps(_d, sort_keys=True) != was: _write()


def _settle():
    """the people's rows and the devices agree: what an older house changed in a row is taken up; a person who is gone takes their devices along. → must a row be written too?"""
    m, rows = _places()._more, False
    for i in [i for i, v in _d.items() if i != TAB and v.get("who") != HIM and v.get("who") not in m]: _d.pop(i)
    for k, r in m.items():
        h, l = str(r.get("h") or ""), [i for i in _d if i != TAB and _d[i]["who"] == k]; first = next((i for i in l if _d[i].get("main")), "")
        if h and re.fullmatch(r"[0-9a-f]{64}", h):
            i = next((i for i in _d if i != TAB and _d[i].get("h") == h), "")
            if i and _d[i]["who"] != k: _d.pop(i); i = ""   # (the older house gave that phone to somebody else)
            if not i:
                i = first or _new(k)   # (a phone of before this file, or one linked in the other's place by the older house)
                _d[i]["h"] = h
            for j in l: _d[j].pop("main", None)
            _d[i]["main"] = 1
            if isinstance(r.get("f"), dict): _d[i]["f"] = dict(r["f"])
        else:
            if first: _drop(first)   # (taken from them by the older house: their next one says the place)
            if mine(k) and not head(k): _d[mine(k)[0]]["main"] = 1
            rows = rows or bool(mine(k))
    return rows


def _write(): put_file(file(), {"v": 1, "d": _d})


def _new(who, n=""):
    i = next(x for x in ("d" + secrets.token_hex(3) for _ in range(99)) if x not in _d)
    _d[i] = {"who": who, "n": n, "h": "", "at": int(time.time())}; return i


def _save():
    """both files, the people's first: whatever stops between the two is made one again by `_settle`"""
    P = _places()
    for k, r in P._more.items():
        i = head(k)
        if i:
            r["h"] = _d[i]["h"]
            if isinstance(_d[i].get("f"), dict): r["f"] = dict(_d[i]["f"])
        else: r.pop("h", None)
    P._more_write(); _write()


def keep():
    """the devices' own file, when something of a person's row was written by farida_places (farida_car._lock is held)"""
    _write()


def main_f(k, f):
    i = head(k)
    if i: _d[i]["f"] = dict(f)


# ---- who is who
def of(key):
    """the device whose key this is, "" = nobody's (the tablet and the car have their own doors)"""
    if not re.fullmatch(r"[0-9a-f]{32,128}", str(key or "")): return ""
    h = _places()._hash(key); i = next((i for i, v in list(_d.items()) if v.get("h") and secrets.compare_digest(str(v["h"]), h)), "")
    if i: SEEN[i] = time.time()
    return i


def hashes(): return [v["h"] for v in list(_d.values()) if v.get("h")]
def who(i): return str((_d.get(i) or {}).get("who") or "")
def head(k):
    """the device that says where this person is, "" = none"""
    return next((i for i, v in list(_d.items()) if v.get("who") == k and v.get("main")), "")
def mine(k): return sorted((i for i, v in list(_d.items()) if i != TAB and v.get("who") == k), key=lambda i: (not _d[i].get("main"), _d[i].get("at", 0), i))
def says_place(i): return bool(_d.get(i, {}).get("main")) and who(i) != HIM   # (his own place is his own phone's to say)


def person(i, call=""):
    """the row of the one whose device it is; his own: the name he likes to be called by, and that it is he"""
    k = who(i); return {"name": call, "g": 0, "own": 1} if k == HIM else dict(_places()._more.get(k) or {}) if k else {}


# ---- its switches
def _all(k):
    """what a device of his own starts with: everything she has (the cameras, the house's news: his face or his voice opens them there too)"""
    P = _places(); return {**{x: 1 for x in P.SW_DEF}, "board": 2}
def settled(i): return isinstance((_d.get(i) or {}).get("f"), dict) or i == TAB
def switches(i):
    """{switch: 0 | 1 (board to 2)} of one device; {} = nobody's. The tablet has all it ever had till he shuts one"""
    P = _places()
    if i == TAB: f = (_d.get(TAB) or {}).get("f") or {}; return P.sw_out({**{x: int(x != "study") for x in P.SW_DEF}, **f}, 0)   # (study: shut everywhere till he opens it, Jan 2)
    v = _d.get(i)
    return P.sw_out(v.get("f"), int(says_place(i) and P.on(v["who"]))) if v else {}


def tab_f():
    """the tablet's switches for its own page and its gate; None = he never touched one (everything as it ever was)"""
    return {k: v for k, v in switches(TAB).items() if k not in ("loc", "cal")} if (_d.get(TAB) or {}).get("f") else None


def switch(i, x, v):
    """one switch of one device (farida_places.switch has looked at the words)"""
    with _places().farida_car._lock:
        well()
        if i == TAB and not _tab["get"]() or i != TAB and i not in _d: raise ValueError("الجهاز ده مش موجود")
        if x == "loc" or i == TAB and x == "cal": raise ValueError("المكان بيتقفل من صف صاحبه" if x == "loc" else "مش على التابلت")
        if i == TAB: v = min(v, 1)   # (the board is looked at there, as ever)
        if i == TAB: _d.setdefault(TAB, {"who": HIM})
        _d[i]["f"] = _places().sw_in(_d[i].get("f"), x, v); _save() if _d[i].get("main") else _write()
    return "✓ اتفتح" if v else "✓ اتقفل"


# ---- linking one, and letting it go (farida_car._lock is held by whoever calls these three)
def let_in(t, h, app=""):
    """a phone typed a code of his: t = what the code was for (farida_places._codes) → the device's id. {who} = one more of that person's · {dev} = the same device with a new app · {head: k} = that person's main one, as before"""
    i = next((i for i in _d if _d[i].get("h") == h), ""); P = _places()
    if t.get("kind") == "tablet":
        if i: _drop(i)
        _tab["set"](h); _save(); return TAB
    if t.get("kind") == "car":
        if h == _tab["get"]() or not P.farida_car.let(h): return ""   # (never the home's tablet; written first: a full disk takes no phone off its person)
        if i: _drop(i); _save()
        return "car"
    if t.get("kind") == "tv":
        if h == _tab["get"]() or not farida_kinds.tv_let(h): return ""
        if i: _drop(i); _save()
        return "tv"
    k = t.get("head") or t.get("who") or who(t.get("dev")); to = t.get("dev") or (head(k) if t.get("head") else "")
    if i and (i == to or not to and who(i) == k): _save(); return i   # (it is that one already)
    if i: _drop(i)
    if to not in _d: to = _new(k, t.get("n", ""))
    v = _d[to]; was = v["h"] if v.get("h") != h else ""; v["h"] = h
    if k != HIM and not head(k): v["main"] = 1
    if not isinstance(v.get("f"), dict):   # a copy of its person's; his own: everything
        f = _all(k) if k == HIM else dict((P._more.get(k) or {}).get("f") or {}) or None
        if f: v["f"] = f
    _save(); farida_board.forget(was); return to


def _drop(i):
    v = _d.pop(i, None) or {}; SEEN.pop(i, None); VIA.pop(i, None); l = mine(v["who"]) if v.get("main") else []
    if l: _d[l[0]].update(main=1, f=dict(_d[l[0]].get("f") or _places().SW_DEF))   # (the next one says the place from now)


def person_gone(k):
    for i in [i for i in _d if i != TAB and _d[i].get("who") == k]: farida_board.forget((_d.pop(i) or {}).get("h"))


def room(k):
    if len(mine(k)) >= MAX_ONE or len(hashes()) >= MAX: raise ValueError("كفاية كده أجهزة، فك واحد الأول")


def op(o):
    """his page: {set: {id, n?, main?}} | {del: id} | {code: {who} | {dev}, kind?} → (what to tell him, the code or "")"""
    P = _places(); words = lambda s: " ".join(re.sub(r"[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069<>«»\"]", " ", str(s or "")).split())[:24]
    if o.get("del") == "car": farida_kinds.forget_car(); return "✓ العربية اتفك ربطها", ""   # (before the lock: it takes it itself)
    if o.get("del") == "tv": farida_kinds.tv_forget(); return "✓ التلفزيون اتفك ربطه" + ("، والبيت لسه عارفه من عنوانه" if os.path.exists("/data/tv_ip") else ""), ""
    with _places().farida_car._lock:
        well()
        if isinstance(o.get("code"), dict):
            if o["code"].get("kind") == "car": return "car", P.code_new("+car", {"who": HIM, "kind": "car"})   # (agent.py opens the car's place too: a box whose app knows no code is let in by it. Jan 2, 2027: the code, as every device)
            if o["code"].get("kind") == "tv": return "", P.code_new("+tv", {"who": HIM, "kind": "tv"})
            c = o["code"]; i, k, kind = str(c.get("dev") or ""), str(c.get("who") or ""), "tablet" if c.get("kind") == "tablet" else "phone"
            if i:
                if i not in _d or i == TAB: raise ValueError("الجهاز ده مش موجود")
                return "", P.code_new("=" + i, {"dev": i})
            if k != HIM and k not in P._more: raise ValueError("الشخص ده مش موجود")
            if kind == "tablet":
                if k != HIM: raise ValueError("تابلت البيت بيتربط بيك إنت بس")
                return "", P.code_new("+tab", {"who": HIM, "kind": "tablet"})
            room(k); return "", P.code_new("+" + k, {"who": k, "n": words(c.get("n"))})
        s = o.get("set") if isinstance(o.get("set"), dict) else None; i = str((s or {}).get("id") or o.get("del") or "")
        if i in farida_kinds.KINDS and s and "n" in s: return farida_kinds.name(i, words(s["n"])), ""
        if i == TAB and s and "n" in s and _tab["get"](): _d.setdefault(TAB, {"who": HIM})["n"] = words(s["n"]); _write(); return "✓ اتحفظ", ""
        if i not in _d or i == TAB: raise ValueError("الجهاز ده مش موجود")
        k = who(i)
        if s is None: was = head(k); h = _d[i].get("h"); _drop(i); _save(); farida_board.forget(h); moved = was == i
        else:
            moved = bool(s.get("main")) and k != HIM and head(k) != i
            if "n" in s: _d[i]["n"] = words(s["n"])
            if moved:
                for j in mine(k): _d[j].pop("main", None)
                _d[i]["main"] = 1
                if not isinstance(_d[i].get("f"), dict): _d[i]["f"] = dict(P.SW_DEF)   # (never the other one's switches through the row)
            _save()
    if moved: P.unheard(k)   # (another device says the place now: what the one before it was in the middle of saying isn't taken for its word)
    return "✓ اتفك" if s is None else "✓ اتحفظ", ""


def out(k, runs=None, now=None):
    """for his page: the devices of one person [{id, kind, n, main, f, ago (minutes), v (the build it runs)}]; his own begin with the home's tablet"""
    now = now or time.time(); runs = runs or {}
    row = lambda i: {"id": i, "kind": "tablet" if i == TAB else "phone", "n": str((_d.get(i) or {}).get("n") or ""), "main": bool((_d.get(i) or {}).get("main")), "f": switches(i) if i != TAB else {x: v for x, v in switches(i).items() if x not in ("loc", "cal")}, "ago": int((now - SEEN[i]) / 60) if SEEN.get(i) else None, "v": int((runs.get(i) or {}).get("v") or 0), **(farida_upd.row(i, runs.get(i), now) if i != TAB else {"why": w} if (w := farida_upd.why(*_tab["run"]())) else {})}
    return ([row(TAB)] if k == HIM and _tab["get"]() else []) + [row(i) for i in mine(k)]


def view(runs=None, now=None):
    """`house farida devices`: what is linked, in ids and numbers (never a name or a key)"""
    now = now or time.time(); runs = runs or {}; l = [f"devices: {len(hashes())} linked" + (" + the home's tablet" if _tab["get"]() else "") + (f"; THE FILE CAN'T BE READ: {sick()}" if sick() else "")]
    for k in [HIM, *_places().WHO[2:]]:
        for i in mine(k): l.append(f"{k} {i}{' (says the place)' if says_place(i) else ''}: " + (f"{(now - SEEN[i]) / 60:.0f} min ago" if SEEN.get(i) else "silent since the house came up") + via_say(i, now) + (f", {runs[i]['st']}" if (runs.get(i) or {}).get("st") else "") + ", shut: " + (" ".join(x for x, v in switches(i).items() if not v and not x.startswith("app:") and x != "loc") or "nothing"))
    return "\n".join(l)
