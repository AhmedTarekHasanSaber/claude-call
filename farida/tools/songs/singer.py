# A made-up singer for the tests: she sings any line of the book out of formulas (no samples), as wrong as we like: notes off by semitones, syllables early or
# late, one swallowed now and then. What makes her useful: we know to the millisecond where each vowel really began.
import numpy as np
import say

SR = 24000
# each sound that sings: its formants (Hz), how loud (dB), how much duller than an open vowel (dB, everything over the first formant)
SING = {"a": (850, 1350, 2800, 4000, 0, 0), "e": (520, 2100, 2850, 4100, 0, 3), "i": (330, 2650, 3250, 4200, 0, 4), "o": (520, 950, 2750, 3900, 0, 6), "u": (360, 850, 2600, 3800, 0, 8), "@": (560, 1500, 2750, 4000, -1, 3),
        "l": (380, 1100, 2700, 3900, -3, 14), "r": (450, 1300, 1800, 3600, -4, 6), "w": (330, 700, 2300, 3700, -4, 16), "y": (290, 2500, 3200, 4100, -3, 10), "m": (270, 1100, 2300, 3600, -3, 26), "n": (270, 1500, 2500, 3700, -2, 24),
        "3": (750, 1300, 2600, 3900, -6, 2), "G": (330, 1100, 2400, 3700, -8, 16), "v": (270, 1200, 2400, 3700, -9, 26), "D": (270, 1500, 2500, 3700, -9, 26), "z": (270, 1600, 2600, 3800, -16, 26),
        "b": (220, 800, 2200, 3600, -14, 36), "d": (220, 1600, 2600, 3700, -12, 34), "g": (220, 1900, 2500, 3700, -13, 34)}
HISS = {"s": (5000, 11500, -14), "S": (2200, 7500, -14), "f": (1500, 11000, -30), "T": (1500, 11000, -33), "x": (900, 4500, -24), "H": (900, 4500, -24), "h": (600, 4500, -28), "z": (5000, 11500, -22), "G": (900, 3000, -30), "v": (1500, 9000, -36), "D": (1500, 9000, -36), "~": (500, 7000, -42)}   # (~ = a breath)
BURST = {"p": (300, 4000), "b": (300, 3000), "t": (3000, 11000), "d": (2500, 9000), "k": (1000, 4500), "g": (1000, 3500), "'": (300, 2500), "C": (2200, 7500), "J": (2200, 7500)}
LONG = {"s": .12, "S": .12, "f": .1, "H": .1, "x": .1, "h": .07, "T": .08, "'": .05, "r": .05, "p": .09, "t": .09, "k": .09, "C": .13, "J": .1}
PC = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
midi = lambda n: 12 * (int(n[-1]) + 1) + PC[n[0]] + (n[1] == "#")

def voice(parts, f0, rng):
    """parts: [(sound, seconds)] → the sound; f0: a function of time (Hz)"""
    at = np.concatenate([[0], np.cumsum([d for _, d in parts])]); n = int(at[-1] * SR); t = np.arange(n) / SR; fr = np.arange(0, at[-1] + .005, .005)
    F = np.zeros((len(fr), 4)); A = np.full((len(fr), 2), (-90., 0.)); N = np.zeros((len(fr), 513)); fq = np.fft.rfftfreq(1024, 1 / SR); last = SING["@"]
    for (p, d), a in zip(parts, at):
        i, j = int(round(a / .005)), int(round((a + d) / .005)); s = SING.get(p) or (last if p in "hH3x" else None)
        if s: F[i:j] = s[:4]; last = s
        else: F[i:j] = last[:4]
        if p in SING: A[i:j] = s[4:]
        if p in HISS:
            lo, hi, db = HISS[p]; m = max(1, (j - i)); up = np.clip(np.minimum(np.arange(m) + 1, m - np.arange(m)) / 5, 0, 1)[:, None]
            N[i:i + m] += (10 ** (db / 20) * up * ((fq > lo) & (fq < hi)))[:len(N) - i]
        if p in BURST:   # a closed mouth, then the burst in its last part
            lo, hi = BURST[p]; k = max(i, j - (7 if p in "ptkC" else 2)); N[k:j] += 10 ** ((-22 if p in "ptkCJ" else -30) / 20) * np.linspace(1, .4, max(1, j - k))[:, None] * ((fq > lo) & (fq < hi))
    k = np.hanning(11); k /= k.sum(); F = np.stack([np.convolve(np.pad(F[:, q], 5, "edge"), k, "valid") for q in range(4)], 1); k2 = np.hanning(5); k2 /= k2.sum()
    amp, dull = (np.convolve(np.pad(10 ** (A[:, q] / 20), 2, "edge"), k2, "valid") for q in (0, 1)); f = f0(t) * (1 + .003 * np.interp(t, fr, rng.normal(0, 1, len(fr)))); ph = 2 * np.pi * np.cumsum(f) / SR; ff = f0(fr); x = np.zeros(n)
    for h in range(1, int(11000 / f.min()) + 1):
        w = h * ff; g = .0012 + .004 / (1 + ((w - 8500) / 1800) ** 2) + .25 / (1 + ((w - 180) / 160) ** 2)
        for q, bw in enumerate((130, 160, 260, 380)): g = g + np.minimum(1, 500 / F[:, q]) ** 1.5 * (1 if q == 0 else 1 / dull) / (1 + ((w - F[:, q]) / bw) ** 2)
        x += np.interp(t, fr, np.where(w < 11000, g * amp, 0) * (1 + .05 * rng.normal(0, 1, len(fr)))) * np.sin(h * ph + h * h * .13)
    x *= .25 / (np.sqrt(np.mean(x[np.abs(x) > 0] ** 2)) + 1e-9) if np.any(x) else 1
    z = np.zeros(n + 2048); w = np.hanning(481)[:-1]   # the hiss: white noise given each moment's colour
    for i in range(len(fr)):
        if N[i].any(): c = int(fr[i] * SR); y = np.fft.irfft(np.fft.rfft(rng.normal(0, 1, 1024)) * N[i], 1024)[272:752] * w; z[c + 784:c + 1264] += y * .7
    return x + z[1024:1024 + n] + rng.normal(0, 3e-5, n)

