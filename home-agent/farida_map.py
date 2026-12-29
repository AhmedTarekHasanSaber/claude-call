"""The house's own map of Egypt, for «بابا وصل البيت» on her tablet and the TV (he said Dec 26: «لما اوصل لاي مكان يتفتح خريطه علي ال TV و ال Tablet فيها Pin بصورتي»; «شغّل خريطة الوصول»).
· One zoom (14: every street and its name) of the whole country is taken ONCE from Protomaps' free daily build of OpenStreetMap (ODbL: «© OpenStreetMap» stays on the picture) into
  /data/farida_map.bin (≈ 90 MB, one write, `house farida map get`). After that nobody outside is asked for a map, so nobody outside learns where he is.
· Nothing of it is kept in memory: the index is a file of sorted 16-byte rows, looked up in place. A view = a few tiles read, drawn by the page itself from the lines this gives.
· His picture for the pin: /data/farida_owner_pin.jpg (600), made once from the file he chose. No place, no path and no picture in a log or in git."""
import gzip, json, math, os, re, shlex, struct, subprocess, threading, time, urllib.request
import http.client

BIN, IDX, PIN = "/data/farida_map.bin", "/data/farida_map.idx", "/data/farida_owner_pin.jpg"
Z, BOX = 14, (21.9, 24.6, 31.8, 37.0)   # south, west, north, east: all of Egypt
W = 11   # the wide one (Dec 29: his home and the place on one picture): 64 times fewer tiles, the big roads and the names of the districts; its own two files, taken once the same way
BUILDS, HOST = "https://build-metadata.protomaps.dev/builds.json", "build.protomaps.com"
GAP, CHUNK = 64 * 1024, 4 << 20
_lock, _get = threading.Lock(), {"on": False, "why": "", "mb": 0.0}
_seen = {}

def _varints(b):
    out, r, s = [], 0, 0
    for c in b:
        r |= (c & 127) << s; s += 7
        if c < 128: out.append(r); r = s = 0
    return out

def tile_id(z, x, y):
    acc, d, s = ((1 << (2 * z)) - 1) // 3, 0, (1 << z) >> 1
    while s > 0:
        rx, ry = int(bool(x & s)), int(bool(y & s)); d += s * s * ((3 * rx) ^ ry)
        if ry == 0:
            if rx: x, y = (1 << z) - 1 - x, (1 << z) - 1 - y
            x, y = y, x
        s >>= 1
    return acc + d

def at(lat, lon, z=Z):
    """the place on the grid of tiles, with its fraction"""
    n = 1 << z; return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n

def _dir(raw):
    v = _varints(gzip.decompress(raw)); n = v[0]; ids, t = [], 0
    for d in v[1:n + 1]: t += d; ids.append(t)
    run, ln, off = v[n + 1:2 * n + 1], v[2 * n + 1:3 * n + 1], []
    for i, o in enumerate(v[3 * n + 1:4 * n + 1]): off.append(off[-1] + ln[i - 1] if o == 0 and i else o - 1)
    return [(ids[i], run[i], ln[i], off[i], ids[i + 1] if i + 1 < n else 1 << 62) for i in range(n)]

def fetch(rng, box=BOX, z=Z, out=(BIN, IDX), say=lambda mb: None):
    """rng(a, n) → bytes of the world's file; the tiles of `box` → out. → (tiles kept, MB)"""
    h = rng(0, 127)
    if h[:7] != b"PMTiles" or h[97] != 2 or h[98] != 2: raise ValueError("not the kind of map file expected")   # (its directories and its tiles are gzip)
    f = struct.unpack("<8Q", h[8:72]); x0, y0 = (int(q) for q in at(box[2], box[1], z)); x1, y1 = (int(q) for q in at(box[0], box[3], z))
    want = sorted(tile_id(z, x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)); import bisect
    rows, todo = [], [(f[0], f[1])]
    for _ in range(3):
        more = []
        for a, n in todo:
            for i, run, ln, off, nx in _dir(rng(a, n)):
                e = i + run if run else nx; j = bisect.bisect_left(want, i)
                if j >= len(want) or want[j] >= e: continue
                if run: rows.append((i, run, ln, off))
                else: more.append((f[4] + off, ln))
        todo = more
        if not todo: break
    if not rows: raise ValueError("no tiles of the box in it")
    src = sorted({(o, l) for _, _, l, o in rows}); new, pos, parts = {}, 0, []
    for o, l in src:
        if parts and o - parts[-1][1] <= GAP and o + l - parts[-1][0] <= CHUNK: parts[-1][1] = max(parts[-1][1], o + l); parts[-1][2].append((o, l))
        else: parts.append([o, o + l, [(o, l)]])
    tmp = out[0] + ".tmp"
    with open(tmp, "wb") as fh:
        for a, b, l in parts:
            d = rng(f[6] + a, b - a)
            for o, n in l: new[o] = pos; fh.write(d[o - a:o - a + n]); pos += n
            say(pos / 1e6)
    rows.sort()
    with open(out[1] + ".tmp", "wb") as fh:
        for i, run, ln, o in rows: fh.write(struct.pack("<4I", i, run, ln, new[o]))
    os.replace(tmp, out[0]); os.replace(out[1] + ".tmp", out[1])
    return len(rows), pos / 1e6

