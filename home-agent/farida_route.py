"""The real way between the home and a place, on the streets of the house's own map (he said Dec 29: «متعملش خط مستقيم بين 2 locations عالخريطة، لكن ارسم path حقيقي بالوقت الحقيقي»).
· The streets, their kinds and their directions are already in farida_map's tiles (OpenStreetMap): they are joined here into a net and the quickest way is found in it. Nobody outside is asked, so nobody outside learns where.
· The work is a process of its own (nice 15; this file with the two points on its stdin): the agent is never held and the net's memory goes with it. The answer stays in RAM; no point is in a log or on the disk.
· The minutes: each street at the speed of its kind, times the hour's crowd, times what his own trips really took (`trip`: one number for the crowded hours and one for the rest, /data/farida_trips.json, 600)."""
import heapq, json, math, os, subprocess, sys, threading, time

import farida_map as M

U = 4096   # the map's own units in a tile
SPEED = {"motorway": 80, "trunk": 62, "primary": 42, "secondary": 35, "tertiary": 28, "residential": 17, "unclassified": 20, "living_street": 10, "service": 9}   # km/h with its lights and its turns, on a quiet hour
BIG = ("motorway", "trunk", "primary", "secondary", "tertiary")
NEAR, ROOM = 1.0, 2   # the small streets are looked at this near (tiles) to either end only; tiles of room round the two

def _roads(tx, ty, kinds):
    """the streets of one tile, cut at its border: [(line in the country's units, km/h, one way 1 | -1 | 0, over or under others)]"""
    out = []
    for f, lay in M._fields(M._tile(tx, ty)):
        if f != 3: continue
        name, keys, vals, feats = "", [], [], []
        for g, v in M._fields(lay):
            if g == 1: name = v.decode()
            elif g == 2: feats.append(v)
            elif g == 3: keys.append(v.decode())
            elif g == 4: vals.append(next(((x.decode() if a == 1 else x) for a, x in M._fields(v)), None))
        if name != "roads": continue
        for ft in feats:
            d = dict(M._fields(ft)); tg = M._varints(d.get(2, b"")); p = {keys[tg[i]]: vals[tg[i + 1]] for i in range(0, len(tg) - 1, 2)}; k = str(p.get("kind_detail") or ""); link = k.endswith("_link"); k = k[:-5] if link else k
            if p.get("kind") not in M.ROAD or k not in SPEED or k not in kinds: continue
            one = {"yes": 1, "1": 1, "-1": -1, "reverse": -1}.get(str(p.get("oneway") or ""), 1 if k == "motorway" and not link else 0); v = min(SPEED[k], 35) if link else SPEED[k]
            for l in M._lines(M._varints(d.get(4, b""))):
                for c in _cut(l): out.append(([(tx * U + x, ty * U + y) for x, y in c], v, one, bool(p.get("is_bridge") or p.get("is_tunnel"))))
    return out

def _cut(l):
    """a line without what lies outside its tile (the next tile has it too)"""
    out, cur = [], []
    for (x0, y0), (x1, y1) in zip(l, l[1:]):
        a, b = 0.0, 1.0; dx, dy = x1 - x0, y1 - y0
        for p, q in ((-dx, x0), (dx, U - x0), (-dy, y0), (dy, U - y0)):
            if p == 0:
                if q < 0: a = 2.0
            elif p < 0: a = max(a, q / p)
            else: b = min(b, q / p)
        if a >= b: (len(cur) > 1 and out.append(cur)); cur = []; continue
        s = (round(x0 + a * dx), round(y0 + a * dy)); e = (round(x0 + b * dx), round(y0 + b * dy))
        if not cur or cur[-1] != s: (len(cur) > 1 and out.append(cur)); cur = [s]
        if e != s: cur.append(e)
        if b < 1: (len(cur) > 1 and out.append(cur)); cur = []
    if len(cur) > 1: out.append(cur)
    return out

