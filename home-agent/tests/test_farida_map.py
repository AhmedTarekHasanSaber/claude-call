"""The house's own map (farida_map.py, Dec 26 «شغّل خريطة الوصول»): a made-up world file → the tiles of the box, one view of it, and the pin's picture. Made-up places only."""
import gzip, json, os, shutil, stat, struct, subprocess, sys, tempfile, unittest
from unittest import mock
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import farida_map as m

LAT, LON = 30.5, 31.5
def vi(n):
    o = b""
    while n > 127: o += bytes([n & 127 | 128]); n >>= 7
    return o + bytes([n])
def f(k, v): return vi(k << 3) + vi(v) if isinstance(v, int) else vi(k << 3 | 2) + vi(len(v)) + v
def zz(n): return n << 1 if n >= 0 else (-n << 1) - 1
def geom(pts, close=False):
    x, y, o = pts[0][0], pts[0][1], [9, zz(pts[0][0]), zz(pts[0][1])]
    if len(pts) > 1: o.append((len(pts) - 1) << 3 | 2)
    for a, b in pts[1:]: o += [zz(a - x), zz(b - y)]; x, y = a, b
    return b"".join(vi(n) for n in o + ([15] if close else []))
def layer(name, feats):
    ks, vs, b = [], [], b""
    for t, props, g in feats:
        tg = b""
        for k, v in props.items():
            if k not in ks: ks.append(k)
            if v not in vs: vs.append(v)
            tg += vi(ks.index(k)) + vi(vs.index(v))
        b += f(2, f(2, tg) + f(3, t) + f(4, g))
    return f(3, f(1, name.encode()) + b + b"".join(f(3, k.encode()) for k in ks) + b"".join(f(4, f(1, v.encode())) for v in vs) + f(5, 4096))
TILE = layer("roads", [(2, {"kind": "highway", "name": "طريق"}, geom([(0, 2000), (4096, 2100)])), (2, {"kind": "path"}, geom([(0, 0), (9, 9)]))]) \
    + layer("landuse", [(3, {"kind": "park"}, geom([(1500, 1500), (2500, 1500), (2500, 2500)], True))]) + layer("places", [(1, {"name": "الحي"}, geom([(2048, 2048)]))])

def world(ids):
    t = gzip.compress(TILE); d = lambda ids, run, ln, off: gzip.compress(b"".join(vi(n) for n in [len(ids)] + [b - a for a, b in zip([0] + ids, ids)] + run + ln + off))
    leaf = d(ids, [1] * len(ids), [len(t)] * len(ids), [1] * len(ids)); root = d([ids[0]], [0], [len(leaf)], [1]); r, l = 127, 127 + len(root)
    return b"PMTiles\x03" + struct.pack("<8Q", r, len(root), 0, 0, l, len(leaf), l + len(leaf), len(t)) + bytes(25) + b"\x02\x02" + bytes(28) + root + leaf + t

class Map(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp(); self.addCleanup(shutil.rmtree, self.d, True); m._seen.clear()
        for k in ("BIN", "IDX", "PIN"): p = mock.patch.object(m, k, os.path.join(self.d, k)); p.start(); self.addCleanup(p.stop)

    def test_once_from_the_world_then_a_view_from_the_house(self):
        self.assertIsNone(m.view(LAT, LON)); x, y = (int(q) for q in m.at(LAT, LON)); ids = sorted(m.tile_id(14, x + a, y + b) for a in (-1, 0, 1) for b in (-1, 0, 1)); w = world([5] + ids + [1 << 40]); asked = []
        n, mb = m.fetch(lambda a, k: asked.append((a, k)) or w[a:a + k], out=(m.BIN, m.IDX)); self.assertEqual(n, 9); self.assertEqual(sorted(os.listdir(self.d)), ["BIN", "IDX"]); self.assertLess(len(asked), 6)
        v = m.view(LAT, LON, size=1100); self.assertNotIn("wide", v); f = m.view(LAT, LON); self.assertEqual(len(f["wide"]), 5); self.assertIs(m.view(LAT, LON), f); self.assertTrue(v["roads"] and all(r[0] == 4 and r[1] == "طريق" for r in v["roads"])); self.assertEqual({a[0] for a in v["areas"]}, {"green"}); self.assertEqual(v["names"][0][0], "الحي")
        X, Y = m.at(LAT, LON); r = next(r for r in v["roads"] if r[2][0] <= 640 <= r[2][2]); self.assertAlmostEqual(r[2][0], 640 + (x - X) * 1100, delta=.1); self.assertAlmostEqual(r[2][1], 400 + (y + 2000 / 4096 - Y) * 1100, delta=.1)   # the place in the middle
        json.dumps(v); self.assertIsNone(m.view(10.0, 10.0)); self.assertNotIn(str(LAT), m.state())   # (no map there; a state is sizes only)

    def test_a_wrong_file_or_a_cut_leaves_nothing(self):
        self.assertRaises(ValueError, m.fetch, lambda a, k: b"<html>" + bytes(k), out=(m.BIN, m.IDX)); self.assertFalse(m.have())

    @unittest.skipUnless(shutil.which("ffmpeg"), "no ffmpeg here")
    def test_his_picture(self):
        src = os.path.join(self.d, "a.jpg"); subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i", "color=red:s=600x900", "-frames:v", "1", src], check=True)
        raw = open(src, "rb").read(); real = subprocess.run
        def run(a, **k): return mock.Mock(stdout=raw) if a[0] == "ssh" else real(a, **k)
        with mock.patch.object(m.subprocess, "run", run): self.assertEqual(m.pin("/volume1/@home/x/a.jpg"), "pin: kept")
        self.assertEqual(stat.S_IMODE(os.stat(m.PIN).st_mode), 0o600); self.assertEqual(m.pin_jpg()[:2], b"\xff\xd8")
        for bad in ("/etc/passwd", "/volume1/@home/../x.jpg", "/volume1/@home/x/a.txt"): self.assertIn("only a picture", m.pin(bad))
        m.pin("off"); self.assertEqual(m.pin_jpg(), b"")

if __name__ == "__main__": unittest.main()
