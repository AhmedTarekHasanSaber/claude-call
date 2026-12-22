# «فريدة · اسمها»: the trainer. It runs in a throw-away container (python:3.11-slim + numpy + onnxruntime, installed once
# on the HDDs) started by farida_name.py; it is NOT imported by the agent (the NAS's own image has no numpy).
# In: /w/takes/<sid>-<i>-pos|neg.pcm (his takes, int16 LE 16 kHz), /w/negs.json (the tablet's «not her» embeddings),
# /apk/farida.apk (her app: the two openWakeWord models are read out of it, so the features are the tablet's own).
# Out: /w/model.json (the head + the line + the held-out report: numbers only). Nothing else is written; no sound leaves.
# The features copy spot.js / faces-worker.js spotFeed exactly: 80 ms steps (1280 samples, int16 scale) with the 480
# samples before as context → 8 mel frames (/10 + 2) → the last 76 → one 96-number embedding; a burst starts ~0.8 s
# before the voice with an empty context (spot.js resets at the burst's start, 40 frames back).
import base64, glob, io, json, math, os, random, sys, time, zipfile

RATE, STEP, CTX, NMEL, DIM = 16000, 1280, 480, 76, 96
W, H = 10, 32                    # the head: the last 10 embeddings (0.8 s; each sees 0.76 s) → 32 → 1
LEAD = 0.8                       # seconds before the voice, like the tablet's burst start
AUG = 8                          # augmented copies of each take (+ the take itself)

def np_():
    import numpy as np
    return np

# ---- the tablet's features
class Feats:
    def __init__(self, apk):
        import onnxruntime as ort
        z = zipfile.ZipFile(apk)
        def blob(name):
            for n in z.namelist():
                if n.endswith("/" + name) or n == name: return z.read(n)
            raise FileNotFoundError(name)
        so = ort.SessionOptions(); so.intra_op_num_threads = 2; so.inter_op_num_threads = 1
        self.mel = ort.InferenceSession(blob("oww-mel.onnx"), so, providers=["CPUExecutionProvider"])
        self.emb = ort.InferenceSession(blob("oww-emb.onnx"), so, providers=["CPUExecutionProvider"])
        self.mel_in = self.mel.get_inputs()[0].name; self.emb_in = self.emb.get_inputs()[0].name

    def seq(self, a):
        """int16-scale float samples (from the burst's start) → [n, 96] embeddings, one per 80 ms (None-steps dropped)
        and the time (s, from the start) each one ends at"""
        np = np_()
        a = np.asarray(a, dtype=np.float32)
        tail, mels, out, ends = np.zeros(CTX, np.float32), [], [], []
        for o in range(0, len(a) - STEP + 1, STEP):
            x = np.concatenate([tail, a[o:o + STEP]])[None, :]
            tail = a[o + 800:o + STEP].copy()
            d = self.mel.run(None, {self.mel_in: x})[0].reshape(-1)
            for i in range(0, len(d) - 31, 32): mels.append(d[i:i + 32] / 10 + 2)
            if len(mels) > NMEL: del mels[:len(mels) - NMEL]
            if len(mels) < NMEL: continue
            w = np.stack(mels)[None, :, :, None].astype(np.float32)
            out.append(self.emb.run(None, {self.emb_in: w})[0].reshape(-1)[:DIM]); ends.append((o + STEP) / RATE)
        return (np.stack(out) if out else np.zeros((0, DIM), np.float32)), np.array(ends)

def windows(E):
    """every window of the last W embeddings (the first ones padded with the burst's first, like the tablet)"""
    np = np_()
    if not len(E): return np.zeros((0, W * DIM), np.float32)
    pad = np.concatenate([np.repeat(E[:1], W - 1, axis=0), E])
    return np.stack([pad[k:k + W].reshape(-1) for k in range(len(E))]).astype(np.float32)

# ---- the voice in a take
def voice_span(a):
    """(start, end) in seconds of the voice in a take: 20 ms frames 12 dB over the take's quiet floor"""
    np = np_()
    f = 320; n = len(a) // f
    if n < 3: return 0.0, len(a) / RATE
    e = np.array([np.mean(a[i * f:(i + 1) * f].astype(np.float64) ** 2) + 1e-3 for i in range(n)])
    db = 10 * np.log10(e)
    floor = np.percentile(db, 10); top = db.max()
    thr = max(floor + 12, top - 30)
    on = np.where(db >= thr)[0]
    if not len(on): return 0.0, len(a) / RATE
    return on[0] * f / RATE, (on[-1] + 1) * f / RATE

