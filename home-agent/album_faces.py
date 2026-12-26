"""Farida learns faces from his album (Dec 22, he chose «ابدأ بصور الألبوم»: UGREEN Photos keeps its people in a
database only the NAS's password opens, so the NAS finds the faces in the album's photos itself).

At night (01:00..06:00) the NAS reads each photo of the album once (read-only, over `ssh nas`, into RAM, 1280 px),
the cameras' eyes find its faces (Farida's own YuNet + SFace), and each good face is kept as 128 bytes. Then the faces
are put in groups (one group = one person, by how alike they are); a group with too few faces or photos is left out.
His phone shows the groups («الكاميرات» → «وشوش من الألبوم»): he names one with a tap (a name Farida knows, or a new
one), confirms what the NAS guessed, or hides one. A named group's faces (the newest photos first) help the cameras
know that person.

Kept: /data/album_faces.json (mode 600: faces), written once a batch of photos and on his taps; nothing written to the
album, nothing to the HDDs. Names never reach a log: counts only."""
import base64, hashlib, json, os, re, threading, time

import cam_eyes

PATH = "/data/album_faces.json"
NIGHT = (1, 6)          # it works between these hours (local)
FIRST = 400             # photos looked at right away the first time (so his phone shows something the same day)
BATCH = 4               # photos per request to the eyes
LONG = 1280             # a photo is looked at this big (its longer side)
MIN_W, MIN_S = 48, 0.8  # a face narrower than this (px at LONG) or less sure is not kept
GROUP_TH = 0.45         # two faces this alike (cosine) = the same group
GROUP_MIN_FACES, GROUP_MIN_PHOTOS = 4, 3   # fewer = not shown (too few good faces to be sure)
LINK_TH = 0.45          # a group's middle this alike to a person Farida knows = «ده فلان؟»
PER_PERSON = 24         # faces a named group lends the cameras (the newest photos first)
ICONS = 60              # groups that get a picture for his phone (the biggest first)

S = {"loaded": False, "on": True, "done": {}, "faces": [], "lab": {}, "hide": [], "groups": [], "icons": {},
     "at": 0, "ran": 0, "busy": False, "last": "", "gv": 0, "extra": None}
LOCK = threading.RLock()
# a face: [fid, photo id, photo date (epoch s, 0 = unknown), sure, x, y, w, h, q8]


def _load(path=None):
    path = path or PATH
    with LOCK:
        if S["loaded"]: return
        S["loaded"] = True
        try:
            with open(path, encoding="utf-8") as fh: o = json.load(fh)
            if isinstance(o, dict):
                for k in ("on", "done", "faces", "lab", "hide", "groups", "icons", "at", "ran", "last", "gv"):
                    if k in o: S[k] = o[k]
        except (OSError, ValueError): pass


def save(path=None):
    path = path or PATH
    with LOCK:
        o = {k: S[k] for k in ("on", "done", "faces", "lab", "hide", "groups", "icons", "at", "ran", "last", "gv")}
        S["extra"] = None
    tmp = path + ".tmp"
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as fh: json.dump(o, fh, separators=(",", ":"))
    os.replace(tmp, path)


def photo_date(path):
    """his albums are «<date> <name>» folders: the date of the photo's folder (or file name), else 0"""
    for part in reversed(str(path).split("/")):
        m = re.match(r"^((?:19|20)\d\d)(?:[-_.](\d{1,2}))?(?:[-_.](\d{1,2}))?", part)
        if m:
            y, mo, d = int(m.group(1)), int(m.group(2) or 6), int(m.group(3) or 15)
            try: return int(time.mktime((y, max(1, min(12, mo)), max(1, min(28, d)), 12, 0, 0, 0, 0, -1)))
            except (OverflowError, ValueError): return 0
    return 0


def in_night(now=None):
    h = time.localtime(now if now is not None else time.time()).tm_hour
    return NIGHT[0] <= h < NIGHT[1]