def _http():
    with urllib.request.urlopen(urllib.request.Request(BUILDS, headers={"User-Agent": "home-map"}), timeout=30) as r: key = max(b["key"] for b in json.loads(r.read()) if re.fullmatch(r"\d{8}\.pmtiles", str(b.get("key"))))
    def rng(a, n):
        for k in range(5):
            try:
                with urllib.request.urlopen(urllib.request.Request(f"https://{HOST}/{key}", headers={"User-Agent": "home-map", "Range": f"bytes={a}-{a + n - 1}"}), timeout=60) as r:
                    if r.status != 206: raise ValueError("no ranges")
                    d = r.read()
                if len(d) == n: return d
            except (OSError, http.client.HTTPException):
                if k == 4: raise
            time.sleep(2 * (k + 1))
        raise ValueError("cut short")
    return rng

def _files(z=Z): return (BIN, IDX) if z == Z else (f"{BIN}.{z}", f"{IDX}.{z}")
def have(z=Z): return all(os.path.exists(p) for p in _files(z))

def get():
    """`house farida map get`: once, in the background"""
    with _lock:
        if _get["on"]: return state()
        _get.update(on=True, why="", mb=0.0)
    def run():
        try:
            rng, said = _http(), []
            for z in (Z, W):
                if z == W and have(W) or z == Z and have() and not have(W): continue   # (only what is missing; both there = the country's map again)
                n, mb = fetch(rng, z=z, out=_files(z), say=lambda mb: _get.update(mb=mb)); said.append(f"{n} tiles, {mb:.0f} MB")
            _get["why"] = "ok: " + "; ".join(said)
        except Exception as e: _get["why"] = "failed: " + type(e).__name__ + " " + str(e)[:80]
        finally:
            _get["on"] = False
            for t in [p + ".tmp" for z in (Z, W) for p in _files(z)]:
                try: os.remove(t)
                except OSError: pass
    threading.Thread(target=run, daemon=True, name="farida-map").start(); return "started: about 90 MB, once"

def state():
    return json.dumps({"map": have(), "wide": have(W), "mb": round(os.path.getsize(BIN) / 1e6) if have() else 0, "getting": _get["on"], "got_mb": round(_get["mb"]), "last": _get["why"], "pin": os.path.exists(PIN)})

def _tile(x, y, z=Z):
    t = tile_id(z, x, y); BIN, IDX = _files(z)
    try:
        with open(IDX, "rb") as fh:
            lo, hi = 0, os.path.getsize(IDX) // 16
            while lo < hi:
                m = (lo + hi) // 2; fh.seek(m * 16); i = struct.unpack("<I", fh.read(4))[0]
                if i <= t: lo = m + 1
                else: hi = m
            if not lo: return b""
            fh.seek((lo - 1) * 16); i, run, ln, off = struct.unpack("<4I", fh.read(16))
        if not i <= t < i + run: return b""
        with open(BIN, "rb") as fh: fh.seek(off); return gzip.decompress(fh.read(ln))
    except (OSError, EOFError, struct.error): return b""

def _fields(b):
    p, n = 0, len(b)
    def var():
        nonlocal p
        r = s = 0
        while True:
            c = b[p]; p += 1; r |= (c & 127) << s; s += 7
            if c < 128: return r
    while p < n:
        k = var(); w = k & 7
        if w == 0: yield k >> 3, var()
        elif w == 2: q = var(); yield k >> 3, b[p:p + q]; p += q
        else: q = 4 if w == 5 else 8; yield k >> 3, b[p:p + q]; p += q

def _lines(g):
    out, cur, x, y, i = [], [], 0, 0, 0
    while i < len(g):
        c, n = g[i] & 7, g[i] >> 3; i += 1
        if c == 7: continue
        for _ in range(n):
            a, b = g[i], g[i + 1]; i += 2; x += (a >> 1) ^ -(a & 1); y += (b >> 1) ^ -(b & 1)
            if c == 1: cur = [(x, y)]; out.append(cur)
            else: cur.append((x, y))
    return out

