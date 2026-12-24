"""The doodles her pen can draw beside somebody's drawing (assets/adds-w.js): drawings of real people out of the «Quick, Draw!» set
(CC BY 4.0), the ones the tablet's own recogniser is surest of, chosen by eye from a sheet.

  python3.11 adds.py get   DIR            the head of each class (range requests, 0.9 MB each) -> DIR/all.json
  python3.11 adds.py score DIR            what.js looks at each: the 160 surest of a kind -> DIR/best.json (needs node, some minutes)
  python3.11 adds.py sheet DIR cat,dog    DIR/sheet-cat.png …: every one with its number, to choose from by eye (needs PIL)
  python3.11 adds.py top   DIR lion,cow   DIR/top.png: the 26 surest of each in one row, to choose from by eye
  (get and score take a list too: only those kinds)
  python3.11 adds.py pack  DIR            the numbers in PICK -> ../../app/src/main/assets/adds-w.js

The order of best.json (and with it the numbers in PICK) stays the same as long as the recogniser (what-w.js) does: train it anew = choose anew."""
import json, os, subprocess, sys, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.normpath(os.path.join(HERE, "../../app/src/main/assets"))
URL = "https://storage.googleapis.com/quickdraw_dataset/full/simplified/%s.ndjson"
# her kind -> the set's own class (only where the two names differ)
NAMES = {"palm": "palm tree", "turtle": "sea turtle", "boat": "sailboat", "plane": "airplane", "balloon": "hot air balloon", "icecream": "ice cream", "cake": "birthday cake", "fruit": "apple",
         "bike": "bicycle", "bear": "teddy-bear", "crown": "crown", "ufo": "flying saucer", "bulb": "light bulb", "fire": "campfire"}
