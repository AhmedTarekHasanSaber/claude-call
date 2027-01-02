# A child's stars board on Farida's tablet (Dec 24, he said: «لوحة … بعد اللوحتين بتوع الطقس والساعة … لما بتعمل حاجة صح بادّيها نجمة، لما بتعمل
# حاجة غلط بادّيها X، ولما تدوس على كل نجمة أو X انتي تنطقي لها السبب … التحكم كله من الموبايل من عندي»; «البورد بيحصل له ريست اسبوعي كل يوم سبت الساعة 12 بالليل»).
# What this part keeps:
#  - only HIS phone changes it (ops farida_board*: refused when the tablet asks, `_farida` in agent.py); the tablet only reads /farida/board.json;
#    one way in is his own word (Dec 24, 22:15: «لو جاوبت ١٠ اسئله ٥ عربي و ٥ انجليزي تاخد نجمه»): a game's star (`earn`), its reason from GAMES, never the tablet's words;
#  - the child's name and the reasons live in /data/farida_board.json (mode 600) and on his screens: never git, never a log or a -diag line (counts only);
#  - the NVMe first: the file is written only when he changes something or the week turns (a few times a day at most);
#  - the week ends Saturday at 8 in the evening, Cairo time (Dec 26, he said «الساعه ٨ من كل يوم سبت النجوم و ال اكس يتمسحوا كلهم», 8 at night; before it was
#    Saturday 12 at night): the board starts empty; last week's counts stay (`last`).
import json, os, re, threading, time, uuid
from datetime import datetime, timedelta
try:
    from zoneinfo import ZoneInfo
    CAIRO = ZoneInfo("Africa/Cairo")
except Exception:   # no tz data: Egypt's winter offset
    from datetime import timezone
    CAIRO = timezone(timedelta(hours=2))

PATH = os.environ.get("FARIDA_BOARD", "/data/farida_board.json")
MAX_ITEMS, MAX_WHY, MAX_NAME = 60, 120, 20
KINDS = ("star", "x")
GAMES = {"read": "جاوبت عشرين سؤال صح، عشرة عربي وعشرة إنجليزي"}   # what a star won in a game says
EARN_DAY, EARN_GAP = 5, 45   # so many a day at most; a round of twenty questions takes longer than that (s): the same star is never counted twice
_lock = threading.Lock()
_mem = {"s": None}


RESET_DAY, RESET_HOUR = 5, 20   # Saturday (Monday 0), 8 in the evening, Cairo


def week_start(now=None):
    """the last Saturday 20:00 Cairo at or before `now` (epoch s) -> epoch s"""
    d = datetime.fromtimestamp(time.time() if now is None else now, CAIRO)
    s = (d - timedelta(days=(d.weekday() - RESET_DAY) % 7)).replace(hour=RESET_HOUR, minute=0, second=0, microsecond=0)
    if s > d: s -= timedelta(days=7)   # Saturday before 8
    return s.timestamp()


def _clean(t, n):
    t = " ".join(str(t or "").split())
    return t[:n]


def _load():
    if _mem["s"] is not None: return _mem["s"]
    s = {}
    try:
        with open(PATH, encoding="utf-8") as f: s = json.load(f)
    except (OSError, ValueError): s = {}
    if not isinstance(s, dict): s = {}
    s.setdefault("name", ""); s.setdefault("items", []); s.setdefault("ver", 0); s.setdefault("week", 0); s.setdefault("last", None)
    _mem["s"] = s
    return s


def _save(s):
    s["ver"] = int(s.get("ver", 0)) + 1
    tmp = PATH + ".tmp"
    os.makedirs(os.path.dirname(PATH) or ".", exist_ok=True)
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f: json.dump(s, f, ensure_ascii=False)
    os.replace(tmp, PATH)


def _turn(s, now):
    """a new week: the board empties (its counts kept as `last`). -> True when it turned"""
    w = week_start(now)
    if s.get("week") == w: return False
    if s.get("week") and s["items"]:
        s["last"] = {"week": s["week"], "star": sum(1 for x in s["items"] if x["k"] == "star"), "x": sum(1 for x in s["items"] if x["k"] == "x")}
    s["items"], s["week"] = [], w
    return True


def _view(s):
    return {"name": s["name"], "items": [dict(x) for x in s["items"]], "ver": s["ver"], "week": s["week"], "last": s.get("last"),
            "star": sum(1 for x in s["items"] if x["k"] == "star"), "x": sum(1 for x in s["items"] if x["k"] == "x"),
            "reset": week_start(time.time()) + 7 * 86400}


def get(now=None):
    """the board as the tablet and the phone see it (the week turned here too, written once)"""
    now = time.time() if now is None else now
    with _lock:
        s = _load()
        if _turn(s, now): _save(s)
        return _view(s)