def sing(lines, lang, bpm, seed=1, off=2.5, late=.2, key=0, gone=0., drift=.08, movement=.25):
    """lines: [(syllables, notes)] → (sound, [each vowel's true beginning, None = swallowed], [the notes she really sang], [(from, to) of each breath]). off = semitones wrong at the most, late = seconds, gone = how often a syllable is swallowed"""
    rng = np.random.default_rng(seed); beat = 60 / bpm * (1 + rng.uniform(-drift, drift)); want = []; t = .35
    for words, nt in lines:
        i = 0
        for w in words.split():
            for y in w.split("-"):
                while nt[i][0] in "_x": t += nt[i][1] * beat; i += 1
                want.append((y, t + rng.uniform(-late, late), midi(nt[i][0]), nt[i][1] * beat)); t += nt[i][1] * beat; i += 1
        t += sum(b for _, b in nt[i:]) * beat + rng.uniform(0, .3)
    parts = [[".", .15]]; t = .15; at, note, hold, was = [], [], None, False
    for i, (y, a, m, d) in enumerate(want):
        on, v, off_ = say.said(y, lang); size = lambda p: LONG.get(p, .07) * rng.uniform(.75, 1.25); on = [[p, size(p)] for p in on]
        if lang == "en" and on and on[0][0] == "'" and i and rng.random() < .6: on = on[1:]   # (nobody catches her throat at every vowel)
        lost = rng.random() < gone and 0 < i < len(want) - 1 and len(v) == 1 and not was; was = lost; on = [] if lost else on; off_ = [] if lost else off_
        need = sum(q for _, q in on); a = max(a, t + need + .01); room = a - t - need
        if hold is not None and (lost or room < .8 * d or room < .25): parts[hold][1] += room   # the vowel before is held till here
        elif room > 0:
            if hold is not None: parts[hold][1] += .4 * room; room *= .6
            parts += [[".", .08], ["~", room - .14], [".", .06]] if room > .3 else [[".", room]]
        note.append(m + key + rng.uniform(-off, off)); at.append(None if lost else a); t = a
        if lost: continue
        parts += on; hold = len(parts); parts += [[q, .09 / len(v)] for q in v]; off_ = [[p, size(p) * .8] for p in off_]; parts += off_; t = a + .09 + sum(q for _, q in off_)   # (of two vowels in one she holds the first)
    parts[hold][1] += min(.7, .55 * want[-1][3]); parts.append([".", .25]); total = sum(d for _, d in parts)
    ends = np.cumsum([d for _, d in parts]); air = [(float(b - d), float(b)) for (p, d), b in zip(parts, ends) if p == "~"]; tt, nn = [], []
    for a, m in zip(at, note):
        if a is not None: tt += [a - .06 if tt else 0, a + .015]; nn += [nn[-1] if nn else m, m]
    wob = rng.uniform(4.8, 6); tk = np.arange(0, total + 1, .12); slow = rng.normal(0, movement * .5, len(tk))
    f0 = lambda q: 440 * 2 ** ((np.interp(q, tt + [total], nn + [nn[-1] - .3]) + np.interp(q, tk, slow) + movement * np.sin(2 * np.pi * wob * q) * np.clip(np.sin(2 * np.pi * .37 * q + 1), 0, 1) - 69) / 12)
    x = voice([tuple(p) for p in parts], f0, rng); return .5 * x / np.abs(x).max(), at, note, air
