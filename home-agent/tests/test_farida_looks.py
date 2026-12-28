import math, os, random, sys, time, unittest
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import farida_looks as fl

def near(base, noise, r):
    v = [b + r.gauss(0, noise) for b in base]; n = math.sqrt(sum(x * x for x in v)); return [round(x / n, 4) for x in v]

class Looks(unittest.TestCase):
    def setUp(self):
        fl._clear(); r = self.r = random.Random(7)
        self.a, self.b = ([r.gauss(0, 1) / math.sqrt(128) for _ in range(128)] for _ in range(2))
        self.p = {"id": "p1", "lk": ["a%d" % i for i in range(12)], "emb": [near(self.a, .05, r) for _ in range(12)]}
        self.q = {"id": "p2", "lk": ["b%d" % i for i in range(8)], "emb": [near(self.b, .05, r) for _ in range(8)]}

    def slow(self, pid, k, ppl):
        cos = lambda x, y: sum(i * j for i, j in zip(x, y)) / math.sqrt(sum(i * i for i in x) * sum(i * i for i in y))
        p = next(x for x in ppl if x["id"] == pid); e = p["emb"][p["lk"].index(k)]; o = [x for j, x in zip(p["lk"], p["emb"]) if j != k]
        return round(100 * sum(cos(e, x) >= fl.SURE for x in o) / len(o))

    def test_good_blurred_and_wrong(self):
        self.p["lk"] += ["blur", "wrong"]; self.p["emb"] += [near([0] * 128, 1, self.r), near(self.b, .05, self.r)]
        s = fl.scores("p1", [self.p, self.q])
        for k in self.p["lk"]: self.assertEqual(s[k]["pct"], self.slow("p1", k, [self.p, self.q]), k)
        self.assertGreater(min(s["a%d" % i]["pct"] for i in range(12)), 70)
        self.assertLess(s["blur"]["pct"], 15); self.assertEqual(s["blur"]["like"], "")
        self.assertLess(s["wrong"]["pct"], 15); self.assertEqual(s["wrong"]["like"], "p2"); self.assertEqual(s["a0"]["like"], "")

    def test_after_a_move_and_a_deletion_like_new(self):
        self.p["lk"].append("wrong"); self.p["emb"].append(near(self.b, .05, self.r)); fl.scores("p1", [self.p, self.q])
        self.q["lk"].append(self.p["lk"].pop()); self.q["emb"].append(self.p["emb"].pop()); self.p["lk"].pop(0); self.p["emb"].pop(0)
        for pid, p in (("p1", self.p), ("p2", self.q)):
            got = fl.scores(pid, [self.p, self.q]); fl._clear(); self.assertEqual(got, fl.scores(pid, [self.p, self.q]))
            for k in p["lk"]: self.assertEqual(got[k]["pct"], self.slow(pid, k, [self.p, self.q]))

    def test_odd_lists(self):
        self.assertEqual(fl.scores("no", [self.p]), {})
        self.assertEqual(fl.scores("x", [{"id": "x", "lk": [], "emb": []}]), {})
        self.assertEqual(fl.scores("x", [{"id": "x", "lk": ["k"], "emb": [[0.0] * 128]}]), {"k": {"pct": None, "like": ""}})
        self.assertEqual(fl.scores("x", [{"id": "x", "emb": [[0.1] * 128]}]), {})   # an old tablet: no keys
        self.q["unk"] = 1; self.p["lk"].append("w"); self.p["emb"].append(near(self.b, .05, self.r))
        self.assertEqual(fl.scores("p1", [self.p, self.q])["w"]["like"], "")   # never «like» an unnamed face

    def test_three_hundred_each_is_quick(self):
        ppl = [{"id": "p%d" % j, "lk": ["%dx%d" % (j, i) for i in range(300)], "emb": [near(self.a, .1, self.r) for _ in range(300)]} for j in range(2)]
        t = time.time(); fl.scores("p0", ppl); one = time.time() - t; t = time.time(); fl.scores("p0", ppl); two = time.time() - t
        print("looks: 300 against 600: %.2f s, again %.3f s" % (one, two)); self.assertLess(two, .5)

if __name__ == "__main__": unittest.main()