GREEN = {"park", "garden", "grass", "grassland", "forest", "wood", "golf_course", "pitch", "farmland", "orchard", "meadow", "nature_reserve", "cemetery", "scrub", "playground", "village_green"}
GREY = {"hospital", "university", "school", "college", "industrial", "commercial", "retail", "military", "aerodrome", "airfield", "railway", "kindergarten", "stadium", "zoo"}
ROAD = {"highway": 4, "major_road": 3, "minor_road": 1}

FAR = 440   # dots a tile: the picture is about 6 km across (he said Dec 28: «عامل زوم جامد على الخريطة … المفروض يبقى الفيو أعلى من كده شوية»; it was 2.5 km, 1100)
def view(lat, lon, w=1280, h=800, size=FAR):
    """what is drawn round a place, in the picture's own dots with the place in the middle: {areas: [[kind, ring, …]], roads: [[class, name, line]], names: [[text, x, y, kind]]}; None = no map (here)"""
    return _draw(*at(lat, lon), w, h, size)

UP, DOWN, SIDE, NEAREST, FARTHEST = .30, .66, .12, 880, 11   # the pin's room above, the card's below, the sides; dots a tile (of zoom 14) at the closest and at the widest: 60 km or so on the picture
COLOR = {"him": "#5aa9ff", "her": "#b48cff", "k1": "#ff8fd0", "k2": "#4fd6d2", "k3": "#ffd166", "k4": "#c7d2e8"}   # as in his «أماكني»
def both(a, home, w=1280, h=800, now=None, way=None):
    """Dec 29 («يظهر دايمًا location البيت فين بالنسبة للمكان بتاعه … بحيث الأولاد يبقوا عارفين بُعدي عن البيت»): the place and the home on one picture, as big as the two let it, with where each is on it, whose it is, and how far it is by car; home = (lat, lon) or None; way = the real one on the streets (farida_route: {pts, km, mins}), drawn and told instead of the straight guess (Dec 29 «متعملش خط مستقيم … ارسم path حقيقي بالوقت الحقيقي»)"""
    p = at(a["lat"], a["lon"]); q = at(*home) if home else p; km = away((a["lat"], a["lon"]), home) if home else 0; o = {"color": COLOR.get(a.get("who"), COLOR["him"])}
    if km < .25: q, size, two = p, FAR, False
    else:
        t = [p, *zip(way["pts"][::2], way["pts"][1::2]), q] if way else [p, q]; X, Y = [x for x, _ in t], [y for _, y in t]; bx, by = (min(X) + max(X)) / 2, (min(Y) + max(Y)) / 2
        size = min(NEAREST, w * (1 - 2 * SIDE) / max(1e-9, max(X) - min(X)), h * (DOWN - UP) / max(1e-9, max(Y) - min(Y))); two = True; o["eta"] = _told(way["km"], way["mins"]) if way else by_car(km, now)
    if two and abs(p[0] - q[0]) * size < 115 and -50 < (p[1] - q[1]) * size < 240: two = False; size = FAR; q = p   # (its home would be under the pin: next door, the words say it)
    if two and (km > 80 or size < (FARTHEST if have(W) else 200)): q, size, two = p, FAR, False   # (another town, or no wide map here yet: the place alone, and the words say how far)
    z = W if two and size < 200 and have(W) else Z; s = size * (1 << Z - z); f = 1 << Z - z
    cx, cy = (bx, by + (h / 2 - h * (UP + DOWN) / 2) / size) if two else p; v = _draw(cx / f, cy / f, w, h, s, z)
    if not v: return None
    on = lambda t: [round(w / 2 + (t[0] - cx) * size, 1), round(h / 2 + (t[1] - cy) * size, 1)]
    return {**v, **o, "at": on(p), **({"home": on(q)} if two else {}), **({"way": [c for x in t for c in on(x)]} if two and way else {})}

