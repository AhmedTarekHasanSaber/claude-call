"""Dec 22 «ابدأ بصور الألبوم»: Farida learns faces from his album (album_faces.py)."""
import os, sys, tempfile, time, unittest
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import album_faces as A
import cam_eyes


import random
_R = random.Random(7)
BASE = []
for _ in range(20):
    v = [_R.gauss(0, 1) for _ in range(128)]; n = sum(x * x for x in v) ** 0.5; BASE.append([x / n for x in v])


def vec(i, j=None):
    """a face vector like SFace's (unit length, small numbers): person i (a little of j)"""
    e = list(BASE[i])
    if j is not None: e = [x + 0.2 * y for x, y in zip(e, BASE[j])]
    n = sum(x * x for x in e) ** 0.5
    return [x / n for x in e]


def groups_by_direction(es, th=0.45):
    """the eyes' /cluster stand-in: a face's group = the person it is nearest to"""
    out = []
    for b in es:
        v = cam_eyes.dq8(b); out.append(max(range(5), key=lambda i: cam_eyes._cos(v, BASE[i])))
    return out


class AlbumFaces(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp()
        self.p = mock.patch.object(A, "PATH", os.path.join(self.d, "af.json")); self.p.start()
        self.p2 = mock.patch.object(A, "GROUP_MIN_FACES", 3); self.p2.start()
        A.S.update(loaded=False, on=True, done={}, faces=[], lab={}, hide=[], groups=[], icons={}, at=0, ran=0, busy=False, last="", extra=None, notauto={}, rv=A.RETRY_V)
        # 4 photos of person 0 (two old, two new), 3 of person 1, 1 of person 2 (too few: not shown)
        self.photos = {f"a{i}": f"/x/20{10 + i:02d}-01-01 trip/p{i}.jpg" for i in range(4)}
        self.photos.update({f"b{i}": f"/x/2019-05 party/q{i}.jpg" for i in range(3)})
        self.photos["c0"] = "/x/misc/z.jpg"
        self.faces = {**{f"a{i}": [vec(0, 5 + i)] for i in range(4)}, **{f"b{i}": [vec(1, 9)] for i in range(3)}, "c0": [vec(2)]}

    def tearDown(self): self.p.stop(); self.p2.stop()

    def look(self, jpgs):
        return [[{"s": 0.95, "w": 80, "b": [10, 10, 80, 90], "e": e} for e in self.faces[j.decode()]] for j in jpgs]

    def test_a_night_finds_the_people_and_he_names_them(self):
        n = A.run(self.photos, lambda p: next(k for k, v in self.photos.items() if v == p).encode(), time.time() + 60, look=self.look, log=lambda s: None)
        self.assertEqual(n, 8)
        self.assertEqual(len(A.S["faces"]), 8)
        self.assertEqual(A.run(self.photos, lambda p: b"x", time.time() + 60, look=self.look, log=lambda s: None), 0)   # each photo once
        ppl = [{"id": "p1", "name": "سلمى", "emb": [vec(1)]}]
        logs = []
        g = A.regroup(ppl, cluster=groups_by_direction, log=logs.append)
        self.assertEqual([x["n"] for x in g], [4, 3])                  # person 2 (one photo) is left out
        self.assertEqual(g[1]["auto"], "p1"); self.assertEqual(g[0]["auto"], "")   # «ده سلمى؟»
        self.assertNotIn("سلمى", " ".join(logs))                       # never a name in a log
        v = A.view(ppl, 8)
        self.assertEqual((v["done"], v["faces"], v["total"]), (8, 8, 8))
        self.assertEqual(v["groups"][1]["auto_name"], "سلمى")
        self.assertFalse({"e", "fids", "faces"} & set(v["groups"][0]))   # no face numbers to the phone
        A.name(g[0]["k"], "p9")
        ex = A.extra()
        self.assertEqual(len(ex["p9"]), 4)
        self.assertGreater(cam_eyes._cos(ex["p9"][0], vec(0, 8)), 0.99)   # the newest photo first (2013)
        both = A.with_album(ppl + [{"id": "p9", "name": "x", "emb": []}])
        self.assertEqual(len(both[1]["emb"]), 4); self.assertEqual(len(ppl[0]["emb"]), 1)   # her list itself unchanged
        # named faces keep their name after the groups are made again
        g2 = A.regroup(ppl, cluster=groups_by_direction, log=lambda s: None)
        self.assertEqual(g2[0]["id"], "p9")
        A.hide(g2[1]["k"]); self.assertTrue(A.regroup(ppl, cluster=groups_by_direction, log=lambda s: None)[1]["hidden"])
        A.set_on(False); A.S["extra"] = None; self.assertEqual(A.extra(), {})
        # all of it is kept on the NAS (mode 600) and read back
        self.assertEqual(os.stat(A.PATH).st_mode & 0o777, 0o600)
        A.S.update(loaded=False, faces=[], groups=[]); A._load()
        self.assertEqual(len(A.S["faces"]), 8); self.assertFalse(A.S["on"])

    def test_one_person_split_in_two_groups_is_put_together(self):
        """Dec 24: the first night gave 286 groups: the same person split by the one-pass grouping comes back as one"""
        A.run(self.photos, lambda p: next(k for k, v in self.photos.items() if v == p).encode(), time.time() + 60, look=self.look, log=lambda s: None)
        split = lambda es: [(10 + i % 2) if g == 0 else g for i, g in enumerate(groups_by_direction(es))]   # person 0 in two
        g = A.regroup([], cluster=split, log=lambda s: None)
        self.assertEqual(sorted(x["n"] for x in g), [3, 4])

    def test_relatives_alike_one_by_one_are_not_chained_into_one(self):
        """Dec 28 (the tablet's thread): A like B, B like C, A not like C: joining by pairs alone made one group of the
        whole family; the joined A+B answers by its own middle, so C stays apart"""
        mix = [(a + b) / 2 ** 0.5 for a, b in zip(BASE[0], BASE[1])]
        face = lambda k, e, i: [f"{k}{i}", f"p{k}{i}", 1000 + i, 0.9, 0, 0, 80, 80, cam_eyes.q8(e)]
        by = {"A": [face("A", BASE[0], i) for i in range(5)], "B": [face("B", mix, i) for i in range(5)], "C": [face("C", BASE[1], i) for i in range(5)]}
        self.assertEqual(sorted(len(v) for v in A._merge(by).values()), [5, 10])

    def test_a_mix_of_people_lends_the_cameras_nothing_and_loses_its_name(self):
        A.S["faces"] = [[f"f{i}", f"p{i}", 1000 + i, 0.9, 0, 0, 80, 80, cam_eyes.q8(BASE[i % 6])] for i in range(12)]
        A.S["groups"] = [{"k": "g", "fids": [f"f{i}" for i in range(12)], "id": "kid", "hidden": False}]
        A.S["lab"] = {f"f{i}": "kid" for i in range(12)}; A.S["loaded"] = True
        self.assertEqual(A.extra(), {})
        logs = []; A._drop_mixed(logs.append)
        self.assertEqual(A.S["lab"], {}); self.assertTrue(logs)
        A.S["faces"] = [[f"f{i}", f"p{i}", 1000 + i, 0.9, 0, 0, 80, 80, cam_eyes.q8(vec(0, 5 + i % 3))] for i in range(12)]
        A.S["extra"] = None
        self.assertEqual(len(A.extra()["kid"]), 12)

    def test_a_named_group_that_comes_apart_loses_its_name(self):
        A.S["groups"] = [{"k": "old", "fids": [f"f{i}" for i in range(10)], "id": "kid"}]
        A.S["lab"] = {f"f{i}": "kid" for i in range(10)}
        logs = []; A._drop_split({"x": [[f"f{i}"] for i in range(5)], "y": [[f"f{i}"] for i in range(5, 10)]}, logs.append)
        self.assertEqual(A.S["lab"], {}); self.assertTrue(logs)
        A.S["lab"] = {f"f{i}": "kid" for i in range(10)}
        A._drop_split({"x": [[f"f{i}"] for i in range(9)], "y": [["f9"]]}, logs.append)
        self.assertEqual(len(A.S["lab"]), 10)

    def test_a_group_of_two_relatives_is_cut_by_the_people_farida_knows(self):
        """Dec 29 «صلّح المجموعة اللي لامّة القرايب»"""
        face = lambda k, e, i: [f"{k}{i}", f"p{k}{i}", 1000 + i, 0.9, 0, 0, 80, 80, cam_eyes.q8(e)]
        mem = [face("a", vec(0, 5), i) for i in range(6)] + [face("b", vec(1, 6), i) for i in range(6)]
        ppl = [{"id": "p0", "emb": [BASE[0]]}, {"id": "p1", "emb": [BASE[1]]}]
        logs = []; out = A._split_known({"g": mem}, ppl, logs.append)
        self.assertEqual(sorted(len(v) for v in out.values()), [6, 6]); self.assertTrue(logs)
        one = A._split_known({"g": [face("a", vec(0, 5 + i % 3), i) for i in range(12)]}, ppl, logs.append)
        self.assertEqual([len(v) for v in one.values()], [12])

    def test_a_group_sure_of_someone_farida_knows_names_itself_and_he_can_take_it_off(self):
        """Dec 29 «ما تضطرش تخليني اقولك اسم هو مين»"""
        A.run(self.photos, lambda p: next(k for k, v in self.photos.items() if v == p).encode(), time.time() + 60, look=self.look, log=lambda s: None)
        ppl = [{"id": "p0", "emb": [BASE[0]]}, {"id": "p1", "emb": [BASE[3]]}]
        g = A.regroup(ppl, cluster=groups_by_direction, log=lambda s: None)
        g0 = next(x for x in g if x["n"] == 4)
        self.assertEqual((g0["id"], g0["self"]), ("p0", True))
        self.assertFalse(next(x for x in g if x["n"] == 3)["id"])   # person 1 is nobody Farida knows
        A.name(g0["k"], "")
        g = A.regroup(ppl, cluster=groups_by_direction, log=lambda s: None)
        self.assertEqual(next(x for x in g if x["n"] == 4)["id"], "")

    def test_photos_that_could_not_be_read_are_tried_once_more_with_a_new_reader(self):
        A.run(self.photos, lambda p: None if "z.jpg" in p else next(k for k, v in self.photos.items() if v == p).encode(), time.time() + 60, look=self.look, log=lambda s: None)
        self.assertEqual(A.S["done"]["c0"], -1)
        A.S["rv"] = 0
        A.run(self.photos, lambda p: next(k for k, v in self.photos.items() if v == p).encode(), time.time() + 60, look=self.look, log=lambda s: None)
        self.assertEqual(A.S["done"]["c0"], 1)
        self.assertEqual(A.run(self.photos, lambda p: None, time.time() + 60, look=self.look, log=lambda s: None), 0)   # once only

    def test_the_eyes_down_stops_and_nothing_is_lost(self):
        n = A.run(self.photos, lambda p: b"x", time.time() + 60, look=lambda j: None, log=lambda s: None)
        self.assertEqual(n, 0); self.assertEqual(A.S["done"], {})
        self.assertIsNone(A.regroup([], cluster=lambda es: None, log=lambda s: None) if A.S["faces"] else None)

    def test_a_photo_gone_from_the_album_takes_its_faces(self):
        A.run(self.photos, lambda p: next(k for k, v in self.photos.items() if v == p).encode(), time.time() + 60, look=self.look, log=lambda s: None)
        less = {k: v for k, v in self.photos.items() if not k.startswith("b")}
        A.run(less, lambda p: b"x", time.time() + 60, look=self.look, log=lambda s: None)
        self.assertFalse(any(f[1].startswith("b") for f in A.S["faces"]))

    def test_dates_and_numbers(self):
        self.assertEqual(time.localtime(A.photo_date("/v/Photos/2013-08-08 My Wedding/a.jpg"))[:3], (2013, 8, 8))
        self.assertEqual(A.photo_date("/v/Photos/misc/a.jpg"), 0)
        e = vec(3, 7)
        self.assertGreater(cam_eyes._cos(cam_eyes.dq8(cam_eyes.q8(e)), e), 0.999)
        self.assertEqual(len(cam_eyes.q8(e)), 172)


if __name__ == "__main__":
    unittest.main()
