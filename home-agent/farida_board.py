# A child's stars board on Farida's tablet (Dec 24, he said: «لوحة … بعد اللوحتين بتوع الطقس والساعة … لما بتعمل حاجة صح بادّيها نجمة، لما بتعمل
# حاجة غلط بادّيها X، ولما تدوس على كل نجمة أو X انتي تنطقي لها السبب … التحكم كله من الموبايل من عندي»; «البورد بيحصل له ريست اسبوعي كل يوم سبت الساعة 12 بالليل»).
# What this part keeps:
#  - only HIS phone changes it (ops farida_board*: refused when the tablet asks, `_farida` in agent.py); the tablet only reads /farida/board.json;
#    one way in is his own word (Dec 24, 22:15: «لو جاوبت ١٠ اسئله ٥ عربي و ٥ انجليزي تاخد نجمه»): a game's star (`earn`), its reason from GAMES, never the tablet's words;
#  - the child's name and the reasons live in /data/farida_board.json (mode 600) and on his screens: never git, never a log or a -diag line (counts only);
#  - the NVMe first: the file is written only when he changes something or the week turns (a few times a day at most);
#  - the week ends Saturday at 12 at night, Cairo time (= Sunday 00:00): the board starts empty; last week's counts stay (`last`).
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
GAMES = {"read": "جاوبت عشر أسئلة صح، خمسة عربي وخمسة إنجليزي"}   # what a star won in a game says
EARN_DAY, EARN_GAP = 5, 45   # so many a day at most; a round of ten questions takes longer than that (s): the same star is never counted twice
_lock = threading.Lock()
_mem = {"s": None}


def week_start(now=None):
    """the last Sunday 00:00 Cairo (Saturday 12 at night) at or before `now` (epoch s) -> epoch s"""
    d = datetime.fromtimestamp(time.time() if now is None else now, CAIRO)
    back = (d.weekday() + 1) % 7   # Monday 0 … Sunday 6 -> days since Sunday
    s = (d - timedelta(days=back)).replace(hour=0, minute=0, second=0, microsecond=0)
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
                x["why"] = why; _save(s); return _view(s)
        raise ValueError("مش لاقيها")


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
    if op == "farida_board": return {"farida_board": get()}
    if op == "farida_board_add":
        v = add(req.get("k"), req.get("why")); return {"farida_board": v, "result": "✓ " + ("النجمة" if req.get("k") == "star" else "الـ X") + " وصلت لفريدة"}
    if op == "farida_board_del": return {"farida_board": delete(req.get("iid")), "result": "✓ اتشالت"}
    if op == "farida_board_edit": return {"farida_board": edit(req.get("iid"), req.get("why")), "result": "✓ السبب اتغير"}
    if op == "farida_board_name": return {"farida_board": set_name(req.get("name")), "result": "✓ الاسم اتغير"}
    if op == "farida_board_clear": return {"farida_board": clear(), "result": "✓ اللوحة فضيت"}
    raise ValueError("no")


def counts():
    """for `house farida board` and the diag: counts only, never a name or a reason"""
    v = get()
    return f"board: {v['star']} stars, {v['x']} x this week (ver {v['ver']}); last week {v['last'] and (v['last']['star'], v['last']['x'])}"
