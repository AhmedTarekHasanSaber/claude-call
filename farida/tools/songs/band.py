# The band, made out of formulas (no samples, nobody's rights): a music box that hums the tune with her, a small plucked chord, a soft bass, a light shaker, and
# what the cues ask for: hands that clap, a foot, a rising bell. It is heard on a tablet's small speaker: nothing it needs lives under 200 Hz, nothing is shrill.
from functools import lru_cache
import numpy as np
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

FS = 48000
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
db = lambda q: 10 ** (q / 20)
CHORD = {"C": (0, 4, 7), "F": (5, 9, 12), "G": (7, 11, 14)}   # semitones over the song's key

def fade(x, a, b, sr=FS):
    """its first a and last b seconds rise from nothing and go to nothing: a sound that starts or stops at once clicks"""
    i, j = max(2, int(a * sr)), max(2, int(b * sr)); x[:i] *= .5 - .5 * np.cos(np.pi * np.arange(i) / i); x[-j:] *= .5 + .5 * np.cos(np.pi * np.arange(1, j + 1) / j); return x

def tones(f, parts, long, attack, release=.04):
    """a sum of (times the pitch, dB, seconds to fall by 60 dB)"""
    t = np.arange(int(long * FS)) / FS; x = np.zeros(len(t))
    for n, (r, g, d) in enumerate(parts):
        if r * f < 9000: x += db(g) * np.exp(-6.9 * t / d) * np.sin(2 * np.pi * r * f * t + .7 * n)
    return fade(x, attack, release)

@lru_cache(None)
def box(m): f = hz(m); d = 1.9 * (440 / f) ** .4; return tones(f, [(1, 0, d), (2.003, -15, d * .5), (3.01, -24, d * .3), (6.27, -31, .07)], min(1.6, d), .003)
@lru_cache(None)
def pluck(m):   # a nylon string plucked near its middle: few high tones, and they are the first to go
    f = hz(m); return tones(f, [(n * (1 + 2e-4 * n * n) ** .5, 20 * np.log10(abs(np.sin(np.pi * n * .29)) / n ** 1.55 + 1e-4), .95 / (1 + .16 * n * n * f / 330)) for n in range(1, 14)], .8, .004, .1)
@lru_cache(None)
def low(m, long=.55): return tones(hz(m), [(1, 0, 1.1), (2, -5, .8), (3, -13, .5), (4, -22, .3)], long, .012, .12)
@lru_cache(None)
def noise(seed, long): return np.random.default_rng(seed).normal(0, 1, int(long * FS))
def between(x, lo, hi, n=2): return sosfilt(butter(n, [lo, hi], "band", fs=FS, output="sos"), x)
@lru_cache(None)
def shaker(k): t = np.arange(int(.09 * FS)) / FS; return fade(between(noise(k, .09), 3500, 7500, 1) * np.exp(-((t - .018) / .014) ** 2), .004, .02) * .4
@lru_cache(None)
def clap(k):
    """two or three people's hands: each a few snaps close together and the room's short answer"""
    rng = np.random.default_rng(100 + k); x = np.zeros(int(.32 * FS)); t = np.arange(len(x)) / FS
    for who in range(3):
        n = between(rng.normal(0, 1, len(x)), rng.uniform(750, 950), rng.uniform(2300, 3200), 1); at = rng.uniform(0, .010) if who else 0; e = np.zeros(len(x))
        for z, g in ((0, .8), (.009, .7), (.019, 1.)): u = t - at - z; e += g * np.where(u > 0, np.minimum(u / .0015, 1) * np.exp(-u / (.005 if z < .015 else .035)), 0)
        x += n * e
    return fade(x, .002, .05) * .7