def many(pts, home, w=1000, h=900):
    """the home and everybody on one picture (his page in «أماكني») → {map, on(point) → its dots, or None when it is off the picture}; whoever is over 80 km away stays off it and the words say it"""
    mid = home or (pts[0] if pts else None); ps = [at(*p) for p in pts if away(p, mid) <= 80] + ([at(*home)] if home else [])   # (no home saved yet: round the first of them)
    if not ps: return None
    x0, x1, y0, y1 = min(p[0] for p in ps), max(p[0] for p in ps), min(p[1] for p in ps), max(p[1] for p in ps)
    size = min(FAR, w * .7 / max(1e-9, x1 - x0), h * .62 / max(1e-9, y1 - y0)); wide = have(W)
    z = W if size < 200 else Z; f = 1 << Z - z; cx, cy = (x0 + x1) / 2, (y0 + y1) / 2 - h * .03 / size
    if size < 200 and not wide: size, z, f = 200, Z, 1; cx, cy = at(*mid)   # (the wide map isn't here yet: round the home, and whoever doesn't fit is off it)
    v = _draw(cx / f, cy / f, w, h, size * f, z)
    def on(p):
        t = at(*p); x, y = round(w / 2 + (t[0] - cx) * size, 1), round(h / 2 + (t[1] - cy) * size, 1); return [x, y] if 0 <= x <= w and 0 <= y <= h else None
    def dots(l):   # (a line; its ends are places, the rest is on the grid already)
        out = [at(*l[0]), *l[1:-1], at(*l[-1])]; return [round(c, 1) for t in out for c in (w / 2 + (t[0] - cx) * size, h / 2 + (t[1] - cy) * size)]
    return {"map": v, "on": on, "dots": dots} if v else None

def away(a, b):
    """km between two places, as the crow flies"""
    f1, f2 = math.radians(a[0]), math.radians(b[0]); x = math.sin((f2 - f1) / 2) ** 2 + math.cos(f1) * math.cos(f2) * math.sin(math.radians(b[1] - a[1]) / 2) ** 2; return 12742 * math.asin(min(1.0, math.sqrt(x)))

def by_car(km, now=None):
    """a guess in words («ETA أو توقع وقت الوصول»), from the distance and the hour alone: nobody outside is asked; streets are about a third longer than the straight line, slower near and in the rush"""
    road = km * 1.35; t = time.localtime(now); rush = t.tm_wday not in (4, 5) and (7 <= t.tm_hour < 10 or 14 <= t.tm_hour < 20)
    return _told(road, 60 * (min(road, 5) / 20 + max(0, min(road, 20) - 5) / 35 + max(0, road - 20) / 60) * (1.35 if rush else 1))
def _told(road, m):
    """«حوالي 13 كيلو من البيت، يعني تقريبًا 30 دقيقة بالعربية»"""
    m = max(2, round(m)) if m < 8 else 5 * round(m / 5)
    k = f"{road:.0f} كيلو" if road >= 1.5 else "كيلو" if road >= .75 else "أقل من كيلو"; hh, mm = divmod(m, 60)
    mins = "دقيقتين" if m == 2 else f"{m} دقايق" if m <= 10 else f"{m} دقيقة"
    if hh: mins = ("ساعة" if hh == 1 else "ساعتين" if hh == 2 else f"{hh} ساعات") + (f" و{mm} دقيقة" if mm > 10 else f" و{mm} دقايق" if mm else "")
    return ("" if k.startswith("أقل") else "حوالي ") + k + " من البيت، يعني تقريبًا " + mins + " بالعربية"

_one = threading.Lock()   # the tablet's picture and the TV's one after the other, never both at once on the NAS
def _draw(*a):
    with _one: return _drawn(*a)
