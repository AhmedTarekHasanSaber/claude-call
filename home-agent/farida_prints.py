"""one picture of a camera's event, chosen so the event itself is clear (he said Dec 31: when her news tells of motion on the cameras while he slept, she shows one clear picture of each, laid out like an
instant camera's print with its time under it; «clear» = the sharpest, nearest look at the one who passed, never just any frame). The cameras' own eyes (cam_eyes: a person and where he stands, the faces)
look at the event's clips here in the house; nothing leaves it. Used by farida_news.py; the page draws the print (news.js)."""
import subprocess

import cam_eyes

SIDE, N1, N2, OUT = .34, 16, 9, 720   # the crop is never narrower than this of the frame's height; frames looked at along an event, then around the best moments; the picture's side


def _ff(args, data=None, timeout=60):
    return subprocess.run(["nice", "-n", "15", "ffmpeg", "-v", "error", *args], input=data, capture_output=True, timeout=timeout).stdout


def split(b):
    """JPEGs one after another → a list"""
    out, i = [], 0
    while True:
        s = b.find(b"\xff\xd8\xff", i); e = b.find(b"\xff\xd9", s) if s >= 0 else -1
        if e < 0: return out
        out.append(b[s:e + 2]); i = e + 2


def whole(fp, ss, span, n=N2):
    """n frames of the clip as sharp as it was filmed (1920 wide at most), in RAM"""
    return split(_ff(["-ss", f"{max(0.0, ss):.2f}", "-t", f"{span:.2f}", "-i", fp, "-vf", f"fps={n / span:.4f},scale='min(1920,iw)':-2", "-frames:v", str(n), "-q:v", "2", "-f", "image2pipe", "-c:v", "mjpeg", "-"]))


def near(g):
    """how well a person stands in a frame (0 = nobody): how sure, how big, and not cut by the frame's edge"""
    b, (w, h) = g.get("b"), (g.get("sz") or [0, 0])[:2]
    if not b or not w or not h or float(g.get("p") or 0) < cam_eyes.PERSON_MIN: return 0.0
    x, y, bw, bh = b; cut = (x <= .01 * w) + (x + bw >= .99 * w) + (y <= .01 * h)
    return float(g["p"]) * min(.3, max(0, bw * bh) / (w * h)) ** .5 * .72 ** cut


def square(b, sz):
    """the print's square around the person: all of him with some room, inside the frame → (x, y, side)"""
    (x, y, w, h), (W, H) = b, sz[:2]
    s = int(min(W, H, max(h * 1.22, w * 1.5, H * SIDE))); clamp = lambda v, m: int(max(0, min(m, v)))
    return clamp(x + w / 2 - s / 2, W - s), clamp(y + h / 2 - s / 2, H - s), s


def cut(jpg, b, sz):
    x, y, s = square(b, sz)
    return _ff(["-i", "pipe:0", "-vf", f"crop={s}:{s}:{x}:{y},scale={OUT}:{OUT}", "-frames:v", "1", "-q:v", "4", "-f", "image2pipe", "-c:v", "mjpeg", "-"], jpg)


def face(l, b, W):
    """0..1: a face to be seen in the person's box"""
    x, y, w, h = b; best = 0.0
    for f in l or []:
        try: fx, fy, fw, fh = [float(v) for v in f["b"][:4]]
        except (KeyError, TypeError, ValueError): continue
        if x <= fx + fw / 2 <= x + w and y <= fy + fh / 2 <= y + h: best = max(best, float(f.get("s") or 0) * min(1.0, fw / (.035 * W)))
    return min(1.0, best)


def best(clips, eyes=cam_eyes, whole=whole, cut=cut):
    """clips = [{"fp", "ss", "span", ...}] of one event → (JPEG, its clip, the second in it, numbers for the log), None = nobody clear in it, False = the eyes don't answer (again later)"""
    seen, blind = [], False
    for c in clips:
        fr = eyes.frames(c["fp"], c["span"], n=N1, ss=c["ss"]); got = eyes.look(fr)
        if got is None: return False
        for i, g in enumerate(got):
            if not isinstance(g, dict): continue
            if float(g.get("p") or 0) >= eyes.PERSON_MIN and not g.get("b"): blind = True   # (older eyes: where he stands isn't said yet)
            if near(g): seen.append((near(g), c, c["ss"] + (i + .5) * c["span"] / len(got)))
    if not seen: return False if blind else None
    seen.sort(key=lambda s: -s[0]); top = []
    for x in seen:   # the three best moments, side by side at most: a face turns to the camera for a second only
        if len(top) < 3 and all(x[1] is not y[1] or abs(x[2] - y[2]) > 2 for y in top): top.append(x)
    l = []
    for _, c, sec in top:
        a = max(0.0, sec - 1.5); fr = whole(c["fp"], a, 3.0); got = eyes.look(fr); ff = eyes.look_faces(fr) or []
        if got is None: return False
        for i, g in enumerate(got):
            if isinstance(g, dict) and near(g):
                f = face(ff[i] if i < len(ff) else [], g["b"], g["sz"][0]); l.append((near(g) * (1 + .9 * f), fr[i], g, c, a + (i + .5) * 3.0 / len(got), f))
    l.sort(key=lambda s: -s[0]); done = []
    for s, j, g, c, sec, f in l[:6]:
        b = cut(j, g["b"], g["sz"])
        if len(b) > 4000: done.append((s, b, g, c, sec, f))
    if not done: return None
    most = max(len(d[1]) for d in done)   # a blurred look packs smaller than a sharp one of the same size: the file's own size says how sharp it is
    s, b, g, c, sec, f = max(done, key=lambda d: d[0] * (len(d[1]) / most) ** .8)
    return b, c, sec, {"p": round(float(g["p"]), 2), "tall": round(g["b"][3] / g["sz"][1], 2), "face": round(f, 2), "kb": len(b) // 1024}
