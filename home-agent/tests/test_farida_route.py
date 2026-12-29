"""Dec 29 («متعملش خط مستقيم بين 2 locations عالخريطة، لكن ارسم path حقيقي بالوقت الحقيقي»): the quickest way on the streets of the house's own map, found at home"""
import json, math, os, stat, sys, tempfile, time, unittest
from unittest import mock
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..")); import farida_map as M, farida_route as R, farida_places as P
H, W = (10.0, 20.0), (10.0, 20.1)   # made-up points
def u(p): x, y = M.at(*p); return round(x * R.U), round(y * R.U)
class Route(unittest.TestCase):
    def setUp(self):
        self.t = tempfile.TemporaryDirectory(); self.addCleanup(self.t.cleanup); R._ways.clear(); R._live.clear(); R._busy.clear(); R._left.clear()
        p = mock.patch.object(R, "TRIPS", self.t.name + "/trips.json"); p.start(); self.addCleanup(p.stop)
    def go(self, roads, a=H, b=W, **k):
        """the streets given as (line in the country's units, kind, one way, bridge), handed over tile by tile"""
        def one(tx, ty, small):
            out = []
            for l, v, o, up in roads:
                for c in R._cut([(x - tx * R.U, y - ty * R.U) for x, y in l]): out.append(([(tx * R.U + x, ty * R.U + y) for x, y in c], v, o, up))
            return out
        with mock.patch.object(R, "_roads", one): return R.find(a, b, **k)
    def test_the_quick_way_not_the_straight_one(self):
        a, b = u(H), u(W); y = a[1]; up = y - 3000
        slow = ([a, b], 10, 0, False); fast = ([a, (a[0], up), (b[0], up), b], 80, 0, False)
        o = self.go([slow, fast]); ys = o["pts"][1::2]; self.assertLess(min(ys) * R.U, up + 5); self.assertGreater(o["km"], M.away(H, W)); self.assertGreater(o["min"], 6)
        o = self.go([slow, (fast[0], 80, -1, False)]); self.assertAlmostEqual(min(o["pts"][1::2]), y / R.U, 2)   # one way against him: the slow one
        self.assertIsNone(self.go([])); self.assertIsNone(self.go([slow], b=(20.0, 30.0)))
    def test_streets_meet_where_the_map_says_nothing(self):
        a, b = u(H), u(W); mid = (a[0] + b[0]) // 2
        side = ([(mid, a[1] + 1), (mid, a[1] - 5000), b], 60, 0, False)   # its end touches the middle of the other, a unit off
        self.assertIsNotNone(self.go([([a, (mid + 900, a[1])], 40, 0, False), side]))
        cross = [([a, (mid + 900, a[1])], 40, 0, False), ([(mid, a[1] + 700), (mid, a[1] - 5000), b], 60, 0, False)]
        self.assertGreater(self.go(cross)["km"], M.away(H, W)); self.assertIsNone(self.go([cross[0], (*cross[1][:3], True)]))   # over it on a bridge: no way down
    def test_cut_at_the_border_joins_with_the_next(self):
        l = [(-500, 100), (R.U + 500, 900)]; a = R._cut(l)[0]; b = R._cut([(x - R.U, y) for x, y in l])[0]; self.assertEqual(a[-1][0], R.U); self.assertEqual(b[0][0], 0); self.assertLessEqual(abs(a[-1][1] - b[0][1]), 1)
        self.assertEqual(R._cut([(-10, -10), (-5, 50)]), [])
    def test_the_hour_and_what_his_trips_taught(self):
        w = {"pts": [], "km": 30.0, "min": 40.0}; at = lambda d, h: time.mktime((2026, 12, d, h, 0, 0, 0, 0, -1)); self.assertGreater(R.minutes(w, at(28, 17)), R.minutes(w, at(28, 2)))
        with mock.patch.object(R, "way", return_value=w):
            t = at(28, 12); n = R.minutes(w, t); self.assertIsNone(R.trip(True, "home", H, "him", t)); self.assertEqual(R.trip(False, "work", W, "him", t + 65 * 60), 1); self.assertGreater(R.minutes(w, t), n)
            self.assertEqual(stat.S_IMODE(os.stat(R.TRIPS).st_mode), 0o600); self.assertNotIn("10.0", open(R.TRIPS).read()); self.assertNotIn("work", open(R.TRIPS).read())
            R.trip(True, "home", H, "him", t); self.assertIsNone(R.trip(False, "work", W, "him", t + 200 * 60)); R.trip(True, "home", H, "her", t); self.assertIsNone(R.trip(False, "work", W, "her", t + 90 * 60))   # a stop on the way; not his
    def test_on_the_pictures(self):
        x, y = M.at(*H); q = M.at(*W); w = {"pts": [x, y, (x + q[0]) / 2, y - 3, q[0], q[1]], "km": 13.2, "mins": 31.0}; seen = {}
        def draw(cx, cy, w_, h, size, z=14): seen.update(size=size, z=z); return {"w": w_, "h": h, "areas": [], "roads": [], "names": []}
        with mock.patch.object(M, "_draw", draw), mock.patch.object(M, "have", return_value=True):
            v = M.both(dict(lat=W[0], lon=W[1]), H, way=w); self.assertEqual(v["way"][:2], v["at"]); self.assertEqual(v["way"][-2:], v["home"]); self.assertEqual(v["eta"], "حوالي 13 كيلو من البيت، يعني تقريبًا 30 دقيقة بالعربية")
            self.assertTrue(all(0 < c < 1280 for c in v["way"][::2]) and all(0 < c < 800 * .67 for c in v["way"][1::2])); self.assertNotIn("way", M.both(dict(lat=W[0], lon=W[1]), H)); self.assertNotIn("way", M.both(dict(lat=H[0], lon=H[1]), H, way=w))
            m = M.many([W], H); d = m["dots"]([W, (x, y - 1), H]); self.assertEqual(d[:2], m["on"](W)); self.assertEqual(d[-2:], m["on"](H))
    def test_asked_beside_and_kept(self):
        calls = []
        def run(a, **k): calls.append((a, k["input"])); return mock.Mock(returncode=0, stdout=json.dumps({"pts": [1, 2], "km": 5.0, "min": 9.0}))
        with mock.patch.object(R.subprocess, "run", run), mock.patch.object(M, "have", return_value=True):
            self.assertEqual(R.way(H, W, 5)["km"], 5.0); R.way(H, W, 5); self.assertEqual(len(calls), 1); self.assertNotIn("20.1", " ".join(calls[0][0]))   # (no point where `ps` shows it)
        with mock.patch.object(M, "have", return_value=False): self.assertIsNone(R.way(W, H, 1))
    def test_a_failed_run_neither_piles_up_nor_stays(self):   # (the advisor's points)
        n, hold = [0], __import__("threading").Event()
        def run(a, **k): n[0] += 1; hold.wait(5); raise R.subprocess.TimeoutExpired("x", 180)
        with mock.patch.object(R.subprocess, "run", run), mock.patch.object(M, "have", return_value=True):
            for _ in range(5): self.assertIsNone(R.way(H, W))
            t = R._busy[R._key(H, W)]; hold.set(); t.join(5); self.assertEqual(n[0], 1); self.assertIsNone(R.way(H, W, 5)); self.assertEqual(n[0], 1); self.assertFalse(R._busy)
            R._ways[R._key(H, W)] = (time.time() - R.AGAIN - 1, None); R.way(H, W, 5); self.assertEqual(n[0], 2)
        with mock.patch.object(R.subprocess, "run", return_value=mock.Mock(returncode=0, stdout='{"km": 1}')), mock.patch.object(M, "have", return_value=True):
            R.way((11.0, 20.0), H, 5); [R.way((12.0 + i / 100, 20.0), H, 5, True) for i in range(20)]; self.assertEqual(len(R._live), 8); self.assertIn(R._key((11.0, 20.0), H), R._ways)
    def test_an_end_in_a_pocket_that_leads_nowhere(self):
        a, b = u(H), u(W); pocket = [(a[0] + round(20 * math.cos(i / 6)), a[1] + round(20 * math.sin(i / 6))) for i in range(80)]
        self.assertIsNotNone(self.go([(pocket, 10, 0, False), ([(a[0], a[1] + 300), b], 40, 0, False)]))
    def test_a_far_place_has_its_way_too(self):   # Dec 29: two of his places had none: every place past ~100 km was refused
        a, b = (30.0, 31.2), (31.0, 29.9); p, q = u(a), u(b); seen = []
        def roads(tx, ty, kinds): seen.append((tx, ty, len(list(kinds)))); return [([p, q], 60, 0, False)] if len(seen) == 1 else []
        with mock.patch.object(R, "_roads", roads): o = R.find(a, b)
        self.assertTrue(o and 150 < o["km"] < 190, o); self.assertLess(len(seen), 12000); near = [n for x, y, n in seen if max(abs(x + .5 - p[0] / R.U), abs(y + .5 - p[1] / R.U)) < 1]; self.assertEqual(set(near), {len(R.SPEED)}); self.assertIn(3, {n for *_, n in seen})
    def test_a_place_with_no_street_near_it(self):
        a, b = u(H), u(W); self.assertIsNotNone(self.go([([(a[0] + 3000, a[1]), b], 40, 0, False)])); self.assertIsNone(self.go([([(a[0] + 60 * R.U, a[1]), (b[0] + 60 * R.U, b[1])], 40, 0, False)]))
    def test_a_process_of_its_own(self):
        import subprocess; r = subprocess.run([sys.executable, R.__file__], input=json.dumps([H, W, "/none", "/none"]), capture_output=True, text=True); self.assertEqual((r.returncode, r.stdout.strip()), (0, "null"))
if __name__ == "__main__": unittest.main()
