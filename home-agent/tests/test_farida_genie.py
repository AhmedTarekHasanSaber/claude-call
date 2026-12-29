import json, os, sys, tempfile, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..")); import farida_genie as G
class Genie(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.TemporaryDirectory(); G.KEEP = os.path.join(self.d.name, "g.json"); G.PICS = os.path.join(self.d.name, "p"); G._no.clear(); self.asked = []
    def tearDown(self): self.d.cleanup()
    def get(self, ar=None, en=None):
        def g(u, most):
            self.asked.append(u)
            if "api.php" in u: return json.dumps({"query": {"pages": (en if "en.wiki" in u else ar) or {}}}).encode()
            return b"IMG" + u.encode()
        return g
    def test_a_game_goes_home_and_a_new_one_is_learnt(self):
        self.assertEqual(G.view(), {"l": [], "f": {}, "c": {}}); G.post({"op": "played", "id": "elsa", "a": {"real": 0, "ice": 1}, "won": 1}); G.post({"op": "played", "id": "elsa", "a": {"ice": .5}})
        G.post({"op": "learn", "id": "u1", "n": "  مشمشة\n<b> العجيبة ", "a": {"toon": 1, "BAD KEY": 1, "x": "1"}, "fam": 0}); v = G.view()
        self.assertEqual(v["f"]["elsa"], {"real": [0.0, 1], "ice": [1.5, 2]}); self.assertEqual(v["c"], {"elsa": 2, "u1": 1}); self.assertEqual(v["l"], [{"id": "u1", "n": "مشمشة b العجيبة", "a": {"toon": 1.0}, "fam": 0}])
        G.post({"op": "played", "id": "u1", "a": {"toon": 0, "sea": 1}}); self.assertEqual(G.view()["l"][0]["a"], {"toon": .67, "sea": 1.0}); self.assertEqual(os.stat(G.KEEP).st_mode & 0o777, 0o600); self.assertNotIn("مشمشة", G.counts())
        for bad in ({"op": "learn", "id": "u2", "n": "سيدنا موسى", "a": {}}, {"op": "learn", "id": "u2", "n": "نبي الله موسى", "a": {}}, {"op": "learn", "id": "u2", "n": "الإمام علي", "a": {}}, {"op": "learn", "id": "../x", "n": "س", "a": {}}, {"op": "rm", "id": "u1"}, {"op": "learn", "id": "u3", "n": " ", "a": {}}): self.assertRaises(ValueError, G.post, bad)
        self.assertEqual(G.drop("مشمشة b العجيبة"), 1); self.assertEqual(G.view()["l"], [])
    def test_a_picture_once_and_never_of_the_family(self):
        en = {"1": {"title": "Elsa", "thumbnail": {"source": "https://upload.wikimedia.org/e.png"}}}; g = self.get(en=en); j = lambda b: b"JPG" + b
        self.assertTrue(G.pic("elsa", "Elsa (Frozen)", "إلسا", g, j).startswith(b"JPGIMG")); n = len(self.asked); self.assertTrue(G.pic("elsa", "Elsa (Frozen)", "إلسا", g, j)); self.assertEqual(len(self.asked), n)   # kept
        G.post({"op": "learn", "id": "u1", "n": "خالتو ليلى", "a": {}, "fam": 1}); G.post({"op": "learn", "id": "u2", "n": "مشمشة العجيبة", "a": {}, "fam": 0}); self.asked.clear()
        self.assertIsNone(G.pic("u1", "", "خالتو ليلى", g, j)); self.assertIsNone(G.pic("u9", "", "حد", g, j)); self.assertIsNone(G.pic("x1", "Moses", "سيدنا موسى", g, j)); self.assertIsNone(G.pic("../../etc", "a", "b", g, j)); self.assertEqual(self.asked, [])   # nobody was asked
        ar = lambda what, t="مشمشة العجيبة": {"1": {"index": 1, "title": t, "description": what, "thumbnail": {"source": "https://upload.wikimedia.org/m.png"}}}
        self.assertIsNone(G.pic("u2", "", "", self.get(ar=ar("مدينة")), j)); G._no.clear(); self.assertIsNone(G.pic("u2", "", "", self.get(ar=ar("شخصية", "حاجة تانية")), j)); self.assertIsNone(G.pic("u2", "", "", self.get(ar=ar("شخصية كرتونية")), j))   # (an hour)
        G._no.clear(); self.assertTrue(G.pic("u2", "", "", self.get(ar=ar("شخصية كرتونية")), j))
        def dead(u, most): raise OSError("no internet")
        self.assertIsNone(G.pic("salah", "Mohamed Salah", "محمد صلاح", dead, j)); self.assertFalse(any("خالتو" in __import__("urllib.parse").parse.unquote_plus(u) for u in self.asked))
    def test_a_name_of_the_house_is_family_whatever_the_child_said(self):
        G.post({"op": "learn", "id": "u5", "n": "سلمى الشطورة", "a": {}, "fam": 0}, ["سلمى", None, "كريم"]); G.post({"op": "learn", "id": "u6", "n": "سوبر كيتي", "a": {}, "fam": 0}, ["سلمى"]); self.assertEqual([x["fam"] for x in G.view()["l"]], [1, 0])
        self.assertIsNone(G.pic("u5", "", "", self.get(), lambda b: b"J")); self.assertEqual(self.asked, [])
    def test_the_whole_book(self):
        js = open(os.path.join(os.path.dirname(__file__), "..", "..", "farida", "app", "src", "main", "assets", "game-genie-w.js"), encoding="utf8").read(); l = G.book(js); self.assertGreater(len(l), 330); self.assertIn(["salah", "Mohamed Salah", "محمد صلاح"], l); self.assertFalse([x for x in l if G.HOLY.search(G.flat(x[2]))])
    def test_too_many_requests_waits(self):
        import urllib.error; n, waits = [0], []; good = self.get(en={"1": {"title": "Elsa", "thumbnail": {"source": "https://upload.wikimedia.org/e.png"}}})
        def g(u, most):
            n[0] += 1
            if n[0] < 3: raise urllib.error.HTTPError(u, 429, "slow", {}, None)
            return good(u, most)
        G.cmd("get elsa|Elsa (Frozen)|إلسا", g, lambda b: b"J", waits.append)
        for t in __import__("threading").enumerate():
            if t.name == "genie-pics": t.join(5)
        self.assertEqual(waits, [90, 300, 5]); self.assertTrue(os.path.exists(G._file("elsa")))
    def test_by_hand(self):
        en = {"1": {"title": "Elsa", "thumbnail": {"source": "https://upload.wikimedia.org/e.png"}}}; self.assertIn("2 pictures", G.cmd("get elsa|Elsa (Frozen)|إلسا;;x1|Moses|سيدنا موسى", self.get(en=en), lambda b: b"JPG", lambda s: None))
        for t in __import__("threading").enumerate():
            if t.name == "genie-pics": t.join(5)
        s = G.cmd(""); self.assertIn("1 pictures", s); self.assertIn("without: x1", s); self.assertIn("0 taken", G.cmd("del لا أحد"))
if __name__ == "__main__": unittest.main()
