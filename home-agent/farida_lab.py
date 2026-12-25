"""Farida's voices lab (Dec 25, the voices' night; he: «عايز فريده توصل لدرجه مزهله فتحليل الاصوات»).

What the turns she heard were, in NUMBERS, so that the limits in farida_voice.py rest on his own house (its room, its tablet, its
family) and not on recordings of strangers: for each turn the house was asked about, when it was, how many seconds of speech, how
high the voice lies, how child-like it is, which known faces stood in front of her, what the voice said (alone and joined), whose
turn her eyes said it was and what the learning made of it, and the turn's own 384 numbers (the same kind the prints are made
of). Each time her name woke her, that call's numbers too (can she know who calls from her name alone?).

RAM only while the program runs: the last KEEP turns and NAMES calls, nothing older than HOURS. Written ONCE when the program
stops (well under 1 MB, mode 600: his rule for the NVMe) and read + REMOVED by the next one, so that it doesn't begin from
nothing and the numbers lie on the disk only while no program runs. Whoever he deletes loses every turn that names him;
«forget» empties it. Never a name, never a word, never a sound; report() says people as #1, #2 … and prints numbers only.
Plain Python: the house's program has no numpy."""
import json, os, threading, time
import farida_voice as V

KEEP, NAMES, HOURS = 500, 150, 36
MIN_S = 1.5      # turns worth comparing with each other (shorter ones shake too much)
CL = 0.45        # two turns of one voice are at least this alike (farida_voice.ONE)
CAP = 260        # the newest turns that are compared pair by pair (a 384-number dot takes ~20 µs here)
_lock = threading.Lock()
_L = {"turns": [], "names": [], "dirty": False}


def _old(l, now):
    while l and now - l[0]["t"] > HOURS * 3600: del l[0]


def heard(talk, turn, vec, sec, hz, res, near=(), strange=False, now=None):
    """one turn the house was asked about; res = what farida_voice.told() said of it (a longer piece of the same turn takes the shorter one's place, wherever that one is among the last ones: Dec 25, as told())"""
    now = time.time() if now is None else now
    first = lambda k: (list((res.get(k) or [[None, 0]])[0]) + [0])[:2]
    r = {"t": round(now, 1), "talk": str(talk)[:24], "turn": str(turn)[:24], "sec": round(float(sec), 2), "hz": int(hz or 0), "kid": res.get("kid", 0),
         "near": [str(i)[:40] for i in near][:6], "st": bool(strange), "n": res.get("n", 1), "l": first("l"), "j": first("j"), "o": first("o"),
         "g": res.get("g", 1), "jg": res.get("jg", 1), "z": res.get("z", 0), "eyes": "", "got": "", "v": list(vec)}
    with _lock:
        t = _L["turns"]
        i = next((i for i in range(len(t) - 1, max(-1, len(t) - 13), -1) if r["turn"] and t[i]["talk"] == r["talk"] and t[i]["turn"] == r["turn"]), -1)
        if i >= 0: t.pop(i)
        t.append(r); del t[:-KEEP]; _old(t, now); _L["dirty"] = True


def eyes(talk, turn, pid, got, others=0, lesson=False):
    """her eyes said whose turn that was, and what the learning made of it (farida_voice.mine())"""
    talk, turn = str(talk)[:24], str(turn)[:24]
    with _lock:
        for r in reversed(_L["turns"][-12:]):
            if turn and r["talk"] == talk and r["turn"] == turn:
                r.update(eyes=str(pid)[:40], got=str(got)[:12], w=int(others), les=int(bool(lesson))); _L["dirty"] = True; return True
    return False


def name(vec, sec, hz, now=None):
    """a call of her name that woke her"""
    now = time.time() if now is None else now
    with _lock:
        n = _L["names"]; n.append({"t": round(now, 1), "sec": round(float(sec), 2), "hz": int(hz or 0), "v": list(vec)}); del n[:-NAMES]; _old(n, now); _L["dirty"] = True


def only(ids):
    """people he deleted lose their turns here too: every turn in which one of them stood there, or that her eyes or the voice itself said was likely his, goes, numbers and all; where he was only a far
    guess, his id goes"""
    ids = set(ids); odd = lambda x: isinstance(x, list) and len(x) == 2 and isinstance(x[0], str) and x[0] not in ids
    def gone(r): return any(isinstance(i, str) and i and i not in ids for i in [r.get("eyes")] + list(r.get("near") or ())) or any(odd(r.get(k)) and (r[k][1] or 0) >= .5 for k in ("l", "j", "o"))
    with _lock:
        n = len(_L["turns"]); _L["turns"] = [r for r in _L["turns"] if not gone(r)]; n -= len(_L["turns"])
        for r in _L["turns"]:
            for k in ("l", "j", "o"):
                if odd(r.get(k)): r[k] = [None, 0]; n += 1
        if n: _L["dirty"] = True
    return n


def clear():
    with _lock: _L.update(turns=[], names=[], dirty=False)


