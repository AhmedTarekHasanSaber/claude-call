"""Turn the trained model into assets/what-w.js (int8 weights, base64) and check that what.js sees what train.py saw.
Usage: python3.11 export.py <data-dir> <model-dir>   (writes the report numbers on the held-out drawings too)"""
import base64, json, os, subprocess, sys

import numpy as np
import torch

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import train as T
from labels import L

ASSETS = os.path.join(HERE, "../../app/src/main/assets")
IDS = T.IDS
FAM = np.array([L[k][0] for k in IDS])


def quantise(m):
    """folds the batch norms into the convolutions, rounds every weight to int8 (in place), returns the two blobs"""
    q, f = [], []

    def add(w, bias):
        flat = w.reshape(len(w), -1)
        scale = (flat.abs().max(1).values / 127).clamp(min=1e-12)
        i = torch.round(flat / scale[:, None]).clamp(-127, 127)
        q.append(i.numpy().astype(np.int8).ravel())
        f.append(scale.numpy().astype(np.float32))
        f.append(bias.numpy().astype(np.float32))
        w.copy_((i * scale[:, None]).reshape(w.shape))

    layers = list(m)
    with torch.no_grad():
        for k, l in enumerate(layers):
            if isinstance(l, torch.nn.Conv2d):
                bn = layers[k + 1]
                g = bn.weight / torch.sqrt(bn.running_var + bn.eps)
                l.weight.mul_(g[:, None, None, None])
                bias = bn.bias - bn.running_mean * g
                add(l.weight, bias)
                # the norm now only adds the bias
                bn.weight.copy_(torch.sqrt(bn.running_var + bn.eps))
                bn.bias.copy_(bn.running_mean + bias)
            elif isinstance(l, torch.nn.Linear):
                add(l.weight, l.bias)
    return np.concatenate(q), np.concatenate(f)


def temperature(z, y):
    z, y = torch.from_numpy(z).double(), torch.from_numpy(y)
    ts = np.exp(np.linspace(np.log(.4), np.log(3), 200))
    return float(min(ts, key=lambda t: torch.nn.functional.cross_entropy(z / t, y).item()))


def screen(s, r):
    """a drawing as the tablet would give it"""
    k, at = r.uniform(.4, 2.8), r.uniform(0, 400, 2)
    return [{"pts": np.round(p.astype(np.float64) * k + at, 2).tolist()} for p in s]


def parity(m, s, tmp):
    r = np.random.default_rng(5)
    draws = [screen(s.strokes(i), r) for i in r.choice(len(s.y), 200, replace=False)]
    pics = []
    for d in draws:
        st = [np.array(x["pts"]) for x in d]
        pics.append(T.raster(np.concatenate(st), np.array([len(x) for x in st]), np.zeros(len(st), int), 1)[0])
    m.eval()
    with torch.no_grad():
        z = m(torch.from_numpy(np.stack(pics))).numpy()
    with open(tmp + "/parity.json", "w") as f:
        json.dump(draws, f)
    js = ("const fs=require('fs');require(process.argv[1]+'/what-w.js');require(process.argv[1]+'/what.js');"
          "const d=JSON.parse(fs.readFileSync(process.argv[2]));process.stdout.write(JSON.stringify(d.map(s=>"
          "{const p=Array.from(FaridaSees._picture(s));FaridaSees.of(s);return[p,Array.from(FaridaSees._scores())]})))")
    pre = "globalThis.window=globalThis;"
    out = json.loads(subprocess.check_output(["node", "-e", pre + js, os.path.abspath(ASSETS), tmp + "/parity.json"]))
    dp = max(np.abs(np.array(o[0]) - p.ravel()).max() for o, p in zip(out, pics))
    dz = max(np.abs(np.array(o[1]) - x).max() for o, x in zip(out, z))
    os.remove(tmp + "/parity.json")
    print("parity on 200 drawings: picture %.2e, scores %.2e" % (dp, dz))
    assert dp < 1e-3 and dz < 1e-2


def samples(s, path, each=4, most=160_000):
    """held-out real drawings for tests/what_test.js, picked blindly"""
    r = np.random.default_rng(9)
    pick = [(int(c), i) for c in np.unique(s.y[~s.made]) for i in r.choice(np.flatnonzero((s.y == c) & ~s.made), each, replace=False)]
    d = [[IDS[c], [p.astype(int).ravel().tolist() for p in s.strokes(i)]] for c, i in pick]
    text = json.dumps({"from": "Quick, Draw! dataset, CC BY 4.0", "d": d}, separators=(",", ":"))
    while len(text) > most:  # the longest go first
        d.remove(max(d, key=lambda x: len(json.dumps(x))))
        text = json.dumps({"from": "Quick, Draw! dataset, CC BY 4.0", "d": d}, separators=(",", ":"))
    with open(path, "w") as h:
        h.write(text + "\n")
    print("samples: %d drawings, %d bytes" % (len(d), len(text)))