def _drawn(cx, cy, w, h, size, z=Z):
    k = (round(cx, 5), round(cy, 5), w, h, round(size, 2), z)
    v = _seen.get(k)
    if v: return v
    if not have(z): return None
    dp = None if z != Z else 1   # (the wide one in whole dots: a third lighter)
    far = z != Z or size < 900   # so wide: thin streets, no small street's name, nothing shorter than a few dots
    areas, roads, names, got = [], [], [], 0; pad = 40
    for ty in range(int(cy - h / 2 / size), int(cy + h / 2 / size) + 1):
        for tx in range(int(cx - w / 2 / size), int(cx + w / 2 / size) + 1):
            raw = _tile(tx, ty, z)
            if not raw: continue
            got += 1; ox, oy = w / 2 + (tx - cx) * size, h / 2 + (ty - cy) * size
            for f, lay in _fields(raw):
                if f != 3: continue
                lname, keys, vals, feats, ext = "", [], [], [], 4096
                for g, v in _fields(lay):
                    if g == 1: lname = v.decode()
                    elif g == 2: feats.append(v)
                    elif g == 3: keys.append(v.decode())
                    elif g == 4: vals.append(next(((x.decode() if a == 1 else x) for a, x in _fields(v)), None))
                    elif g == 5: ext = v
                if lname not in ("water", "landuse", "roads", "places", "pois", "earth"): continue
                q = size / ext
                for ft in feats:
                    d = dict(_fields(ft)); tg = _varints(d.get(2, b"")); p = {keys[tg[i]]: vals[tg[i + 1]] for i in range(0, len(tg) - 1, 2)}; kind = p.get("kind")
                    cls = "water" if lname == "water" else "land" if lname == "earth" else ("green" if kind in GREEN else "grey" if kind in GREY else None) if lname == "landuse" else None
                    if lname == "landuse" and not cls or lname == "roads" and kind not in ROAD or d.get(3) == 1 and lname not in ("places", "pois"): continue
                    ls = [[(round(ox + a * q, dp), round(oy + b * q, dp)) for a, b in l] for l in _lines(_varints(d.get(4, b"")))]
                    ls = [l for l in ls if l and max(a for a, _ in l) > -pad and min(a for a, _ in l) < w + pad and max(b for _, b in l) > -pad and min(b for _, b in l) < h + pad]
                    if not ls: continue
                    nm = re.sub(r"\s+", " ", str(p.get("name:ar") or p.get("name") or "")).strip()[:40]
                    flat = [[c for pt in l for c in pt] for l in ls]
                    if d.get(3) == 3:
                        if z != Z: flat = [l for l in flat if max(l[::2]) - min(l[::2]) + max(l[1::2]) - min(l[1::2]) >= 8]   # (specks)
                        if cls and flat: areas.append([cls] + flat)
                    elif lname == "roads":
                        c = ROAD[kind]; c = 2 if kind == "major_road" and p.get("kind_detail") in ("tertiary", "tertiary_link") else c
                        roads += [[c, "" if far and c == 1 else nm, l] for l in flat if len(l) > 3 and not (far and c < (3 if z != Z else 2) and max(l[::2]) - min(l[::2]) + max(l[1::2]) - min(l[1::2]) < (7 if z == Z else 16))]
                    elif d.get(3) == 1 and nm and (lname == "places" or kind in ("park", "hospital", "university", "school", "mall", "place_of_worship", "supermarket", "station", "stadium", "museum")):
                        x, y = ls[0][0]
                        if 0 < x < w and 0 < y < h: names.append([nm, x, y, "place" if lname == "places" else "poi"])
    v = {"w": w, "h": h, "areas": areas, "roads": roads, "names": names[:60], **({"wide": [0, 1, 2.5, 4, 6] if z != Z or size < 300 else [0, 2, 4.5, 7, 9]} if far else {})} if got else None
    with _lock:
        while len(_seen) > 3: _seen.pop(next(iter(_seen)))   # (the tablet's and the TV's, of the last two)
        _seen[k] = v
    return v

def pin(path="", box=360):
    """`house farida pin <his file on the NAS>`: his picture for the pin, once; «off» takes it away. The answer never says the path"""
    p = str(path or "").strip()
    if p == "off":
        try: os.remove(PIN)
        except OSError: pass
        return "the pin's picture is gone"
    if not p: return "pin: " + ("kept" if os.path.exists(PIN) else "none")
    if not re.fullmatch(r"/(?:volume\d/@?home|home)/[\w .@/\-]{1,180}\.(?:jpe?g|png)", p, re.I) or ".." in p: return "pin: only a picture in his own folder"
    try: raw = subprocess.run(["ssh", "-o", "BatchMode=yes", "nas", "cat -- " + shlex.quote(p)], capture_output=True, timeout=60).stdout
    except (OSError, subprocess.SubprocessError): return "pin: the NAS didn't answer"
    if not 64 < len(raw) < 64 << 20: return "pin: no such picture there"
    tmp = PIN + ".tmp"
    try:
        os.close(os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600))
        r = subprocess.run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", "pipe:0", "-vf", f"scale={box}:{box}:force_original_aspect_ratio=increase,crop={box}:{box}:(iw-{box})/2:(ih-{box})/4",
                            "-map_metadata", "-1", "-frames:v", "1", "-q:v", "3", "-f", "image2", tmp], input=raw, capture_output=True, timeout=60)
        if r.returncode or not os.path.getsize(tmp): return "pin: it can't be read as a picture"
        os.chmod(tmp, 0o600); os.replace(tmp, PIN); return "pin: kept"
    except (OSError, subprocess.SubprocessError): return "pin: not written"
    finally:
        try: os.remove(tmp)
        except OSError: pass

def pin_jpg():
    try:
        with open(PIN, "rb") as fh: return fh.read()
    except OSError: return b""