@lru_cache(None)
def stomp(k):
    """a soft foot on a wooden floor: the thump for good speakers, the knock of the boards for a small one (it plays nothing under 300 Hz)"""
    t = np.arange(int(.3 * FS)) / FS; f = 85 + 120 * np.exp(-t / .025); x = .8 * np.sin(2 * np.pi * np.cumsum(f) / FS) * np.exp(-t / .06) + .9 * between(noise(200 + k, .3), 300, 1300, 1) * np.exp(-t / .022)
    for f, g, d in ((330, .9, .05), (505, .8, .04), (760, .55, .03), (1120, .25, .02)): x += g * np.sin(2 * np.pi * f * (1 + .015 * (k % 3 - 1)) * t) * np.exp(-t / d)
    return fade(x, .003, .05) * .5
@lru_cache(None)
def bell(key):
    x = np.zeros(int(1.5 * FS))
    for n, m in enumerate((72, 76, 79, 84, 88)): y = box(m + key) * (.6 + .1 * n); i = int(n * .065 * FS); x[i:i + len(y)] += y[:len(x) - i]
    return fade(x, .002, .3) * .3

def near(m, lo): return lo + (m - lo) % 12

def play(p, key):
    """p = when.song(…), key = semitones → {"box", "pluck", "low", "shaker", "cues"}: each instrument by itself, as long as the song"""
    n = int(round(p["dur"] * FS)); out = {k: np.zeros(n) for k in ("box", "pluck", "low", "shaker", "cues")}; beat, bar, tri = p["beat"], p["bar"], p["triple"]; rng = np.random.default_rng(7); slow = beat > .56 and not tri and bar == 4   # a lullaby is picked, a dance is strummed
    def add(k, t, x, g=1.): i = int(round(t * FS)); m = min(len(x), n - i); out[k][i:i + m] += g * x[:m]
    def strum(t, name, g, up=False):
        c = sorted(near(60 + key + q, 60 if q != max(CHORD[name]) else 64) for q in CHORD[name]); c = c + [near(c[0] + 12, 70)]
        for i, m in enumerate(c[::-1] if up else c): add("pluck", t + .011 * i, pluck(m), g * (1 - .08 * i))
    def pick(t, name, g): c = sorted(near(60 + key + q, 60) for q in CHORD[name]); [add("pluck", t + beat * z, pluck(c[i]), g * (1 if z % 1 == 0 else .75)) for z, i in ((0, 0), (.5, 1), (1, 2), (1.5, 1))]
    half = lambda t, f=.5: t + beat * (p["swing"] or f)
    def bars(t, seconds, name, free=99):
        """the chord `name` from t on, for `seconds`"""
        k = int(round(seconds / beat)); root = near(36 + key + CHORD[name][0], 41); fifth = near(root + 7, 41)
        for b in range(k):
            u = t + b * beat
            if tri:
                add("low", u, low(root if b % 2 == 0 else fifth, .5)); strum(u + beat * 2 / 3, name, .62, b % 2 == 1)
                for z in range(3): add("shaker", u + beat * z / 3, shaker((b * 3 + z) % 5), 1. if z == 0 else .55)
            elif bar == 3:
                if b == 0: add("low", u, low(root, .8))
                else: strum(u, name, .8)
                add("shaker", u, shaker(b), 1. if b else .5)
            elif slow:
                if b % 2 == 0: add("low", u, low(root, .9)); pick(u, name, .85)
                add("shaker", half(u), shaker(b % 5), .6)
            else:
                if b % 2 == 0: add("low", u, low(root if (round((u - p["at0"]) / beat) % 4) == 0 else fifth))
                else: strum(u, name, .85); strum(half(u), name, .42, True)
                add("shaker", u, shaker(b % 5), .5); add("shaker", half(u), shaker((b + 2) % 5), 1.)
    for t, d, name in p["chords"]: bars(t, d, name)
    last = p["lines"][-1]; stop = last["stop"]; tail = [(a, l, m) for a, l, m in zip(last["at"], last["long"], last["notes"]) if a > stop - bar * beat - .01]   # the tune's last bar
    for t, free in p["gaps"]:   # a bar without words: the tune's own last bar, or the chord note by note; the last beat is hers when she starts before the bar
        bars(t, bar * beat, "C")
        if len(tail) >= 3 and free == bar: [add("box", t + a - (stop - bar * beat), box(m + key + 12), 1.5) for a, l, m in tail]
        else: [add("box", t + beat * (z if not tri else z * 2 / 3), box(60 + key + 12 + q), 1.4) for z, q in zip(range(int(free if not tri else 1.5 * free + .01)), (0, 4, 7, 12))]
    for l in p["lines"]:
        for a, m in zip(l["at"], l["notes"]): add("box", a, box(m + key + 12), .85 + .1 * rng.random())
    t = p["end"]; add("low", t, low(near(36 + key, 41), 1.4), 1.1); strum(t, "C", 1.1); [add("box", t + .09 * i, box(60 + key + 12 + q), 1.1) for i, q in enumerate((0, 4, 7, 12))]   # the end
    for i, (t, what) in enumerate(p["cues"]):
        if what == "clap": add("cues", t - .022, clap(i % 4))   # (its last snap is the loud one: that is what falls on the beat)
        elif what == "stomp": add("cues", t, stomp(i % 4))
        elif what == "cheer" and (i == 0 or p["cues"][i - 1][0] < t - 1.5 * beat): add("cues", t, bell(key), .8)   # (two cheers in a row: one bell rises over both)
    return out