def run(photos, read, until, look=None, log=print, limit=None):
    """Look at the album's photos not looked at yet (photos: id → path; read(path) → JPEG bytes at LONG or None) until
    `until` (epoch) or `limit` photos. → how many photos were looked at. Stops when the eyes don't answer."""
    look = look or (lambda j: cam_eyes.look_faces(j, timeout=180, min_w=MIN_W))
    _load()
    with LOCK:
        if S["busy"]: return 0
        S["busy"] = True
        gone = [p for p in S["done"] if p not in photos]   # photos taken out of the album: their faces go too
        if gone:
            g = set(gone)
            for p in gone: S["done"].pop(p, None)
            S["faces"] = [f for f in S["faces"] if f[1] not in g]
        todo = [p for p in sorted(photos) if p not in S["done"]]
    n, new, why = 0, 0, ""
    try:
        i = 0
        while i < len(todo) and time.time() < until and (limit is None or n < limit) and S["on"]:
            chunk = todo[i:i + BATCH]; i += len(chunk)
            imgs = []
            for p in chunk:
                try: b = read(photos[p])
                except Exception: b = None
                imgs.append(b)
            got = look([b for b in imgs if b]) if any(imgs) else []
            if got is None: why = "the eyes didn't answer"; break
            it = iter(got)
            with LOCK:
                for p, b in zip(chunk, imgs):
                    ff = next(it, []) if b else []
                    k = 0
                    for f in ff or []:
                        if not isinstance(f, dict) or float(f.get("s") or 0) < MIN_S or int(f.get("w") or 0) < MIN_W: continue
                        e, bx = f.get("e"), f.get("b") or [0, 0, 0, 0]
                        if not (isinstance(e, list) and len(e) == 128): continue
                        S["faces"].append([f"{p}.{k}", p, photo_date(photos[p]), round(float(f["s"]), 3)] + [int(v) for v in bx[:4]] + [cam_eyes.q8(e)])
                        k += 1; new += 1
                    S["done"][p] = k if b else -1   # -1: couldn't be read (never tried again)
            n += len(chunk)
            if n % 200 < BATCH:
                try: save()
                except OSError: pass
    finally:
        with LOCK:
            S["busy"] = False; S["ran"] = int(time.time())
            S["last"] = f"{n} photos, {new} faces" + (f" ({why})" if why else "")
        if n or why:   # Dec 26: nothing new at night = no write to the NVMe and no line every 10 min
            try: save()
            except OSError: pass
    if n or why: log(f"album faces: looked at {n} photos, {new} good faces; {len(S['done'])} of {len(photos)} done, {len(S['faces'])} faces kept" + (f" ({why})" if why else ""))
    return n


def regroup(people=(), cluster=None, log=print):
    """the faces in groups again (the newest photos first), each group with the person its faces were named as (most of
    them), or the person Farida knows it looks like (`auto`). → the groups shown, or None when the eyes don't answer"""
    cluster = cluster or (lambda es: cam_eyes.cluster(es, GROUP_TH))
    _load()
    with LOCK: faces = sorted(S["faces"], key=lambda f: (-f[2], f[0]))
    labels = cluster([f[8] for f in faces]) if faces else []
    if labels is None or len(labels) != len(faces): return None
    by = {}
    for f, l in zip(faces, labels): by.setdefault(l, []).append(f)
    by = _merge(by)
    groups = []
    with LOCK:
        lab, hide = S["lab"], set(S["hide"])
        for mem in by.values():
            photos = {f[1] for f in mem}
            if len(mem) < GROUP_MIN_FACES or len(photos) < GROUP_MIN_PHOTOS: continue
            fids = [f[0] for f in mem]
            votes = {}
            for x in fids:
                if x in lab: votes[lab[x]] = votes.get(lab[x], 0) + 1
            pid = max(votes, key=votes.get) if votes else ""
            auto = ""
            if not pid:
                mid = _middle([cam_eyes.dq8(f[8]) for f in mem[:40]])
                best, bs = "", 0.0
                for p in people or []:
                    for e in (p.get("emb") or [])[:60] if isinstance(p, dict) else []:
                        c = cam_eyes._cos(mid, e) if isinstance(e, list) and len(e) == 128 else 0.0
                        if c > bs: bs, best = c, str(p.get("id") or "")
                if bs >= LINK_TH: auto = best
            top = max(mem, key=lambda f: f[3] * f[6])
            groups.append({"k": hashlib.sha1(min(fids).encode()).hexdigest()[:10], "fids": fids, "n": len(mem),
                           "photos": len(photos), "id": pid, "auto": auto, "hidden": sum(x in hide for x in fids) * 2 > len(fids),
                           "best": top[0], "newest": max(f[2] for f in mem)})
        groups.sort(key=lambda g: (-g["n"], g["k"]))
        S["groups"] = groups; S["at"] = int(time.time()); S["extra"] = None
    log(f"album faces: {len(groups)} people in the album ({sum(1 for g in groups if g['id'])} named, "
        f"{sum(1 for g in groups if g['auto'])} that look like someone Farida knows, {sum(1 for g in groups if g['hidden'])} hidden)")
    return groups


GROUP_V = 2        # the way of grouping (2: split groups put together, Dec 24); a new one regroups once
MERGE_TH = 0.55   # two groups whose middles are this alike are one person (Dec 24: the first night gave 286 groups)


