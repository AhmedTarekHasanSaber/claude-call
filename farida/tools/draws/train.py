"""Teach the drawing recogniser. Usage: python3.11 train.py <data-dir> <model-dir> [minutes, 31] [--resume]
The picture made from the strokes (raster) must stay the same as in assets/what.js: export.py checks it.
Drawings the set has no class for (stick people, a kite, writing...) are made up here."""
import glob, math, os, sys, time

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from labels import L

IDS = list(L)
SIZE, MARGIN, STEP, MOST = 32, 2, 0.5, 4000
CH = 3


# ---------------------------------------------------------------- made-up drawings
def arc(cx, cy, rx, ry=None, a=0.0, b=2 * math.pi, n=24):
    t = np.linspace(a, b, n)
    return np.stack([cx + rx * np.cos(t), cy + (rx if ry is None else ry) * np.sin(t)], 1)


def seg(*p):
    return np.array(p, float)


def g_stickman(r):
    hx, hy, h = 0.0, 0.0, r.uniform(14, 34)
    neck = hy + h
    body = r.uniform(50, 100)
    lean = r.uniform(-15, 15)
    hip = np.array([hx + lean, neck + body])
    s = [arc(hx, hy, h * r.uniform(.8, 1.1), h, a=r.uniform(0, 6), n=20)]
    s[0] = arc(hx, hy, h * r.uniform(.8, 1.15), h, a=(a0 := r.uniform(0, 6)), b=a0 + r.uniform(5.8, 6.8))
    if r.random() < .15:  # a triangle dress
        w = r.uniform(25, 50)
        s.append(seg((hx, neck), (hip[0] - w, hip[1]), (hip[0] + w, hip[1]), (hx, neck)))
    elif r.random() < .1:  # a box body
        w = r.uniform(12, 30)
        s.append(seg((hx - w, neck), (hx + w, neck), (hip[0] + w, hip[1]), (hip[0] - w, hip[1]), (hx - w, neck)))
    else:
        s.append(seg((hx, neck), tuple(hip)))
    sh = np.array([hx, neck]) + (hip - [hx, neck]) * r.uniform(.12, .4)
    for side in (-1, 1):
        al, aa = r.uniform(30, 70), r.uniform(-1.1, 1.2)
        end = sh + al * np.array([side * math.cos(aa), math.sin(aa)])
        mid = (sh + end) / 2 + r.normal(0, 7, 2)
        s.append(seg(tuple(sh), tuple(mid), tuple(end)))
        if r.random() < .35:
            for d in (-.6, 0, .6):
                s.append(seg(tuple(end), tuple(end + 10 * np.array([side * math.cos(aa + d), math.sin(aa + d)]))))
        ll, la = r.uniform(40, 85), r.uniform(.1, .8)
        foot = hip + ll * np.array([side * math.sin(la), math.cos(la)])
        leg = [tuple(hip), tuple((hip + foot) / 2 + r.normal(0, 6, 2)), tuple(foot)]
        if r.random() < .4:
            leg.append((foot[0] + side * r.uniform(8, 18), foot[1]))
        s.append(seg(*leg))
    if r.random() < .6:  # a face
        for side in (-1, 1):
            s.append(arc(hx + side * h * .35, hy - h * .2, h * .07, n=6))
        if r.random() < .8:
            s.append(arc(hx, hy + h * .1, h * .5, h * .4, .5, 2.6, 8))
    if r.random() < .3:  # hair
        for _ in range(int(r.integers(3, 10))):
            a = r.uniform(3.5, 5.9)
            s.append(seg((hx + h * math.cos(a), hy + h * math.sin(a)), (hx + h * 1.5 * math.cos(a), hy + h * 1.5 * math.sin(a) + r.uniform(0, 12))))
    return s


