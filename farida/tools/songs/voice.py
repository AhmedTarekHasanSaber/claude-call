# Her take, put on the notes and on the beat. Three rules hold it together: a syllable's VOWEL begins on the beat (its consonants come before it, at the speed
# she said them), only the steady heart of a vowel is stretched, and the colour of her voice is never touched: only when it sounds and how high.
# How it is made: her own turns (one stroke of her voice each) are laid again closer or further apart (PSOLA); what doesn't hum (s, t, k, h, breath) is her own
# recording as it is. Tried on her real takes against the WORLD vocoder (Dec 24): left as they are, her vowels come out .5 dB from the take here and 1.4 dB there; sung, both
# about 1.5 dB, but WORLD's turns are 3-11 dB more alike than hers at every height (a buzz), and it softens t, k and s, which are untouched here.
import numpy as np
from scipy.signal import butter, firwin, fftconvolve, resample_poly, sosfilt
import hear
from hear import SR, STEP

FS, UP, MS = 48000, 96000, .001    # put together at 96 kHz (a turn is placed to 5 millionths of a second), leaves at 48
POWER = .5         # turns laid closer are more sound a second: so much of it is taken back (tried on her takes: 0, .5 and 1 leave a hardest attack of 6.3, 5.6 and 5.7 dB; the rest the same)
HISS = 7.          # how far an s stays under her vowels, over 400 Hz (dB): in «star» hers was as loud as they are
smooth = lambda x, n: np.convolve(np.pad(x, n // 2, "edge"), np.hanning(n) / np.hanning(n).sum(), "valid")

def runs(ok, least=1):
    e = np.flatnonzero(np.diff(np.concatenate([[0], np.asarray(ok, int), [0]]))); return [(a, b) for a, b in zip(e[::2], e[1::2]) if b - a >= least]

class Take:
    """a take that was listened to (hear.find), ready to be sung again"""
    def __init__(s, x, r, lang):
        s.x, s.r, s.lang = x, r, lang; s.level = 10 * np.log10((10 ** (r["B"] / 10)).sum(1)) - r["ref"]; s._hums(); s._strokes(); s._calm(); s._vowels()
    def _vowels(s):
        s.v = [list(q) if q else None for q in s.r["v"]]
        for ph, si, part, a, b in s.r["parts"]:   # («star», «der»: an English r is sung like the vowel before it)
            if part == "off" and ph == "r" and s.lang == "en" and s.v[si] and abs(a - s.v[si][1]) < 1e-6: s.v[si][1] = b
    def between(s, i, j):
        """what is heard after syllable i's vowel and before syllable j's: i's own sounds, the pause, j's own sounds; each (from, to, quiet | hiss | sound). j None: nothing of hers is sung after i, only what she lets go"""
        a, b = s.v[i][1] if i is not None else -1, s.v[j][0] if j is not None else 1e9; A, G, B = [], [], []; opens = ""
        for ph, si, part, u, v in s.r["parts"]:
            if u < a - 1e-6 or v > b + 1e-6: continue
            if j is None and part not in ("off", "gap"): break   # (another line begins)
            kind = "quiet" if ph in ".~" else "hiss" if ph in "sSfTxHhz" else "sound"
            if part == "gap": (G if i is not None or B else []).append((u, v, kind))
            elif part == "off" and si == i: A.append((u, v, kind))
            elif part == "shut" or si == j: B.append((u, v, kind)); opens = opens or ph
        else:
            if j is None: e = s.r["parts"][-1][4]; G = [(e, e + .15, "quiet")]   # (the end of the take)
        while A and A[-1][2] == "quiet" and j is not None: q = A.pop(); G.insert(0, (*q[:2], "shut"))   # (a mouth that closed and never opened)
        if opens == "*" and G and i is not None: u, v, kind = G.pop(); w = min(v - u, NEED["quiet"]); B.insert(0, (v - w, v, "quiet")); G += [(u, v - w, kind)] if v - w - u > .004 else []   # (before a «k» bursts the mouth is closed: that is the k's, not a pause)
        if i is None: B = [q for q in B if q[1] <= b + 1e-6]; k = [n for n, q in enumerate(B) if q[2] != "quiet"]; B = B[max(0, k[0] - 0):] if k else []
        return A, G, B
    def shut(s, q): return any(ph in ".*" and part == "off" and abs(u - q[0]) < 1e-6 for ph, _, part, u, _ in s.r["parts"])   # is this sound of between() a mouth that closed, or its burst?
    def lead(s, i): return sum(min(b - a, NEED[k]) for a, b, k in s.between(None, i)[2])   # how long before its beat syllable i begins
    def _hums(s):
        """where she really hums, and a pitch without holes there. The pitch finder sees a tone of any height in a hiss, and the last of a vowel hums on under an s: laid as turns, a hiss is a buzz with holes in it"""
        r, lev = s.r, s.level; P = 10 ** (r["B"] / 10); m = hear.pitch(r["f0"]); near = np.full(len(m), -99.); good = (r["f0"] > 0) & (r["hum"] > .55) & (lev > -38) & (P[:, 5:].sum(1) < 2 * P[:, :3].sum(1))   # (over 3 kHz a vowel is never as strong as under 1.3 kHz: 1 frame in 1000, of six voices)
        for q in r["v"]:
            i, j = (int(q[0] / STEP), int(q[1] / STEP)) if q else (0, 0); z = m[i:j][good[i:j]]
            if len(z) > 3: i = max(0, i - 80); near[i:j + 80] = np.maximum(near[i:j + 80], np.median(z))
        good &= m < near + 7; ok = good.copy()   # (her own slides in a vowel: 2 semitones over its middle)
        for ph, si, part, a, b in r["parts"]:   # a hole of a frame or two inside a vowel is the machine's, not hers
            if part == "v":
                i, j = int(a / STEP) + 1, int(b / STEP); q = np.nonzero(ok[i:j])[0]
                if len(q) > max(3, .5 * (j - i)): ok[i + q[0]:i + q[-1] + 1] = True
        for i in range(1, len(ok) - 3):
            if not ok[i] and ok[i - 1] and ok[i + 1:i + 4].any() and lev[i] > -30: ok[i] = True
        s.ok = ok; n = np.arange(len(ok)); s.f0 = np.interp(n, n[good], r["f0"][good]) if good.any() else np.full(len(ok), 220.); s.pitch = hear.pitch(s.f0)
    def _strokes(s):
        """the moment (s) of each stroke of her voice: from the turn of her lowest tone, and from where in the turn the sound is the strongest"""
        x, M, S = s.x, [], []
        for k, (a, b) in enumerate(runs(s.ok, 5)):
            i0, i1 = max(0, int((a - .5) * STEP * SR)), min(len(x), int((b + .5) * STEP * SR)); n = np.arange(i0, i1); f = np.interp(n / SR, np.arange(a, b) * STEP, s.f0[a:b]); ph = 2 * np.pi * np.cumsum(f) / SR
            W = int(SR * 2.2 / np.median(f)) | 1; w = np.hanning(W); z = fftconvolve(np.pad(x[i0:i1] * np.exp(-1j * ph), W), w, "same")[W:-W]; th = ph + np.unwrap(np.angle(z))
            W = int(.06 * SR) | 1; q = fftconvolve(np.pad(x[i0:i1] ** 2 * np.exp(-1j * th), W), np.hanning(W), "same")[W:-W]; peak = np.interp(n, n[::60], -np.unwrap(np.angle(q))[::60])
            u = np.maximum.accumulate(th - peak) + np.arange(len(th)) * 1e-9; m = np.interp(2 * np.pi * np.arange(np.ceil(u[0] / (2 * np.pi)), np.floor(u[-1] / (2 * np.pi)) + 1), u, n) / SR; T = 1 / np.interp(m, n / SR, f); keep = []
            for j in range(len(m)):
                if not keep or m[j] - m[keep[-1]] > .6 * T[j]: keep.append(j)
            if len(keep) > 2: M.append(m[keep]); S.append(np.full(len(keep), len(S)))
        s.m = np.concatenate(M) if M else np.zeros(0); s.of = np.concatenate(S) if S else np.zeros(0, int); T = 1 / np.interp(s.m, np.arange(len(s.f0)) * STEP, s.f0); d = np.diff(s.m, prepend=-1, append=1e9)
        s.left = np.clip(np.where(np.diff(s.of, prepend=-1) == 0, d[:-1], T), .6 * T, 1.6 * T); s.right = np.clip(np.where(np.diff(s.of, append=-1) == 0, d[1:], T), .6 * T, 1.6 * T); s.ends = [(q[0], q[-1]) for q in M]
        up = np.pad(resample_poly(x, 4, 1), 4000); s.lo = fftconvolve(up, firwin(481, 5500, fs=UP), "same"); s.hi = up - s.lo
    def _calm(s):
        """how much each frame may be stretched: 1 where her mouth stands still, near 0 where it moves (a «my» keeps its slide: it isn't sung in slow motion)"""
        L = np.clip(s.r["B"] - s.r["ref"], -45, 5)[:, :6]; L = np.stack([smooth(L[:, q], 9) for q in range(6)], 1); f = np.zeros(len(L)); f[3:-3] = np.abs(L[6:] - L[:-6]).mean(1) / .03; s.calm = 1 / (1 + (f / 70.) ** 2) + .08
    def grain(s, src, c, a, b):
        a, b = int(round(a * UP)), int(round(b * UP)); i = int(round(c * UP)) + 4000; w = np.concatenate([.5 - .5 * np.cos(np.pi * np.arange(a) / a), .5 + .5 * np.cos(np.pi * np.arange(b) / b)]); g = src[max(0, i - a):max(0, i + b)]
        return a, g * w if len(g) == a + b else np.zeros(a + b)
    def say(s, src, note, pull, seed=1):
        """src, note, pull at every millisecond → her voice at 48 kHz"""
        rng = np.random.default_rng(seed); n = len(src); end = n * MS; out = np.zeros(int(end * UP) + 8000); F = 440 * 2 ** ((note - 69) / 12); t = 0.; used = [-1] * 4
        def add(c, a, b, g, of): a, z = s.grain(of, c, a, b); i = int(round(t * UP)) - a + 2000; z = z[max(0, -i):]; i = max(0, i); out[i:i + len(z)] += g * z[:len(out) - i]
        while t < end:
            k = min(n - 1, int(t / MS)); u = src[k]
            if np.isnan(u): t += .002; continue
            j = int(np.searchsorted(s.m, u)); hum = 0 < j < len(s.m) and s.of[j] == s.of[j - 1]
            if not hum: add(u, .004, .004, 1, s.lo); add(u, .004, .004, 1, s.hi); t += .004; continue
            i = j - 1; w = (u - s.m[i]) / (s.m[j] - s.m[i])
            even = float(np.clip((F[k] * (s.m[j] - s.m[i])) ** -POWER, .6, 1.6))   # (more turns a second are louder: a note she slid up to from far below would begin with a bang)
            for q, y in ((i, 1 - w), (j, w)):
                if y > .02: add(s.m[q], s.left[q], s.right[q], y * even, s.lo)
            # the top of her voice is half breath: the same breath many times in a row is a buzz, so in a stretched vowel each turn takes one near by
            far = min(.03, .0036 * max(0, pull[k] - 1)); q = i if w < .5 else j
            if far > .002:
                z = np.arange(np.searchsorted(s.m, u - far), np.searchsorted(s.m, u + far)); z = z[s.of[z] == s.of[q]]; y = [v for v in z if v not in used[-3:]]
                if len(y): q = int(rng.choice(y))
            used.append(q); add(s.m[q], s.left[q], s.right[q], even, s.hi); t += (1 + .003 * rng.normal()) / F[k]   # (nobody's turns are all alike)
        return resample_poly(out[2000:2000 + int(end * UP)], 1, 2, window=("kaiser", 8.))

# ------------------------------------------------------------------ when
NEED = {"quiet": .055, "hiss": .15, "sound": .13}    # the longest a closed mouth, a hiss, another consonant is let be between two notes (s)

def lay(T, first, notes, at, long, until, ends):
    """which moment of the take is heard at every millisecond. T's syllables from `first` on, at the moments `at`, each note `long` seconds; she is quiet by `until`; ends = after which syllables a phrase ends (a comma, the line)
    → {"t0", "src", "vow" (which syllable's vowel, -1 none), "pull" (how much slower than she said it), "gain", "sung" [(from, to)]}"""
    n = len(notes); k = [i for i in range(n) if T.v[first + i]]; put, cuts, sung = [], [], [None] * n
    lengths = lambda P: [min(b - a, NEED[kind]) for a, b, kind in P]
    A0, _, B = T.between(None, first + k[0]); t = at[k[0]]
    for (a, b, _), w in reversed(list(zip(B, lengths(B)))): put.append((t - w, t, a, b, -1)); t -= w
    cuts.append((t, 1, .005)); t0 = t - .02
    for x, i in enumerate(k):
        nx = k[x + 1] if x + 1 < len(k) else None; end = at[nx] if nx is not None else until; last = (nx if nx is not None else n) - 1; slot = end - at[i]; own = at[last] + long[last] - at[i]   # (a syllable she swallowed: the vowel before it is held over its note)
        A, G, B = T.between(first + i, first + nx if nx is not None else None); wa, wb = lengths(A), lengths(B); g0, g1 = (G[0][0], G[-1][1]) if G else (A[-1][1] if A else T.v[first + i][1],) * 2; g = g1 - g0
        if nx is None or slot - own > .05: space = max(.03, slot - sum(wb) - (own if own < .6 else own - min(.22 * own, .4)))   # a rest, or the end: a long note is held, then let go
        elif ends[last] and slot > .5: space = min(.17, .22 * slot)
        else: space = min(g, .05 if any(q[2] in ("quiet", "shut") and q[1] - q[0] > .02 for q in G) else .02)
        least = max(.07, .42 * min(slot, .6)); q = 1.; short = least - (slot - space - sum(wa) - sum(wb))
        if short > 0:   # no room for the vowel: the silence gives first (not all of a closed mouth: «it stomp» without it is «it's»), then the consonants are said faster (never under .6 of their length)
            z = min(short, max(0, space - (.035 if G and G[0][2] == "shut" else .01))); space -= z; short -= z; q = max(.6, 1 - short / (sum(wa) + sum(wb))) if short > 0 and wa + wb else 1.
        wa, wb = [w * q for w in wa], [w * q for w in wb]; v = max(.04, slot - space - sum(wa) - sum(wb)); t = at[i]; put.append((t, t + v, *T.v[first + i], i)); t += v
        for (a, b, _), w in zip(A, wa): put.append((t, t + w, a, b, -1)); t += w
        sung[i] = (at[i], t); stop = end - sum(wb)
        for j in range(i + 1, last + 1): sung[j] = (at[j], t); sung[i] = (at[i], min(sung[i][1], at[i + 1]))
        # the pause: her sound dies out by itself; a breath in it is kept whole or left out whole, never cut
        if g > .015:
            z = T.level[int(g0 / STEP):int(min(g0 + .12, g1) / STEP) + 1]; m = g0 + STEP * int(np.argmin(z)) if len(z) else g0; shot = np.nonzero(z > -36)[0]; most = .06
            if A and T.shut(A[-1]) and len(shot): m = max(m, min(g1, g0 + STEP * int(shot[-1]) + .02)); most = .12   # («feet»: the mouth closes, and the t is what comes when it opens again: without it she says «fee»)
            whole = space >= g - .01 and nx is not None; tail = min(m - g0, max(0, space - (g1 - m))) if whole else min(max(m - g0, .02), most, space); lead = g1 - m if whole else min(.008, max(0, space - tail))
            if tail > .001: put.append((t, t + tail, g0, g0 + tail, -1))
            if lead > .001 and nx is not None: put.append((stop - lead, stop, g1 - lead, g1, -1))
            t += tail
            if stop - lead - t > .004: cuts += [(t, -1, min(.03, tail + .01))] + ([(stop - lead, 1, .006)] if nx is not None else [])
        elif stop - t > .004 or nx is None: cuts += [(t, -1, .09 if not A else .03)] + ([(stop, 1, .006)] if nx is not None else [])
        t = stop
        if nx is not None:
            for (a, b, _), w in zip(B, wb): put.append((t, t + w, a, b, -1)); t += w
    size = int(round((until + .05 - t0) / MS)); src, vow, pull, gain = np.full(size, np.nan), np.full(size, -1), np.ones(size), np.zeros(size); c = lambda t: int(np.clip(round((t - t0) / MS), 0, size))
    for a, b, u, w, i in put:
        i0, i1 = c(a), c(b)
        if i1 <= i0: continue
        q = (np.arange(i0, i1) + .5 - i0) / (i1 - i0); src[i0:i1] = stretch(T, u, w, b - a)(q) if i >= 0 else u + (w - u) * q; vow[i0:i1] = i; gain[i0:i1] = 1; d = np.gradient(src[i0:i1]) if i1 - i0 > 2 else np.ones(i1 - i0) * MS; pull[i0:i1] = np.clip(MS / np.maximum(d, 1e-5), .3, 30)
    for t, way, w in cuts:
        i, m = c(t), max(2, int(w / MS)); f = .5 - .5 * np.cos(np.pi * (np.arange(m) + .5) / m)
        if way > 0: j = min(size, i + m); gain[i:j] = np.minimum(gain[i:j], f[:j - i])
        else: j = max(0, i - m); gain[j:i] = np.minimum(gain[j:i], f[::-1][-(i - j):] if i > j else 1)
    return {"t0": t0, "src": src, "vow": vow, "pull": pull, "gain": gain, "sung": sung}

def stretch(T, u, v, long):
    """a vowel of the take over `long` seconds: what is added (or taken) is added where her mouth stands still, hardly in its first .03 s"""
    f = np.linspace(u, v, max(8, int((v - u) / .002))); h = f[1] - f[0]; w = np.interp(f, np.arange(len(T.calm)) * STEP, T.calm); w[f < u + .03] *= .15; w[f > v - .03] *= .4; d = 1 + (long - (v - u)) * w / (w.sum() * h)
    for _ in range(20):   # shorter than she sang it: nowhere more than three times faster
        low = d < .33
        if not low.any(): break
        d[low] = .33; d[~low] *= max(.1, (long / h - .33 * low.sum()) / max(1e-9, d[~low].sum()))
        if low.all(): break
    c = np.concatenate([[0], np.cumsum((d[1:] + d[:-1]) / 2)]); return lambda q: np.interp(q, c / c[-1], f)

# ------------------------------------------------------------------ how high
def melody(T, first, notes, at, L, keep=.9, seed=1):
    """her pitch (midi) at every millisecond: the notes, a slide of .055 s between two, a little over the new one and back, her own small movements, a light tremble on a long note"""
    n = len(L["src"]); t = L["t0"] + (np.arange(n) + .5) * MS; rng = np.random.default_rng(seed); m = np.zeros(n); was = None
    for i, a in enumerate(at):
        if L["sung"][i] is None: continue
        step = notes[i] - was[0] if was else 0
        if was is None: m[:] = notes[i]
        elif a - was[1] > .3 or (np.isnan(L["src"]) & (t > was[1]) & (t < a)).sum() > 80: m[t >= was[1] + .02] += step   # after a silence she starts on the new note
        else: g = .055 + .004 * max(0, abs(step) - 4); q = np.clip((t - (a + .015 - g)) / g, 0, 1); u = np.maximum(0, t - a - .015); m += step * q * q * (3 - 2 * q) + np.clip(.07 * step, -.22, .22) * np.exp(-u / .06) * np.sin(2 * np.pi * u / .17)
        was = (notes[i], L["sung"][i][1])
    for i in range(len(at)):
        w = np.nonzero(L["vow"] == i)[0]
        if len(w) < 40: continue
        i0, i1 = int(T.v[first + i][0] / STEP), int(T.v[first + i][1] / STEP) + 1; z = T.pitch[i0:i1]; good = np.nonzero(T.ok[i0:i1])[0]
        if len(good) < 8: continue
        mine = keep * np.clip((len(w) * MS - .05) / .3, .3, 1); z = np.interp(np.arange(len(z)), good, z[good]); slow = smooth(z, 15); fast = np.clip(z - slow, -.3, .3); s = np.interp(L["src"][w], (i0 + np.arange(len(z))) * STEP, slow); s = mine * .35 * np.tanh((s - np.median(s)) / .35)   # (she may slide ten semitones in a short word: the shorter the note, the less of it)
        x = (np.arange(len(w)) * MS / STEP) % (2 * len(z) - 2); s += mine * np.interp(np.minimum(x, 2 * len(z) - 2 - x), np.arange(len(z)), fast)   # the slow part goes with the stretch, the fast part keeps its own speed; a short note is only the note
        u = np.arange(len(w)) * MS; long = len(w) * MS; s += .17 * np.clip((u - .3) / .4, 0, 1) * np.sin(2 * np.pi * rng.uniform(5, 5.5) * (u - .3)) * np.clip((long - u) / .08, 0, 1) if long > .5 else 0
        c = [0] + [int((at[j] - at[i]) / MS) for j in range(i + 1, len(at)) if L["sung"][j] and T.v[first + j] is None and at[i] < at[j] < at[i] + long - .03 and all(T.v[first + z] is None for z in range(i + 1, j + 1))] + [len(w)]
        for a, b in zip(c[:-1], c[1:]): s[a:b] -= np.median(s[a:b])   # every note's own middle is on the note
        m[w] += s * np.clip(np.minimum(u, u[::-1]) / .03, 0, 1)
    return m

# ------------------------------------------------------------------ all of it
def sing(T, first, notes, at, long, until, ends, keep=.9, seed=1):
    """T's syllables from `first` on, sung on `notes` (midi) at the moments `at` → (her voice at 48 kHz, the time map of lay())"""
    L = lay(T, first, notes, at, long, until, ends); y = T.say(L["src"], melody(T, first, notes, at, L, keep, seed), L["pull"], seed); t = np.arange(len(y)) / FS / MS - .5; y *= np.interp(t, np.arange(len(L["gain"])), L["gain"] * even(y, L)); return y, L

def even(y, L):
    """one syllable shouted and the next one whispered is speech, not a song: each vowel comes half way to the line's middle loudness. And her s can be as loud as her vowels, a knife on a small speaker: it is kept HISS dB under them (6 dB softer at the most)"""
    n = len(L["src"]); power = lambda x: np.array([np.mean(x[i * 48:i * 48 + 48] ** 2) for i in range(n)]) * L["gain"] ** 2 + 1e-9; high = lambda f: power(sosfilt(butter(4, f, "high", fs=FS, output="sos"), y)); k = [w for i in sorted(set(L["vow"]) - {-1}) for w in [np.nonzero(L["vow"] == i)[0]] if len(w) > 20]; g = np.zeros(n)
    if not k: return np.ones(n)
    e = power(y); v = [10 * np.log10(e[w].mean()) for w in k]; g = np.interp(np.arange(n), [q for w in k for q in (w[0] + .2 * len(w), w[0] + .8 * len(w))], [q for z in v for q in [np.clip(.6 * (np.median(v) - z), -4, 5)] * 2])
    e = high(400) * 10 ** (g / 10); hiss = high(4500) * 10 ** (g / 10) > .5 * e; over = 10 * np.log10(smooth(e, 21)) - 10 * np.log10(np.median([e[w].mean() for w in k])) + HISS
    return 10 ** (smooth(g - np.where(hiss, np.clip(over, 0, 6), 0), 61) / 20)
