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
     "at": 0, "ran": 0, "busy": False, "last": "", "gv": 0, "extra": None, "notauto": {}, "rv": 0}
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
                for k in ("on", "done", "faces", "lab", "hide", "groups", "icons", "at", "ran", "last", "gv", "notauto", "rv"):
                    if k in o: S[k] = o[k]
        except (OSError, ValueError): pass


def save(path=None):
    path = path or PATH
    with LOCK:
        o = {k: S.get(k, {}) for k in ("on", "done", "faces", "lab", "hide", "groups", "icons", "at", "ran", "last", "gv", "notauto", "rv")}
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
        if S.get("rv") != RETRY_V:   # a new way of reading photos: the ones that couldn't be read are tried once more
            for p in [p for p, v in S["done"].items() if v == -1]: S["done"].pop(p, None)
            S["rv"] = RETRY_V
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
    with LOCK:
        fresh = S.get("gv") != GROUP_V
        if fresh: _drop_mixed(log)
        faces = sorted(S["faces"], key=lambda f: (-f[2], f[0]))
    labels = cluster([f[8] for f in faces]) if faces else []
    if labels is None or len(labels) != len(faces): return None
    by = {}
    for f, l in zip(faces, labels): by.setdefault(l, []).append(f)
    by = _merge(by)
    by = _split_known(by, people, log)
    if fresh: _drop_split(by, log)
    groups = []
    pm = _people_mids(people)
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
            if pid and votes[pid] < NAME_SHARE * len(fids): pid = ""   # a few old names don't name a whole group
            auto, by_self = "", False
            if not pid:
                mid = _middle([cam_eyes.dq8(f[8]) for f in mem[:40]])
                best, bs = "", 0.0
                for p in people or []:
                    for e in (p.get("emb") or [])[:60] if isinstance(p, dict) else []:
                        c = cam_eyes._cos(mid, e) if isinstance(e, list) and len(e) == 128 else 0.0
                        if c > bs: bs, best = c, str(p.get("id") or "")
                if bs >= LINK_TH: auto = best
                # Dec 29 he said «ما تضطرش تخليني اقولك اسم هو مين»: a group sure of one person Farida knows (her
                # middle, far above the next one, and the group not a mix) takes that name by itself; he can take it off
                if auto and len(pm) >= 2 and not any(x in hide for x in fids):   # (sure only against others to compare)
                    sims = sorted(((sum(a * b for a, b in zip(mid, m)), q) for q, m in pm.items()), reverse=True)
                    if sims[0][1] == auto and sims[0][0] >= AUTO_TH and sims[0][0] - sims[1][0] >= AUTO_GAP \
                            and _tight(mem)[1] >= 0.5 and sum(x in S.get("notauto", {}) for x in fids) * 2 <= len(fids):
                        pid, auto, by_self = auto, "", True
            top = max(mem, key=lambda f: f[3] * f[6])
            groups.append({"k": hashlib.sha1(min(fids).encode()).hexdigest()[:10], "fids": fids, "n": len(mem),
                           "photos": len(photos), "id": pid, "auto": auto, "self": by_self, "hidden": sum(x in hide for x in fids) * 2 > len(fids),
                           "best": top[0], "newest": max(f[2] for f in mem)})
        groups.sort(key=lambda g: (-g["n"], g["k"]))
        S["groups"] = groups; S["at"] = int(time.time()); S["extra"] = None
    log(f"album faces: {len(groups)} people in the album ({sum(1 for g in groups if g['id'])} named, {sum(1 for g in groups if g.get('self'))} of them by the NAS itself, "
        f"{sum(1 for g in groups if g['auto'])} that look like someone Farida knows, {sum(1 for g in groups if g['hidden'])} hidden)")
    return groups