def g_worm(r):
    n, w = 60, r.uniform(1.2, 3.5)
    x = np.linspace(0, 200, n)
    amp = r.uniform(8, 30)
    y = amp * np.sin(x / 200 * w * 2 * math.pi + r.uniform(0, 6))
    top = np.stack([x, y], 1)
    if r.random() < .3:
        s = [top]
    else:
        t = r.uniform(10, 24)
        bot = top + [0, t]
        s = [top, bot, arc(200, y[-1] + t / 2, t / 2, t / 2, -math.pi / 2, math.pi / 2, 8), seg(tuple(top[0]), (-8, y[0] + t / 2), tuple(bot[0]))]
    if r.random() < .7:
        s.append(arc(192, y[-1] + 3, 2, n=6))
    if r.random() < .3:
        for i in range(8, 56, 8):
            s.append(seg((x[i], y[i]), (x[i], y[i] + 16)))
    return s


def g_heart(r):
    t = np.linspace(0, 2 * math.pi, 48)
    x = 16 * np.sin(t) ** 3
    y = -(13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t))
    p = np.stack([x, y], 1) * 6 * [r.uniform(.8, 1.3), r.uniform(.8, 1.2)]
    if r.random() < .5:  # drawn as two halves, or with round lobes
        s = [p[:25], p[24:][::-1]]
    else:
        k = int(r.integers(0, 48))
        s = [np.concatenate([p[k:], p[1:k + int(r.integers(1, 4))]])]
    if r.random() < .12:  # an arrow through it
        s += [seg((-130, 60), (130, -60)), seg((105, -65), (130, -60), (115, -35))]
    if r.random() < .1:
        s.append(p * .55)
    return s


def g_rocket(r):
    w, h = r.uniform(18, 40), r.uniform(70, 150)
    top = -r.uniform(30, 60)
    nose = arc(0, 0, w, -top, math.pi, 2 * math.pi, 16) if r.random() < .5 else seg((-w, 0), (0, top), (w, 0))
    s = [nose, seg((-w, 0), (-w, h)), seg((w, 0), (w, h)), seg((-w, h), (w, h))]
    if r.random() < .3:
        s.append(seg((-w, 0), (w, 0)))
    f = r.uniform(18, 38)
    for side in (-1, 1):
        s.append(seg((side * w, h - f * 1.3), (side * (w + f), h + f * .4), (side * w, h)))
    for i in range(int(r.integers(0, 3))):
        s.append(arc(0, h * (.25 + .3 * i), w * .45))
    if r.random() < .75:  # flame
        k = int(r.integers(2, 5))
        x = np.linspace(-w * .8, w * .8, 2 * k + 1)
        y = h + np.where(np.arange(2 * k + 1) % 2 == 1, r.uniform(30, 65), 4)
        s.append(np.stack([x, y], 1))
    a = r.uniform(-.8, .8) if r.random() < .3 else 0
    R = np.array([[math.cos(a), math.sin(a)], [-math.sin(a), math.cos(a)]])
    return [q @ R for q in s]


def g_balloon(r):
    def one(cx, cy):
        rx, ry = r.uniform(30, 55), r.uniform(38, 70)
        a0 = math.pi / 2 + r.uniform(-.2, .2)
        out = [arc(cx, cy, rx, ry, a0, a0 + r.uniform(6, 6.6), 28)]
        b = cy + ry
        if r.random() < .5:
            out.append(seg((cx, b), (cx - 7, b + 10), (cx + 7, b + 10), (cx, b)))
        y = np.linspace(b + 8, b + r.uniform(60, 130), 20)
        out.append(np.stack([cx + r.uniform(0, 12) * np.sin((y - b) / r.uniform(8, 20)), y], 1))
        if r.random() < .25:
            out.append(arc(cx - rx * .4, cy - ry * .4, rx * .3, ry * .3, 3.3, 4.6, 6))
        return out

    s = one(0, 0)
    if r.random() < .2:
        for i in range(int(r.integers(1, 3))):
            s += one((i * 2 - 1) * r.uniform(60, 90), r.uniform(-30, 30))
    return s


