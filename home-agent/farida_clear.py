"""Only pictures with a clear face stay in her people (Jan 2, he sent one of a face half under a pillow, blurred, «فريدة بتتعرفه من الصورة دي 12%»:
«الصور اللي متقدرش تميز فيها ملامح وجه احذفها فورا عشان متعملش لخبطه فالتعرف عالوجوه و الشخصيات»).

Each kept picture is looked at again in the house, by the same YuNet her tablet sees with (the cameras' eyes, only asked): how sure it is that this is a
face (`s`), how wide (`w`, of the picture's 192 px), how sharp it is inside the face (`f`: 0 flat .. ), and how many of the person's other pictures it agrees with (`pct`,
farida_looks.py). Under the line = the look goes, picture and numbers, and never comes back (`drop`). The best one of a person always stays.
Everything in RAM; the line in /data/farida_clear.json. Numbers and counts only in logs, never a name or a picture."""
import io, json, math, os, subprocess, tarfile, threading, time
import farida_name   # its folder on the HDDs (/volume2)

PATH = "/data/farida_clear.json"
LINE = {"on": 0, "pct": 50, "s": 0.0, "w": 0, "f": 0.0, "first": 0, "held": 0}   # first = the big first look is done, held = when pictures were last put aside on the HDDs; over pct % = stays («أحسن صور عنده نسبه التعرف فيها عالوجه فوق ال ٥٠%»); under it, it goes when its s / w / f is under these
N, DAYS = 64, 7
seen = {}              # look key -> {s, w, f}
S = {"busy": "", "last": "", "gone": 0, "start": time.time()}


def line():
    try:
        with open(PATH) as fh: d = json.load(fh)
        return {k: float(d.get(k, v)) for k, v in LINE.items()} if isinstance(d, dict) else dict(LINE)
    except (OSError, ValueError, TypeError): return dict(LINE)


def keep(d):
    tmp = PATH + ".tmp"
    with open(os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w") as fh: json.dump(d, fh)
    os.replace(tmp, PATH)


def sharp(g, n=N):
    """gray bytes n x n -> how much fine detail there is next to the whole contrast (so a dark room isn't «blurred»)"""
    m = sum(g) / len(g); var = sum((x - m) ** 2 for x in g) / len(g); t = 0
    for y in range(1, n - 1):
        o = y * n
        for i in range(o + 1, o + n - 1): v = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - n] - g[i + n]; t += v * v
    return round(100 * math.sqrt(t / (n - 2) ** 2 / (var + 25)), 1)


def gray(jpg, box, run=subprocess.run):
    """the face's own square (without the hair and the room), as gray bytes"""
    x, y, w, h = box; a, b = max(0, int(x + w * .1)), max(0, int(y + h * .1)); w, h = max(8, int(w * .8)), max(8, int(h * .8))
    r = run(["nice", "-n", "15", "ffmpeg", "-v", "error", "-i", "pipe:0", "-vf", f"crop='min({w},iw-{a})':'min({h},ih-{b})':{a}:{b},scale={N}:{N}:flags=area,format=gray", "-frames:v", "1", "-f", "rawvideo", "-"],
            input=jpg, capture_output=True, timeout=20)
    return r.stdout if r.returncode == 0 and len(r.stdout) == N * N else None


def room(jpg, run=subprocess.run):
    """the same picture with a grey border round it: a face that fills its picture, or is cut by its edge, is often missed without one (Jan 2: 29 of those she knows him best by)"""
    r = run(["nice", "-n", "15", "ffmpeg", "-v", "error", "-i", "pipe:0", "-vf", "pad=iw*2:ih*2:iw/2:ih/2:gray", "-frames:v", "1", "-q:v", "2", "-f", "image2pipe", "-c:v", "mjpeg", "-"], input=jpg, capture_output=True, timeout=20)
    return r.stdout if r.returncode == 0 and r.stdout[:2] == b"\xff\xd8" else None