# asked for by name («ارسميلي أسد»), never added by herself: drawn alone or beside what is there
MORE = """horse zebra cow pig elephant lion tiger giraffe bear monkey crocodile dragon kangaroo spider ant snake bat owl shark dolphin truck bus train tractor bike helicopter ufo submarine
castle tent candle fire guitar clock cup windmill crown snowflake leaf bulb banana strawberry pineapple pizza angel""".split()
# what the recogniser calls them, where it has no such name itself
AS = {"zebra": "horse", "tiger": "lion", "owl": "bird", "shark": "whale", "dolphin": "whale", "crown": "hat", "banana": "fruit", "strawberry": "fruit", "pineapple": "fruit", "pizza": "thing", "angel": "person"}
KINDS = """sun moon star cloud flower grass tree palm mushroom cactus bird butterfly bee cat dog rabbit duck turtle snail fish whale crab sheep camel penguin hedgehog
mouse house car boat plane balloon snowman umbrella icecream cake fruit octopus rainbow frog""".split()
# chosen by eye on Dec 24: whole, clear, of few lines (sun, cloud, star, rainbow, snowman … are drawn by living-add.js itself)
PICK = {
    "cat": [3, 18, 26, 95, 97, 122, 147, 151], "dog": [0, 2, 18, 26, 42, 49, 80, 92], "rabbit": [9, 14, 23, 27, 45, 50, 110, 115], "duck": [14, 45, 53, 80, 100, 126, 128],
    "bird": [7, 22, 31, 32, 47, 53, 62, 75], "butterfly": [2, 16, 66, 93, 134, 140, 143, 152], "bee": [4, 10, 20, 28, 69, 77, 122], "fish": [9, 60, 75, 94, 131, 106],
    "turtle": [36, 74, 77, 83, 96, 155], "snail": [10, 34, 37, 62, 73, 100, 132, 146], "tree": [0, 1, 13, 21, 91, 125, 147, 63], "palm": [0, 14, 42, 46, 90, 124, 138, 157],
    "flower": [4, 9, 27, 91, 92, 103, 110, 131], "mushroom": [16, 28, 43, 75, 124, 103], "cactus": [2, 42, 44, 50, 121, 129], "house": [10, 13, 26, 123, 144, 159],
    "car": [9, 23, 40, 84, 90, 103, 104, 154], "boat": [27, 36, 73, 74, 109, 122], "plane": [6, 10, 62, 68, 121, 132, 148], "balloon": [0, 28, 32, 35, 71, 119, 141],
    "umbrella": [2, 11, 30, 37, 115, 134], "icecream": [7, 8, 12, 20, 27, 45, 53, 105], "cake": [8, 22, 37, 69, 122, 131], "fruit": [45, 64, 72, 87, 92, 115],
    "penguin": [7, 9, 13, 26, 30, 75], "sheep": [0, 24, 36, 97, 107, 152], "camel": [6, 36, 98, 122, 151, 153], "hedgehog": [3, 6, 10, 39, 62, 132],
    "whale": [3, 7, 28, 40, 71, 120, 147], "crab": [0, 1, 33, 53, 77, 92], "octopus": [5, 14, 50, 90, 107, 123], "frog": [27, 30, 79, 78, 143], "mouse": [2, 8, 23, 40, 4],
    "moon": [2, 16, 46, 64, 87], "star": [13, 28, 49, 69, 119, 159],
    # MORE (out of the 26 surest)
    "horse": [2, 5, 7, 14, 18, 23], "zebra": [6, 13, 19, 20, 22], "cow": [1, 8, 9, 11, 19, 21], "pig": [0, 7, 8, 11, 16, 20], "elephant": [1, 3, 12, 17, 20, 22], "lion": [2, 4, 6, 10, 11, 22],
    "tiger": [0, 4, 6, 8, 24], "giraffe": [2, 3, 8, 9, 13, 17], "bear": [5, 9, 12, 14, 19, 24], "monkey": [9, 10, 19, 21, 24], "crocodile": [2, 4, 5, 9, 14, 22], "dragon": [2, 4, 10, 15, 25], "kangaroo": [1, 4, 10, 12, 20],
    "spider": [1, 3, 9, 16, 19, 24], "ant": [1, 10, 14, 15, 19], "snake": [2, 6, 7, 13, 25], "bat": [3, 4, 6, 12, 21], "owl": [1, 4, 5, 9, 11, 20], "shark": [3, 6, 9, 18, 19], "dolphin": [3, 9, 10, 17, 20],
    "truck": [1, 2, 11, 14, 20], "bus": [2, 4, 8, 15, 18], "train": [1, 2, 12, 16, 18], "tractor": [1, 2, 10, 24, 25], "bike": [6, 7, 13, 17, 19], "helicopter": [2, 5, 6, 8, 18], "ufo": [1, 4, 10, 15, 22, 24], "submarine": [1, 3, 5, 6, 10],
    "castle": [5, 6, 7, 10, 15, 18], "tent": [5, 6, 8, 9, 24], "candle": [1, 3, 7, 11, 15], "fire": [2, 3, 11, 14, 21], "guitar": [0, 1, 7, 10, 24], "clock": [1, 5, 9, 14, 18], "cup": [1, 5, 8, 10, 21],
    "windmill": [3, 7, 9, 12, 14], "crown": [2, 4, 14, 16, 22], "snowflake": [0, 2, 4, 7, 9, 18], "leaf": [3, 8, 10, 12, 23], "bulb": [2, 8, 13, 19], "banana": [1, 5, 10, 13, 19], "strawberry": [0, 1, 4, 7, 9],
    "pineapple": [1, 12, 18, 19, 20], "pizza": [3, 7, 8, 13, 22], "angel": [2, 6, 8, 11, 15],
}
SIGNS = "".join(chr(c) for c in range(35, 127) if c not in (92, 96))   # two of them a point; no quote, no backslash, no space

SCORE = r"""
const fs = require('fs'), [dir, assets, only, as] = process.argv.slice(1), AS = JSON.parse(as); global.window = global; require(assets + '/what-w.js'); require(assets + '/what.js');
const by = {}, out = {}; for (const [k, d] of JSON.parse(fs.readFileSync(dir + '/all.json'))) (by[k] = by[k] || []).push(d);
for (const k of Object.keys(by)) { if (only && !only.split(',').includes(k)) continue; const id = AS[k] || k, l = []; for (const d of by[k].slice(0, 700)) { const n = d.reduce((s, q) => s + q.length / 2, 0); if (n < 8 || n > 130 || d.length > 16) continue;
  const w = FaridaSees.of(d.map((q) => { const p = []; for (let i = 0; i < q.length; i += 2) p.push([q[i] * 1.2, q[i + 1] * 1.2]); return { pts: p }; })); if (!w) continue; const p = (w.top.find((t) => t[0] === id) || [0, 0])[1]; if (p >= (k in AS ? .6 : .9)) l.push([p, n, d]); }
  l.sort((a, b) => b[0] - a[0]); out[k] = l.slice(0, 160); console.log(k, l.length); }
fs.writeFileSync(dir + '/best.json', JSON.stringify(out));
"""