# ---- augmentation (no extra data: noise, hum, a room, gain, speed / pitch, the house's other sounds)
def _noise(np, n, kind, rng):
    w = rng.standard_normal(n)
    if kind == "white": return w
    if kind == "pink":
        f = np.fft.rfft(w); k = np.arange(len(f)); k[0] = 1; return np.fft.irfft(f / np.sqrt(k), n)
    if kind == "brown": return np.cumsum(w) / math.sqrt(n) * 30
    t = np.arange(n) / RATE   # hum: the fridge / a TV's mains, with harmonics
    return sum(math.sqrt(1 / h) * np.sin(2 * math.pi * 50 * h * t + rng.uniform(0, 6)) for h in (1, 2, 3, 5)) + .05 * w

def _resample(np, a, r):
    """speed AND pitch together by r (0.88..1.12: faster / higher above 1)"""
    n = int(len(a) / r)
    return np.interp(np.arange(n) * r, np.arange(len(a)), a)

def _room(np, a, rng):
    t = int(RATE * rng.uniform(.12, .45))
    ir = rng.standard_normal(t) * np.exp(-np.arange(t) / (t / 5)); ir[0] = 1; ir /= np.sqrt(np.sum(ir ** 2))
    wet = np.convolve(a, ir)[:len(a)]
    return .6 * a + .4 * wet * (np.std(a) / (np.std(wet) + 1e-9))

def augment(a, rng, others=()):
    np = np_()
    a = a.astype(np.float64)
    if rng.random() < .7: a = _resample(np, a, rng.uniform(.88, 1.12))
    if rng.random() < .4: a = _room(np, a, rng)
    a = a * rng.uniform(.25, 1.8)
    sig = np.sqrt(np.mean(a ** 2)) + 1e-6
    if rng.random() < .85:
        if others and rng.random() < .35:
            o = others[rng.integers(len(others))].astype(np.float64)
            o = np.resize(o, len(a)); nz = o
        else: nz = _noise(np, len(a), ["white", "pink", "brown", "hum"][rng.integers(4)], rng)
        snr = rng.uniform(3, 25)
        a = a + nz / (np.sqrt(np.mean(nz ** 2)) + 1e-9) * sig / (10 ** (snr / 20))
    return np.clip(a, -32768, 32767)

def lead(a, s0, rng, floor_from=None):
    """the take from LEAD (0.6..1.0) s before its voice: missing lead = its own quiet start, repeated"""
    np = np_()
    want = int(RATE * rng.uniform(.6, 1.0)); i0 = int(s0 * RATE)
    if i0 >= want: return a[i0 - want:], want / RATE
    q = a[:max(160, min(i0, 1600))] if i0 > 160 else np.zeros(1600) + rng.standard_normal(1600) * 3
    pad = np.resize(q, want - i0)
    return np.concatenate([pad, a]), want / RATE

def unpack_bag(bag):
    np = np_()
    out = []
    for b in bag:
        q = np.frombuffer(base64.b64decode(b), dtype=np.int8).astype(np.float32) / 127
        out.append(q / (np.linalg.norm(q) + 1e-9))
    return np.stack(out) if out else np.zeros((0, DIM), np.float32)

# ---- the head
def train_mlp(X, y, wgt, epochs=40, seed=1, lr=2e-3, l2=1e-4):
    np = np_()
    rng = np.random.default_rng(seed)
    mu, sd = X.mean(0), X.std(0) + 1e-4
    Xn = (X - mu) / sd
    d = X.shape[1]
    W1 = rng.standard_normal((d, H)) * math.sqrt(2 / d); b1 = np.zeros(H); W2 = rng.standard_normal(H) * math.sqrt(1 / H); b2 = 0.0
    P = [W1, b1, W2, np.array([b2])]; M = [np.zeros_like(p) for p in P]; V = [np.zeros_like(p) for p in P]; t = 0
    for ep in range(epochs):
        order = rng.permutation(len(Xn))
        for s in range(0, len(order), 256):
            idx = order[s:s + 256]; x, yy, ww = Xn[idx], y[idx], wgt[idx]
            h = np.maximum(0, x @ P[0] + P[1]); z = h @ P[2] + P[3][0]; p = 1 / (1 + np.exp(-np.clip(z, -30, 30)))
            g = (p - yy) * ww / ww.sum()
            gW2 = h.T @ g; gb2 = np.array([g.sum()])
            gh = np.outer(g, P[2]) * (h > 0)
            gW1 = x.T @ gh; gb1 = gh.sum(0)
            G = [gW1 + l2 * P[0], gb1, gW2 + l2 * P[2], gb2]
            t += 1
            for k in range(4):
                M[k] = .9 * M[k] + .1 * G[k]; V[k] = .999 * V[k] + .001 * G[k] ** 2
                P[k] -= lr * (M[k] / (1 - .9 ** t)) / (np.sqrt(V[k] / (1 - .999 ** t)) + 1e-8)
    # the normalisation folded into the first layer: the tablet feeds raw embeddings
    W1f = P[0] / sd[:, None]; b1f = P[1] - (mu / sd) @ P[0]
    return {"w1": W1f, "b1": b1f, "w2": P[2], "b2": float(P[3][0])}

