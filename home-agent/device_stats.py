"""The numbers of every device one of his apps runs on (Jan 2, 2027, he said «خلي كل ال apps ترجع statistics بخصوص الجهاز اللي شغاله عليه عشان تستعمل فتطوير ال apps كلها و تتاكد انه مش عامل
مشاكل عالجهاز اللي هيا عليه»; the contract: notes/devices/stats.md). One door for every kind: `take(device, kind, obj)`.
· Numbers only. A field is a known one, its value a number or «?» (not read); the few words there are come from fixed lists. Anything else is dropped here, whatever an app sends: no name, no place, no address.
· The last day is in RAM (the ring's tmpfs). A restart makes the container again and empties it (Jan 2: the morning's lines were lost): on the way out they go to one small packed file in /data, read and removed on the way in. 14 days on the HDDs, written once a night, a file a day. What each build was like on each device (counts and sums): one small file in /data, once a night.
· `house farida stats` = a line per device with its verdict; `house farida stats <device> [n]` = its last lines."""
import atexit, collections, gzip, json, os, re, statistics, threading, time

NUM = {"t", "v", "sdk", "cores", "front", "scr", "up_s", "ram_free_mb", "ram_mb", "low", "load", "heat", "disk_free_mb", "bat", "chg", "bat_c", "her_mb", "cpu_ms", "render_mb", "render_cpu_ms",
       "mic", "cam", "gps", "anim", "overlay", "a11y", "a11y_ev", "wake", "frames", "late", "ui_ms", "ts", "rx_kb", "tx_kb", "call"}
WORD = {"home": ("wifi", "ts", "other", "none")}
KINDS = ("phone", "tablet", "car", "tv", "admin", "board")
BUSY = re.compile(r"[A-Za-z][A-Za-z_.:\-0-9]{0,19}:\d{1,9}")   # her busiest threads, «name:ms» four at most: a thread's name only (an address in it: dropped)
WHY = ("crash", "anr", "lowmem", "hand", "self", "killed", "update", "other")
DAY, KEEP, MOST, DAYS, A_DAY, LONG = 86400, 1500, 300, 14, 3000, 4096   # (1500 lines: a day of the car's, one a minute)
L, AT, VERS = {}, {}, {}   # {device: its lines}, {device: when it last sent}, {device: {build: {...}}}
_h = {"stop": "/data/devstats_stop", "dir": lambda: "/tmp", "file": "/data/device_stats.json", "carry": "/data/devstats_carry.gz", "ssh": None, "diag": None, "name": lambda d: d}
_lock = threading.RLock(); _cnt = {}   # {device: [the day, how many lines it sent in it]}
_st = {"read": False, "night": "", "said": {}}

def setup(**k): _h.update(k)
def _stopped():
    """the devices / kinds told to send no numbers (`house farida stats stop|go <device|kind|all>`)"""
    try:
        with open(_h["stop"]) as f: return set(f.read().split())
    except OSError: return set()
def _ram(): return os.path.join(_h["dir"](), "devstats.jsonl")
def _n(x): return x if isinstance(x, (int, float)) and not isinstance(x, bool) and abs(x) < 1e13 and x == x else None

def clean(x, kind, now):
    """one line as it is kept, None when it isn't one"""
    if not isinstance(x, dict): return None
    o = {}
    for k in NUM:
        if k not in x: continue
        n = _n(x[k]); o[k] = "?" if n is None else round(n, 2)
    t = o.get("t")
    if t in (None, "?"): return None
    o["t"] = int(t)
    if not now - 3 * DAY < o["t"] < now + 3600: return None   # (a clock that isn't set)
    for k, w in WORD.items():
        if k in x: o[k] = x[k] if x[k] in w else "?"
    if isinstance(x.get("busy"), str):
        b = [w for w in x["busy"][:120].split(" ") if BUSY.fullmatch(w) and not re.search(r"\d\.\d", w)][:4]
        if b: o["busy"] = " ".join(b)
    for k, most in (("ends", 12), ("opens", 20)):   # how it ended: {t, why}; the TV's screens the house asked for: {t, ok, ms}
        l = []
        for e in (x.get(k) if isinstance(x.get(k), list) else [])[:most]:
            if not isinstance(e, dict): continue
            t = _n(e.get("t")); y = {"t": int(t) if t is not None else o["t"]}
            if k == "ends": y["why"] = e.get("why") if e.get("why") in WHY else "other"
            else: y["ok"] = 1 if e.get("ok") in (1, True) else 0; y["ms"] = "?" if _n(e.get("ms")) is None else int(e["ms"])
            l.append(y)
        if l: o[k] = l
    o["kind"] = kind; return o