def add(kind, why, now=None):
    kind = str(kind or "")
    if kind not in KINDS: raise ValueError("نجمة ولا X؟")
    why = _clean(why, MAX_WHY)
    if not why: raise ValueError("اكتب السبب")
    now = time.time() if now is None else now
    with _lock:
        s = _load(); _turn(s, now)
        if len(s["items"]) >= MAX_ITEMS: raise ValueError("اللوحة مليانة الأسبوع ده")
        s["items"].append({"id": uuid.uuid4().hex[:10], "k": kind, "why": why, "at": int(now)})
        _save(s)
        return _view(s)


def _same(a, b):
    """one name in two spellings (its first word: «منة الله» = «منه»)"""
    f = lambda t: (re.sub(r"[\u064B-\u0652\u0640]", "", str(t or "")).translate(str.maketrans("أإآةى", "اااهي")).lower().split() or [""])[0]
    return bool(f(a)) and f(a) == f(b)


def earn(game, names=(), now=None):
    """a star a child won in a game. names: what the one who played is called (the house knows, by her face). -> (what became of it, the board)
    "added" | "other" (this board is another child's, or nobody knows who played) | "enough" (today's most were given) | "full" """
    why = GAMES.get(str(game or "")); now = time.time() if now is None else now
    if not why: raise ValueError("no such game")
    with _lock:
        s = _load(); _turn(s, now); mine = [x for x in s["items"] if x.get("by") == game]
        names = [n for n in names if n]
        if not names or (s["name"] and not any(_same(s["name"], n) for n in names)): return "other", _view(s)   # (the review: on a board with no name, a face nobody knows got one too)
        if any(0 <= now - x["at"] < EARN_GAP for x in mine): return "added", _view(s)   # (asked again: its answer was lost on the way)
        day = datetime.fromtimestamp(now, CAIRO).date()
        if sum(1 for x in mine if datetime.fromtimestamp(x["at"], CAIRO).date() == day) >= EARN_DAY: return "enough", _view(s)
        if len(s["items"]) >= MAX_ITEMS: return "full", _view(s)
        s["items"].append({"id": uuid.uuid4().hex[:10], "k": "star", "why": why, "at": int(now), "by": game}); _save(s)
        return "added", _view(s)


def delete(iid, now=None):
    with _lock:
        s = _load(); _turn(s, time.time() if now is None else now)
        n = len(s["items"]); s["items"] = [x for x in s["items"] if x["id"] != str(iid or "")]
        if len(s["items"]) == n: raise ValueError("مش لاقيها")
        _save(s)
        return _view(s)


def edit(iid, why, now=None):
    why = _clean(why, MAX_WHY)
    if not why: raise ValueError("اكتب السبب")
    with _lock:
        s = _load(); _turn(s, time.time() if now is None else now)
        for x in s["items"]:
            if x["id"] == str(iid or ""):
                x["why"] = why; x.pop("lesson", None); _save(s); return _view(s)   # (a new reason: its own lesson again)
        raise ValueError("مش لاقيها")


def set_lesson(iid, why, text):
    """farida_say: her own look at this one star / X (Jan 2). Kept only if its reason is still the one it was made for -> True"""
    with _lock:
        s = _load()
        for x in s["items"]:
            if x["id"] == str(iid or "") and x.get("why") == why and not x.get("lesson"):
                x["lesson"] = _clean(text, 400); _save(s); return True
    return False


def set_name(name):
    with _lock:
        s = _load(); s["name"] = _clean(name, MAX_NAME); _save(s)
        return _view(s)


def clear(now=None):
    """he starts the week over by hand"""
    with _lock:
        s = _load(); _turn(s, time.time() if now is None else now); s["items"] = []; _save(s)
        return _view(s)


def phone(req):
    """his phone's ops: farida_board (read) · _add {k, why} · _del {iid} · _edit {iid, why} · _name {name} · _clear -> {"farida_board": view, "result"}"""
    op = str(req.get("op") or "")
    if op == "farida_board": return {"farida_board": get(), "farida_board_phones": len(_keys())}
    if op == "farida_board_add":
        v = add(req.get("k"), req.get("why")); return {"farida_board": v, "result": "✓ " + ("النجمة" if req.get("k") == "star" else "الـ X") + " وصلت لفريدة"}
    if op == "farida_board_del": return {"farida_board": delete(req.get("iid")), "result": "✓ اتشالت"}
    if op == "farida_board_edit": return {"farida_board": edit(req.get("iid"), req.get("why")), "result": "✓ السبب اتغير"}
    if op == "farida_board_name": return {"farida_board": set_name(req.get("name")), "result": "✓ الاسم اتغير"}
    if op == "farida_board_clear": return {"farida_board": clear(), "result": "✓ اللوحة فضيت"}
    if op == "farida_board_code": return {"farida_board": get(), "farida_board_code": pair_code(), "farida_board_phones": len(_keys()), "result": ""}   # his phone only (agent.py)
    if op == "farida_board_unpair": unpair_all(); return {"farida_board": get(), "farida_board_phones": 0, "result": "✓ الموبايلات التانية اتفصلت"}
    raise ValueError("no")