def measure(jpgs, eyes, g=gray, room=room):
    """[{s, w, f} | None (could not be measured)] or None when the eyes don't answer"""
    got = eyes(jpgs)
    if got is None or len(got) != len(jpgs): return None
    jpgs, got = list(jpgs), list(got); no = [i for i, ff in enumerate(got) if not [x for x in ff or [] if isinstance(x, dict) and x.get("b")]]
    wide = [(i, r) for i in no if (r := room(jpgs[i]))]
    if wide:
        again = eyes([r for _, r in wide])
        if again is None or len(again) != len(wide): return None
        for (i, r), ff in zip(wide, again): jpgs[i], got[i] = r, ff
    out = []
    for j, ff in zip(jpgs, got):
        ff = [x for x in ff or [] if isinstance(x, dict) and x.get("b")]
        if not ff: out.append({"s": 0.0, "w": 0, "f": 0.0}); continue   # no face is found in it at all
        b = max(ff, key=lambda x: x["w"]); px = g(j, b["b"])
        out.append({"s": float(b["s"]), "w": int(b["w"]), "f": sharp(px)} if px else None)
    return out


def bad(m, pct, l):
    """is this picture under the line"""
    if (pct or 0) > l["pct"]: return False   # his word: what she knows the person by, over 50%, stays whatever it looks like
    return not m["s"] or (   # (no face is found in it at all)
        m["s"] < l["s"] or m["w"] < l["w"] or m["f"] < l["f"])


def aside(files, ssh=None, now=None):
    """[(name, bytes)] -> one file on the HDDs, for 7 days, before they go (the big first look: if it took one it shouldn't have, it can be put back by hand). False = not kept: then nothing goes"""
    bio = io.BytesIO(); now = int(now or time.time())
    with tarfile.open(fileobj=bio, mode="w") as tf:
        for n, b in files: ti = tarfile.TarInfo(n); ti.size = len(b); ti.mode = 0o600; ti.mtime = now; tf.addfile(ti, io.BytesIO(b))
    b = bio.getvalue(); D = farida_name.HDD_DIR + "/cleared"
    try: rc, out = (ssh or farida_name._ssh)(f"{farida_name.ready_cmd()} && umask 077 && mkdir -p {D} && cat > {D}/{now}.tar && wc -c < {D}/{now}.tar", b, timeout=120)
    except Exception: return False
    return rc == 0 and out.decode("utf-8", "replace").split()[-1:] == [str(len(b))]


def empty(ssh=None, now=None):
    """what was put aside more than 7 days ago goes for good; the HDDs are asked only then"""
    l = line(); now = now or time.time()
    if not l["held"] or now - l["held"] < DAYS * 86400 + 3600: return False
    try: rc, _ = (ssh or farida_name._ssh)(f"rm -rf {farida_name.HDD_DIR}/cleared && [ ! -e {farida_name.HDD_DIR}/cleared ]", b"", timeout=60)
    except Exception: return False
    if rc == 0: keep({**line(), "held": 0})
    return rc == 0


def worst(keys, pct, l):
    """a person's look keys -> those that go; never all of them: the best stays"""
    know = [k for k in keys if seen.get(k)]
    out = [k for k in know if bad(seen[k], pct.get(k), l)]
    if out and len(out) == len(keys):
        best = max(out, key=lambda k: (pct.get(k) or 0, seen[k]["s"], seen[k]["f"])); out.remove(best)
    return out


def _q(l): l = sorted(l); return "/".join(f"{l[min(len(l) - 1, int(q * len(l)))]:g}" for q in (0, .05, .1, .25, .5, .9)) if l else "-"


def report(people, pcts, l=None):
    """numbers only: how the pictures spread, and how many would go at the line"""
    l = l or line(); out = [f"line {json.dumps(l)} · measured {len(seen)} · gone {S['gone']} · {S['busy'] or 'idle'} {S['last']} {S.get('some', '')}"]; rows = []
    for i, p in enumerate(people):
        ks = p.get("lk") or []; pc = pcts(p["id"]); m = [(seen[k], pc.get(k)) for k in ks if seen.get(k)]; rows += m
        out.append(f"{i} {str(p.get('role'))[:3]} {len(ks)} looks, {len(m)} measured, no face {sum(x['s'] == 0 for x, _ in m)}, go {len(worst(ks, pc, l))}: s {_q([x['s'] for x, _ in m])} f {_q([x['f'] for x, _ in m])}")
    for a, b in ((0, 5), (6, 15), (16, 30), (31, 60), (61, 100)):
        m = [x for x, q in rows if q is not None and a <= q <= b]; out.append(f"pct {a}-{b}: {len(m)} pictures, no face {sum(x['s'] == 0 for x in m)}, s {_q([x['s'] for x in m])} w {_q([x['w'] for x in m])} f {_q([x['f'] for x in m])}")
    return "\n".join(out)