RETRY_V = 1        # the way photos are read (1: HEIC too, Dec 30); a new one tries the unread photos once more
GROUP_V = 4        # the way of grouping (2: split groups put together, Dec 24; 3: by the joined group's own middle, Dec 28; 4: a group of two relatives split by the people Farida knows, Dec 29); a new one regroups once
MERGE_TH = 0.55   # two groups whose middles are this alike are one person (Dec 24: the first night gave 286 groups)
TIGHT = 0.55      # a face this alike to its group's middle belongs to it; a group with fewer than half such is a mix
NAME_SHARE = 0.3  # a new group takes a name when at least this share of its faces had it
MIX_SAMPLE = 200  # faces of a group read to tell a mix (the newest)


def _merge(by):
    """groups of the same person, split by the one-pass grouping (a face's look changed with the years), put together:
    the two most alike groups first, their joined middle made again after each join and compared afresh, until no two
    are ≥ MERGE_TH. Dec 28 (the tablet's thread found it): joining by pairs alone chained relatives one after another
    into one group of 8013 faces, the whole family; a joined group now answers by its own middle."""
    import heapq
    keys = sorted((k for k, v in by.items() if len(v) >= 2), key=lambda k: -len(by[k]))[:700]   # (pure Python: ≤ 700 middles)
    sm, mid, n = {}, {}, {}
    for k in keys:
        es = [cam_eyes.dq8(f[8]) for f in by[k][:60]]
        sm[k] = [sum(c) / len(es) * len(by[k]) for c in zip(*es)]; mid[k] = _middle(es); n[k] = len(by[k])   # a group weighs by all its faces
    dot = lambda a, b: sum(x * y for x, y in zip(a, b))
    ver = {k: 0 for k in keys}   # a group's middle changes when it joins: what was weighed before that is old
    heap = [(-dot(mid[a], mid[b]), a, b, 0, 0) for i, a in enumerate(keys) for b in keys[i + 1:]]
    heap = [h for h in heap if -h[0] >= MERGE_TH]; heapq.heapify(heap)
    alive, into = set(keys), {}
    while heap:
        c, a, b, va, vb = heapq.heappop(heap)
        if a not in alive or b not in alive or ver[a] != va or ver[b] != vb: continue
        ver[a] += 1
        sm[a] = [x + y for x, y in zip(sm[a], sm[b])]; n[a] += n[b]
        t = sum(v * v for v in sm[a]) ** 0.5 or 1.0; mid[a] = [v / t for v in sm[a]]
        alive.discard(b); into[b] = a
        for k in alive:
            if k != a:
                d = dot(mid[a], mid[k])
                if d >= MERGE_TH: heapq.heappush(heap, (-d, a, k, ver[a], ver[k]))
    def top(k):
        while k in into: k = into[k]
        return k
    out = {}
    for k, v in by.items(): out.setdefault(top(k), []).extend(v)
    return out


SPLIT_TH, SPLIT_GAP = 0.45, 0.06   # a face is sure of a person Farida knows when this alike, and this much more than the next one
AUTO_TH, AUTO_GAP = 0.6, 0.12   # a group names itself after a person Farida knows this sure, this far above the next one
SPLIT_SHARE = 0.15                  # a person's part of a group must hold this share of its sure faces to stand alone


def _people_mids(people):
    out = {}
    for p in people or []:
        es = [e for e in ((p.get("emb") or [])[:60] if isinstance(p, dict) else []) if isinstance(e, list) and len(e) == 128]
        if es and p.get("id"): out[str(p["id"])] = _middle(es)
    return out