def g_kite(r):
    w, u, d = r.uniform(30, 60), r.uniform(35, 65), r.uniform(55, 110)
    s = [seg((0, -u), (w, 0), (0, d), (-w, 0), (0, -u))]
    if r.random() < .85:
        s += [seg((0, -u), (0, d)), seg((-w, 0), (w, 0))]
    y = np.linspace(d, d + r.uniform(60, 140), 30)
    x = r.uniform(8, 22) * np.sin((y - d) / r.uniform(9, 18)) + (y - d) * r.uniform(-.5, .5)
    s.append(np.stack([x, y], 1))
    for i in range(6, 28, int(r.integers(6, 11))):
        if r.random() < .75:
            s.append(seg((x[i] - 9, y[i] - 6), (x[i] + 9, y[i] + 6), (x[i] + 9, y[i] - 6), (x[i] - 9, y[i] + 6), (x[i] - 9, y[i] - 6)))
    a = r.uniform(-.7, .7)
    R = np.array([[math.cos(a), math.sin(a)], [-math.sin(a), math.cos(a)]])
    return [q @ R for q in s]


def g_ball(r):
    R = 80.0
    a0 = r.uniform(0, 6)
    s = [arc(0, 0, R, R * r.uniform(.9, 1.1), a0, a0 + r.uniform(5.9, 6.8), 40)]
    k = int(r.integers(0, 4))
    if k == 0:  # two bent lines
        s += [arc(-R * 1.25, 0, R, R, -.65, .65, 14), arc(R * 1.25, 0, R, R, 2.5, 3.8, 14)]
    elif k == 1:  # one or two lines across
        s.append(arc(0, -R * .9, R * 1.3, R * 1.2, .9, 2.25, 14))
        if r.random() < .5:
            s.append(arc(0, R * .9, R * 1.3, R * 1.2, 4.05, 5.4, 14))
    elif k == 2:  # a cross and curves
        s += [seg((-R, 0), (R, 0)), seg((0, -R), (0, R))]
        if r.random() < .5:
            s += [arc(-R, 0, R * .7, R * .72, -.8, .8, 10), arc(R, 0, R * .7, R * .72, 2.34, 3.94, 10)]
    else:  # a band
        for dy in (-.25, .25):
            s.append(arc(0, R * dy - R * .2, R * .97, R * .35, .1, 3.04, 14))
    return s


def g_scribble(r):
    k = int(r.integers(0, 4))
    if k == 0:  # wandering
        n = int(r.integers(30, 120))
        a = np.cumsum(r.normal(0, r.uniform(.4, 1.3), n))
        return [np.cumsum(np.stack([np.cos(a), np.sin(a)], 1) * 12, 0)]
    if k == 1:  # back and forth
        n = int(r.integers(10, 40))
        x = np.where(np.arange(n) % 2 == 0, 0, 160) + r.normal(0, 22, n)
        y = np.linspace(0, r.uniform(40, 170), n) + r.normal(0, 8, n)
        return [np.stack([x, y], 1)]
    if k == 2:  # loops going round
        t = np.linspace(0, r.uniform(20, 60), 300)
        return [np.stack([60 * np.cos(t) + t * r.uniform(0, 4) + r.normal(0, 2, 300), 60 * np.sin(t) * r.uniform(.4, 1) + 20 * np.sin(t / 3.3)], 1)]
    return [r.uniform(0, 200, (int(r.integers(3, 12)), 2)) for _ in range(int(r.integers(1, 6)))]


def _g(s):
    """a letter written as 'x,y x,y;x,y ...' on a 10x10 box"""
    return [np.array([[float(v) for v in q.split(",")] for q in part.split()]) for part in s.split(";")]


