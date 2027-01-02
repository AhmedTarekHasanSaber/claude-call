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
        [p.start() for p in self.p]; R._st.update(day="", n=0, why="", last={}); R._seen["k"] = None; N._road.update(on=None, t=0.0, n=0, day="")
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
            r = R.once(NOW, lambda u: asked.append(u) or tom()); self.assertEqual([x["who"] for x in r["l"]], ["him", "k2", "k3"]); self.assertEqual(len(asked), 3); self.assertFalse(any(n in u for u in asked for n in ("سلمى", "كريم", "k2")))
            t = R.say(r); self.assertIn("وطريق سلمى لمشوارها حوالي", t); self.assertIn("وطريق كريم لمشواره حوالي", t); self.assertEqual([x["n"] for x in R.card(r)["l"]], ["شغلك", "مشوار سلمى", "مشوار كريم"])
            farida_places._more.pop("k2"); self.assertNotIn("سلمى", R.say(r)); self.assertEqual(len(R.card(r)["l"]), 2)
            with mock.patch.dict(farida_places._more_bad, {"why": "broken"}): R.sync()
            self.assertIn("k2", R._load()["to"]); R.sync(); self.assertNotIn("k2", R._load()["to"]); self.assertEqual(R._load()["key"], KEY)
            farida_places._more["k2"] = {"name": "هنا"}; self.assertNotIn("k2", R.op({})["to"])   # (the next one with the same id begins with no place)

    def test_his_switch_on_each_place(self):   # Jan 2: «كل شخص ليه مكان شغل … ومتعلم check mark … يتعمله كارت فالنشره»
        P2 = dict(P, pclub=(30.0644, 31.3357), pfar=(31.2, 29.9)); get = lambda u: tom()
        with mock.patch.object(farida_places, "point", P2.get), mock.patch.object(farida_places, "known", lambda: P2), mock.patch.object(farida_places, "name", lambda k, v=None: {"pclub": "النادي"}.get(k, k)):
            R._save({"key": KEY, "to": {"her": "pabcd"}}); self.assertEqual(R.op({})["news"], ["work", "pabcd"])   # (never touched: as it was)
            self.assertEqual([x["who"] for x in R.once(NOW, get)["l"]], ["him", "her"])
            r = R.op({"news": {"pabcd": 0}}); self.assertEqual(r["news"], ["work"]); self.assertIn("اتشال", r["result"]); self.assertEqual([x["who"] for x in R.once(NOW, get)["l"]], ["him"])   # (her place's switch off: no card for her)
            r = R.op({"news": {"pclub": 1}}); self.assertEqual(r["news"], ["work", "pclub"]); self.assertIn("هيظهر", r["result"])
            x = R.once(NOW, get); self.assertEqual([q["who"] for q in x["l"]], ["him", "p:pclub"]); self.assertIn("وطريق النادي حوالي", R.say(x)); self.assertEqual([q["n"] for q in R.card(x)["l"]], ["شغلك", "النادي"])   # (a place nobody was given: by its own name)
            R.op({"to": {"her": "pclub"}}); x = R.once(NOW, get); self.assertEqual([q["who"] for q in x["l"]], ["him", "her"]); self.assertIn("مريم", R.say(x))   # (given to her: the card is hers)
            R.op({"news": {"work": 0}}); self.assertEqual([q["who"] for q in R.once(NOW, get)["l"]], ["her"]); R.op({"news": {"pclub": 0}}); R._st["last"] = {}; self.assertIsNone(R.once(NOW, lambda u: self.fail("asked with every switch off")))
            R.op({"news": {"work": 1}}); R.op({"to": {"her": "pabcd"}}); self.assertEqual(R.op({})["news"], ["work", "pabcd"]); R.op({"news": {"work": 0, "pabcd": 0}}); R.op({"to": {"her": "pclub"}})   # (a place newly given to her: its switch goes on by itself)
            P2["pnew"] = None
            with mock.patch.object(farida_places, "known", lambda: {k: v for k, v in P2.items() if v}): R.op({"news": {"pclub": 0}}); self.assertEqual(R._load()["news"], [])
            for bad, why in (({"home": 1}, "مش موجود"), ({"nope": 1}, "مش موجود"), ({"pfar": 1}, "بعيد")):
                with self.assertRaises(ValueError) as e: R.op({"news": bad})
                self.assertIn(why, str(e.exception))
            self.assertEqual(R.op({})["news"], [])
            many = {f"pm{i}": (30.05 + i / 100, 31.3) for i in range(7)}; P2.update(many)
            for k in list(many)[:6]: R.op({"news": {k: 1}})
            with self.assertRaises(ValueError) as e: R.op({"news": {"pm6": 1}})
            self.assertIn("6", str(e.exception)); self.assertEqual(len(R.op({})["news"]), 6); self.assertEqual(len(R.once(NOW, get)["l"]), 6)
            P2.pop("pm0"); self.assertNotIn("pm0", R.op({})["news"]); self.assertNotIn(KEY, json.dumps(R.op({})))   # (a deleted place is gone from it)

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
                    self.assertEqual(next(x for x in N.view()["items"] if x["k"] == "road")["road"]["l"][0]["min"], 48); self.assertNotIn("road", [x["k"] for x in N.view(his=False, house=False)["items"]])   # (his alone: never on a person's phone)
            with mock.patch.object(N.time, "time", lambda: NOW + 3600): self.assertNotIn("road", [x["k"] for x in N.rows(d)])   # (an old one isn't told)
        self.assertNotIn(KEY, " ".join(said))

if __name__ == "__main__": unittest.main()