def get(out, kinds=None):
    def one(k):
        err = None
        for _ in range(4):
            try:
                r = urllib.request.Request(URL % urllib.parse.quote(NAMES.get(k, k)), headers={"Range": "bytes=0-900000"})
                rows = [json.loads(line) for line in urllib.request.urlopen(r, timeout=60).read().split(b"\n")[:-1]]
                return [[k, [[int(v) for p in zip(*s) for v in p] for s in d["drawing"]]] for d in rows if d.get("recognized")]
            except Exception as e:  # a cut connection: again
                err = e
        raise RuntimeError("%s: %s" % (k, err))
    os.makedirs(out, exist_ok=True)
    with ThreadPoolExecutor(8) as ex:
        rows = [x for part in ex.map(one, kinds or KINDS + MORE) for x in part]
    json.dump(rows, open(os.path.join(out, "all.json"), "w"), separators=(",", ":"))
    print(len(rows), "drawings of", len(kinds or KINDS + MORE), "kinds")


def sheet(out, kinds):
    from PIL import Image, ImageDraw
    best, cell, cols = json.load(open(os.path.join(out, "best.json"))), 96, 16
    for k in kinds:
        rows = best[k]; im = Image.new("RGB", (cols * cell, -(-len(rows) // cols) * cell), "white"); g = ImageDraw.Draw(im)
        for i, (_, _, d) in enumerate(rows):
            x, y = i % cols * cell, i // cols * cell; g.text((x + 3, y + 1), str(i), fill="red")
            for s in d:
                g.line([(x + 8 + a * .31, y + 12 + b * .31) for a, b in zip(s[0::2], s[1::2])], fill="black", width=2)
        im.save(os.path.join(out, "sheet-%s.png" % k)); print(k, len(rows))


def top(out, kinds, cell=74, n=26):
    from PIL import Image, ImageDraw
    best = json.load(open(os.path.join(out, "best.json"))); im = Image.new("RGB", (n * cell, len(kinds) * (cell + 4)), "white"); g = ImageDraw.Draw(im)
    for j, k in enumerate(kinds):
        for i, (_, _, d) in enumerate(best[k][:n]):
            x, y = i * cell, j * (cell + 4); g.text((x + 2, y), str(i) + (" " + k if not i else ""), fill="red")
            for s in d:
                g.line([(x + 5 + a * .25, y + 12 + b * .25) for a, b in zip(s[0::2], s[1::2])], fill="black", width=1)
    im.save(os.path.join(out, "top.png")); print(im.size, [(k, len(best[k])) for k in kinds])


def text(strokes):
    """one doodle: its longer side = the whole of SIGNS, two signs a point, a space between the lines"""
    n = len(SIGNS) - 1; xs = [v for s in strokes for v in s[0::2]]; ys = [v for s in strokes for v in s[1::2]]; x0, y0 = min(xs), min(ys); k = n / max(max(xs) - x0, max(ys) - y0, 1); out = []
    for s in strokes:
        q = was = ""
        for a, b in zip(s[0::2], s[1::2]):
            c = SIGNS[round((a - x0) * k)] + SIGNS[round((b - y0) * k)]
            if c != was:
                q += c
            was = c
        out.append(q)
    return " ".join(out)


def pack(out, to=None):
    best = json.load(open(os.path.join(out, "best.json"))); d = {k: [text(best[k][i][2]) for i in l] for k, l in PICK.items()}
    s = ("/* made by tools/draws/adds.py, not by hand: what a hand draws beside somebody's drawing. Doodles of real people out of the «Quick, Draw!» dataset (CC BY 4.0), chosen by eye.\n"
         " * two signs a point (0..%d each way), a space between lines */\nwindow.FaridaAddsW = %s;\n" % (len(SIGNS) - 1, json.dumps(d, separators=(",", ":"))))
    with open(to or os.path.join(ASSETS, "adds-w.js"), "w", encoding="utf-8") as f:
        f.write(s)
    print(sum(len(v) for v in d.values()), "doodles of", len(d), "kinds,", len(s), "characters")


if __name__ == "__main__":
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    do, where, only = sys.argv[1], os.path.abspath(sys.argv[2]), sys.argv[3].split(",") if len(sys.argv) == 4 else None
    if do == "get":
        get(where, only)
    elif do == "score":
        subprocess.run(["node", "-e", SCORE, where, ASSETS, ",".join(only or []), json.dumps(AS)], check=True)
    elif do == "top":
        top(where, only)
    elif do == "sheet":
        sheet(where, sys.argv[3].split(","))
    elif do == "pack":
        pack(where, sys.argv[4] if len(sys.argv) > 4 and sys.argv[3] == "--to" else None)
    else:
        sys.exit(__doc__)