GLYPHS = [_g(s) for s in (
    "0,10 5,0 10,10;2,6 8,6", "0,0 0,10 7,9 7,6 0,5 7,4 6,1 0,0", "10,1 4,0 0,5 4,10 10,9", "0,0 0,10 7,8 9,5 7,2 0,0", "9,0 0,0 0,10 9,10;0,5 7,5",
    "0,10 0,0 5,6 10,0 10,10", "0,10 0,0 10,10 10,0", "5,0 0,3 0,7 5,10 10,7 10,3 5,0", "0,0 10,0;5,0 5,10", "0,0 5,10 10,0", "0,0 10,10;10,0 0,10",
    "2,3 5,0 5,10;2,10 8,10", "1,2 5,0 9,2 8,5 0,10 10,10", "1,1 8,0 4,4 9,7 5,10 0,9", "7,10 7,0 0,7 10,7", "9,0 1,0 1,4 8,4 9,8 5,10 0,9",
    "8,0 2,4 1,8 5,10 9,7 6,5 2,6", "0,0 10,0 3,10", "5,0 2,2 5,5 8,8 5,10 2,8 5,5 8,2 5,0", "5,0 5,10", "0,0 3,4 5,0 6,4 10,0", "1,0 1,7 4,10 8,8 9,4;9,4 9,10",
    "10,2 9,8 5,9 1,8 0,3;5,4 5,4.6", "10,6 7,9 3,9 0,6;5,1 5,1.6;7,1 7,1.6", "8,0 3,3 8,5 2,10", "2,2 5,0 8,3 4,5 9,10 0,9", "10,5 6,3 4,6 7,8 10,5 9,9 0,10", "0,2 3,8 8,8 10,2;5,11 5,11.6",
    "9,0 8,8 0,9", "1,2 8,2 4,6 8,9", "3,0 5,0;6,3 1,9 9,9")]


def g_writing(r):
    s = []
    if r.random() < .5:  # separate letters and digits, in one or two rows
        rows = 1 if r.random() < .8 else 2
        for row in range(rows):
            x = 0.0
            for _ in range(int(r.integers(2 if rows == 2 else 3, 9))):
                g = GLYPHS[int(r.integers(len(GLYPHS)))]
                w, h = r.uniform(.6, 1.1) * 2.2, r.uniform(.8, 1.3) * 3
                for q in g:
                    s.append(q * [w, h] + [x, row * 48] + r.normal(0, 1.4, q.shape))
                x += 10 * w + r.uniform(3, 12)
    else:  # joined, Arabic-like: a base line with teeth, loops, tails and dots
        x = 0.0
        for _ in range(int(r.integers(1, 4))):
            pts, dots = [(x, r.uniform(-30, 0))], []
            for _ in range(int(r.integers(2, 7))):
                k, w = int(r.integers(0, 6)), r.uniform(12, 30)
                if k == 0:
                    pts += [(x + w * .5, 0), (x + w * .6, -r.uniform(9, 18)), (x + w * .7, 0)]
                elif k == 1:
                    pts += [(x + w * .7, 0)] + [tuple(p) for p in arc(x + w * .7, -7, 7, 7, math.pi / 2, -1.5 * math.pi, 10)]
                elif k == 2:
                    pts += [(x + w * .3, 0), (x + w * .6, -r.uniform(25, 48)), (x + w * .62, 0)]
                elif k == 3:
                    pts += [(x + w * .2, 8), (x + w * .5, r.uniform(14, 24)), (x + w * .9, 4)]
                else:
                    pts += [(x + w * .5, r.uniform(-4, 4))]
                if r.random() < .4:
                    for j in range(int(r.integers(1, 4))):
                        dy = -r.uniform(18, 26) if r.random() < .65 else r.uniform(10, 18)
                        dots.append(seg((x + w * .4 + j * 5, dy), (x + w * .4 + j * 5 + 1, dy + 1)))
                x += w
                pts.append((x, 0))
            s += [np.array(pts) + r.normal(0, 1.2, (len(pts), 2))] + dots
            x += r.uniform(8, 25)
    return s


