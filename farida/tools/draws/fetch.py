"""Get the drawings train.py learns from: the head of each class of the «Quick, Draw!» set (CC BY 4.0), by a range request,
kept as small numpy files (the raw text is never written to disk). Usage: python3.11 fetch.py <out-dir>"""
import json, os, sys, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from labels import L

URL = "https://storage.googleapis.com/quickdraw_dataset/full/simplified/%s.ndjson"
PER_ID = 9000      # real drawings wanted for one id, shared by its classes
LEAST = 200        # ...but never fewer than this from a class
DROP = {("thing", "lollipop")}   # also an icecream class: one picture must not have two names


def classes():
    """[(id, class, how many)] : the names the set has, with the share of each."""
    out = []
    for k, v in L.items():
        real = [c for c in v[3] if c[0] != "*" and (k, c) not in DROP]
        for c in real:
            out.append((k, c, max(LEAST, PER_ID // len(real))))
    return out


def get(item, out):
    k, c, n = item
    path = os.path.join(out, "%s__%s.npz" % (k, c.replace(" ", "_")))
    if os.path.exists(path):
        return
    for attempt in range(4):
        pts, slen, ns = [], [], []
        try:
            req = urllib.request.Request(URL % urllib.parse.quote(c), headers={"Range": "bytes=0-%d" % (n * 2500)})
            with urllib.request.urlopen(req, timeout=60) as r:
                for line in r:
                    if not line.endswith(b"\n"):
                        break
                    d = json.loads(line)
                    if not d.get("recognized"):
                        continue
                    for xs, ys in d["drawing"]:
                        pts.extend(zip(xs, ys))
                        slen.append(len(xs))
                    ns.append(len(d["drawing"]))
                    if len(ns) >= n:
                        break
            break
        except Exception as e:  # a cut connection: try again
            err = e
    else:
        raise RuntimeError("%s: %s" % (c, err))
    np.savez(path, pts=np.array(pts, np.uint8), slen=np.array(slen, np.uint16), ns=np.array(ns, np.uint16))
    print(k, c, len(ns), flush=True)


if __name__ == "__main__":
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    with ThreadPoolExecutor(8) as ex:
        list(ex.map(lambda i: get(i, out), classes()))
    print("done")
