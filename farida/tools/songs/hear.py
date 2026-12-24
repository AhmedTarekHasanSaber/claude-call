# Where is each sound of a known line in her take? Not a guess about words: the words are known (book.py), what is looked for is WHEN. Each sound has a look
# (how loud in eight bands, does it hum or hiss), the sheet says how long each note is, and one path through the whole take is found that fits both the best.
# It works with no Whisper at all; its word times, when there are any, only lean on the path (they are off by .1-.4 s).
import os, sys, warnings
import numpy as np
from scipy.signal import butter, sosfiltfilt
import numba
import say
try: import pyworld as pw
except ImportError:
    sys.path.append(os.environ.get("PYWORLD_DIR") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../../sing/lib"))   # (beside the tree these songs were made in; at the end: that folder has a numpy of its own for another Python)
    try: import pyworld as pw
    except ImportError: raise SystemExit("pyworld is missing: pip install pyworld, or PYWORLD_DIR=<the folder that has it>")

SR, HOP, STEP = 24000, 120, .005
EDGES = [80, 400, 800, 1300, 2000, 3000, 4500, 7000, 11000]
PC = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
midi = lambda n: 12 * (int(n[-1]) + 1) + PC[n[0]] + (n[1] == "#")
STOP = set("ptkCJbdg")

# her sounds, measured on her own takes: the level of each band against her loud moments (dB), then how much it hums (0-1)
LOOK = {l[0]: [float(q) for q in l[2:].split()] for l in """
a -11 -7 -5 -12 -26 -23 -39 -33 .98
e -8 -3 -21 -24 -19 -23 -39 -33 .98
i -6 -13 -27 -30 -18 -22 -35 -30 .98
o -10 -4 -10 -21 -36 -31 -44 -40 .98
u -8 -9 -15 -34 -43 -35 -47 -41 .98
@ -8 -5 -12 -19 -30 -26 -39 -33 .98
l -9 -13 -25 -36 -47 -40 -43 -44 .98
r -10 -11 -16 -20 -27 -38 -49 -38 .95
w -7 -14 -23 -43 -45 -41 -52 -42 .98
y -6 -20 -35 -38 -24 -29 -40 -35 .96
m -7 -19 -33 -40 -48 -52 -59 -55 .98
n -5 -23 -28 -39 -43 -51 -53 -48 .98
' -30 -33 -42 -46 -45 -46 -53 -50 .5
3 -12 -10 -9 -18 -30 -30 -42 -38 .9
b -18 -36 -51 -58 -62 -61 -61 -60 .85
d -14 -25 -41 -47 -49 -53 -56 -56 .85
g -16 -32 -46 -50 -52 -55 -58 -58 .85
G -12 -24 -32 -37 -40 -44 -48 -47 .9
v -12 -26 -38 -44 -47 -48 -48 -44 .9
D -11 -26 -38 -44 -45 -46 -48 -44 .9
f -44 -53 -51 -47 -46 -46 -43 -38 .3
T -46 -52 -50 -47 -46 -45 -40 -36 .2
s -52 -52 -47 -45 -45 -38 -16 -9 .1
z -35 -45 -47 -48 -49 -43 -27 -20 .4
S -52 -50 -44 -36 -20 -14 -16 -20 .1
h -26 -34 -24 -28 -27 -30 -37 -38 .5
H -41 -40 -21 -21 -20 -27 -34 -32 .1
x -44 -38 -24 -26 -28 -33 -40 -40 .1
. -60 -68 -70 -72 -72 -72 -72 -70 .1
* -32 -32 -36 -36 -36 -37 -33 -33 .2
~ -50 -46 -42 -38 -40 -42 -47 -47 .1""".strip().split("\n")}   # . = a closed mouth, * = its burst, ~ = a breath
LONG = {**{c: (.075, .5) for c in LOOK}, "s": (.13, .45), "S": (.13, .45), "f": (.1, .45), "H": (.12, .45), "h": (.08, .5), "'": (.05, .7), "m": (.08, .5), "n": (.08, .5), "l": (.08, .5), "r": (.07, .6), "w": (.06, .35), "y": (.055, .35)}
TOP = 1200.       # the highest tone looked for (Hz): a line sung an octave too high ends on a C6 (1047)
QUIET = -52.      # under this nothing is told apart: a clean recording and a noisy one look the same (and in a noisy one nothing under its noise)
FAR, NEAR = (-1.45, -2.2, -3.2), -2.55   # what a frame before or after the line costs at the most when a silence is between the two (she may say «يلا!» first, or sing it twice), and how much more without one. (from -1.2 to -1.6 none of 141 such lines is misplaced; -.9: 2, -2.3: 4)
ODD = .3          # the higher prices are for a voice that isn't like hers: every sound fits it badly, and to leave the whole line out would be the cheapest. They are tried only when what was found is this little sung like the line (see odd)

def look(x, quick=False):
    """every 5 ms of a take: the eight bands (dB), her pitch (Hz, 0 = none), how much it hums. quick = the pitch by the fast finder only"""
    n = len(x) // HOP + 1; W = 480; w = np.hanning(W + 1)[:-1]; y = np.pad(x, (W // 2, W)); at = np.arange(n)[:, None] * HOP + np.arange(W)[None]
    S = np.abs(np.fft.rfft(y[at] * w, 1024)) ** 2 / (w ** 2).sum() / 512; F = np.fft.rfftfreq(1024, 1 / SR)
    B = np.stack([10 * np.log10(S[:, (F >= a) & (F < b)].sum(1) + 1e-10) for a, b in zip(EDGES[:-1], EDGES[1:])], 1)
    q = x + np.random.default_rng(0).normal(0, 3e-4, len(x)); f0, t = pw.dio(q, SR, f0_floor=100, f0_ceil=TOP, frame_period=5)   # (a hair of noise: after pure silence the good finder can miss a whole second of her; what it misses the fast one fills)
    if not quick: f = pw.harvest(q, SR, f0_floor=100, f0_ceil=TOP, frame_period=5)[0]; f0 = np.where(f > 0, f, f0)
    f0 = pw.stonemask(x, f0, t, SR)[:n]; f0 = np.pad(f0, (0, max(0, n - len(f0))))
    z = np.pad(sosfiltfilt(butter(4, 1500, "low", fs=SR, output="sos"), x), 1200); hum = np.zeros(n)
    for i in np.nonzero(f0 > 0)[0]:   # a piece against the same piece one turn of her voice later
        L = int(round(SR / f0[i])); H = max(L, 180); c = i * HOP + 1200; a, b = z[c - H:c + H], z[c - H + L:c + H + L]
        if len(a) == len(b): hum[i] = (a * b).sum() / (np.sqrt((a * a).sum() * (b * b).sum()) + 1e-9)
    return {"B": B, "f0": f0, "hum": hum}

def pitch(f0): return np.where(f0 > 0, 69 + 12 * np.log2(np.maximum(f0, 1) / 440), 0)

def sheet(lines):
    """[(syllables, notes)] → each syllable's line, beat in its line, length in beats, note"""
    return [(l, at, b, midi(m)) for l, (_, nt) in enumerate(lines) for at, (m, b) in zip(np.cumsum([0] + [b for _, b in nt]), nt) if m not in "_x"]

def chain(lines, lang, beat):
    """every sound in turn: [sound, syllable, part, seconds, how loosely, the cost of leaving it out, word that starts here or None, note]"""
    out = []; notes = sheet(lines); si = wi = 0
    for words, _ in lines:
        for w in words.split():
            for k, y in enumerate(w.split("-")):
                on, v, off = say.said(y, lang); first = wi if k == 0 else None
                out.append(["~", None, "gap", .15 if k == 0 else .08, 1.2, .3 if k == 0 else 0., None, None])
                for p in on:
                    if p in STOP:
                        out.append([".", None, "shut", .06, .7, .6, first, None] if p in "ptkC" else [{"J": "d"}.get(p, p), si, "on", .06, .6, 1.5, first, None])
                        out.append(["S" if p in "CJ" else "*", si, "on", .035 if p in "ptkCJ" else .012, .6, 1. if p in "bdg" else 2.5, None, None])
                    else: out.append([p, si, "on", *LONG[p], 1. if p == "'" else 4., first, None])
                    first = None
                out.append([v, si, "v", max(.1, notes[si][2] * beat - .08 * len(on + off)), .55, 25., first, notes[si][3]])
                for p in off:
                    if p in STOP: out += [["." if p in "ptkC" else {"J": "d"}.get(p, p), si, "off", .06, .7, 1., None, None], ["S" if p in "CJ" else "*", si, "off", .03, .7, .6, None, None]]
                    else: out.append([p, si, "off", *LONG[p], .8 if p in "hr'" else 2.5, None, None])
                si += 1
            wi += 1
    return out

def alike(L, hum, table):
    """how much each frame looks like each sound; forgiving, a band can be far off once"""
    out = {}
    for p, m in table.items():
        z = np.clip(np.abs(L - np.maximum(QUIET, np.array(m[:8]))) / [7, 7, 8, 8, 8, 8, 8, 8], 0, 2.6)
        out[p] = -.25 * (z ** 2).sum(1) - .35 * np.clip(np.abs(hum - m[8]) / .3, 0, 2.2) ** 2
    return out

@numba.njit(cache=True, fastmath=True)
def _best(C, P, G, lo, hi, skip, head):
    """C[j] = running sum of how well each frame fits sound j · P[j, t] = what starting it at t is worth · G[j, d] = what lasting d frames is worth"""
    S, m = C.shape; D = np.empty((S + 1, m)); K = np.zeros((S + 1, m), np.int32); D[0] = head
    for j in range(S):
        q = D[j] + P[j] - C[j]
        for t in range(m):
            b = D[j, t] - skip[j]; k = 0
            for d in range(lo[j], min(hi[j], t) + 1):
                z = q[t - d] + G[j, d] + C[j, t]
                if z > b: b = z; k = d
            D[j + 1, t] = b; K[j + 1, t] = k
    return D, K

def outside(L, E, far):
    """what it costs to begin the line at each frame: everything before it is not the line (a silence is really one: the «f» of «If» isn't)"""
    q = np.maximum(E["."], E["~"]); far, near = (np.concatenate([[0], np.cumsum(np.maximum(q, c) - .02)]) for c in (far, far + NEAR)); still = np.zeros(len(L) + 1, int)
    for i, z in enumerate(L.max(1) < -38): still[i + 1] = still[i] + 1 if z else 0
    return np.where(still >= 20, far, near)

def path(L, hum, p, lines, lang, table, beat, due, key=None, hints=None, far=FAR[0], trust=.25, spread=.15, cap=12.):
    """the best path: [(from, to)] in frames for every sound of the chain (from = to: left out). trust = how much a frame's look counts against the clock: neighbours in time say the same thing, so far less than one"""
    st = chain(lines, lang, beat); E = alike(L, hum, table); n = len(L); m = n + 1; S = len(st); H = min(500, n); t = np.arange(m) * STEP; d = np.arange(1, H + 1) * STEP
    jump = np.zeros(m); q = np.abs(L[4:] - L[:-4]).mean(1); jump[2:2 + len(q)] = np.clip(q / 6, 0, 2.5)   # a sound likes to begin where something changes
    head, tail = outside(L, E, far), outside(L[::-1], {q: E[q][::-1] for q in ".~"}, far)[::-1]; head, tail = head * trust, tail * trust
    vowel = np.maximum.reduce([E[q] for q in say.VOWELS]) - 1.5   # (any vowel will do, for a little)
    C, P, G = np.zeros((S, m)), np.zeros((S, m)), np.full((S, H + 1), -1e9); lo, hi, skip = np.zeros(S, np.int64), np.zeros(S, np.int64), np.zeros(S)
    for j, (ph, si, part, mu, loose, skip[j], word, note) in enumerate(st):
        g = -.5 * (np.log(d / mu) / loose) ** 2
        if part == "gap": e = np.maximum(E["."], E["~"])
        elif part == "v":
            e = np.maximum(np.maximum.reduce([E[q] for q in ph]), vowel); g = np.where(d > mu, 2 * g, 1.4 * g)
            if key is not None: e = e - .2 * np.where(p > 0, np.minimum(.5 * ((p - note - key) / 1.5) ** 2, 1.5), .3)
            P[j] -= np.minimum(.5 * ((t - due[si]) / spread) ** 2, cap)
        else: e = E[ph]
        C[j, 1:] = np.cumsum(e) * trust; G[j, 1:] = g; lo[j] = 6 if part == "v" else 1; hi[j] = min(H, 16 if ph in "wy" else {"gap": 400, "v": 500}.get(part, 70))
        if word is not None and hints and hints[word] is not None: P[j] -= np.minimum(.5 * ((t - hints[word]) / .1) ** 2, 3.)
        if part != "gap": P[j] += jump
    D, K = _best(C, P, G, lo, hi, skip, head); fin = D[S] + tail; i = int(fin.argmax()); score = float(fin[i]); seg = []
    for j in range(S, 0, -1): seg.append((i - K[j, i], i)); i -= K[j, i]
    return st, seg[::-1], score

def moved(move, floor): return {p: np.append(np.maximum(floor, np.array(m[:8]) + (0 if p in ".~" else move)), m[8]) for p, m in LOOK.items()}

def tune(L, hum, floor):
    """the table moved towards this voice before any of its sounds is found: how loud each band is where it hums, against the sound that is the nearest"""
    k = (L.max(1) > -20) & (hum > .7); X = L[k]; S = "aeiou@lrwymn"; T = np.array([np.maximum(floor, LOOK[p][:8]) for p in S]); move = np.zeros(8)
    for _ in range(3 if len(X) else 0): E = alike(X, hum[k], moved(move, floor)); move = np.clip(np.median(X - T[np.stack([E[p] for p in S]).argmax(0)], 0), -12, 12) * len(X) / (len(X) + 60)
    return moved(move, floor)

def learn(st, seg, L, hum, floor):
    """the table moved towards her sounds as this take has them (another microphone, a sound that was never measured)"""
    got = {}; move = np.zeros(8); w = 0
    for s, (i, j) in zip(st, seg):
        k = (j - i) // 5; i, j = i + k, j - k
        if j - i >= 3 and len(s[0]) == 1 and s[0] not in ".~": got.setdefault(s[0], []).append(np.concatenate([L[i:j], hum[i:j, None]], 1))
    got = {p: np.concatenate(x) for p, x in got.items()}
    for p, x in got.items():
        if p in "aeiou@lrwymn": k = min(len(x), 60); move += k * np.clip(np.median(x[:, :8], 0) - np.maximum(floor, LOOK[p][:8]), -12, 12); w += k
    return {p: b + len(got[p]) / (len(got[p]) + 30) * np.clip(np.median(got[p], 0) - b, -15, 15) if p in got else b for p, b in moved(move / (w + 60), floor).items()}

def rhythm(st, seg, p, lines, beat):
    """her key, her tempo (nobody sings a line at half its time or at double) and where each vowel would be if she kept it, from what was found (medians: a few may be in the wrong place)"""
    v = [(s, i, j) for s, (i, j) in zip(st, seg) if s[2] == "v"]; d = [np.median(q[q > 0]) - s[7] for s, i, j in v for q in [p[i:j]] if (q > 0).sum() > 8]
    sh = sheet(lines); li, pos, ts = np.array([q[0] for q in sh]), np.array([q[1] for q in sh]), np.array([i for _, i, _ in v]) * STEP; n = len(ts)
    r = float(np.clip(np.median([(ts[j] - ts[i]) / (pos[j] - pos[i]) for i in range(n) for j in range(i + 1, n) if li[i] == li[j] and pos[j] - pos[i] >= 1]), .45 * beat, 2.2 * beat)); a = {l: np.median((ts - r * pos)[li == l]) for l in set(li)}
    return {"key": float(np.median(d)) if d else None, "beat": r, "due": [a[l] + r * q for l, q in zip(li, pos)]}

def odd(v, p, lines, beat, sheet_beat):
    """how little each syllable that was found is sung like the line: how far its vowel is from her own beat and its note from her own key; one that isn't there counts for two. (a take of the line: .1-.4 on the average; a line put in a wrong place, or another song: .4-3)"""
    sh = sheet(lines); li, pos = np.array([q[0] for q in sh]), np.array([q[1] for q in sh]); t = np.array([q[0] if q else np.nan for q in v]); late, high = np.ones(len(sh)), np.full(len(sh), np.nan)
    for l in set(li):
        k = (li == l) & ~np.isnan(t); d = t[k] - beat * pos[k]
        if len(d) > 1: late[k] = np.minimum(1, np.abs(d - np.median(d)) / sheet_beat)
    for i, q in enumerate(v):
        z = p[int(q[0] / STEP):int(q[1] / STEP)] if q else p[:0]; z = z[z > 0]
        if len(z) > 4: high[i] = np.median(z) - sh[i][3]
    k = ~np.isnan(high); high = np.where(k, np.minimum(6, np.abs(high - (np.median(high[k]) if k.any() else 0))), 6); return late / min(1, beat / sheet_beat) + .06 * high + np.isnan(t)

def guesses(L, p, lines, beat):
    """before looking at the sounds: her tempo and where each line starts, by laying the sheet's rhythm over the jumps of loudness and the pitch, at every speed and place"""
    n = len(L); mid = np.maximum(L[:, 1:5].max(1), -40); up, ch = np.zeros(n), np.zeros(n); c = np.concatenate([[0], np.cumsum(mid)]); i = np.arange(10, n - 8); up[i] = (c[i + 8] - c[i] - c[i - 2] + c[i - 10]) / 8
    q = np.abs(L[6:] - L[:-6]).mean(1); ch[3:3 + len(q)] = q; w = np.hanning(17); o = np.convolve(np.clip(up / 15, 0, 1) + .5 * np.clip(ch / 8, 0, 1), w / w.max(), "same") / 3
    on = np.where(L.max(1) > -25, 1., 0); A = np.arange(0, n * STEP, .01); at = lambda f, t: f[np.clip(np.round(t / STEP).astype(int), 0, n - 1)]; found = []; sh = sheet(lines)
    P = [np.array([q[1:] for q in sh if q[0] == l]).T for l in range(len(lines))]; whole = sum(b for _, b in lines[0][1])
    for r in beat * np.exp(np.linspace(np.log(.55), np.log(1.6), 60)):
        S = []
        for pos, dur, note in P:
            T = A[:, None] + r * pos; q = at(p, T + .4 * r * dur); ok = q > 0; d = np.where(ok, q - note, np.nan)
            with warnings.catch_warnings(): warnings.simplefilter("ignore"); key = np.nanmedian(d, 1)[:, None]
            off = np.where(ok, np.minimum(np.abs(d - key), 4), 2.5).mean(1)
            S.append(np.where(T[:, -1] < n * STEP - .05, 3 * at(o, T).mean(1) + 1.5 * at(on, T + .3 * r * dur).mean(1) - .35 * off, -9.) * len(pos))
        if len(S) == 1: k = int(S[0].argmax()); found.append((S[0][k], r, [A[k]])); continue
        best = None
        for i in np.argsort(-S[0])[:25]:   # the second line comes when the first is over, or a breath later
            w = (A >= A[i] + r * whole - .5) & (A <= A[i] + r * whole + 1.6)
            if w.any():
                j = int(np.where(w, S[1], -9e9).argmax())
                if best is None or S[0][i] + S[1][j] > best[0]: best = (S[0][i] + S[1][j], r, [A[i], A[j]])
        if best: found.append(best)
    v = np.nonzero((p > 0) & (L.max(1) > -22))[0]; keep = []
    if len(v) > 20:   # the plainest guess first: nothing in the take but the line, from her first tone to her last
        beats = [sum(b for _, b in nt) for _, nt in lines]; a, z = v[0] * STEP, v[-1] * STEP; r = float(np.clip((z - a) / (sum(beats) - beats[-1] + sh[-1][1] + .6 * sh[-1][2] - sh[0][1]), .55 * beat, 1.6 * beat)); keep.append((0, r, [a + r * (sum(beats[:l]) - sh[0][1]) for l in range(len(lines))]))
    for g in sorted(found, key=lambda g: -g[0]):
        if all(abs(g[1] / k[1] - 1) > .06 or abs(g[2][0] - k[2][0]) > .12 or abs(g[2][-1] - k[2][-1]) > .12 for k in keep): keep.append(g)
        if len(keep) == 4: break
    return [{"beat": r, "due": [a[q[0]] + r * q[1] for q in sh]} for _, r, a in keep]

def find(x, lines, lang, beat, hints=None, seen=None, made=None):
    """x at 24 kHz, lines = [(syllables, book.notes(...))], beat = the sheet's own beat in seconds, made = (when each vowel should begin, its key) for a line that was already put on the beat and is only listened to again → what is where:
    {"parts": [(sound, syllable, on|v|off|gap|shut, from s, to s)], "v": [(from s, to s) or None = swallowed], "key": semitones over the sheet, "beat": hers, "score": per frame, "odd": of each syllable, f0, hum, B}. ref = her loud moments (dB): of what is heard only, for with ten seconds of silence on both sides of a short line all of her was less than a tenth of the take"""
    s = seen or look(x); B, hum, p = s["B"], s["hum"], pitch(s["f0"]); lev = 10 * np.log10((10 ** (B / 10)).sum(1)); ref = np.percentile(lev[lev > lev.max() - 45], 89); floor = np.clip(np.percentile(B - ref, 3, 0), QUIET, -20); L = np.clip(B - ref, floor, 5); first = tune(L, hum, floor); best = None
    G = guesses(L, np.where(hum > .6, p, 0), lines, beat) if made is None else [{"beat": beat, "due": made[0], "key": made[1], "spread": .06, "cap": 50.}]
    for far in FAR:
        top = None
        for g in G:
            table = first
            for turn in range(3):   # find, learn her sounds and her tempo from it, find again
                st, seg, score = path(L, hum, p, lines, lang, table, hints=hints, far=far, **g)
                if turn < 2: table = learn(st, seg, L, hum, floor); g = g if made else rhythm(st, seg, p, lines, beat)
            if top is None or score > top[2]: top = (st, seg, score, g)
        v = [(i * STEP, j * STEP) if j > i else None for q, (i, j) in zip(*top[:2]) if q[2] == "v"]; o = odd(v, p, lines, top[3]["beat"], beat)
        if best is None or o.mean() < best[-1].mean(): best = (*top, v, o)
        if made or best[-1].mean() < ODD: break
    st, seg, score, g, v, o = best; parts = [(q[0], q[1], q[2], i * STEP, j * STEP) for q, (i, j) in zip(st, seg) if j > i]
    return {**s, "parts": parts, "v": v, "key": g["key"], "beat": g["beat"], "score": score / len(B), "odd": o, "ref": float(ref)}
