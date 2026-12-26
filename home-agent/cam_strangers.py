"""Faces the cameras saw and nobody knows (Dec 26, cameras thread; he asked: «شخص مش معروف» shows, and he adds it from
his phone with one tap).

Each event's faces that match nobody in Farida's people list are kept here, in RAM only: the face's numbers (128 bytes)
and a 96 px picture, for the last 3 days, 40 at most. «الكليبات» marks the event's «شخص مش معروف» with a «+»; his tap
shows the picture, and he gives it a name (someone Farida knows, or a new one) or says «مش مهم».

A face he named lends its numbers to that person for the cameras: /data/cam_named.json (mode 600, a few faces a person,
written only on his tap). Farida's own list is never changed here (a new name is made as a person with no face yet,
like a name given in «وشوش من الألبوم»). Names and pictures never reach a log: counts only."""
import base64, collections, hashlib, json, os, threading, time

import cam_eyes

NAMED = "/data/cam_named.json"
KEEP_S = 3 * 86400      # a stranger is kept this long (RAM)
MAX = 40                # strangers kept at most
PER_PERSON = 12         # faces a named stranger lends a person (the newest)
PIC_MAX = 11500         # one 96 px JPEG, base64

S = collections.OrderedDict()   # sid -> {"t0", "t1", "clip", "e": [q8], "pic"}
LOCK = threading.RLock()
_named = {"v": None}


def _load_named(path=None):
    if _named["v"] is None:
        try:
            with open(path or NAMED, encoding="utf-8") as fh: o = json.load(fh)
            _named["v"] = {str(k): [x for x in v if isinstance(x, str)] for k, v in o.items() if isinstance(v, list)} if isinstance(o, dict) else {}
        except (OSError, ValueError): _named["v"] = {}
    return _named["v"]


def _save_named(path=None):
    path = path or NAMED; tmp = path + ".tmp"
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as fh: json.dump(_named["v"] or {}, fh, separators=(",", ":"))
    os.replace(tmp, path)


def _prune(now=None):
    now = now or time.time()
    for k in [k for k, v in S.items() if now - v["t1"] > KEEP_S]: S.pop(k, None)
    while len(S) > MAX: S.popitem(last=False)


def add(clip, t0, t1, faces, crop):
    """faces: [{"e": 128 floats, "fi": frame index, "b": box}] that matched nobody; crop(fi, box) -> base64 JPEG or "".
    A face like one already kept (the same person seen again) adds to that one. -> the sids of this event."""
    good = [f for f in faces or [] if isinstance(f.get("e"), list) and len(f["e"]) == 128]
    pics = []
    for f in good:   # (ffmpeg outside the lock: the clips list reads the strangers meanwhile)
        try: pic = crop(f.get("fi", 0), f.get("b")) or ""
        except Exception: pic = ""
        pics.append(pic if len(pic) <= PIC_MAX else "")
    out = []
    with LOCK:
        _prune()
        for f, pic in zip(good, pics):
            e = f["e"]
            sid = next((k for k, v in S.items() if any(cam_eyes._cos(e, cam_eyes.dq8(x)) >= cam_eyes.SAME for x in v["e"][:3])), None)
            if sid:
                v = S[sid]; v["e"] = ([cam_eyes.q8(e)] + v["e"])[:6]; v["t0"], v["t1"] = min(v["t0"], t0), max(v["t1"], t1)
                v.setdefault("ev", []).append([t0, t1]); v["ev"] = v["ev"][-20:]
                if not v.get("pic"): v["pic"] = pic
                S.move_to_end(sid)
            else:
                sid = hashlib.sha1(f"{clip}:{t0}:{len(out)}:{time.time()}".encode()).hexdigest()[:10]
                S[sid] = {"t0": t0, "t1": t1, "clip": clip, "e": [cam_eyes.q8(e)], "pic": pic, "ev": [[t0, t1]]}
            if sid not in out: out.append(sid)
        _prune()
    return out


def within(t0, t1):
    """the strangers seen in an event (t0..t1) still kept, with a picture"""
    with LOCK:
        return [k for k, v in S.items() if v.get("pic") and any(a < t1 and t0 < b for a, b in v.get("ev") or [[v["t0"], v["t1"]]])]


def get(sid):
    with LOCK:
        v = S.get(str(sid or ""))
        if not v: raise ValueError("الوش ده مبقاش موجود (بيتشال بعد ٣ أيام)")
        return {"sid": str(sid), "t": int(v["t1"]), "pic": v["pic"], "n": len(v.get("ev") or [])}


def name(sid, pid, path=None):
    """he said who it is: its faces lend the cameras that person; it leaves the strangers"""
    if not pid: raise ValueError("اكتب اسمه الأول")
    with LOCK:
        v = S.pop(str(sid or ""), None)
        if not v: raise ValueError("الوش ده مبقاش موجود (بيتشال بعد ٣ أيام)")
        nm = _load_named(path)
        nm[pid] = (v["e"] + nm.get(pid, []))[:PER_PERSON]
        _save_named(path)


def forget(sid):
    with LOCK: S.pop(str(sid or ""), None)


def drop_person(pid, path=None):
    """Farida forgot someone: the faces he gave from the cameras go too"""
    with LOCK:
        nm = _load_named(path)
        if nm.pop(str(pid), None) is not None: _save_named(path)


def with_named(people, path=None):
    """Farida's people with the faces he named from the cameras added (a copy: her list is never changed here)"""
    with LOCK: nm = dict(_load_named(path))
    if not nm: return people
    out = []
    for p in people or []:
        if isinstance(p, dict) and p.get("id") in nm:
            p = dict(p); p["emb"] = list(p.get("emb") or []) + [cam_eyes.dq8(x) for x in nm[p["id"]]]
        out.append(p)
    return out


def count():
    with LOCK: return len(S)
