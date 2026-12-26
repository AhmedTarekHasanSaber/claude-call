# The birthdays of the people Farida knows (Dec 26, he said: «سجل عيد ميلاد كل شخص عشان تعرف لما عيد ميلاده يقرب و تعرف سنه كام سنه فتكلمه باسلوب مناسب»).
# One small file at home (mode 600, written only when a date changes): {person id: {"d": "2017-03-05" | "03-05" (no year said), "at", "by"}}.
#  - said to the tablet («افتكري عيد ميلاد مريم ٥ مارس ٢٠١٧»: faces.js remember -> op farida_bday) or to his phone's Farida / typed there (handle() -> said());
#  - he (his face, his phone) sets anybody's; somebody else only their own, and only when nothing is written yet: a child never moves a date;
#  - the tablet gets the dates in mind.json (`bd`) and counts the age itself; an age known this way also says who is a child;
#  - names and dates are in no log, no -diag line, never in git: counts only.
import datetime, json, os, re, threading, time

FILE = os.environ.get("FARIDA_BDAY", "/data/farida_bday.json")
_lock = threading.RLock()
_st = {"d": None}
CHILD = 14   # under it she counts as a child (the same line as the digest's: up to 13)
MONTHS = {1: "يناير", 2: "فبراير", 3: "مارس", 4: "ابريل", 5: "مايو", 6: "يونيو", 7: "يوليو", 8: "اغسطس", 9: "سبتمبر", 10: "اكتوبر", 11: "نوفمبر", 12: "ديسمبر"}
_MW = {w: m for m, w in MONTHS.items()}
_MW.update({"فبرايير": 2, "ابريييل": 4, "مايوو": 5, "يونيه": 6, "يونية": 6, "يوليه": 7, "اوغسطس": 8, "جون": 6, "جولاي": 7})
_ONES = ["", "واحد", "اتنين", "تلاته", "اربعه", "خمسه", "سته", "سبعه", "تمنيه", "تسعه", "عشره", "حداشر", "اتناشر", "تلتاشر", "اربعتاشر", "خمستاشر", "ستاشر", "سبعتاشر", "تمنتاشر", "تسعتاشر"]
_TENS = {"عشرين": 20, "تلاتين": 30, "اربعين": 40, "خمسين": 50, "ستين": 60, "سبعين": 70, "تمانين": 80, "تسعين": 90}
_NW = {w: i for i, w in enumerate(_ONES) if w}
_NW.update({"تلاتاشر": 13, "تلتاشر": 13, "تمانتاشر": 18, "سبعه عشر": 17, "احداشر": 11})
_NW.update(_TENS); _NW.update({"اول": 1, "تاني": 2, "ثلاثه": 3, "تلات": 3, "اربع": 4, "خمس": 5, "ست": 6, "سبع": 7, "تمن": 8, "ثمانيه": 8, "تمانيه": 8, "تسع": 9, "عشر": 10, "اثنين": 2, "الفين": 2000, "الف": 1000, "تسعميه": 900, "تسعمائه": 900})


def norm(t):
    t = re.sub(r"[\u064B-\u0652\u0640]", "", str(t or "")).translate(str.maketrans("٠١٢٣٤٥٦٧٨٩أإآةى", "0123456789اااهي")).lower()
    return " ".join(re.sub(r"[«»\"“”()؟?!،,:.]+", " ", t).split())


def _numbers(t):
    """number words -> digits: «خمسه وعشرين» 25, «الفين وسبعتاشر» 2017, «الف تسعميه وتمانين» 1980"""
    out, run = [], []
    def close():
        if run: out.append(str(sum(run))); run.clear()
    for w in t.split():
        n = _NW.get(w, _NW.get(w[1:]) if w.startswith("و") else None)
        if n is None: close(); out.append(w); continue
        joined = w.startswith("و") and w not in _NW
        # (years are said with no «و» too: «ألفين سبعتاشر», «ألف تسعمية تمانية وتمانين»)
        if run and not joined and not (run[-1] >= 900 and n < run[-1]): close()
        run.append(n)
    close()
    return " ".join(out)