MADE = {"stickman": ("person", g_stickman, 5000), "worm": ("snake", g_worm, 1500), "heart": ("heart", g_heart, 8000),
        "rocket": ("rocket", g_rocket, 8000), "balloon": ("balloon", g_balloon, 2500), "kite": ("kite", g_kite, 8000),
        "ball": ("ball", g_ball, 2500), "scribble": ("scribble", g_scribble, 3000), "writing": ("writing", g_writing, 9000)}


# ---------------------------------------------------------------- the data, all in flat arrays
class Set_:
    """drawings as: pts (N,2), sl = points in each stroke, ns = strokes in each drawing, y = id"""

    def __init__(self, parts):
        self.pts = np.concatenate([p[0] for p in parts]).astype(np.float32)
        self.sl = np.concatenate([p[1] for p in parts]).astype(np.int64)
        self.ns = np.concatenate([p[2] for p in parts]).astype(np.int64)
        self.y = np.concatenate([np.full(len(p[2]), p[3], np.int64) for p in parts])
        self.made = np.concatenate([np.full(len(p[2]), p[4], bool) for p in parts])
        self.s0 = np.concatenate([[0], np.cumsum(self.ns)])      # first stroke of a drawing
        self.p0 = np.concatenate([[0], np.cumsum(self.sl)])      # first point of a stroke

    def take(self, idx):
        """the drawings idx as flat arrays: pts, stroke of each point, drawing of each stroke"""
        ns = self.ns[idx]
        st = ranges(self.s0[idx], ns)
        sl = self.sl[st]
        pt = ranges(self.p0[st], sl)
        return self.pts[pt].astype(np.float64), sl, np.repeat(np.arange(len(idx)), ns)

    def strokes(self, i):
        out = []
        for s in range(self.s0[i], self.s0[i + 1]):
            out.append(self.pts[self.p0[s]:self.p0[s + 1]])
        return out


def ranges(start, length):
    end = np.cumsum(length)
    return np.repeat(start - end + length, length) + np.arange(end[-1] if len(end) else 0)


def flat(strokes):
    return (np.concatenate(strokes), np.array([len(s) for s in strokes]), len(strokes))


def load(data):
    """train, val, test. The last tenth of every class is test (never trained on), the 3 % before it val (temperature)."""
    parts = {"train": [], "val": [], "test": []}
    for f in sorted(glob.glob(os.path.join(data, "*.npz"))):
        k = os.path.basename(f).split("__")[0]
        z = np.load(f)
        pts, slen, ns = z["pts"], z["slen"].astype(np.int64), z["ns"].astype(np.int64)
        s0 = np.concatenate([[0], np.cumsum(ns)])
        p0 = np.concatenate([[0], np.cumsum(slen)])
        n = len(ns)
        a, b = int(n * .87), int(n * .9)
        for name, lo, hi in (("train", 0, a), ("val", a, b), ("test", b, n)):
            parts[name].append((pts[p0[s0[lo]]:p0[s0[hi]]], slen[s0[lo]:s0[hi]], ns[lo:hi], IDS.index(k), False))
    for seed, name, share in ((1, "train", 1.0), (2, "val", .04), (3, "test", .1)):
        r = np.random.default_rng(seed)
        for _, (k, gen, n) in MADE.items():
            d = [flat(gen(r)) for _ in range(int(n * share))]
            parts[name].append((np.concatenate([x[0] for x in d]), np.concatenate([x[1] for x in d]), np.array([x[2] for x in d]), IDS.index(k), True))
    return {k: Set_(v) for k, v in parts.items()}


