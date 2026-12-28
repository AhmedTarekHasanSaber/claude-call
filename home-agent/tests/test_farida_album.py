import math, os, random, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import cam_eyes, farida_album as fa

def near(base, noise, r):
    v = [b + r.gauss(0, noise) for b in base]; n = math.sqrt(sum(x * x for x in v)); return [x / n for x in v]
DAY = 86400; NOW = 1.79e9

class Album(unittest.TestCase):
    def setUp(self):
        r = self.r = random.Random(5); self.b = [[r.gauss(0, 1) / math.sqrt(128) for _ in range(128)] for _ in range(4)]
        self.S = {"on": True, "faces": [], "groups": []}
    def group(self, who, n, pid="", auto="", hidden=False, date=NOW, noise=.05):
        fids = []
        for i in range(n):
            f = "f%d" % len(self.S["faces"]); fids.append(f)
            self.S["faces"].append([f, "ph" + f, date - i * DAY, .9, 0, 0, 99, 99, cam_eyes.q8(near(self.b[who], noise, self.r))])
        self.S["groups"].append({"k": "g%d" % len(self.S["groups"]), "fids": fids, "id": pid, "auto": auto, "hidden": hidden})
        return fids

    def test_only_what_he_named_the_newest_and_none_wrong(self):
        a = self.group(0, 60, pid="p1"); self.group(1, 30, auto="p2"); self.group(2, 30, pid="p3", hidden=True); self.group(3, 3, pid="p4")
        fx = {f[0]: f for f in self.S["faces"]}
        fx[a[0]][8] = cam_eyes.q8(near(self.b[2], .05, self.r))                       # somebody else in his group
        for x in a[40:]: fx[x][2] = NOW - 9 * 366 * DAY; fx[x][8] = cam_eyes.q8(near(self.b[3], .05, self.r))   # years ago
        out = fa.lent(self.S, cam_eyes.dq8); self.assertEqual(list(out), ["p1"]); self.assertEqual(len(out["p1"]), fa.KEEP)
        for e in out["p1"]: self.assertGreater(fa._dot(e, fa._unit(self.b[0])), .6)
        self.assertEqual(set(fa.lent(self.S, cam_eyes.dq8, True)), {"p1", "p2"})
        self.S["on"] = False; self.assertEqual(fa.lent(self.S, cam_eyes.dq8), {})

    def test_the_same_picture_twice_is_one(self):
        self.group(0, 10, pid="p1"); q = self.S["faces"][0][8]
        for f in self.S["faces"][1:7]: f[8] = q
        self.assertEqual(len(fa.lent(self.S, cam_eyes.dq8)["p1"]), 4)

    def test_the_report_has_numbers_and_no_names(self):
        self.group(0, 30, pid="p1"); self.group(1, 30, auto="p2")
        ppl = [{"id": "p%d" % (i + 1), "name": "سامي تجربة", "role": "guest", "emb": [near(self.b[i], .06, self.r) for _ in range(9)]} for i in range(3)]
        t = fa.report(ppl, self.S, cam_eyes.dq8); self.assertIn("best 0.45 middle 0.4: right p0 100% p1 100% | wrong 0/27", t); self.assertNotIn("سامي", t)
        fa.report(ppl, {"on": True, "faces": [], "groups": []}, cam_eyes.dq8); fa.report([], self.S, cam_eyes.dq8)

if __name__ == "__main__": unittest.main()
