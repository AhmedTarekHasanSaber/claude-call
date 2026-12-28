"""farida_tickets.py (build 150, Dec 28; he said «أي حاجة أقول لها نفّذيها بعد كده تاخد serial … أنا أبلّغها هي وهي تبعت على طول … يبقى في زي جدول … إيه اللي حصل وإيه اللي ما حصلش وإيه اللي خلص وما خلصش»):
everything he tells her is wrong in her, or wants new in her, gets a number of its own and stays in a list until it is done.

  POST /farida/report (farida_review.py) → add(): a number, given only once it is on the disk
  GET /farida/tickets.json · devices op farida_tickets (his phone, the home Wi-Fi / Tailscale) → view()
  back(n) = «لسه ما اتصلحتش»; `house farida tickets …` = whoever repairs her: set(n, doing | done | no, build, how)

A fault of the same kind said again goes to the number it has (times + 1); a finished one that is said again opens again. Nothing here runs anything: a list of words, for people to read.
/data/farida_tickets.json, mode 600, his words stay in the house (never ntfy, never a log: counts and numbers only)."""
import json, re, threading, time

PATH, MOST = "/data/farida_tickets.json", 600
STATES = {"new": "وصل", "doing": "بيتصلّح", "done": "خلص", "no": "مش هيتعمل"}
SAME = {"photo": "بتصوّر من غير ما حد يطلب", "butt": "بتتكلم أو تدخل في كلام مش ليها", "deaf": "بتتنادى ومابتردش", "again": "بتكرر نفس الكلام", "cut": "صوتها بيقطع", "late": "ردّها بطيء", "odd": "صوتها غريب", "say": "بتنطق غلط"}   # a fault with a name of its own: one number for each
OWN = ("fix", "new", "ask")   # his words are the whole of it: each its own number
_s = {"lock": threading.RLock(), "d": None}


def _load():
    if _s["d"] is None:
        try:
            with open(PATH, encoding="utf-8") as f: d = json.load(f)
        except FileNotFoundError: d = {}
        except (OSError, ValueError):   # (a file that can't be read is never written over: his numbers are in it)
            raise OSError("the list can't be read")
        _s["d"] = {"next": max([int(d.get("next") or 1)] + [x["n"] + 1 for x in d.get("l") or []]), "l": list(d.get("l") or [])}
    return _s["d"]


def _put(d, write): write(PATH, d); _s["d"] = d
def _copy(): return json.loads(json.dumps(_load()))
def _txt(x, n): return " ".join(re.sub(r"[\x00-\x1f<>]", " ", str(x or "")).split())[:n]
def _flat(t): return re.sub(r"[^\u0621-\u064Aa-z0-9]+", " ", str(t or "").lower()).strip()
def _near(a, b): a, b = set(_flat(a).split()), set(_flat(b).split()); return bool(a and b) and len(a & b) >= .5 * min(len(a), len(b))
def _find(d, n): return next((x for x in d["l"] if x["n"] == n), None)


def add(k, said, rid, write, now=None, at=None, text="", by="", late=False):
    """→ {"n", "st", "new", "times", "back"}; raises OSError when it isn't kept (no number is ever said then)"""
    now = now or time.time(); said, text = _txt(said, 400), _txt(text, 240); at = int(at or now)
    with _s["lock"]:
        d = _copy(); l = d["l"]; out = lambda x, **k: dict({"n": x["n"], "st": x["st"], "times": x.get("times", 1), "new": False, "back": False}, **k)
        x = next((x for x in l if rid and rid in x.get("ids", ())), None)
        if x: return out(x)
        back = False
        if k in SAME:
            x = next((x for x in reversed(l) if x["k"] == k), None)
            if x and x["st"] == "no": x = None
            if x and x["st"] == "done":
                if at <= x.get("upd", 0): return out(x)   # (said before it was repaired, read late)
                back = True
        else:
            me = _flat(text or said); me = me if len(me.split()) >= 4 and (text or k != "ask") else ""   # («ده بلاغ» alone says nothing of what it is about)
            x = next((x for x in reversed(l) if x["k"] in OWN and (abs(at - x["last"]) < (90 if text else 20) and bool(text) != bool(x.get("text")) and (x["k"] == "ask" and text or _near(said, x["said"])) or (me and me == _flat(x.get("text") or x["said"]) and x["st"] != "no"))), None)   # the two roads of one sentence (its words, her tool); the very same words again
            if x and x["st"] == "done": back = at > x.get("upd", 0)
        if x:
            two = k in OWN and abs(at - x["last"]) < 90   # one sentence that came twice isn't said twice
            if text and not x.get("text"): x["text"] = text; x["k"] = k if k in OWN else x["k"]
            if not two: x["times"] = x.get("times", 1) + 1
            if back: x.update(st="new", back=x.get("back", 0) + 1, upd=int(now))
            x["last"] = max(at, x["last"]); x["ids"] = (x.get("ids", []) + ([rid] if rid else []))[-20:]; _put(d, write); return out(x, back=back)
        x = {"n": d["next"], "k": k, "at": at, "last": at, "said": said, "st": "new", "times": 1, "upd": int(now), "ids": [rid] if rid else [], **({"text": text} if text else {}), **({"by": "other"} if by == "other" else {}), **({"late": 1} if late else {})}
        d["next"] += 1; l.append(x)
        while len(l) > MOST:
            old = next((y for y in l if y["st"] in ("done", "no")), None)
            if not old: break
            l.remove(old)
        _put(d, write); return out(x, new=True)


