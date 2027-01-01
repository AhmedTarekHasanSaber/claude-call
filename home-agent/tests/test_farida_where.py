"""His map of the two of them in «أماكني» (Dec 29): the last place of each, as dots on the house's own map. Made-up points only."""
import json, os, stat, sys, tempfile, time, unittest
from unittest import mock
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import agent, ntfy, farida_car, farida_map, farida_places as P

def fix(la, lo, **k): return {"la": la, "lo": lo, "acc": 20, "age": 0, **k}
class Where(unittest.TestCase):
    def setUp(self):
        d = tempfile.mkdtemp(); j = lambda n: os.path.join(d, n)
        for o, k, v in ((farida_car, "PLACES", j("p.json")), (P, "SEEN", j("seen.json")), (P, "SEEN_DISK", j("seen-disk.json")), (P, "KEEP", j("at.json")), (farida_map, "have", lambda z=14: True), (P.farida_route, "way", lambda *a: None), (farida_map, "_draw", lambda *a: {"w": a[2], "h": a[3], "areas": [], "roads": [], "names": []}), (agent, "diag", mock.Mock())):
            m = mock.patch.object(o, k, v); m.start(); self.addCleanup(m.stop)
        P._seen.clear(); self.addCleanup(P._seen.clear); P._seen_disk.update(at=0.0, dirty=False); [P._st[w].update(at="", cand="", t=0.0, near={}) for w in P.WHO]
        P.save({"id": "home", "la": 12.1, "lo": 23.1}); P.save({"id": "work", "la": 12.2, "lo": 23.2})
    def who(self, w, **k): return next(x for x in P.where(**k)["people"] if x["who"] == w)
    def test_both_on_one_picture_beside_the_home(self):
        P.seen(fix(12.2, 23.2)); P.seen(fix(12.05, 23.0, map=True), who="her", now=time.time() - 7200); r = P.where(1000, 900); him, her = r["people"]
        for x, y in (r["home"], him["at"], her["at"]): self.assertTrue(0 < x < 1000 and 0 < y < 900)
        self.assertGreater(him["at"][0], r["home"][0]); self.assertLess(him["at"][1], r["home"][1]); self.assertLess(her["at"][0], r["home"][0])
        self.assertEqual((him["place"], him["home"], him["why"]), ("الشغل", False, "")); self.assertIn("كيلو", him["eta"]); self.assertAlmostEqual(her["t"], time.time() - 7200, delta=3)
        self.assertNotRegex(json.dumps(r), r"12\.[012]\d*|23\.[012]\d*")   # (dots, never a point)
    def test_his_places_that_are_on_the_picture(self):
        P.seen(fix(12.2, 23.2)); r = P.where(); self.assertEqual(r["places"], [{"id": "work", "at": r["people"][0]["at"]}])
        P.seen(fix(12.1, 23.1)); r = P.where(); self.assertEqual(r["places"], []); self.assertTrue(r["home"])   # (off the picture: it doesn't grow for them)
    def test_the_real_way_home(self):   # Dec 29 «ارسم path حقيقي بالوقت الحقيقي»
        P.seen(fix(12.2, 23.2)); a, h = farida_map.at(12.2, 23.2), farida_map.at(12.1, 23.1); w = {"pts": [*a, a[0], h[1], *h], "km": 21.0, "min": 30.0}
        with mock.patch.object(P.farida_route, "way", return_value=w), mock.patch.object(P.farida_route, "minutes", return_value=41.0): r = P.where(1000, 900); him = r["people"][0]
        self.assertEqual(him["way"][:2], him["at"]); self.assertEqual(him["way"][-2:], r["home"]); self.assertEqual(him["eta"], "حوالي 21 كيلو من البيت، يعني تقريبًا 40 دقيقة بالعربية"); self.assertNotIn("way", r["people"][1]); self.assertNotRegex(json.dumps(r), r"12\.[012]\d*|23\.[012]\d*")
    def test_the_home_wifi_is_home(self):
        P.seen(fix(12.2, 23.2), True); h = self.who("him"); self.assertTrue(h["home"]); self.assertEqual((h["place"], h["eta"]), ("البيت", "")); self.assertEqual(h["at"], P.where()["home"])
    def test_her_only_after_her_own_yes_and_with_his_switch(self):
        agent.farida_fix_her(fix(12.05, 23.0)); self.assertEqual((self.who("her")["at"], self.who("her")["why"]), (None, "ask"))
        agent.farida_fix_her(fix(12.05, 23.0, map=True)); self.assertTrue(self.who("her")["at"])
        agent.farida_fix_her(fix(12.05, 23.0)); self.assertIsNone(self.who("her")["at"])   # (she took it back)
        agent.farida_fix_her(fix(12.05, 23.0, map=True)); agent.farida_fix_her({**fix(12.05, 23.0), "acc": 5000}); self.assertNotIn("her", P._seen)   # (with a fix worth nothing too)
        agent.farida_fix_her(fix(12.05, 23.0, map=True)); P.her_set(False); self.assertEqual(self.who("her")["why"], "off"); self.assertNotIn("her", P._seen); self.assertNotIn('"her"', open(P.SEEN).read())
    def test_her_slot_taken_off(self):   # Dec 30 «امسح هبه اللي فوق»: off his page's map, her phone refused, her switch can't bring her back
        agent.farida_fix_her(fix(12.05, 23.0, map=True)); self.assertTrue(self.who("her")["at"])
        r = agent.farida_places_op({"her": {"gone": True}})
        self.assertNotIn("her", [p["who"] for p in P.where()["people"]]); self.assertTrue(r["farida_her"].get("gone")); self.assertFalse(P.her_on()); self.assertNotIn("her", P._seen)
        agent.farida_fix_her(fix(12.05, 23.0, map=True)); self.assertNotIn("her", P._seen)
        P.her_set(True); self.assertFalse(P.her_on())
    def test_far_away_and_never(self):
        self.assertEqual((self.who("him")["why"], self.who("him")["at"]), ("never", None))
        P.seen(fix(14.5, 23.2)); h = self.who("him"); self.assertEqual((h["at"], h["why"]), (None, "far")); self.assertTrue(h["eta"]); self.assertTrue(P.where()["home"])
    def test_one_point_kept_for_ever(self):   # Dec 31 «ميختفيش ابدا»: the last place stays till a new one, whatever its age
        P.seen(fix(12.2, 23.2)); P.seen(fix(12.15, 23.2)); d = json.load(open(P.SEEN)); self.assertEqual(d["him"]["la"], 12.15); self.assertEqual(stat.S_IMODE(os.stat(P.SEEN).st_mode), 0o600)
        P._seen.clear(); P._seen_file(True); self.assertTrue(self.who("him")["at"]); self.assertTrue(self.who("him", now=time.time() + 400 * 86400)["at"]); self.assertEqual(json.load(open(P.SEEN))["him"]["la"], 12.15)
        P.seen({"la": "x", "lo": 1}); P.seen(fix(12.2, 23.2, acc=5000)); self.assertEqual(P._seen["him"]["la"], 12.15)   # (a bad fix changes nothing)
    def test_never_out_of_the_house_and_one_answer_kept(self):
        a = {"id": "1", "kind": "devices", "farida_where": {}}; self.assertIsNone(ntfy.public(a)); ntfy.keep("st", a); ntfy.drop_key("st", "farida_where", 80); self.assertTrue([1 for x in ntfy.kept("st", 0) if "farida_where" in x["m"]])
        ntfy.drop_key("st", "farida_where"); self.assertFalse([1 for x in ntfy.kept("st", 0) if "farida_where" in x["m"]])
        self.assertNotIn("12.", str(agent.diag.call_args_list))
    def test_never_gone_by_itself(self):   # (only its switch off or the person deleted take it away)
        P.seen(fix(12.2, 23.2)); P.seen_old(time.time() + 400 * 86400); self.assertIn("him", P._seen)
        P.seen_drop("him"); self.assertEqual((P._seen, json.load(open(P.SEEN)), json.load(open(P.SEEN_DISK))), ({}, {}, {}))
    def test_stale_stays_at_its_last_place_after_a_restart(self):   # Dec 30 «لو بطّل يبعت … يبان في آخر مكان … من كام ساعة»
        P.seen(fix(12.2, 23.2), now=time.time() - 6 * 3600); self.assertEqual(stat.S_IMODE(os.stat(P.SEEN_DISK).st_mode), 0o600)
        os.remove(P.SEEN); P._seen.clear(); P._seen_file(True)   # (the container restarted: RAM is empty, the disk copy is there)
        h = self.who("him"); self.assertTrue(h["at"]); self.assertEqual((h["why"], h["place"]), ("", "الشغل")); self.assertAlmostEqual(h["t"], time.time() - 6 * 3600, delta=3)
    def test_the_disk_copy_is_written_rarely(self):   # the NVMe rule: at most every 30 minutes, at once only when one is taken away
        P.seen(fix(12.2, 23.2)); t0 = os.stat(P.SEEN_DISK).st_mtime_ns; time.sleep(.02); P.seen(fix(12.15, 23.2))
        self.assertEqual(os.stat(P.SEEN_DISK).st_mtime_ns, t0); self.assertEqual(json.load(open(P.SEEN_DISK))["him"]["la"], 12.2); self.assertEqual(json.load(open(P.SEEN))["him"]["la"], 12.15)
        P.seen_flush(); self.assertEqual(json.load(open(P.SEEN_DISK))["him"]["la"], 12.15)
        P.seen(fix(12.05, 23.0, map=True), who="her"); P.seen_drop("her"); self.assertNotIn("her", json.load(open(P.SEEN_DISK)))
    def test_no_home_or_no_wide_map(self):
        big = []; d = lambda *a: big.append(a[4]) or {"w": 1}
        with mock.patch.object(farida_map, "_draw", d):
            v = farida_map.many([(24.1, 32.9), (31.2, 29.9)], None); self.assertTrue(v["on"]((24.1, 32.9))); self.assertIsNone(v["on"]((31.2, 29.9)))
            with mock.patch.object(farida_map, "have", lambda z: False): v = farida_map.many([(12.6, 23.1)], (12.1, 23.1), 1000, 900); self.assertEqual(v["on"]((12.1, 23.1)), [500, 450]); self.assertIsNone(v["on"]((12.6, 23.1)))
        self.assertGreaterEqual(min(big), 200)
if __name__ == "__main__": unittest.main()