def score(m, X):
    np = np_()
    h = np.maximum(0, X @ m["w1"] + m["b1"]); z = h @ m["w2"] + m["b2"]
    return 1 / (1 + np.exp(-np.clip(z, -30, 30)))

# ---- the data
def build(feats, items, rng, aug, others):
    """items: [(kind, samples)] → X, y, weights, and per clip: (kind, its window rows, the duration s)"""
    np = np_()
    X, Y, Wt, clips = [], [], [], []
    for kind, a in items:
        s0, s1 = voice_span(a)
        for c in range(aug + 1):
            b = a if c == 0 else augment(a, rng, others)
            r = len(b) / len(a)
            b2, ld = lead(b, s0 * r, rng)
            E, ends = feats.seq(b2)
            if not len(E): continue
            Xw = windows(E); on, off = ld, ld + (s1 - s0) * r
            if kind == "pos":
                lab = np.full(len(E), -1.0)
                lab[(ends >= off - .08) & (ends <= off + .36)] = 1
                lab[ends <= on + .2] = 0
            else: lab = np.zeros(len(E))
            keep = lab >= 0
            start = sum(len(x) for x in X)
            X.append(Xw[keep]); Y.append(lab[keep]); Wt.append(np.ones(keep.sum()))
            clips.append((kind, (start, start + int(keep.sum())), len(b2) / RATE, Xw[lab == 1] if kind == "pos" else Xw))
    if not X: return None
    return np.concatenate(X), np.concatenate(Y), np.concatenate(Wt), clips

def bag_rows(bags):
    np = np_()
    rows = [windows(unpack_bag(b)) for b in bags]
    rows = [r for r in rows if len(r)]
    return (np.concatenate(rows) if rows else np.zeros((0, W * DIM), np.float32)), sum(len(b) for b in bags) * .08

def synth(rng, n=24, s=3.0):
    """the house's plain sounds as negatives: noise of each kind, hums, and silence"""
    np = np_()
    out = []
    for i in range(n):
        k = ["white", "pink", "brown", "hum"][i % 4]
        a = _noise(np, int(RATE * s), k, rng); a = a / (np.std(a) + 1e-9) * (10 ** rng.uniform(1.5, 3.5))
        out.append(("neg", np.clip(a, -32768, 32767)))
    return out

def events(sc, thr, gap=12):
    """accepts that count as separate wakes: over the line, ≥ ~1 s apart"""
    n, last = 0, -999
    for k, v in enumerate(sc):
        if v >= thr and k - last > gap: n += 1; last = k
        if v >= thr: last = k
    return n