def date_of(text, now=None):
    """the date in a sentence -> "YYYY-MM-DD" | "MM-DD" | "" (none, or one that can't be)"""
    t = _numbers(norm(text)); y = m = d = None
    t = re.sub(r"\b(19|20) (\d\d)$", r"\1\2", t)                      # «عشرين سبعتاشر», the way years are said
    t = re.sub(r"\b(\d{1,2}) (\d{1,2}) ((?:19|20)\d\d)\b", r"\1/\2/\3", t)   # «خمسة تلاتة ألفين وسبعتاشر»
    x = re.search(r"\b((?:19|20)\d\d)\s*[-/]\s*(\d{1,2})\s*[-/]\s*(\d{1,2})\b", t)
    if x: y, m, d = (int(v) for v in x.groups())
    if d is None:
        x = re.search(r"\b(\d{1,2})\s*[-/]\s*(\d{1,2})(?:\s*[-/]\s*(\d{4}|\d\d))?(?![\d/-])", t)
        if x: d, m, y = int(x[1]), int(x[2]), int(x[3]) if x[3] else None
    if d is None:
        names = "|".join(sorted(_MW, key=len, reverse=True))
        x = re.search(r"\b(\d{1,2})\s+(?:في\s+|من\s+)?(?:شهر\s+)?(" + names + r"|(?<=شهر )\d{1,2})\b(?:\s+(?:سنه\s+|عام\s+)?(\d{4}|\d\d)\b(?!\s+سن))?", t)
        if x: d, m, y = int(x[1]), _MW.get(x[2]) or int(x[2]), int(x[3]) if x[3] else None
    if d is None: return ""
    if y is None:
        x = re.search(r"(?:سنه|عام|مواليد)\s+((?:19|20)\d\d)\b", t); y = int(x[1]) if x else None
    today = _today(now)
    if y is not None and y < 100: y += 2000 if 2000 + y <= today.year else 1900
    try: when = datetime.date(y or 2000, m, d)
    except ValueError: return ""
    if y is None: return f"{m:02d}-{d:02d}"
    return when.isoformat() if today.year - 110 <= y and when <= today else ""


def _today(now=None):
    try:
        import zoneinfo
        return datetime.datetime.fromtimestamp(time.time() if now is None else now, zoneinfo.ZoneInfo("Africa/Cairo")).date()
    except Exception: return datetime.date.fromtimestamp(time.time() if now is None else now)


def parts(d):
    v = [int(x) for x in d.split("-")]
    return (v[0], v[1], v[2]) if len(v) == 3 else (None, v[0], v[1])


def _on(y, m, d):
    try: return datetime.date(y, m, d)
    except ValueError: return datetime.date(y, 3, 1)   # 29 February in another year


def count(d, now=None):
    """-> (age now or None, days to the next one: 0 = today, the age it makes or None)"""
    y, m, dd = parts(d); t = _today(now); nxt = _on(t.year, m, dd)
    if nxt < t: nxt = _on(t.year + 1, m, dd)
    turns = nxt.year - y if y else None
    return (None if y is None else turns if nxt == t else turns - 1), (nxt - t).days, turns


# ---- the file
def _all():
    with _lock:
        if _st["d"] is None:
            try:
                with open(FILE, encoding="utf-8") as f: v = json.load(f)
            except (OSError, ValueError): v = {}
            _st["d"] = {k: x for k, x in v.items() if isinstance(x, dict) and re.fullmatch(r"(?:\d{4}-)?\d\d-\d\d", str(x.get("d")))} if isinstance(v, dict) else {}
        return _st["d"]