def save(path, now=None):
    """once, when the program stops; False = nothing to keep"""
    now = time.time() if now is None else now
    with _lock:
        _old(_L["turns"], now); _old(_L["names"], now)
        if not _L["dirty"] or not (_L["turns"] or _L["names"]): return False
        o = {"ver": V.VERSION, "turns": [dict(r, v=V.pack(r["v"])) for r in _L["turns"]], "names": [dict(r, v=V.pack(r["v"])) for r in _L["names"]]}
    tmp = path + ".tmp"; fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as fh: json.dump(o, fh)
    os.chmod(tmp, 0o600); os.replace(tmp, path)
    with _lock: _L["dirty"] = False   # (only once it is really there)
    return True


def _back(r, turn):
    """one row of the file, as heard() / name() made it; anything odd in it is an error, and the row is left out"""
    o = {"t": float(r["t"]), "sec": float(r["sec"]), "hz": int(r.get("hz") or 0), "v": V.unpack(r["v"])}
    if not turn: return o
    pair = lambda x: [x[0] if isinstance(x[0], str) else None, float(x[1] or 0)] if isinstance(x, list) and len(x) == 2 else [None, 0]
    o.update(talk=str(r.get("talk") or "")[:24], turn=str(r.get("turn") or "")[:24], kid=float(r.get("kid") or 0), near=[i[:40] for i in (r.get("near") or []) if isinstance(i, str)][:6], st=bool(r.get("st")),
             n=int(r.get("n") or 1), l=pair(r.get("l")), j=pair(r.get("j")), o=pair(r.get("o")), g=float(r.get("g") or 0), jg=float(r.get("jg") or 0), z=float(r.get("z") or 0),
             eyes=str(r.get("eyes") or "")[:40], got=str(r.get("got") or "")[:12], w=int(r.get("w") or 0), les=int(bool(r.get("les"))))
    return o


def load(path, now=None):
    """what the last program left (another model's numbers, an odd file or rows too old: nothing) → how many rows; they are written again when this program stops"""
    now = time.time() if now is None else now; t, n = [], []
    try:
        with open(path, encoding="utf-8") as fh: o = json.load(fh)
        if not isinstance(o, dict) or o.get("ver") != V.VERSION: return 0
        for src, dst, turn in ((o.get("turns"), t, True), (o.get("names"), n, False)):
            for r in (src if isinstance(src, list) else [])[-(KEEP if turn else NAMES):]:
                try: dst.append(_back(r, turn))
                except Exception: pass
        t.sort(key=lambda r: r["t"]); n.sort(key=lambda r: r["t"]); _old(t, now); _old(n, now)
    except (OSError, ValueError, TypeError, KeyError, AttributeError, RecursionError): return 0
    with _lock:
        _L.update(turns=(t + _L["turns"])[-KEEP:], names=(n + _L["names"])[-NAMES:])
        if t or n: _L["dirty"] = True
    return len(t) + len(n)


def _pct(l, q):
    if not l: return None
    s = sorted(l); return s[min(len(s) - 1, int(q * len(s)))]


def _r(x, n=2): return None if x is None else round(x, n)


def _avg(l): return sum(l) / len(l) if l else None


def _weak(r):
    """whose turn it likely was: her eyes said so (unless the learning then said «a voice that can't be his», «another one's from beside» or «one of two»), or one known face stood there alone"""
    if r["eyes"]: return "" if r.get("got") in ("unfit", "other", "both") else r["eyes"]
    return r["near"][0] if len(r["near"]) == 1 and not r["st"] else ""


def _groups(rows):
    """turns that sound alike, with no label at all: each goes to the nearest group's middle (CL at least), else it begins one; then once more, with the middles as they came out"""
    cs = []
    for again in (0, 1):
        cs = [{"m": c["m"], "s": [0.0] * V.N, "rows": []} for c in cs if c["rows"]]
        for r in rows:
            b, d = None, CL
            for c in cs:
                x = V.dot(c["m"], r["v"])
                if x >= d: b, d = c, x
            if b is None: b = {"m": r["v"], "s": [0.0] * V.N, "rows": []}; cs.append(b)
            w = r["sec"] or .1; b["s"] = [x + w * y for x, y in zip(b["s"], r["v"])]; b["rows"].append(r)
            if not again: b["m"] = V.unit(b["s"])
        for c in cs:
            if c["rows"]: c["m"] = V.unit(c["s"])
    return sorted((c for c in cs if c["rows"]), key=lambda c: -len(c["rows"]))


