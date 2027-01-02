"""«حدّث دلوقتي» from his phone for a person's phone, and why an update didn't go on, for every device's row (Jan 2, 2027: «كل خصائصهم ووظايفهم يتم التحكم فيها من الموبايل الرئيسي بعد ربطهم» and
«ال updates نفس الشكل و القواعد»). The car's own order is farida_car.his, the TV's is agent.py `_tv_upd_his`; the words of what came of it are one set, here.
· A phone is never called: his order waits in farida_devices.json («look»: its id) and goes with that phone's next settings (conf.json «acts», as the tablet's and the car's); her page looks for the
  build as a tap on her number does, and says what came of it with its next ask (?did=<id>.<word>, kid.js). A phone that is silent = the row says it waits, and it does wait, a house that starts again included.
· A page of before takes the order and does nothing with it, as with every word it doesn't know; the row says so. Its own look (every ten minutes) goes on as ever.
· `why` is read from what the devices say already (Updater.java `state` and `src`, in their reports) or what the house saw (the TV); never the raw line: it can hold an address."""
import re, threading, time

ANSWER = r"(\d{1,12})\.(v\d{1,6}|last|page|busy|again|none|wifi|meet|asks)"
L, ASK = {}, {}   # (RAM) {phone: how its order goes}, {phone: when it asked for its settings last}
st = {"new": lambda: 0}   # the newest number the house holds (agent.py)
ONE = 177   # the first build of the one Farida; a phone under it is on an app of before, which takes no more updates (notes/devices/one-apk-built.md)
WAITS = "اتبعتت للموبايل، مستني رده…"


def came(why, f=False):
    """what came of a look, in the words of every row (f = the car: «هي»)"""
    v = re.fullmatch(r"v(\d{1,6})", str(why))
    if v: return f"✓ لقت النسخة {v[1]}، وبتنزّلها" if f else f"✓ لقى النسخة {v[1]}، وبينزّلها"
    both = {"last": ("✓ عليها آخر نسخة", "✓ عليه آخر نسخة"), "page": ("✓ لقت تحديث للشاشة وبتاخده", "✓ لقى تحديث للشاشة وبياخده"), "busy": ("✓ النسخة الجديدة بتنزل دلوقتي",) * 2, "again": ("✓ لسه مدوّرة من أقل من دقيقة", "✓ لسه مدوّر من أقل من دقيقة"),
            "wifi": ("التحديث بينزل على الواي فاي بس",) * 2, "meet": ("فيه اجتماع شغال، والتحديث بعده",) * 2,
            "asks": ("أندرويد بيسأل قبل كل نسخة: دوس على رقم الإصدار على الجهاز نفسه",) * 2}
    return both.get(why, ("ماعرفتش توصل لمكان التحديث، هتجرّب تاني لوحدها", "ماعرفش يوصل لمكان التحديث، هيجرّب تاني لوحده"))[0 if f else 1]


# ---- why it didn't go on
WHY = {"space": "التحديث ما كملش: مفيش مساحة كفاية على الجهاز", "net": "التحديث ما نزلش: الجهاز ما وصلش للنت أو للبيت", "file": "التحديث ما كملش: الملف ما وصلش كامل", "no": "أندرويد رفض يركّب النسخة الجديدة",
       "ask": "التحديث محتاج لمستك: افتح فريدة على الجهاز ووافق على سؤال أندرويد", "may": "التحديث محتاج لمستك: افتح فريدة على الجهاز واسمح لها تنزّل التحديثات",
       "hnet": "التحديث ما نزلش: البيت ما وصلش للنت", "gone": "التلفزيون ما ردش والنسخة بتتركّب"}
_SPACE, _NET = re.compile(r"insufficient|no space|enospc|not enough space", re.I), re.compile(r"resolve host|failed to connect|unreachable|timed? ?out|timeout|refused|no nas|name or service|name resolution|urlopen|no address", re.I)


def reason(state, src=""):
    """Updater.java's last word (and may she install: `src`) → a key of WHY, "" = nothing failed, or nobody knows"""
    s = str(state or "").strip(); ask = ".asks" in str(src or "")
    if re.match(r"0(\.|$)", str(src or "")): return "may"
    m = re.match(r"installer (-?\d+)", s)
    if m: return "space" if m[1] == "6" or _SPACE.search(s) else "ask" if ask and m[1] == "3" else "no"
    if re.match(r"(?:git|nas): ", s): return "space" if _SPACE.search(s) else "net" if _NET.search(s) else "file"
    return "ask" if re.match(r"asks: |waits: Android will ask", s) else ""