def run(takes, negs_bags, apk, seed=7, aug=AUG, epochs=40, log=print):
    np = np_()
    rng = np.random.default_rng(seed); random.seed(seed)
    feats = Feats(apk)
    pos = [a for k, a in takes if k == "pos"]; neg = [a for k, a in takes if k == "neg"]
    if len(pos) < 4 or len(neg) < 2: raise ValueError(f"too few takes: {len(pos)} + {len(neg)}")
    rev = [("neg", a[::-1].copy()) for a in pos]                       # his voice, not the word: hard negatives
    syn = synth(rng)
    def split(lst, frac=.2):
        idx = list(range(len(lst))); random.shuffle(idx); k = max(1, int(round(len(lst) * frac)))
        return [lst[i] for i in idx[k:]], [lst[i] for i in idx[:k]]
    ptr, pte = split(pos); ntr, nte = split(neg); rtr, rte = split(rev); str_, ste = split(syn)
    btr, bte = split(negs_bags) if len(negs_bags) >= 5 else (negs_bags, [])
    t0 = time.time()
    def data(P, N, R, Sy, B, aug_):
        others = [a for a in N] + [a for _, a in Sy]
        d = build(feats, [("pos", a) for a in P] + [("neg", a) for a in N], rng, aug_, others)
        e = build(feats, R + Sy, rng, 1, others)
        bx, bsec = bag_rows(B)
        X = np.concatenate([d[0], e[0], bx]); y = np.concatenate([d[1], e[1], np.zeros(len(bx))])
        wt = np.ones(len(y)); npos = max(1, (y == 1).sum()); wt[y == 1] = (len(y) - npos) / npos   # balanced
        return X, y, wt, d[3] + e[3], bx, bsec
    X, y, wt, _, _, _ = data(ptr, ntr, rtr, str_, btr, aug)
    log(f"train rows {len(X)} (pos {int((y == 1).sum())}) in {time.time() - t0:.0f} s")
    m = train_mlp(X, y, wt, epochs=epochs, seed=seed)
    # held out: his takes never seen (the take itself and 2 copies), the near misses, reversed, noise, the bags
    Xh, yh, _, clips, bx, bsec = data(pte, nte, rte, ste, bte, 2)
    pos_best, neg_best, fa, neg_s = [], [], 0, bsec
    for kind, _r, dur, rows in clips:
        sc = score(m, rows) if len(rows) else np.zeros(0)
        if kind == "pos": pos_best.append(float(sc.max()) if len(sc) else 0.0)
        else: neg_best.append(float(sc.max()) if len(sc) else 0.0); neg_s += dur
    bsc = score(m, bx) if len(bx) else np.zeros(0)
    if len(bsc): neg_best.append(float(bsc.max()))
    # the line: the lowest that wakes on no held-out «not her» (and never under .5)
    nt = max(neg_best) if neg_best else 0.0
    thr = float(min(.95, max(.5, nt + .05)))
    ta = sum(1 for s in pos_best if s >= thr) / max(1, len(pos_best))
    for kind, _r, dur, rows in clips:
        if kind != "pos" and len(rows): fa += events(score(m, rows), thr)
    fa += events(bsc, thr)
    rep = {"pos": len(pos), "neg": len(neg), "bags": len(negs_bags), "aug": aug, "rows": int(len(X)),
           "ta": round(ta, 3), "fa": fa, "fa_h": round(fa / max(neg_s / 3600, 1e-9), 1), "neg_min": round(neg_s / 60, 1),
           "pos_mid": round(float(np.median(pos_best)), 3) if pos_best else None, "neg_top": round(nt, 3),
           "held_pos": len(pos_best), "held_neg": len(neg_best)}
    log("held out: " + json.dumps(rep))
    # the model the tablet gets: trained again on everything (the line from the held-out run)
    X2, y2, wt2, _, _, _ = data(pos, neg, rev, syn, negs_bags, aug)
    m2 = train_mlp(X2, y2, wt2, epochs=epochs, seed=seed + 1)
    rep["secs"] = int(time.time() - t0)
    return m2, thr, rep

def export(m, thr, rep):
    r = lambda a: [round(float(x), 5) for x in a]
    return {"v": int(time.time()), "at": int(time.time()), "W": W, "H": H, "dim": DIM,
            "w1": r(m["w1"].reshape(-1)), "b1": r(m["b1"]), "w2": r(m["w2"]), "b2": round(m["b2"], 5), "thr": round(thr, 3), "rep": rep}

def load_takes(d):
    np = np_()
    out = []
    for p in sorted(glob.glob(os.path.join(d, "takes", "*.pcm"))):
        k = "pos" if p.endswith("-pos.pcm") else "neg" if p.endswith("-neg.pcm") else None
        if not k: continue
        a = np.frombuffer(open(p, "rb").read(), dtype="<i2").astype(np.float32)
        if len(a) >= RATE * .5: out.append((k, a))
    return out

def main():
    d = os.environ.get("NAME_DIR", "/w"); apk = os.environ.get("NAME_APK", "/apk/farida.apk")
    takes = load_takes(d)
    try: bags = json.load(open(os.path.join(d, "negs.json"))).get("neg") or []
    except (OSError, ValueError): bags = []
    m, thr, rep = run(takes, bags, apk)
    out = export(m, thr, rep)
    tmp = os.path.join(d, "model.json.tmp")
    with open(tmp, "w") as fh: json.dump(out, fh, separators=(",", ":"))
    os.replace(tmp, os.path.join(d, "model.json"))
    print("model: " + json.dumps(rep))

if __name__ == "__main__": main()