# ---------------------------------------------------------------- what a child does to a drawing
def augment(pts, sl, sd, B, y, r):
    """pts flat, sl points per stroke, sd drawing of each stroke (in order), B drawings"""
    S = len(sl)
    sid = np.repeat(np.arange(S), sl)
    per = np.bincount(sd, minlength=B)
    pos = np.arange(S) - np.concatenate([[0], np.cumsum(per)[:-1]])[sd]
    # a forgotten stroke (a missing leg), a stroke unfinished at its end
    keep = np.ones(S, bool)
    drop = np.where((r.random(B) < .15) & (per >= 3), (r.random(B) * per).astype(int), -1)
    keep[pos == drop[sd]] = False
    off = np.arange(len(pts)) - np.concatenate([[0], np.cumsum(sl)[:-1]])[sid]
    cut = np.where(r.random(S) < .15, r.uniform(.82, 1, S), 1.0)
    pk = keep[sid] & (off < np.maximum(2, np.ceil(sl * cut))[sid])
    pts, sid = pts[pk], sid[pk]
    dr = sd[sid]
    # one drawing: its parts a little out of place, hand shake, then turn / stretch / mirror the whole
    pts = pts + (r.normal(0, 1, (S, 2)) * np.where(r.random(B) < .5, r.uniform(0, 5, B), 0)[sd][:, None])[sid]
    pts += r.normal(0, 1, pts.shape) * r.uniform(0, 1.8, B)[dr][:, None]
    a = r.uniform(-.27, .27, B)
    sx, sy = np.exp(r.normal(0, .16, B)), np.exp(r.normal(0, .16, B))
    mirror = (r.random(B) < .5) & (y != IDS.index("writing"))
    sx[mirror] *= -1
    sh = r.normal(0, .09, B)
    x, q = pts[:, 0] - 128, pts[:, 1] - 128
    x = x + sh[dr] * q
    x, q = x * sx[dr], q * sy[dr]
    c, s = np.cos(a)[dr], np.sin(a)[dr]
    pts = np.stack([c * x - s * q, s * x + c * q], 1)
    # some draw all in one line
    joined = r.random(B) < .1
    new = np.ones(len(sid), bool)
    new[1:] = (sid[1:] != sid[:-1]) & ~(joined[dr[1:]] & (dr[1:] == dr[:-1]))
    start = np.flatnonzero(new)
    sl2 = np.diff(np.append(start, len(sid)))
    sd2 = dr[start]
    # stray dots
    dots = np.flatnonzero(r.random(B) < .07)
    if len(dots):
        lo = np.full((B, 2), 1e9)
        hi = -lo
        np.minimum.at(lo, dr, pts)
        np.maximum.at(hi, dr, pts)
        d = dots[hi[dots, 0] >= lo[dots, 0]]
        p = lo[d] + r.random((len(d), 2)) * (hi[d] - lo[d])
        pts = np.concatenate([pts, p])
        sl2 = np.concatenate([sl2, np.ones(len(d), int)])
        sd2 = np.concatenate([sd2, d])
        order = np.argsort(sd2, kind="stable")
        first = np.concatenate([[0], np.cumsum(sl2)[:-1]])
        pts = pts[ranges(first[order], sl2[order])]
        sl2, sd2 = sl2[order], sd2[order]
    return pts, sl2, sd2