def take(dev, kind, obj, now=None):
    """the door: whatever comes, the agent goes on"""
    try: return _take(dev, kind, obj, now)
    except Exception as e:
        if _h["diag"]: _h["diag"](f"device numbers: {dev}: a batch that could not be read ({type(e).__name__})")
        return 400, {"error": "not read"}

def _take(dev, kind, obj, now=None):
    """{"lines": [line, …]} of a device the door knows → (code, body). 200 = kept: the app may drop them"""
    now = now or time.time(); ls = obj.get("lines") if isinstance(obj, dict) else None
    if not isinstance(ls, list): return 400, {"error": "lines"}
    if len(ls) > MOST: return 413, {"error": f"at most {MOST} lines"}
    if _stopped() & {dev, kind, "all"}: return 200, {"ok": True, "n": 0, "stop": True}   # (the app drops what it has and asks again with an empty batch once an hour)
    day = int(now // DAY); c = _cnt.setdefault(dev, [day, 0])
    if c[0] != day: c[:] = [day, 0]
    if c[1] + len(ls) > A_DAY: return 429, {"error": f"at most {A_DAY} lines a day"}
    c[1] += len(ls); ls = [x for x in ls if isinstance(x, dict) and len(json.dumps(x)) <= LONG]
    _load(now); new = [y for y in (clean(x, kind if kind in KINDS else "phone", now) for x in ls) if y]
    with _lock:
        q = L.setdefault(dev, collections.deque(maxlen=KEEP)); had = {x["t"] for x in q}; new = [x for x in new if x["t"] not in had and not had.add(x["t"])]   # (the same batch again, its answer lost on the way: once)
        q.extend(new)
        if new and q[0]["t"] > min(x["t"] for x in new) or len(new) > 1: L[dev] = collections.deque(sorted(q, key=lambda x: x["t"]), maxlen=KEEP)
        AT[dev] = now
        try:
            with open(_ram(), "a", encoding="utf-8") as f: f.write("".join(json.dumps({"d": dev, **x}) + "\n" for x in new))
        except OSError: pass
    bad = [e["why"] for x in new for e in x.get("ends", []) if e["why"] in ("crash", "anr")]
    if bad and _h["diag"]: _h["diag"](f"device numbers: {dev}: it ended by itself {len(bad)} times ({', '.join(sorted(set(bad)))}), build {new[-1].get('v', '?')}")
    return 200, {"ok": True, "n": len(new), "stop": False}

def _all(now): return "".join(json.dumps({"d": d, **x}) + "\n" for d, q in L.items() for x in q if x["t"] > now - 2 * DAY)

def carry(now=None):
    """on the way out: the RAM's lines to one small file (a write at a restart, never in between)"""
    with _lock:
        b = _all(now or time.time()) if _st["read"] else ""
        if not b: return
        try:
            with open(os.open(_h["carry"] + ".tmp", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "wb") as f: f.write(gzip.compress(b.encode(), 6))
            os.replace(_h["carry"] + ".tmp", _h["carry"])
        except OSError: pass

def _load(now=None):
    with _lock:
        if _st["read"]: return
        _st["read"] = True; now = now or time.time()
        got, carried = {}, 0
        for how, fp in ((gzip.open, _h["carry"]), (open, _ram())):
            try:
                with how(fp, "rt", encoding="utf-8") as f:
                    for l in f:
                        try: x = json.loads(l); d = x.pop("d"); t = x["t"]
                        except (ValueError, KeyError, AttributeError, TypeError): continue
                        if t > now - 2 * DAY: got.setdefault(d, {})[t] = x; carried += how is gzip.open
            except (OSError, EOFError, ValueError): pass
        for d, q in got.items(): L[d] = collections.deque((q[t] for t in sorted(q)), maxlen=KEEP); AT[d] = max(AT.get(d, 0), *q)
        if carried:
            try:
                with open(_ram(), "w", encoding="utf-8") as f: f.write(_all(now))
                os.remove(_h["carry"])
            except OSError: pass
        try:
            with open(_h["file"], encoding="utf-8") as f: d = json.load(f)
            if isinstance(d, dict): VERS.update({k: v for k, v in d.items() if isinstance(v, dict)})
        except (OSError, ValueError): pass

# ---- what the lines say
def _steps(l):
    """between two lines next to each other of the same run: (the later line, seconds, her processor % of the whole device, kB, battery points lost)"""
    for a, b in zip(l, l[1:]):
        s = b["t"] - a["t"]
        if not 0 < s <= 1900 or a.get("v") != b.get("v"): continue
        g = lambda k: b[k] - a[k] if _n(a.get(k)) is not None and _n(b.get(k)) is not None and b[k] >= a[k] else None
        cpu, r = g("cpu_ms"), g("render_cpu_ms"); cores = _n(b.get("cores"))
        rx, tx = g("rx_kb"), g("tx_kb"); bat = a["bat"] - b["bat"] if a.get("chg") == 0 and b.get("chg") == 0 and _n(a.get("bat")) is not None and _n(b.get("bat")) is not None else None
        yield b, s, (cpu + (r or 0)) / 10 / s / cores if cpu is not None and cores else None, None if rx is None or tx is None else rx + tx, bat

def _mean(v, d=1): v = [x for x in v if x is not None]; return round(statistics.fmean(v), d) if v else None

def _main(l):
    """his phone's build 184 wrote from two of its processes: the small one's lines (home «ts», no gps) go while the app's own are there at home"""
    at = [x["t"] for x in l if x.get("kind") == "admin" and x.get("home") == "wifi" and x.get("gps") == 1]
    return [x for x in l if not (x.get("kind") == "admin" and x.get("home") == "ts" and x.get("gps") == 0 and any(abs(x["t"] - t) < 400 for t in at))] if at else l

def sums(l):
    """a stretch of lines → its numbers (None = not read)"""
    l = _main(l)
    st = list(_steps(l)); col = lambda k, f=lambda x: True: [_n(x.get(k)) for x in l if f(x)]; back = lambda x: x.get("front") == 0
    share = lambda k, f=lambda x: True: _mean([None if y is None else 100.0 * (y > 0) for y in col(k, f)], 0)
    drop = [(s, b) for _, s, _, _, b in st if b is not None]; hrs = sum(s for s, _ in drop) / 3600; ends = collections.Counter(e["why"] for x in l for e in x.get("ends", [])); op = [o for x in l for o in x.get("opens", [])]
    fr = [(x["late"], x["frames"]) for x in l if _n(x.get("late")) is not None and _n(x.get("frames"))]; kb = [k for *_, k, _ in st if k is not None]
    return {"n": len(l), "cpu": _mean([c for _, _, c, _, _ in st]), "cpu_back": _mean([c for b, _, c, _, _ in st if back(b)]), "her_mb": _mean([None if _n(x.get("her_mb")) is None else x["her_mb"] + (_n(x.get("render_mb")) or 0) for x in l], 0),
            "ram_free_mb": _mean(col("ram_free_mb"), 0), "low": share("low"), "heat": max([y for y in col("heat") if y is not None], default=None), "anim_back": share("anim", back), "a11y_back": share("a11y", back), "mic": share("mic"),
            "late": round(100 * sum(a for a, _ in fr) / sum(b for _, b in fr), 1) if fr else None, "bat_h": round(sum(b for _, b in drop) / hrs, 2) if hrs >= 2 else None, "mb_day": round(sum(kb) / 1024, 1) if kb else None,
            "ends": dict(ends), "opens": f"{sum(o['ok'] for o in op)}/{len(op)}" if op else ""}

def verdict(s, old=None):
    """→ [] all is well, else why it is to be looked at. Its limits are a beginning (the contract: set again after a week of real numbers)"""
    w = []; over = lambda k, m: s.get(k) is not None and s[k] >= m
    for k, name in (("crash", "crash"), ("anr", "ANR")):
        if s["ends"].get(k): w.append(f"{name} x{s['ends'][k]}")
    if over("cpu_back", 10): w.append(f"her processor {s['cpu_back']}% while behind")
    if over("low", 10): w.append(f"the device short of memory {s['low']:.0f}% of the time")
    if over("heat", 3): w.append(f"heat {s['heat']}")
    if over("anim_back", 1): w.append("she draws while behind")
    if over("a11y_back", 50): w.append("accessibility on while behind")
    if s.get("opens") and s["opens"].split("/")[0] != s["opens"].split("/")[1]: w.append(f"screens opened {s['opens']}")
    if old and old.get("bat_h") is not None and over("bat_h", max(1.0, old["bat_h"] * 1.3)): w.append(f"battery {s['bat_h']}%/h, it was {old['bat_h']}")
    return w

def _old(dev, v):
    """the build before this one on the same device, as it was there"""
    d = VERS.get(dev, {}); k = [int(x) for x in d if x.isdigit() and int(x) < (_n(v) or 0)]; return d[str(max(k))] if k else None

def row(dev, now=None):
    now = now or time.time(); l = [x for x in list(L.get(dev, [])) if x["t"] > now - DAY]
    if not l: return f"{dev}: nothing in 24 h" + (f" (it last sent {int((now - AT[dev]) / 3600)} h ago)" if AT.get(dev) else "")
    z = l[-1]; cur = [x for x in l if x.get("v") == z.get("v")]; s = sums(cur); w = verdict(s, _old(dev, z.get("v"))); q = lambda k, u="": "?" if s.get(k) is None else f"{s[k]:g}{u}"
    return (f"{dev} ({z['kind']} v{z.get('v', '?')}, android {z.get('sdk', '?')}, the last line {int((now - z['t']) / 60)} min ago, {len(cur)} lines): " + ("OK" if not w else "LOOK: " + "; ".join(w)) +
            f" · her {q('her_mb', ' MB')}, cpu {q('cpu', '%')} (behind {q('cpu_back', '%')}), free RAM {q('ram_free_mb', ' MB')}, low {q('low', '%')}, heat {q('heat')}, late frames {q('late', '%')}, battery {q('bat_h', '%/h')}, net {q('mb_day', ' MB')}, ends {s['ends'] or '-'}" + (f", screens {s['opens']}" if s["opens"] else ""))

def cmd(a=""):
    """`house farida stats [device [n]]`: only looking"""
    _load(); a = a.split()
    if len(a) == 2 and a[0] in ("stop", "go"):
        s = _stopped(); s.add(a[1]) if a[0] == "stop" else s.discard(a[1])
        if a == ["go", "all"]: s = set()
        with open(_h["stop"], "w") as f: f.write(" ".join(sorted(s)))
        return "no numbers from: " + (" ".join(sorted(s)) or "nobody is stopped")
    with _lock:
        if not a: return "\n".join(row(d) for d in sorted(L)) or "no device has sent its numbers yet"
        if a[0] not in L: return "no such device: " + (", ".join(sorted(L)) or "none yet")
        k = max(1, min(200, int(a[1]))) if len(a) > 1 and a[1].isdigit() else 24
        return row(a[0]) + "\n" + "\n".join(json.dumps({**x, "t": time.strftime("%d %H:%M", time.localtime(x["t"]))}) for x in list(L[a[0]])[-k:])

# ---- once a night
def night(now=None):
    """yesterday's lines to the HDDs, what each build was like to /data, the RAM's file cut to two days → how many lines"""
    now = now or time.time(); _load(now); day = time.strftime("%Y-%m-%d", time.localtime(now))
    with _lock:
        new = [{"d": d, **x} for d, q in L.items() for x in q if now - DAY <= x["t"] < now]
        for d, q in L.items():
            for v in {x.get("v") for x in q if _n(x.get("v")) is not None}:
                s = sums([x for x in q if x.get("v") == v and x["t"] > now - DAY])
                if s["n"] < 12: continue   # (an hour of it at least)
                VERS.setdefault(d, {})[str(int(v))] = {k: s[k] for k in ("n", "cpu", "cpu_back", "her_mb", "low", "late", "bat_h", "ends")}
            if d in VERS: VERS[d] = {k: VERS[d][k] for k in sorted(VERS[d], key=int)[-6:]}
        body = json.dumps(VERS); keep = _all(now)
        try:
            with open(_ram() + ".new", "w", encoding="utf-8") as f: f.write(keep)
            os.replace(_ram() + ".new", _ram())
        except OSError: pass
    if new:
        try:
            fd = os.open(_h["file"] + ".tmp", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
            with os.fdopen(fd, "w", encoding="utf-8") as f: f.write(body)
            os.replace(_h["file"] + ".tmp", _h["file"])
        except OSError: pass
        if _h["ssh"]:
            rc, _ = _h["ssh"](day, "".join(json.dumps(x) + "\n" for x in new).encode(), DAYS)
            if _h["diag"]: _h["diag"](f"device numbers: {len(new)} lines of {len(L)} devices " + ("kept on the HDDs" if rc == 0 else f"NOT kept on the HDDs (rc {rc})"))
    return len(new)

def loop():
    """at 2:50 at night, when the album's work has the HDDs awake already"""
    atexit.register(carry); _load()
    while True:
        time.sleep(300); n = time.localtime(); d = time.strftime("%Y-%m-%d", n)
        if (n.tm_hour, n.tm_min) >= (2, 50) and n.tm_hour < 6 and _st["night"] != d:
            _st["night"] = d
            try: night()
            except Exception as e: _h["diag"] and _h["diag"]("device numbers: the night's work failed: " + type(e).__name__)