def _save():
    tmp = FILE + ".tmp"
    with open(os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w", encoding="utf-8") as f: json.dump(_st["d"], f, separators=(",", ":"))
    os.replace(tmp, FILE)


def put(pid, d, by, now=None):
    with _lock:
        a = _all(); o = a.get(pid)
        if d and (o or {}).get("d") == d: return False
        if not d and not o: return False
        was = dict(a)
        if d: a[pid] = {"d": d, "at": int(now or time.time()), "by": by}
        else: a.pop(pid)
        try: _save()
        except OSError: _st["d"] = was; raise ValueError("ماقدرتش أكتبه عندي دلوقتي، جرّب تاني كمان شوية")
        return True


def dates(ids=None):
    """for mind.json: {id: date} of the people who are still on her list"""
    with _lock: return {k: v["d"] for k, v in _all().items() if ids is None or k in ids}


def forget(pid):
    with _lock:
        if pid in _all(): put(pid, "", "forgotten")


def child(pid, now=None):
    """1 a child, 0 not, None: her year isn't known"""
    d = dates().get(pid); a = count(d, now)[0] if d else None
    return None if a is None else int(a < CHILD)


def counts():
    d = dates(); return f"birthdays: {len(d)} ({sum(len(x) == 10 for x in d.values())} with their year)"


# ---- his words
TOPIC = re.compile(r"(?:اعياد|عيد)\s+(?:ال)?ميلاد|\b(?:مولود|مولوده|اتولد|اتولدت)\b|مواليد")
MINE = re.compile(r"عيد\s+ميلادي\b|\bانا\s+(?:مولود|مولوده|اتولدت|مواليد|من\s+مواليد)")
_SET = re.compile(r"\b(?:سجلي|سجل|اكتبي|اكتب|احفظي|احفظ|افتكري|افتكر)\b")
_OFF = re.compile(r"\b(?:امسحي|امسح|شيلي|شيل|انسي|انسى)\b")
_ASK = re.compile(r"\b(?:امتي|كام|مين|قرب|قريب|قريبه|جاي|اللي\s+جاي|تعرفي|عارفه|قوليلي|ايه)\b")
_ALL = re.compile(r"اعياد\s+(?:ال)?ميلاد|\bمين\b|عيد\s+ميلاد\s+(?:قريب|جاي)")


_FILL = re.compile(r"(?:و|ب|ل|في|ف)?(?:فريده|فريد|يا|لو|سمحتي|طيب|ماشي|تمام|بس|كده|عندي|بنت|ابن|جوزي|اختي|اخويا|افتكري|افتكر|سجلي|سجل|احفظي|احفظ|اكتبي|اكتب|ان|انه|انها|هو|هي|كان|كانت|بيكون|يبقي|يوم|شهر|سنه|عام|من|في|علي|عندك|بتاع|بتاعه|بتاعها|بتاعت|بتاعي|بنتي|ابني|مراتي|انا|"
                   r"مولود|مولوده|اتولد|اتولدت|مواليد|عيد|اعياد|ميلاد|الميلاد|ميلاده|ميلادها|ميلادي|امسحي|امسح|شيلي|شيل|انسي|امتي|كام|مين|قرب|قريب|قريبه|جاي|الجاي|اللي|تعرفي|عارفه|قوليلي|ايه|هيكمل|هتكمل|عنده|عندها|سنين|\d+)$")


def plain(text, people):
    """nothing in the sentence but a birthday (a word left over is an order of another kind: «احجزي تورته …», «شغلي اغنيه …»)"""
    t = re.sub(r"(عيد ميلاد) (?!(?:مش|مو)\b)[^\W\d]+(?: (?!(?:مش|مو|يوم|الساعه)\b)[^\W\d]+)?(?= (?:يوم )?\d)", lambda m: m[0] if who(m[0], people) else m[1], _numbers(norm(text)))   # (a name she doesn't know: she says so)
    t = re.sub(r"[-/]", " ", t); known = {w for _, *ns in people for n in ns for w in norm(n).split()}
    return not [w for w in t.split() if w not in _MW and w not in known and not (w[0] in "ولب" and w[1:] in known) and not _FILL.match(w)]


def say_date(d):
    y, m, dd = parts(d); return f"{dd} {MONTHS[m]}"


def _years(n): return "سنة" if n == 1 else "سنتين" if n == 2 else f"{n} سنين" if 3 <= n <= 10 else f"{n} سنة"


def _after(n): return "النهارده" if n == 0 else "بكرة" if n == 1 else "بعد يومين" if n == 2 else f"بعد {n} أيام" if n <= 10 else f"بعد {n} يوم"


def line(name, d, girl=None, now=None):
    age, days, turns = count(d, now); s = f"عيد ميلاد {name} يوم {say_date(d)}، {_after(days)}"
    if turns: s += f"، و{'هتكمل' if girl else 'هيكمل'} {_years(turns)}" if days else f"، و{'كمّلت' if girl else 'كمّل'} {_years(turns)}"
    return s


def who(text, people):
    """people [(id, name, nick)] -> everybody whose name (or nickname) is in the words; the longest names win over a name inside them"""
    t = " " + norm(text) + " "; out = set()
    while True:
        hit = []
        for pid, *names in people:
            for n in names:
                n = norm(n)
                for w in {n, n.split()[0] if n else ""}:
                    if len(w) > 1 and re.search(r" (?:و|ل|ب|ال)?" + re.escape(w) + " ", t): hit.append((w == n, len(w), pid, w))
        if not hit: return sorted(out)
        top = max(h[:2] for h in hit); hit = [h for h in hit if h[:2] == top]; out |= {h[2] for h in hit}
        for w in {h[3] for h in hit}: t = re.sub(r" (?:و|ل|ب|ال)?" + re.escape(w) + "(?= )", "", t)


def said(text, people, owner="", me="", boss=False, girls=None, now=None, force=False, off=False):
    """a sentence about a birthday: kept, taken off, or answered. people [(id, name, nick)], me = who says it, boss = it is him.
    -> the answer, or None when the sentence isn't about one (it goes on as before)"""
    t = norm(text)
    if not TOPIC.search(t) or len(t) > 220 or not plain(text, people): return None   # («سجلي تذكير بتورتة عيد ميلاد …» is an order of the house: it goes on)
    names, girls = {p[0]: p[1] for p in people}, girls or {}
    d, mine = date_of(t, now), bool(MINE.search(t)); ids = [me] if mine and me else who(t, people)
    if len(ids) > 1: return "ده أكتر من واحد عندي: قوللي واحد واحد، وبالاسم بالكامل."
    pid = ids[0] if ids else ""; g = girls.get(pid)
    if off or (_OFF.search(t) and not _SET.search(t)):
        if not pid or (off and pid not in dates()): return None
        if not boss: return "ده بيتشال من صاحب البيت بس."
        return f"تمام، شلت عيد ميلاد {names.get(pid, '')}." if put(pid, "", "him", now) else "مش مكتوب عندي أصلًا."
    if d:
        if not pid: return "مش عارفة ده مين: لازم يكون اسمه عندي في الناس اللي أعرفهم الأول." if (force or re.search(r"عيد\s+ميلاد", t)) else None
        old = dates().get(pid)
        if mine and boss and len(d) == 10 and count(d, now)[0] < 18: return "ده عيد ميلاد مين؟ قوللي الاسم مع التاريخ."   # (a child spoke while he stood in front)
        if not boss and (pid != me or (old and old != d)): return "ده بيأكده صاحب البيت بنفسه وهو قدامي: ماكتبتش حاجة."
        if old and len(old) == 10 and len(d) == 5 and old[5:] == d: d = old   # (the year is known already)
        put(pid, d, "him" if boss else "self", now)
        return "حفظت: " + line(names.get(pid, ""), d, g, now) + ("." if len(d) == 10 else "، بس قوللي سنة كام عشان أعرف سنه كام.")
    if not _ASK.search(t) and not _ALL.search(t): return "قوللي اليوم والشهر والسنة." if (pid and force) else None
    have = dates({p[0] for p in people})
    if pid:
        return line(names[pid], have[pid], g, now) + "." if pid in have else f"عيد ميلاد {names.get(pid, '')} مش مكتوب عندي لسه."
    if _ALL.search(t):
        if not have: return "لسه مفيش أعياد ميلاد مكتوبة عندي. قوللي مثلًا: عيد ميلاد فلان يوم 5 مارس 2015."
        return "، و".join(line(names[k], v, girls.get(k), now) for k, v in sorted(have.items(), key=lambda kv: count(kv[1], now)[1])[:4]) + "."
    return None