def raster(pts, sl, sd, B, r=None):
    """(B, 3, 32, 32): ink, the order it was drawn in, where strokes start and end. Same sums as what.js."""
    dr = np.repeat(sd, sl)
    lo = np.full((B, 2), 1e18)
    hi = -lo
    first = np.ones(B, bool)
    if len(pts):
        start = np.flatnonzero(np.r_[True, dr[1:] != dr[:-1]])
        lo[dr[start]] = np.minimum.reduceat(pts, start)
        hi[dr[start]] = np.maximum.reduceat(pts, start)
    size = np.maximum((hi - lo).max(1), 1e-9)
    scale = (SIZE - 2 * MARGIN) / size
    p = (pts - ((lo + hi) / 2)[dr]) * scale[dr][:, None] + SIZE / 2
    p0 = np.concatenate([[0], np.cumsum(sl)[:-1]]).astype(np.int64)
    # segments: each point to the next of its stroke; a lone point is a segment of no length
    nseg = np.maximum(sl - 1, 1)
    a = ranges(p0, nseg)
    b = a + np.repeat((sl > 1).astype(np.int64), nseg)
    A, D = p[a], p[b] - p[a]
    ln = np.sqrt((D * D).sum(1))
    gd = dr[a]
    total = np.bincount(gd, ln, B)
    step = np.maximum(STEP, total / MOST)
    m = np.maximum(1, np.ceil(ln / step[gd])).astype(np.int64)
    before = np.cumsum(ln) - ln
    base = np.concatenate([[0], np.cumsum(total)[:-1]])
    before -= base[gd]
    j = np.arange(m.sum()) - np.repeat(np.cumsum(m) - m, m)
    seg_ = np.repeat(np.arange(len(m)), m)
    f = (j + .5) / m[seg_]
    q = A[seg_] + D[seg_] * f[:, None]
    lone = np.repeat(sl == 1, nseg)
    w = np.where(lone, .7, ln / m)[seg_]
    g = gd[seg_]
    s = before[seg_] + ln[seg_] * f
    t = s / np.maximum(total[g], 1e-9)
    if r is not None:  # a shaky hand
        amp, fr, ph = r.uniform(0, .55, B), r.uniform(.5, 2.2, B), r.uniform(0, 6.3, (B, 2))
        q = q + amp[g][:, None] * np.sin(s[:, None] * fr[g][:, None] + ph[g])
    n = B * SIZE * SIZE

    def splat(q, g, vals):
        u = q - .5
        i = np.floor(u).astype(np.int64)
        fr = u - i
        out = [np.zeros(n) for _ in vals]
        for dx in (0, 1):
            for dy in (0, 1):
                xx, yy = i[:, 0] + dx, i[:, 1] + dy
                k = (fr[:, 0] if dx else 1 - fr[:, 0]) * (fr[:, 1] if dy else 1 - fr[:, 1])
                ok = (xx >= 0) & (xx < SIZE) & (yy >= 0) & (yy < SIZE)
                at = (g * SIZE * SIZE + yy * SIZE + xx)[ok]
                for o, v in zip(out, vals):
                    o += np.bincount(at, (k * v)[ok], n)
        return out

    ink, when = splat(q, g, [w, w * t])
    ends = np.concatenate([p0, p0 + sl - 1])
    e, = splat(p[ends], np.concatenate([sd, sd]), [np.ones(len(ends))])
    one = np.minimum(ink, 1)
    when = np.where(ink > 1e-9, when / np.maximum(ink, 1e-9), 0) * one
    return np.stack([one, when, np.minimum(e, 1)]).reshape(3, B, SIZE, SIZE).transpose(1, 0, 2, 3).astype(np.float32)


# ---------------------------------------------------------------- the net
WIDTH, FC = (24, 48, 64, 80, 160), 256
POOL = (True, True, False, True, True)


def net():
    import torch.nn as nn
    layers, c = [], CH
    for w, pool in zip(WIDTH, POOL):
        layers += [nn.Conv2d(c, w, 3, padding=1, bias=False), nn.BatchNorm2d(w), nn.ReLU()]
        if pool:
            layers.append(nn.MaxPool2d(2))
        c = w
    layers += [nn.Flatten(), nn.Linear(c * 4, FC), nn.ReLU(), nn.Dropout(.15), nn.Linear(FC, len(IDS))]
    return nn.Sequential(*layers)


def pictures(s, idx):
    pts, sl, sd = s.take(idx)
    return raster(pts, sl, sd, len(idx))


def logits(m, s, idx):
    import torch
    m.eval()
    with torch.no_grad():
        return torch.cat([m(torch.from_numpy(pictures(s, idx[i:i + 500]))) for i in range(0, len(idx), 500)]).numpy()