def report(voices=None, now=None):
    """numbers only: nobody's id, name or word (people are #1, #2 … by how many turns were likely theirs)"""
    now = time.time() if now is None else now
    with _lock: _old(_L["turns"], now); _old(_L["names"], now); T = [dict(r) for r in _L["turns"]]; N = [dict(r) for r in _L["names"]]
    out = {"turns": len(T), "names": len(N)}
    lock = voices.lock if voices else threading.RLock()
    with lock: known = list(voices.known()) if voices else []
    if T:
        secs = [r["sec"] for r in T]; share = lambda f: round(sum(1 for x in secs if f(x)) / len(secs), 2)
        verdict = lambda c: "sure" if c[0] is not None and c[1] >= .9 else "maybe" if c[0] is not None and c[1] >= .5 else "none"
        count = lambda f: {k: sum(1 for r in T if f(r) == k) for k in sorted({f(r) for r in T}, key=str)}
        out.update(hours=round((T[-1]["t"] - T[0]["t"]) / 3600, 1), ago_min=round((now - T[-1]["t"]) / 60), talks=len({r["talk"] for r in T}),
                   sec={"lo": _pct(secs, .1), "mid": _pct(secs, .5), "hi": _pct(secs, .9), "lt1.2": share(lambda x: x < 1.2), "lt2": share(lambda x: x < 2), "ge3": share(lambda x: x >= 3)},
                   near=count(lambda r: str(min(len(r["near"]), 3))), strange=sum(1 for r in T if r["st"]), alone=count(lambda r: verdict(r["l"])), joined=count(lambda r: verdict(r["j"])),
                   voice=count(lambda r: verdict(r["o"])), eyes=sum(1 for r in T if r["eyes"]), got=count(lambda r: r["got"] or "-"))
    ids = sorted({_weak(r) for r in T if _weak(r)} | set(known), key=lambda i: (-sum(1 for r in T if _weak(r) == i), i))
    num = {i: "#%d" % (k + 1) for k, i in enumerate(ids)}
    with lock: prints = {i: list(voices.print(i)) for i in known if voices.size(i)}; sizes = {i: voices.size(i) for i in known}
    ppl = []
    for i in ids:
        rows = [r for r in T if _weak(r) == i]; long = [r for r in rows if r["sec"] >= MIN_S]
        own = [V.dot(r["v"], prints[i]) for r in long] if i in prints else []
        rest = [max(V.dot(r["v"], p) for k, p in prints.items() if k != i) for r in long] if len(prints) > (i in prints) else []
        ppl.append({"#": num[i], "print": sizes.get(i, 0), "turns": len(rows), "eyes": sum(1 for r in rows if r["eyes"] == i), "long": len(long), "sec": _pct([r["sec"] for r in rows], .5),
                    "hz": _pct([r["hz"] for r in rows if r["hz"]], .5), "kid": _r(_pct([r["kid"] for r in long], .5)), "own": [len(own), _r(_pct(own, .5)), _r(_pct(own, .1))], "other": [len(rest), _r(_pct(rest, .5)), _r(_pct(rest, .9))]})
    out["people"] = ppl
    L = [r for r in T if _weak(r) and r["sec"] >= MIN_S][-CAP:]; same, other = [], []
    for a in range(len(L)):
        for b in range(a + 1, len(L)): (same if _weak(L[a]) == _weak(L[b]) else other).append(V.dot(L[a]["v"], L[b]["v"]))
    out["like"] = {"same": [len(same), _r(_avg(same)), _r(_pct(same, .1))], "other": [len(other), _r(_avg(other)), _r(_pct(other, .9))]}
    out["prints"] = [[num[a], num[b], _r(V.dot(prints[a], prints[b]))] for k, a in enumerate(known) for b in known[k + 1:] if a in prints and b in prints]
    A = [r for r in T if r["sec"] >= MIN_S][-CAP:]; cs = _groups(A)[:8]; out["groups"] = []
    for c in cs:
        rows = c["rows"]; who = {}
        for r in rows: k = num.get(_weak(r), "?"); who[k] = who.get(k, 0) + 1
        best = max(((num[i], V.dot(c["m"], p)) for i, p in prints.items()), key=lambda x: x[1], default=None)
        out["groups"].append({"n": len(rows), "sec": _pct([r["sec"] for r in rows], .5), "hz": _pct([r["hz"] for r in rows if r["hz"]], .5), "kid": _r(_pct([r["kid"] for r in rows], .5)),
                              "in": _r(_pct([V.dot(c["m"], r["v"]) for r in rows], .5)), "who": who, "print": [best[0], _r(best[1])] if best else None})
    out["between"] = [[a + 1, b + 1, _r(V.dot(cs[a]["m"], cs[b]["m"]))] for a in range(min(len(cs), 5)) for b in range(a + 1, min(len(cs), 5))]
    if N:
        nxt, far, best = [], [], []
        for n in N:
            f = next((r for r in T if 0 <= r["t"] - n["t"] <= 25 and r["sec"] >= 1.0), None)
            if f: nxt.append(V.dot(n["v"], f["v"]))
            far += [V.dot(n["v"], r["v"]) for r in [r for r in T if abs(r["t"] - n["t"]) > 600 and r["sec"] >= MIN_S][-6:]]
            if prints: best.append(max(V.dot(n["v"], p) for p in prints.values()))
        out["calls"] = {"n": len(N), "sec": _pct([n["sec"] for n in N], .5), "hz": _pct([n["hz"] for n in N if n["hz"]], .5), "next": [len(nxt), _r(_avg(nxt)), _r(_pct(nxt, .1))],
                        "far": [len(far), _r(_avg(far)), _r(_pct(far, .9))], "print": [len(best), _r(_pct(best, .5)), _r(_pct(best, .9))]}
    return out