def report(z, s, t):
    p = np.exp((z - z.max(1, keepdims=True)) / t)
    p /= p.sum(1, keepdims=True)
    real = ~s.made
    y, pred, conf = s.y, p.argmax(1), p.max(1)
    per = lambda ok, m: float(np.mean([ok[m & (y == c)].mean() for c in np.unique(y[m])]))
    print("held-out REAL drawings: %d, ids with real ones: %d, T=%.2f" % (real.sum(), len(np.unique(y[real])), t))
    print("top1 %.4f  top5 %.4f  family %.4f" % (per(pred == y, real), per((np.argsort(-p, 1)[:, :5] == y[:, None]).any(1), real), per(FAM[pred] == FAM[y], real)))
    print("made-up (not real): top1 %.3f family %.3f" % (per(pred == y, s.made), per(FAM[pred] == FAM[y], s.made)))
    for group in (["car", "truck", "bus", "train", "bike"], ["palm", "tree", "flower"]):
        g = np.array([IDS.index(k) for k in group])
        m = real & np.isin(y, g)
        inside = g[p[:, g].argmax(1)]
        whole = np.isin(pred, [i for i, f in enumerate(FAM) if f == FAM[g[0]]])
        print(group, "right one within the group %.4f; top1 %.4f; family %.4f" % (per(inside == y, m), per(pred == y, m), per(whole, m)))
    for th in (.4, .6, .8):
        m = real & (conf >= th)
        print("p>=%.1f: %.0f%% of drawings, right %.3f, family %.3f" % (th, 100 * m.sum() / real.sum(), (pred == y)[m].mean(), (FAM[pred] == FAM[y])[m].mean()))
    edges = np.linspace(0, 1, 11)
    ece = sum(abs((pred == y)[m].mean() - conf[m].mean()) * m.sum() for a, b in zip(edges, edges[1:]) if (m := real & (conf > a) & (conf <= b)).any()) / real.sum()
    print("calibration error %.3f" % ece)
    acc = {IDS[c]: (pred == y)[real & (y == c)].mean() for c in np.unique(y[real])}
    print("weakest:", " ".join("%s %.2f" % kv for kv in sorted(acc.items(), key=lambda kv: kv[1])[:14]))
    for title, pick in (("confusions", lambda a, b: True), ("across families", lambda a, b: FAM[a] != FAM[b])):
        C = [((pred[real & (y == a)] == b).mean(), IDS[a], IDS[b]) for a in np.unique(y[real]) for b in range(len(IDS)) if a != b and pick(a, b)]
        print(title + ":", "; ".join("%s>%s %.0f%%" % (a, b, 100 * v) for v, a, b in sorted(C, reverse=True)[:12]))


if __name__ == "__main__":
    data, out = sys.argv[1], sys.argv[2]
    torch.set_num_threads(2)
    sets = T.load(data)
    m = T.net()
    m.load_state_dict(torch.load(os.path.join(out, "model.pt")))
    q, f = quantise(m)
    va, te = sets["val"], sets["test"]
    t = temperature(T.logits(m, va, np.arange(len(va.y))), va.y)
    names = {k: [v[0], v[1], v[2]] for k, v in L.items()}
    W = {"ids": IDS, "names": names, "widths": T.WIDTH, "pool": [int(p) for p in T.POOL], "fc": T.FC, "T": round(t, 4),
         "q": base64.b64encode(q.tobytes()).decode(), "f": base64.b64encode(f.tobytes()).decode()}
    path = os.path.join(ASSETS, "what-w.js")
    with open(path, "w") as h:
        h.write("/* made by tools/draws/export.py, not by hand. Learned from the «Quick, Draw!» dataset (CC BY 4.0). */\n")
        h.write("window.FaridaSeesW = " + json.dumps(W, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print("weights: %d int8 + %d float32 = %d bytes; what-w.js %d bytes" % (len(q), len(f), len(q) + 4 * len(f), os.path.getsize(path)))
    parity(m, te, out)
    samples(te, os.path.join(HERE, "../../tests/what_samples.json"))
    report(T.logits(m, te, np.arange(len(te.y))), te, t)