# ---- another phone that changes the board like his (Dec 25, he said: «اعملي apk منفصل لموبايل تاني مختلف بتاع زوجتي … عباره عن اللوحه دي فقط عشان تعرف
#      تتحكم فنجوم و اكس … زيي بالظبط»). Its app has its own random key, never the house's secret: it reaches the board alone (/board/*). He lets a phone in
#      with a code from his own board page (6 digits, 10 min, 5 tries, typed in her app on the home Wi-Fi); the keys' hashes only are kept (mode 600, written
#      when a phone is let in or out: a few times ever); «افصل الموبايلات التانية» on his page lets them all out.
KEYS = os.environ.get("FARIDA_BOARD_KEYS", "/data/farida_board_keys.json")
CODE_S, CODE_TRIES, MAX_PHONES = 600, 5, 4
_code = {"c": "", "at": 0, "tries": 0}
PHONE_OPS = ("farida_board", "farida_board_add", "farida_board_del", "farida_board_edit", "farida_board_name", "farida_board_clear")


def _keys():
    try:
        with open(KEYS, encoding="utf-8") as f: d = json.load(f)
    except (OSError, ValueError): d = {}
    return d.get("phones", []) if isinstance(d, dict) and isinstance(d.get("phones"), list) else []


def _keys_save(l):
    tmp = KEYS + ".tmp"
    os.makedirs(os.path.dirname(KEYS) or ".", exist_ok=True)
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f: json.dump({"phones": l}, f)
    os.replace(tmp, KEYS)


def _hash(key):
    import hashlib
    return hashlib.sha256(str(key).encode()).hexdigest()


def pair_code(now=None):
    """his page: a new code for one more phone (the old one stops)"""
    import secrets
    now = time.time() if now is None else now
    with _lock: _code.update(c="%06d" % secrets.randbelow(1000000), at=now, tries=0)
    return _code["c"]


def pair(code, key, now=None):
    """her app, on the home Wi-Fi: the code he showed + its own key -> True (let in) | raises ValueError (why, in words)"""
    import hmac
    now = time.time() if now is None else now
    key = str(key or "")
    if not re.fullmatch(r"[0-9a-f]{32,128}", key): raise ValueError("المفتاح مش سليم")
    with _lock:
        c = _code["c"]
        if not c or now - _code["at"] > CODE_S: raise ValueError("الكود خلص: اطلب كود جديد من موبايل طارق")
        if _code["tries"] >= CODE_TRIES: _code["c"] = ""; raise ValueError("محاولات كتير: اطلب كود جديد")
        if not hmac.compare_digest(c.encode(), re.sub(r"[^0-9]", "", str(code or "")).encode()): _code["tries"] += 1; raise ValueError("الكود غلط")
        l = [x for x in _keys() if x.get("h") != _hash(key)][-(MAX_PHONES - 1):]
        l.append({"h": _hash(key), "at": int(now)})
        try: _keys_save(l)
        except OSError: raise ValueError("الـ NAS ماقدرش يحفظ: جرّب تاني")
        _code["c"] = ""
    return True


_seen = {}   # RAM: the build each linked phone's app last came with, and when (for `house farida board`; never on the disk)


def phone_seen(key, build):
    """build = "<its build>|<what her app did with her places, a word (Dec 29): never a point>" """
    v, _, pl = str(build or "").partition("|")
    try: b = int(v or 0)
    except ValueError: b = 0
    _seen[_hash(key)[:8]] = (b, int(time.time()), re.sub(r"[^a-z0-9 -]", "", pl.lower())[:40])


def key_ok(key):
    import hmac
    key = str(key or "")
    if not re.fullmatch(r"[0-9a-f]{32,128}", key): return False
    h = _hash(key)
    return any(hmac.compare_digest(str(x.get("h", "")), h) for x in _keys())


def forget(h):
    """a device he unlinked in «أماكني», or its app of before (Jan 1, 2027): its key opens the board no more either (a key tied to nobody has all of it)"""
    if not h: return
    with _lock:
        l = _keys(); k = [x for x in l if x.get("h") != h]
        if len(k) != len(l): _keys_save(k)


def unpair_all():
    with _lock: _keys_save([]); _code["c"] = ""


def other(req):
    """an op from another phone's app (key already checked): the same as his, the board's own ops only"""
    if str(req.get("op") or "") not in PHONE_OPS: raise ValueError("no")
    return phone(req)


def counts():
    """for `house farida board` and the diag: counts only, never a name or a reason"""
    v = get()
    ph = "; ".join(f"phone build {x[0]}, {round((time.time() - x[1]) / 60)} min ago" + (f" (places: {x[2]})" if len(x) > 2 and x[2] else "") for x in _seen.values())
    return f"board: {v['star']} stars, {v['x']} x this week (ver {v['ver']}); last week {v['last'] and (v['last']['star'], v['last']['x'])}" + (f"; {ph}" if ph else "")
