"""the way to work now (farida_road.py): a made-up TomTom, made-up points, no internet"""
import json, os, sys, tempfile, time, unittest
from unittest import mock
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import farida_map, farida_news as N, farida_places, farida_road as R

NOW = time.mktime((2026, 12, 27, 7, 0, 0, 0, 0, -1))   # a Sunday
P = {"home": (30.0444, 31.2357), "work": (30.0444, 31.4357), "pabcd": (30.1444, 31.2357)}   # (Tahrir square and points round it)
KEY = "Ab3" * 10
def tom(now=45, usual=35, sec=()): return {"routes": [{"summary": {"travelTimeInSeconds": now * 60, "historicTrafficTravelTimeInSeconds": usual and usual * 60, "lengthInMeters": 24000}, "sections": list(sec)}]}
def way(a, b, wait=0, live=False):
    l = [farida_map.at(a[0] + (b[0] - a[0]) * i / 40, a[1] + (b[1] - a[1]) * i / 40) for i in range(41)]; return {"pts": [c for q in l for c in q], "km": 20, "min": 20}

class Road(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.TemporaryDirectory(); self.p = [mock.patch.object(R, "FILE", self.d.name + "/r.json"), mock.patch.object(farida_places, "point", P.get), mock.patch.object(farida_places, "known", lambda: P), mock.patch.object(farida_places, "names", lambda: {"him": "", "her": "مريم"}),
            mock.patch.object(farida_places, "listed", lambda: [{"id": k, "name": k, "have": True} for k in P]), mock.patch.object(R.farida_route, "way", way)]
        [p.start() for p in self.p]; R._st.update(day="", n=0, why="", last={}, ways={}, new=False, plain=False, geo={}, pics={}, miss={}); R._seen["k"] = None; N._road.update(on=None, t=0.0, n=0, day="")
    def tearDown(self): [p.stop() for p in self.p]; N._road.update(on=None, t=0.0); self.d.cleanup()

    def test_the_home_never_goes_out(self):
        R._save({"key": KEY, "to": {"her": "pabcd"}}); asked = []
        r = R.once(NOW, lambda u: asked.append(u) or tom()); self.assertEqual([x["who"] for x in r["l"]], ["him", "her"]); self.assertEqual(len(asked), 2)
        for u in asked:
            a = tuple(map(float, u.split("calculateRoute/")[1].split(":")[0].split(","))); self.assertGreater(farida_map.away(a, P["home"]), .6); self.assertNotIn("مريم", u); self.assertNotIn("30.0444,31.2357", u)
        with mock.patch.object(R.farida_route, "way", lambda *a, **k: None): self.assertIsNone(R.once(NOW, lambda u: self.fail("asked with no way of our own")))

    def test_a_wrong_point_is_told_and_a_street_is_lent(self):
        R._save({"key": KEY, "to": {"her": "pabcd"}}); one = lambda a, b, *x, **k: None if tuple(b) == tuple(P["pabcd"]) else way(a, b, *x, **k)
        with mock.patch.object(R.farida_route, "way", one):
            asked = []; r = R.once(NOW, lambda u: asked.append(u) or tom()); self.assertEqual([x["who"] for x in r["l"]], ["him", "her"])   # our map knows no way to hers: from the street his begins at
            self.assertEqual(*[u.split("calculateRoute/")[1].split(":")[0] for u in asked])
        with mock.patch.dict(P, {"pabcd": (31.2, 29.9)}), mock.patch.object(R, "_ask", lambda *a: tom()):
            o = R.op({"try": 1}); self.assertIn("كيلو", o["result"]); self.assertIn("مريم", o["result"]); self.assertIn("km away", R._st["miss"]["her"]); self.assertNotIn("31.2", R.cmd() + o["result"])

    def test_everyone_he_added(self):   # Jan 2: «عايز الاشخاص dynamic مش static»
        M = {"k2": {"name": "سلمى", "g": 1, "gset": 1}, "k3": {"name": "كريم", "g": 0, "gset": 1}}
        with mock.patch.dict(farida_places._more, M, clear=True):
            o = R.op({"to": {"k2": "pabcd", "k3": "work"}}); self.assertEqual([p["id"] for p in o["people"]], ["him", "her", "k2", "k3"]); self.assertEqual([p["name"] for p in o["people"]][1:], ["مريم", "سلمى", "كريم"]); self.assertEqual(o["to"]["k2"], "pabcd")
            self.assertRaises(ValueError, R.op, {"to": {"k1": "work"}}); d = R._load(); d["key"] = KEY; R._save(d); asked = []
            r = R.once(NOW, lambda u: asked.append(u) or tom()); self.assertEqual([x["who"] for x in r["l"]], ["him", "k2", "k3"]); self.assertEqual(len(asked), 2); self.assertFalse(any(n in u for u in asked for n in ("سلمى", "كريم", "k2")))
            t = R.say(r); self.assertIn("وطريق سلمى لمشوارها حوالي", t); self.assertIn("وطريق كريم لمشواره حوالي", t); self.assertEqual([x["n"] for x in R.card(r)["l"]], ["شغلك", "مشوار سلمى", "مشوار كريم"])
            farida_places._more.pop("k2"); self.assertNotIn("سلمى", R.say(r)); self.assertEqual(len(R.card(r)["l"]), 2)
            with mock.patch.dict(farida_places._more_bad, {"why": "broken"}): R.sync()
            self.assertIn("k2", R._load()["to"]); R.sync(); self.assertNotIn("k2", R._load()["to"]); self.assertEqual(R._load()["key"], KEY)
            farida_places._more["k2"] = {"name": "هنا"}; self.assertNotIn("k2", R.op({})["to"])   # (the next one with the same id begins with no place)

    def test_a_check_and_an_order(self):   # Jan 2: «checkbox … جنب كل اسم», «ارتب الاسامي … اخلي هبه تاني اسم بدل الاخير»
        M = {"k1": {"name": "سلمى", "g": 1, "gset": 1}, "k2": {"name": "كريم", "g": 0, "gset": 1}}
        with mock.patch.dict(farida_places._more, M, clear=True):
            o = R.op({"to": {"her": "pabcd", "k1": "pabcd", "k2": "work"}}); self.assertTrue(all(p["on"] for p in o["people"])); d = R._load(); d["key"] = KEY; R._save(d); R.changed()
            o = R.op({"order": ["k2", "her"]}); self.assertEqual([p["id"] for p in o["people"]], ["k2", "her", "him", "k1"]); self.assertTrue(R.changed()); self.assertFalse(R.changed())
            o = R.op({"say": {"her": 0}}); self.assertEqual([p["id"] for p in o["people"] if not p["on"]], ["her"]); self.assertEqual(R.op({"say": {"k1": 1}})["people"][1]["on"], False)
            n = []; r = R.once(NOW, lambda u: n.append(u) or tom()); self.assertEqual([x["who"] for x in r["l"]], ["k2", "him", "k1"]); self.assertEqual(len(n), 2); t = R.say(r)
            self.assertTrue(t.startswith("طريق كريم لمشواره دلوقتي")); self.assertIn("والطريق لشغلك حوالي", t); self.assertNotIn("مريم", t); self.assertEqual([x["who"] for x in R.card(r)["l"]], ["k2", "him", "k1"])
            R.op({"say": {"him": 0}, "order": ["k1", "k2"]}); self.assertEqual([x["who"] for x in R.card(r)["l"]], ["k1", "k2"])
            for bad in ({"order": ["k4"]}, {"say": {"zz": 1}}, {"map": "k4"}): self.assertRaises(ValueError, R.op, bad)
            farida_places._more.pop("k1"); R.sync(); self.assertNotIn("k1", json.dumps(R._load())); R.op({"say": {"him": 0, "her": 0, "k2": 0}}); self.assertIsNone(R.once(NOW, lambda u: self.fail("nobody is told, nobody is asked")))
            self.assertIsNotNone(R.once(NOW, lambda u: tom(), "k2"), "the map is there for a name that isn't told too")

    def two(self, a=(40, 38), b=(60, 30)):
        leg = lambda off: [{"points": [{"latitude": 30.0444 + off * (i % 20 != 0), "longitude": 31.25 + .186 * i / 20} for i in range(21)]}]; g = lambda l: {"instructions": [{"routeOffsetInMeters": m, "street": n} for m, n in l]}
        x, y = tom(*a)["routes"][0], tom(*b, sec=[{"sectionType": "TRAFFIC", "simpleCategory": "JAM", "tec": {"causes": [{"mainCauseCode": 2}]}}])["routes"][0]
        return {"routes": [dict(x, legs=leg(.02), guidance=g([(0, "شارع النيل"), (900, "محور التجربة"), (9000, "Ring Road"), (20000, "")])), dict(y, legs=leg(-.01), guidance=g([(0, "شارع النيل"), (9000, "")]))]}
    def test_another_way_is_advised(self):
        x = R.read(self.two()); self.assertEqual((x["min"], x["usual"], x["why"], x["alt"]), (60, 30, "accident", {"min": 40, "via": "محور التجربة"})); t = R.say({"t": NOW, "l": [{"who": "him", **x, "lv": R.level(x)}]})
        self.assertIn("بسبب حادثة", t); self.assertIn("فيه طريق تاني أسرع بحوالي تلت ساعة" if "تلت" in R._time(20) else "فيه طريق تاني أسرع بحوالي عشرين دقيقة", t); self.assertIn("من محور التجربة.", t); self.assertNotIn("Ring", t)
        x = R.read(self.two((40, 30), (45, 38))); self.assertEqual((x["min"], "alt" in x), (40, False)); self.assertEqual(R.read(self.two((40, None), (60, 30)))["min"], 40)

    def test_one_way_on_the_map(self):   # «عايز خريطه تظهر الطريق مع كل اسم»
        R._save({"key": KEY, "to": {"her": ""}}); n = []; seen = []
        def many(pts, H, w, h): seen.append(pts); return {"map": {"w": w, "h": h}, "on": lambda p: [1, 2], "dots": lambda l: [c for q in l for c in q]}
        with mock.patch.object(farida_map, "many", many), mock.patch.object(farida_map, "have", lambda: True), mock.patch.object(R, "_ask", lambda *a: n.append(a) or self.two()):
            o = R.op({"map": "him"}); v = o["way"]; self.assertEqual(o["maps"], 1); self.assertEqual((v["home"], v["places"], v["people"][0]["who"], v["people"][0]["at"]), ([1, 2], [{"id": "work", "at": [1, 2]}], "him", [1, 2])); self.assertIn("طريق تاني", v["say"]); self.assertGreater(len(v["people"][0]["way"]), 8)
            self.assertAlmostEqual(seen[0][0][0], P["home"][0], 3); self.assertAlmostEqual(seen[0][-1][1], P["work"][1], 3); R.op({"map": "him"}); self.assertEqual(len(n), 1, "a fresh way isn't asked again")
            o = R.op({"map": "her"}); self.assertNotIn("way", o); self.assertIn("المكان", o["result"]); self.assertNotIn("way", R.op({})); self.assertNotRegex(R.cmd(), r"30\.\d|31\.\d"); self.assertNotIn("work", json.dumps(R._st["last"]))
        import urllib.error; u = []
        def old(x):
            u.append(x)
            if "maxAlt" in x: raise urllib.error.HTTPError("x", 400, "", {}, None)
            return tom()
        self.addCleanup(R._st.update, plain=False); R._st["ways"].clear(); self.assertEqual(R.once(NOW, old)["l"][0]["min"], 48); self.assertEqual(len(u), 2); R.once(NOW, old); self.assertEqual(len(u), 3)

    def test_each_ones_map_in_the_bulletin(self):   # Jan 2, of the TV: «الخريطه مش بتظهر», «انا معلم عليها و مظهرتش»
        R._save({"key": KEY, "to": {"k1": "pfar"}, "order": ["k1", "him"]}); o = self.two(); o["routes"][1]["sections"][0].update(magnitudeOfDelay=3, startPointIndex=3, endPointIndex=9); drawn = []
        def many(pts, H, w, h): return {"map": {"w": w, "h": h, "areas": [], "roads": [[4, "", [0, 0, 50, 50, 90, 20]]], "names": []}, "on": lambda p: [(p[1] - 31.2) * 3000, (30.2 - p[0]) * 3000], "dots": None}
        with mock.patch.dict(P, pfar=(50.0, 10.0)), mock.patch.dict(farida_places._more, {"k1": {"name": "سلمى"}}), mock.patch.object(farida_map, "many", many), mock.patch.object(R, "_ask", lambda *a: o):
            r = R.once(NOW); g = R._st["geo"]["work"]; self.assertEqual(len(g["bad"][0]), 7); self.assertTrue(g["alt"]); self.assertEqual(g["his"][0], P["home"])
            with mock.patch.object(R.farida_roadmap, "jpg", lambda v, lv, n: drawn.append((v, lv, n)) or b"\xff\xd8x"): c = R.card(r, True); R.card(r, True)
            self.assertEqual(len(drawn), 1, "the same way isn't drawn twice"); self.assertEqual(drawn[0][1:], ("bad", "شغلك")); x = c["l"][0]; self.assertIn(x["m"], R._st["pics"]); self.assertEqual(x["alt"]["via"], "محور التجربة"); self.assertGreater(x["c"], 50)
            self.assertEqual(len(c["no"]), 1); self.assertIn("راجعه", c["no"][0]["t"]); self.assertNotRegex(json.dumps(c), r"30\.\d|31\.\d|pfar"); self.assertIn("بعيد", next(y for y in R.people() if y["id"] == "k1")["why"]); self.assertNotIn("why", R.people()[1])
            self.assertEqual(N.blob(x["m"] + ".jpg"), (b"\xff\xd8x", "image/jpeg")); self.assertTrue(N.is_way(x["m"] + ".jpg")); self.assertFalse(N.is_way("a" * 16 + ".jpg"))
            R.op({"say": {"k1": 0}}); self.assertNotIn("no", R.card(r)); self.assertNotIn("why", next(y for y in R.people() if y["id"] == "k1"))
            import shutil
            if shutil.which("ffmpeg"): self.assertEqual(R.farida_roadmap.jpg(drawn[0][0], "bad", "شغلك")[:2], b"\xff\xd8")
            R._st["pics"].clear()
            with mock.patch.object(R.farida_roadmap, "jpg", lambda *a: b""): self.assertEqual(R.card(r, True)["l"][0]["m"], "")

    def test_the_key_is_told_to_nobody(self):
        with mock.patch.object(R, "_ask", side_effect=OSError("https://x/?key=" + KEY)): o = R.op({"key": KEY, "to": {"her": "pabcd"}})
        self.assertTrue(o["key"]); self.assertNotIn(KEY, json.dumps(o) + R.cmd() + R._st["why"]); self.assertEqual(os.stat(R.FILE).st_mode & 0o777, 0o600); self.assertNotIn("home", [x["id"] for x in o["places"]])
        for bad in ("short", "a b" * 10, "https://x.test/" + KEY): self.assertRaises(ValueError, R.op, {"key": bad})
        self.assertRaises(ValueError, R.op, {"to": {"her": "nowhere"}}); self.assertFalse(R.op({"key": ""})["key"])

    def test_normal_or_not(self):
        x = lambda *a, **k: (lambda y: {**y, "lv": R.level(y)})(R.read(tom(*a, **k)))
        self.assertEqual([x(n)["lv"] for n in (25, 35, 38, 42, 52)], ["fast", "ok", "ok", "slow", "bad"]); self.assertEqual(x(40, None)["lv"], "")
        s = {"sectionType": "TRAFFIC", "simpleCategory": "JAM", "tec": {"causes": [{"mainCauseCode": 2}]}}; r = {"t": NOW, "l": [{"who": "him", **x(52, sec=[s])}, {"who": "her", **x(36)}]}; t = R.say(r)
        for w in ("لشغلك", "خمسين دقيقة", "أعلى بكتير", "حادثة", "وطريق مريم", "وده الطبيعي"): self.assertIn(w, t)
        self.assertNotRegex(t, r"\d"); self.assertIn("زحمة", R.head(r)); self.assertNotRegex(json.dumps(R.card(r)), r"30\.0|31\.2")
        self.assertEqual([R._time(n) for n in (2, 15, 31, 44, 60, 76, 100, 122)], ["خمس دقايق", "ربع ساعة", "نص ساعة", "خمسة وأربعين دقيقة", "ساعة", "ساعة وربع", "ساعة وأربعين دقيقة", "ساعتين"])

    def test_every_day_till_the_evening(self):
        self.assertFalse(R.due(NOW)); R._save({"key": KEY}); self.assertTrue(R.due(NOW)); self.assertTrue(all(R.due(NOW + i * 86400) for i in range(7))); self.assertTrue(R.due(NOW + 6 * 3600)); self.assertFalse(R.due(NOW + 11.5 * 3600)); self.assertEqual((R.every(NOW), R.every(NOW + 6 * 3600)), (540, 1200)); self.assertLess(R.every(NOW + 6 * 3600), R.STALE)

    def test_in_the_bulletin(self):
        R._save({"key": KEY}); d = {"day": "2026-12-27", "items": [], "hello": "صباح الخير يا كابتن، يوم جميل.", "house": "نبدأ بالبيت: الليلة كانت هادية.", "done": 1}; said = []
        with mock.patch.object(N, "DIR", self.d.name), mock.patch.object(N, "_voice", lambda: ("k", "Aoede")), mock.patch.object(N, "_diag", said.append), mock.patch.object(R, "_ask", lambda *a: tom()):
            with mock.patch.object(N, "record", lambda t, c=None: b""): N._road_step(NOW)
            self.assertIsNone(N._road["on"])   # (no voice yet: nothing is shown)
            with mock.patch.object(N, "record", lambda t, c=None: b"Ogg"): N._road_step(NOW + 200)
            with mock.patch.object(N.time, "time", lambda: NOW + 300):
                self.assertEqual([x["k"] for x in N.rows(d)], ["hello", "road", "house"]); self.assertEqual([x["k"] for x in N.rows(dict(d, ed="eve"))], ["eve", "house"])
                N._keep(d); [N._save(N.key(p) + ".ogg", b"Ogg") for r in N.rows(d) for p in N.parts(r["say"])]
                with mock.patch.object(N.time, "strftime", lambda f, *a: "2026-12-27"):
                    self.assertEqual(next(x for x in N.view()["items"] if x["k"] == "road")["road"]["l"][0]["min"], 48); self.assertNotIn("road", [x["k"] for x in N.view(his=False, house=False)["items"]]); self.assertIn("road", [x["k"] for x in N.view(his=False, home=True)["items"]]); self.assertNotIn("hello", [x["k"] for x in N.view(his=False, home=True)["items"]])   # (away: his alone; a person of the house at home has the ways, Jan 2: never on a person's phone)
            with mock.patch.object(N.time, "time", lambda: NOW + 3600): self.assertNotIn("road", [x["k"] for x in N.rows(d)])   # (an old one isn't told)
        self.assertNotIn(KEY, " ".join(said))

    def test_after_the_bulletins_hours_too(self):   # Jan 2, he said «الخريطه مش بتظهر»: at 13:54 the ways had stopped with the bulletin's making, at one o'clock
        R._save({"key": KEY}); at = lambda h: NOW - (NOW + 7200) % 86400 + h * 3600; ran = []
        with mock.patch.object(N, "DIR", self.d.name), mock.patch.object(N, "_phone", lambda: None), mock.patch.object(N, "_voice", lambda: ("k", "Aoede")), mock.patch.object(N, "_road_step", lambda t, c=None: ran.append(t)), mock.patch.dict(N._st, {"force": False, "busy": "", "shoot": False}):
            import time as T; day = T.strftime("%F", T.localtime(at(14))); N._keep({"day": day, "items": [], "done": 1}); h = T.localtime(at(14)).tm_hour
            self.assertEqual(N.once(at(14)), 120); self.assertEqual(len(ran), 1, h); N.once(at(20)); self.assertEqual(len(ran), 1)
            N._keep({"day": day, "ed": "eve", "items": [], "done": 1}); N.once(at(15)); self.assertEqual(len(ran), 1)

if __name__ == "__main__": unittest.main()