def _split_known(by, people, log=print):
    """Dec 29 he said «صلّح المجموعة اللي لامّة القرايب»: a group whose faces are sure of two or more people Farida knows
    (relatives alike enough to be put together) is cut into one part each; the faces sure of nobody go to the part whose
    middle is nearest. A part smaller than SPLIT_SHARE of the sure faces stays with the others. Counts only in the log."""
    mids = _people_mids(people)
    if len(mids) < 2: return by
    dot = lambda a, b: sum(x * y for x, y in zip(a, b))
    out, cut = {}, 0
    for k, mem in by.items():
        if len(mem) < 2 * GROUP_MIN_FACES: out[k] = mem; continue
        who = []
        for f in mem:
            e = cam_eyes.dq8(f[8]); sims = sorted(((dot(e, m), pid) for pid, m in mids.items()), reverse=True)
            who.append(sims[0][1] if sims[0][0] >= SPLIT_TH and sims[0][0] - sims[1][0] >= SPLIT_GAP else "")
        sure = [w for w in who if w]; cnt = {}
        for w in sure: cnt[w] = cnt.get(w, 0) + 1
        big = [w for w, c in cnt.items() if c >= max(GROUP_MIN_FACES, SPLIT_SHARE * len(sure))]
        if len(big) < 2: out[k] = mem; continue
        parts = {w: [f for f, x in zip(mem, who) if x == w] for w in big}
        pm = {w: _middle([cam_eyes.dq8(f[8]) for f in v[:200]]) for w, v in parts.items()}
        for f, x in zip(mem, who):
            if x in parts: continue
            e = cam_eyes.dq8(f[8]); parts[max(pm, key=lambda w: dot(e, pm[w]))].append(f)
        for w, v in parts.items(): out[f"{k}~{w}"] = v
        cut += 1
    if cut: log(f"album faces: {cut} group(s) held relatives: cut by the people Farida knows")
    return out


def _tight(mem):
    """(the group's middle, the share of its faces close to it) from its newest faces"""
    es = [cam_eyes.dq8(f[8]) for f in sorted(mem, key=lambda f: -f[2])[:MIX_SAMPLE]]
    if not es: return None, 0.0
    m = _middle(es)
    return m, sum(1 for e in es if sum(x * y for x, y in zip(m, e)) >= TIGHT) / len(es)   # (dq8 faces are unit long)


def _drop_split(by, log=print):
    """after a new way of grouping: a named group whose faces went to several new groups (none holding 80% of them) was
    more than one person: its name is taken off them all, he names the new groups again (Dec 28). Counts only."""
    where = {f[0]: k for k, mem in by.items() for f in mem}; dropped = 0
    with LOCK:
        for g in S["groups"]:
            if not g.get("id"): continue
            parts = {}
            for x in g["fids"]:
                if x in where: parts[where[x]] = parts.get(where[x], 0) + 1
            if parts and max(parts.values()) < 0.8 * sum(parts.values()):
                for x in g["fids"]:
                    if S["lab"].get(x) == g["id"]: S["lab"].pop(x, None)
                dropped += 1
    if dropped: log(f"album faces: {dropped} named group(s) came apart into several people: their name taken off, to be named again")


def _drop_mixed(log=print):
    """before a new way of grouping: a name he gave a group that was a mix of people is taken off its faces (else every
    part of it would keep that name); he names the new groups again. Counts only."""
    fx = {f[0]: f for f in S["faces"]}; dropped = 0
    for g in S["groups"]:
        if not g.get("id"): continue
        _, share = _tight([fx[x] for x in g["fids"] if x in fx])
        if share < 0.5:
            for x in g["fids"]:
                if S["lab"].get(x) == g["id"]: S["lab"].pop(x, None)
            dropped += 1
    if dropped: log(f"album faces: {dropped} named group(s) were a mix of people: their name taken off, to be named again")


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
        if not pid and g.get("self"): S.setdefault("notauto", {}).update({x: 1 for x in g["fids"]})   # he took off the NAS's own name: not again
        g["id"], g["auto"], g["self"] = pid, "", False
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
            mem = [fx[x] for x in g["fids"] if x in fx]
            m, share = _tight(mem)
            if m is None or share < 0.5: continue   # a mix of people lends the cameras nothing (Dec 28)
            near = [f for f in sorted(mem, key=lambda f: -f[2])[:MIX_SAMPLE]
                    if sum(x * y for x, y in zip(m, cam_eyes.dq8(f[8]))) >= TIGHT]
            out.setdefault(g["id"], []).extend(cam_eyes.dq8(f[8]) for f in near[:PER_PERSON])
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
               "hidden": bool(g["hidden"]), "self": bool(g.get("self")), "icon": S["icons"].get(g["k"], ""), "newest": g.get("newest", 0)} for g in S["groups"]]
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