def failed(e):
    """the house's own try for the TV: an error while the file came, or the installer's words → a key of WHY"""
    if isinstance(e, Exception): s = f"{type(e).__name__} {e}"; return "space" if _SPACE.search(s) else "file" if isinstance(e, ValueError) else "hnet"
    return "space" if _SPACE.search(e) else "no" if re.search(r"INSTALL_|Failure|failed to install", e) else "gone"


def why(v, state, src=""):
    """the line of one row, "" = it has the newest, or nothing is known"""
    return WHY[k] if ONE <= int(v or 0) < int(st["new"]() or 0) and (k := reason(state, src)) else ""


# ---- a phone's order
def _dev():
    import farida_devices   # (here, never above: it reads this one while it loads)
    return farida_devices


def _lk(): return _dev()._places().farida_car._lock


def _put(i, n):
    """(farida_car._lock is held) his order on the phone's own row; 0 = it is over"""
    D = _dev(); v = D._d.get(i)
    if v is None or v.get("look", 0) == n: return
    if n: v["look"] = n
    else: v.pop("look", None)
    try: D._write()
    except OSError:
        if n: v.pop("look", None); raise ValueError("ما اتحفظتش في البيت، جرّب تاني")


def his(i, look=None, now=None):
    """his tap on the phone's row. look = the house asks GitHub first, so what the phone then finds is the newest"""
    D = _dev(); now = now or time.time()
    with _lk():
        D.well()
        if i not in D._d or i == D.TAB: raise ValueError("الجهاز ده مش موجود")
        o = L.get(i) or {}
        if D._d[i].get("look") and not o.get("ready", True): raise ValueError("بيتعمل دلوقتي")
        n = max(int(now), int(D._d[i].get("look") or 0) + 1, o.get("id", 0) + 1); _put(i, n); L[i] = o = {"id": n, "at": now, "ready": not look}
    def go():
        try: look()
        finally: o["ready"] = True
    if look: threading.Thread(target=go, daemon=True, name="phone-look").start()
    return "✓ اتبعتت للموبايل" if talks(i, now) else "✓ اتسجّلت، والموبايل هياخدها أول ما فريدة تتفتح عليه"


def talks(i, now): return now - ASK.get(i, 0) < 60


def conf(i, did="", now=None):
    """the phone asks for its settings: what it did (`did`), and his order if one waits → {"acts": […]} or {}"""
    D = _dev(); now = now or time.time(); ASK[i] = now; n = int((D._d.get(i) or {}).get("look") or 0); m = re.fullmatch(ANSWER, str(did or ""))
    if not n: return {}
    o = L.setdefault(i, {"id": n, "at": now, "ready": True})   # (the house started again since)
    if m and int(m[1]) == n:
        with _lk():
            if (D._d.get(i) or {}).get("look") == n: o.update(word=m[2], t=now); _put(i, 0)
        return {}
    if not o["ready"]: return {}
    o.setdefault("got", now)
    return {"acts": [{"id": n, "cmd": "update", "arg": ""}]}


def row(i, run=None, now=None):
    """what the phone's row has more: {acts, said?, why?}"""
    D = _dev(); now = now or time.time(); run = run or {}; v = int(run.get("v") or 0); o = L.get(i) or {}; n = (D._d.get(i) or {}).get("look"); y = why(v, run.get("upd"), run.get("src")); s = ""
    if n:
        if not o.get("got"): s = WAITS if talks(i, now) else "مستني الموبايل: هياخد الطلب أول ما فريدة تتفتح عليه"
        elif now - o["got"] < 90: s = WAITS
        elif now - o["got"] < 600: s = "الموبايل خد الطلب بس ماقالش حصل إيه: يمكن محتاج النسخة الجديدة من فريدة"
        else:
            with _lk():   # (taken long ago and never answered: over)
                if (D._d.get(i) or {}).get("look") == n: _put(i, 0)
    elif o.get("word") and now - o["t"] < 600:
        w = o["word"]; s = came(w)
        if w[0] == "v" and v >= int(w[1:]): s = f"✓ بقى عليه النسخة {v}"
        elif w == "last" and 0 < v < ONE: s = "✓ دي آخر نسخة من تطبيقه القديم. فريدة الجديدة بتنزل عليه بإيدك"
        elif y and (w == "none" or w[0] == "v" and run.get("upd_t", 0) > o["t"]): s = ""   # (the reason says it)
    return {"acts": ["update"], **({"said": s} if s else {}), **({"why": y} if y else {})}