CELL = 128
def _cells(a, b):
    for gx in range((min(a[0], b[0]) - 2) // CELL, (max(a[0], b[0]) + 2) // CELL + 1):
        for gy in range((min(a[1], b[1]) - 2) // CELL, (max(a[1], b[1]) + 2) // CELL + 1): yield gx, gy

def _on(q, a, b):
    """how far q is from the piece a–b, and where along it (0…1)"""
    dx, dy = b[0] - a[0], b[1] - a[1]; n = dx * dx + dy * dy; t = max(0.0, min(1.0, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / n)) if n else 0.0
    return math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy), t

def _net(roads):
    """joined where they meet: a street's end that touches another (the map drops the points that say nothing), and two that cross with neither a bridge nor a tunnel → (pieces, {point: [(point, seconds' weight, …)]})"""
    segs, grid, known = [], {}, set()
    for l, v, one, up in roads:
        known.update(l)
        for a, b in zip(l, l[1:]): segs.append((a, b, v, one, up))
    for i, (a, b, *_) in enumerate(segs):
        for c in _cells(a, b): grid.setdefault(c, []).append(i)
    cut = {}
    for q in {p for l, *_ in roads for p in (l[0], l[-1])}:
        for i in grid.get((q[0] // CELL, q[1] // CELL), ()):
            a, b = segs[i][:2]
            if q == a or q == b: continue
            d, t = _on(q, a, b)
            if d <= 2.3: cut.setdefault(i, []).append((t, q))
    for c, l in grid.items():
        for n, i in enumerate(l):
            a, b, _, _, up = segs[i]
            if up: continue
            for j in l[n + 1:]:
                e, f, _, _, u2 = segs[j]
                if u2 or a in (e, f) or b in (e, f): continue
                d = (b[0] - a[0]) * (f[1] - e[1]) - (b[1] - a[1]) * (f[0] - e[0])
                if not d: continue
                t = ((e[0] - a[0]) * (f[1] - e[1]) - (e[1] - a[1]) * (f[0] - e[0])) / d; s = ((e[0] - a[0]) * (b[1] - a[1]) - (e[1] - a[1]) * (b[0] - a[0])) / d
                if 0 < t < 1 and 0 < s < 1:
                    q = (round(a[0] + t * (b[0] - a[0])), round(a[1] + t * (b[1] - a[1])))
                    if (q[0] // CELL, q[1] // CELL) == c: cut.setdefault(i, []).append((t, q)); cut.setdefault(j, []).append((s, q))
    net = {}
    for i, (a, b, v, one, _) in enumerate(segs):
        ps = [a] + [q for _, q in sorted(cut.get(i, ()))] + [b]
        for x, y in zip(ps, ps[1:]):
            if x == y: continue
            w = math.hypot(y[0] - x[0], y[1] - x[1]) / v
            if one >= 0: net.setdefault(x, []).append((y, w))
            if one <= 0: net.setdefault(y, []).append((x, w))
            net.setdefault(x, []); net.setdefault(y, [])
    return net

def find(a, b, small=NEAR):
    km = M.away(a, b)
    if km > 250: return _find(a, b, small, BIG[:2]) or _find(a, b, small, BIG[:3])   # (the length of the country: its highways, less memory)
    return _find(a, b, small, BIG[:3]) or _find(a, b, small, BIG)   # (a town the big roads alone don't reach: the smaller ones too)
def _find(a, b, small, mid):
    """(lat, lon) → (lat, lon): {"pts": [x, y, …] on the grid of tiles (zoom 14), "km", "min": on a quiet hour} or None"""
    p, q = M.at(*a), M.at(*b); x0, x1 = sorted((int(p[0]), int(q[0]))); y0, y1 = sorted((int(p[1]), int(q[1]))); room = ROOM + (max(x1 - x0, y1 - y0) // 5)
    dx, dy = q[0] - p[0], q[1] - p[1]; far = math.hypot(dx, dy); wide = far / 3; room = room if far <= 30 else int(wide) + 1; roads, n = [], 0   # (a long way, Alexandria or the coast: only a wide band along it (the desert road swings far off the line), and far from both ends only the big roads)
    for ty in range(y0 - room, y1 + room + 1):
        for tx in range(x0 - room, x1 + room + 1):
            cx, cy = tx + .5, ty + .5; end = min(max(abs(cx - e[0]), abs(cy - e[1])) for e in (p, q))
            if far > 30:
                t = min(1, max(0, ((cx - p[0]) * dx + (cy - p[1]) * dy) / far ** 2))
                if math.hypot(cx - p[0] - t * dx, cy - p[1] - t * dy) > wide: continue
            n += 1
            if n > 120000: return None   # (another end of the world)
            roads += _roads(tx, ty, SPEED if end <= small + .5 else BIG if far <= 30 or end <= 6 else mid)
    net = _net(roads)
    if not net: return None
    m = 40075016.686 * math.cos(math.radians((a[0] + b[0]) / 2)) / (1 << M.Z) / U   # metres in a unit here
    ends = [(e[0] * U, e[1] * U) for e in (p, q)]
    # the ends' streets: the few points nearest, each with the walk to it (a compound's inside may hang on nothing: the way itself picks one that leads somewhere)
    def by(e):
        l = sorted((math.hypot(k[0] - e[0], k[1] - e[1]), k) for k in net if abs(k[0] - e[0]) < 900 and abs(k[1] - e[1]) < 900)
        if not l: l = [x for x in heapq.nsmallest(40, ((math.hypot(k[0] - e[0], k[1] - e[1]), k) for k in net)) if x[0] < 8 * U]   # (a place with no street in the map near it: the nearest road there is)
        return {k: d / 4 for d, k in l}
    st, en = by(ends[0]), by(ends[1])
    if not st or not en: return None
    ex, ey = ends[1]; top = max(SPEED.values()); best, frm, done, heap = {}, {}, set(), []
    for k, w in st.items(): best[k] = w; heapq.heappush(heap, (w + math.hypot(k[0] - ex, k[1] - ey) / top, k))
    got = None; low = math.inf
    while heap:
        f, k = heapq.heappop(heap)
        if f >= low: break
        if k in done: continue
        done.add(k); g = best[k]
        if k in en and g + en[k] < low: low = g + en[k]; got = k
        for n, w in net[k]:
            if g + w < best.get(n, math.inf): best[n] = g + w; frm[n] = k; heapq.heappush(heap, (g + w + math.hypot(n[0] - ex, n[1] - ey) / top, n))
    if got is None: return None
    way = [got]
    while way[-1] in frm: way.append(frm[way[-1]])
    way.reverse(); km = sum(math.hypot(y[0] - x[0], y[1] - x[1]) for x, y in zip(way, way[1:])) * m / 1000; hours = best[got] - st[way[0]]
    return {"pts": [round(c / U, 5) for pt in _thin(way, 3) for c in pt], "km": round(km, 2), "min": round(hours * m / 1000 * 60 + 1.5, 1)}   # (and a minute and a half to park)

def _thin(l, e):
    """Douglas–Peucker, without recursion"""
    keep, todo = {0, len(l) - 1}, [(0, len(l) - 1)]
    while todo:
        i, j = todo.pop(); d, k = max(((_on(l[n], l[i], l[j])[0], n) for n in range(i + 1, j)), default=(0, 0))
        if d > e: keep.add(k); todo += [(i, k), (k, j)]
    return [l[i] for i in sorted(keep)]

# ---- at the house: the ways it knows (RAM), each made once by the process beside
_ways, _live, _busy, _lock, _one = {}, {}, {}, threading.Lock(), threading.Lock()   # _live: from where somebody is now (a few; they never push his places out)
AGAIN = 1800   # a way that wasn't found, or a run that failed, is tried again after this
def _key(a, b): return tuple(round(c, 3) for c in (*a, *b))   # (100 m: the same way)
def way(a, b, wait=0, live=False):
    """the way a → b if it is known, else it is made; wait = the seconds it may take here; None = not (yet)"""
    if not M.have(): return None
    k = _key(a, b)
    with _lock:
        x = _ways.get(k) or _live.get(k)
        if x and (x[1] or time.time() - x[0] < AGAIN): return x[1]
        t = _busy.get(k)
        if not t: t = _busy[k] = threading.Thread(target=_make, args=(k, a, b, _live if live else _ways), daemon=True, name="farida-route"); t.start()   # (one run for one way, however many ask)
    if wait: t.join(wait)
    with _lock: return (_ways.get(k) or _live.get(k) or (0, None))[1]
def _make(k, a, b, into):
    o = None
    with _one:
        try:
            r = subprocess.run([sys.executable, os.path.abspath(__file__)], input=json.dumps([a, b, M.BIN, M.IDX]), capture_output=True, text=True, timeout=180)
            o = json.loads(r.stdout) if r.returncode == 0 else None
        except (OSError, ValueError, subprocess.SubprocessError): o = None   # (another time)
        finally:
            with _lock:
                into.pop(k, None); _busy.pop(k, None)
                while len(into) >= (8 if into is _live else 40): into.pop(next(iter(into)))
                into[k] = (time.time(), o)

TRIPS = "/data/farida_trips.json"
_left = {}
def _crowd(now=None):
    """(crowded?, how much longer than on a quiet hour) in Cairo, by the clock and the day"""
    t = time.localtime(now); h = t.tm_hour + t.tm_min / 60; off = t.tm_wday in (4, 5)
    if h < 6.5 or h >= 23.5: return False, .9
    if off: return (True, 1.3) if 16 <= h < 22 else (False, 1.05)
    return (True, 1.5) if 7 <= h < 10 or 14 <= h < 19.5 else (False, 1.2)
def _learnt():
    try:
        with open(TRIPS) as fh: d = json.load(fh)
        return {k: float(d[k]) for k in ("busy", "calm") if .4 < float(d.get(k, 0)) < 2.5} | {"n": int(d.get("n", 0))}
    except (OSError, ValueError, TypeError, AttributeError): return {"n": 0}
def minutes(w, now=None):
    busy, x = _crowd(now); return w["min"] * x * _learnt().get("busy" if busy else "calm", 1.0)
def trip(go, place, point, who, now=None):
    """he left a place (go) or got to one: what the way between the two really took teaches the next guess; a stop on the way (much longer) teaches nothing"""
    now = now or time.time()
    if who != "him" or not point: return None
    if go: _left["him"] = (now, place, point); return None
    f = _left.pop("him", None)
    if not f or f[1] == place or now - f[0] > 4 * 3600: return None
    w = way(f[2], point, 60)
    if not w or w["km"] < 8: return None
    busy, x = _crowd(f[0]); k = "busy" if busy else "calm"; r = ((now - f[0]) / 60 - 2) / (w["min"] * x)   # (an arrival is told two minutes after it)
    if not .6 < r < 1.6: return None
    d = _learnt(); d[k] = round(d.get(k, 1.0) * .7 + r * .3, 3); d["n"] += 1
    try:
        with os.fdopen(os.open(TRIPS + ".tmp", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w") as fh: json.dump(d, fh)
        os.replace(TRIPS + ".tmp", TRIPS)
    except OSError: return None
    return d["n"]

def state(): return {"ways": sum(1 for _, o in _ways.values() if o), "without": sum(1 for _, o in _ways.values() if not o), "without_far": sum(1 for k, (_, o) in _ways.items() if not o and M.away(k[:2], k[2:]) > 100), "trips": _learnt()["n"]}

if __name__ == "__main__":
    os.nice(15); a, b, M.BIN, M.IDX = json.load(sys.stdin); print(json.dumps(find(a, b)))