def put(n, write, st=None, v=None, how=None, text=None, now=None):
    """→ the ticket, or None when there is no such number"""
    if st is not None and st not in STATES: raise ValueError("new | doing | done | no")
    with _s["lock"]:
        d = _copy(); x = _find(d, n)
        if not x: return None
        if st: x["st"] = st
        if v is not None: x["v"] = int(v)
        elif st and st != "done": x.pop("v", None)
        if how is not None: x["how"] = _txt(how, 240)
        if text is not None: x["text"] = _txt(text, 240)
        x["upd"] = int(now or time.time()); _put(d, write); return dict(x)


def back(n, write, now=None):
    """«البلاغ رقم 3 لسه ما اتصلحش» → the ticket, or None"""
    with _s["lock"]:
        d = _copy(); x = _find(d, n)
        if not x: return None
        if x["st"] in ("done", "no"): x["back"] = x.get("back", 0) + 1; x["st"] = "new"; x["upd"] = int(now or time.time()); x.pop("v", None); _put(d, write)
        return dict(x)


def title(x): return x.get("text") or SAME.get(x["k"]) or x["said"]
def counts():
    with _s["lock"]: l = _load()["l"]; return {k: sum(1 for x in l if x["st"] == k) for k in STATES}
def view(most=80):
    """the table: what is open first (the newest first), then what is over"""
    with _s["lock"]: l = _copy()["l"]
    l.sort(key=lambda x: (x["st"] in ("done", "no"), -(x["upd"] if x["st"] in ("done", "no") else x["n"])))
    return {"at": int(time.time()), "n": counts(), "words": STATES, "l": [{"n": x["n"], "k": "new" if x["k"] == "new" else "fix", "t": title(x), "st": x["st"], "at": x["at"], "upd": x["upd"], "times": x.get("times", 1),
            **{k: x[k] for k in ("v", "how", "back", "by") if x.get(k)}, **({"said": x["said"]} if x["said"] and x["said"] != title(x) else {})} for x in l[:most]]}


def cmd(what, mask, write, done=None):
    """house farida tickets · tickets all · tickets set <n> new|doing|done|no [v<build>] [how] · tickets name <n> <words> · tickets add fix|new <words>"""
    a = str(what or "").split()
    if a[:1] == ["set"] and len(a) >= 3 and a[1].isdigit() and a[2] in STATES:
        rest = a[3:]; v = int(rest.pop(0)[1:]) if rest and re.fullmatch(r"v\d{1,4}", rest[0]) else None
        x = put(int(a[1]), write, a[2], v, " ".join(rest) if rest else None)
        if x and done: done(x)
        return mask(f"#{x['n']} {x['st']}{' v%d' % x['v'] if x.get('v') else ''}: {title(x)}") if x else "no such number"
    if a[:1] == ["name"] and len(a) >= 3 and a[1].isdigit(): x = put(int(a[1]), write, text=" ".join(a[2:])); return mask(f"#{x['n']}: {title(x)}") if x else "no such number"
    if a[:1] == ["add"] and len(a) >= 3 and a[1] in ("fix", "new"): r = add(a[1], "", "", write, text=" ".join(a[2:])); return f"#{r['n']}{'' if r['new'] else ' (it was there)'}"
    if a and a != ["all"]: return cmd.__doc__
    v = view(); day = lambda t: time.strftime("%d/%m %H:%M", time.localtime(t))
    return mask("\n".join([json.dumps(v["n"])] + [f"#{x['n']} [{x['st']}{' v%d' % x['v'] if x.get('v') else ''}] {x['k']} {day(x['at'])}{' x%d' % x['times'] if x['times'] > 1 else ''}{' BACK' if x.get('back') else ''}{' (somebody else)' if x.get('by') else ''}: {x['t']}"
                      + (f"\n     his words: {x['said']}" if x.get("said") else "") + (f"\n     how: {x['how']}" if x.get("how") else "") for x in v["l"] if a or x["st"] in ("new", "doing")]))