def _merge(by):
    """groups of the same person, split by the one-pass grouping (a face's look changed with the years), put together:
    each group's middle against the others', the most alike first, until none is ≥ MERGE_TH"""
    keys = sorted((k for k, v in by.items() if len(v) >= 2), key=lambda k: -len(by[k]))[:700]   # (pure Python: ≤ 700 middles)
    mids = {k: _middle([cam_eyes.dq8(f[8]) for f in by[k][:60]]) for k in keys}
    pairs = sorted(((sum(x * y for x, y in zip(mids[a], mids[b])), a, b) for i, a in enumerate(keys) for b in keys[i + 1:]), reverse=True)
    root = {k: k for k in by}
    def top(k):
        while root[k] != k: k = root[k]
        return k
    for c, a, b in pairs:
        if c < MERGE_TH: break
        ra, rb = top(a), top(b)
        if ra != rb: root[rb] = ra
    out = {}
    for k, v in by.items(): out.setdefault(top(k), []).extend(v)
    return out


def _middle(es):
    m = [0.0] * 128
    for e in es:
        for i, v in enumerate(e): m[i] += v
    n = sum(v * v for v in m) ** 0.5 or 1.0
    return [v / n for v in m]


def _group(k):
    for g in S["groups"]:
        if g["k"] == k: return g
    raise ValueError("المجموعة دي اتغيرت، افتح الصفحة تاني")


def name(k, pid):
    """he named a group (pid = a person Farida knows, made already for a new name), or took its name away (pid "")"""
    _load()
    with LOCK:
        g = _group(k)
        for x in g["fids"]:
            if pid: S["lab"][x] = pid
            else: S["lab"].pop(x, None)
        g["id"], g["auto"] = pid, ""
        S["hide"] = [x for x in S["hide"] if x not in set(g["fids"])] if pid else S["hide"]
        if pid: g["hidden"] = False
        S["extra"] = None
    save()


def hide(k, on=True):
    _load()
    with LOCK:
        g = _group(k); fs = set(g["fids"])
        S["hide"] = [x for x in S["hide"] if x not in fs] + (sorted(fs) if on else [])
        g["hidden"] = bool(on)
        if on:
            for x in fs: S["lab"].pop(x, None)
            g["id"] = ""
        S["extra"] = None
    save()


def set_on(on):
    _load()
    with LOCK: S["on"] = bool(on)
    save()


def extra():
    """{person id: [faces]} the named groups lend the cameras (the newest photos first)"""
    _load()
    with LOCK:
        if S["extra"] is not None: return S["extra"]
        if not S["on"]: S["extra"] = {}; return {}
        fx = {f[0]: f for f in S["faces"]}
        out = {}
        for g in S["groups"]:
            if not g.get("id") or g.get("hidden"): continue
            mem = sorted((fx[x] for x in g["fids"] if x in fx), key=lambda f: -f[2])[:PER_PERSON]
            out.setdefault(g["id"], []).extend(cam_eyes.dq8(f[8]) for f in mem)
        S["extra"] = out
        return out


def with_album(people):
    """Farida's people with the album's faces of each named one added (a copy: her list is never changed here)"""
    ex = extra()
    if not ex: return people
    out = []
    for p in people or []:
        if isinstance(p, dict) and p.get("id") in ex:
            p = dict(p); p["emb"] = list(p.get("emb") or []) + ex[p["id"]]
        out.append(p)
    return out


def view(people, total):
    """his phone's page: the groups (no faces' numbers), each with its picture and the name it has or looks like"""
    _load()
    nm = {str(p.get("id")): str(p.get("name") or "") for p in people or [] if isinstance(p, dict)}
    with LOCK:
        gs = [{"k": g["k"], "n": g["n"], "photos": g["photos"], "id": g["id"] if g["id"] in nm else "",
               "name": nm.get(g["id"], ""), "auto": g["auto"] if g["auto"] in nm else "", "auto_name": nm.get(g["auto"], ""),
               "hidden": bool(g["hidden"]), "icon": S["icons"].get(g["k"], ""), "newest": g.get("newest", 0)} for g in S["groups"]]
        done = sum(1 for v in S["done"].values() if v >= 0)
        return {"on": S["on"], "total": int(total or 0), "done": done, "faces": len(S["faces"]), "groups": gs,
                "at": S["at"], "ran": S["ran"], "busy": S["busy"], "night": f"{NIGHT[0]:02d}:00–{NIGHT[1]:02d}:00"}


def icons(photos, crop, log=print):
    """a picture for the biggest groups (their surest, biggest face): crop(path, box at LONG) → base64 JPEG or "" """
    _load()
    with LOCK:
        fx = {f[0]: f for f in S["faces"]}
        want = [(g["k"], fx.get(g["best"])) for g in S["groups"][:ICONS]]
        keep = {k for k, _ in want}
        S["icons"] = {k: v for k, v in S["icons"].items() if k in keep}
        have = dict(S["icons"])
    made = 0
    for k, f in want:
        if not f or k in have: continue
        path = photos.get(f[1])
        if not path: continue
        try: ic = crop(path, f[4:8])
        except Exception: ic = ""
        if ic:
            with LOCK: S["icons"][k] = ic
            made += 1
    if made:
        try: save()
        except OSError: pass
    return made