# ------------------------------------------------------------------ loudness, the room, the last touch
def _k(x):
    """the ear's weighting (ITU-R BS.1770), at 48 kHz"""
    return sosfilt([[1.53512485958697, -2.69169618940638, 1.19839281085285, 1, -1.69065929318241, .73248077421585], [1, -2, 1, 1, -1.99004745483398, .99007225036621]], x)
def blocks(x, w=.4, hop=.1):
    """mean square every .1 s after the ear's weighting"""
    y = np.concatenate([[0], np.cumsum(_k(np.asarray(x, float)) ** 2)]); a = np.arange(0, max(1, len(x) - int(w * FS) + 1), int(hop * FS)); return (y[np.minimum(a + int(w * FS), len(y) - 1)] - y[a]) / (w * FS)
def loud(x):
    """how loud (LUFS), the silences left out"""
    z = blocks(x); z = z[z > 10 ** ((-70 + .691) / 10)]
    if not len(z): return -99.
    z = z[z > .1 * z.mean()]; return float(-.691 + 10 * np.log10(z.mean()))
def peak(x): return float(20 * np.log10(np.abs(resample_poly(x, 4, 1)).max() + 1e-9))   # (between the samples too)

@lru_cache(None)
def room(seed=5):
    """a small room: its answer is a soft noise that dies in a third of a second"""
    t = np.arange(int(.42 * FS)) / FS; x = np.random.default_rng(seed).normal(0, 1, len(t)) * np.exp(-6.9 * t / .36) * np.clip(t / .012, 0, 1); x = sosfilt(butter(1, [260, 4200], "band", fs=FS, output="sos"), x); return np.concatenate([np.zeros(int(.009 * FS)), x / np.sqrt((x ** 2).sum())])
def in_room(x, wet): return x + db(wet) * fftconvolve(x, room())[:len(x)]

def limit(x, top):
    """nothing over `top` dB, and nobody hears it: the gain bends 4 ms before the peak and comes back slowly"""
    a = np.abs(resample_poly(x, 4, 1)); a = a[:len(x) * 4].reshape(-1, 4).max(1); w = int(.004 * FS); from scipy.ndimage import maximum_filter1d, uniform_filter1d
    need = np.minimum(1, db(top) / np.maximum(1e-9, maximum_filter1d(a, 2 * w + 1))); g = need.copy(); r = np.exp(-1 / (.08 * FS))
    if need.min() >= 1: return x
    i = np.nonzero(need < 1)[0]; lo, hi = max(0, i[0] - w), min(len(x), i[-1] + int(.6 * FS)); y = 1.
    for k in range(lo, hi): y = min(need[k], 1 - (1 - y) * r); g[k] = y
    return x * uniform_filter1d(g, w)