def score(z, y):
    fam = np.array([L[k][0] for k in IDS])
    p = z.argmax(1)
    per = lambda ok: float(np.mean([ok[y == c].mean() for c in np.unique(y)]))
    return per(p == y), per(fam[p] == fam[y])


def main():
    import torch
    data, out = sys.argv[1], sys.argv[2]
    minutes = float(sys.argv[3]) if len(sys.argv) > 3 and sys.argv[3][0] != "-" else 31
    torch.set_num_threads(2)
    torch.manual_seed(1)
    r = np.random.default_rng(1)
    sets = load(data)
    tr = sets["train"]
    by = [np.flatnonzero(tr.y == c) for c in range(len(IDS))]
    nby = np.array([len(b) for b in by])
    start = np.concatenate([[0], np.cumsum(nby)[:-1]])
    every = np.concatenate(by)
    # every id as often as any other; scribble/thing are wide, the made-up ones easy
    weight = np.ones(len(IDS))
    weight[IDS.index("thing")] = 1.3
    weight /= weight.sum()
    va = sets["val"]
    vi = np.arange(len(va.y))
    vi = vi[::max(1, len(vi) // 5000)]
    print("train", len(tr.y), "val", len(va.y), "test", len(sets["test"].y), flush=True)
    m = net().to(memory_format=torch.channels_last)
    fams = sorted({v[0] for v in L.values()})
    fam_of = torch.tensor([fams.index(L[k][0]) for k in IDS])
    member = torch.stack([fam_of == i for i in range(len(fams))])
    path = os.path.join(out, "model.pt")
    if "--resume" in sys.argv:
        m.load_state_dict(torch.load(path))
    print("params", sum(p.numel() for p in m.parameters()), flush=True)
    peak = .0035 if "--resume" not in sys.argv else .0012
    opt = torch.optim.AdamW(m.parameters(), lr=peak, weight_decay=.05)
    loss_f = torch.nn.CrossEntropyLoss(label_smoothing=.05)
    BATCH, t0, it, ep_t, run = 256, time.time(), 0, time.time(), []
    while (x := (time.time() - t0) / (minutes * 60)) < 1:
        warm = min(1.0, (it + 1) / 200)
        for g in opt.param_groups:
            g["lr"] = peak * warm * (.02 + .98 * .5 * (1 + math.cos(math.pi * x)))
        c = r.choice(len(IDS), BATCH, p=weight)
        idx = every[start[c] + (r.random(BATCH) * nby[c]).astype(np.int64)]
        y = tr.y[idx]
        pts, sl, sd = tr.take(idx)
        pts, sl, sd = augment(pts, sl, sd, BATCH, y, r)
        X = raster(pts, sl, sd, BATCH, r)
        m.train()
        opt.zero_grad(set_to_none=True)
        ty = torch.from_numpy(y)
        with torch.autocast("cpu", dtype=torch.bfloat16):   # twice as fast on a CPU that has it
            z = m(torch.from_numpy(X).contiguous(memory_format=torch.channels_last))
        z = z.float()
        # the family matters more than the exact name (a dog for a cat is fine, a car for a cake is not)
        allp = torch.log_softmax(z, 1)
        famp = allp.masked_fill(~member[fam_of[ty]], -1e9).logsumexp(1)
        loss = loss_f(z, ty) - .35 * famp.mean()
        loss.backward()
        opt.step()
        run.append(loss.item())
        it += 1
        if time.time() - ep_t > 150:
            ep_t = time.time()
            top, fam = score(logits(m, va, vi), va.y[vi])
            torch.save(m.state_dict(), path)
            print("it %d  %.0f s  seen %dk  loss %.3f  val top1 %.3f fam %.3f" % (it, time.time() - t0, it * BATCH / 1000, np.mean(run[-200:]), top, fam), flush=True)
    torch.save(m.state_dict(), path)
    top, fam = score(logits(m, va, vi), va.y[vi])
    print("end it %d val top1 %.3f fam %.3f" % (it, top, fam))


if __name__ == "__main__":
    main()
