"""Dec 29 («ضيفلي شخصين كمان للاماكن»): whom else of the house he adds to «أماكني»: a name of his, a phone let in by a code, for its place and nothing else"""
import json, os, sys, tempfile, unittest
from unittest import mock
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..")); import agent as A, farida_places as P, farida_car as C, farida_board as B
KEY = "ab" * 20
class More(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.TemporaryDirectory(); d = self.d.name
        for o, n, v in ((C, "PLACES", d + "/places.json"), (P, "KEEP", d + "/at"), (P, "SEEN", d + "/seen"), (B, "KEYS", d + "/keys")): p = mock.patch.object(o, n, v); p.start(); self.addCleanup(p.stop)
        P._more_read(); P._codes.clear(); P._seen.clear(); C.TOLD.clear(); P.write({"home": {"p": "10.000000,20.000000"}, "work": {"p": "10.200000,20.000000"}}); self.addCleanup(self.d.cleanup); self.addCleanup(lambda: (P._more.clear(), P._more_all()))
        self.said = []; p = mock.patch.object(A, "diag", side_effect=self.said.append); p.start(); self.addCleanup(p.stop)
    def add(self, n="سلمى", g=1): A.farida_places_op({"more": {"set": {"name": n, "g": g}}}); return P.WHO[-1]
    def test_added_named_told(self):
        k = self.add(); self.assertEqual((k, self.add("ياسين", 0)), ("k1", "k2")); self.assertEqual(P.WHO, ["him", "her", "k1", "k2"]); self.assertEqual(os.stat(P._more_file()).st_mode & 0o777, 0o600)
        self.assertEqual([P.auto("home", g, "البيت", k) for g in (False, True, P.NEAR)], ["سلمى وصلت البيت", "سلمى نزلت من البيت", "سلمى داخلة على البيت"]); self.assertEqual(P.auto("work", True, "الشغل", "k2"), "ياسين خارج من الشغل"); self.assertEqual(P.auto("home", False, "البيت"), "بابا وصل البيت")
        A.farida_places_op({"set": {"id": "work", "k1_arrive_on": False, "k1_leave_text": "سلمى في الطريق"}}); x = [x for x in P.listed() if x["id"] == "work"][0]
        self.assertFalse(x["more"]["k1"]["arrive"]["on"]); self.assertTrue(x["more"]["k2"]["arrive"]["on"]); self.assertTrue(x["her"]["arrive"]["on"]); self.assertEqual(P.say("work", True, None, "k1"), "سلمى في الطريق"); self.assertTrue(x["arrive"]["on"])
        self.assertFalse(any("سلمى" in s or "ياسين" in s for s in self.said))   # never a name in a log
        A.farida_places_op({"more": {"del": "k1"}}); self.assertEqual(P.WHO, ["him", "her", "k2"]); self.assertNotIn("k1", open(C.PLACES).read()); P._more_read(); self.assertEqual(P.WHO, ["him", "her", "k2"])
        self.add("هدى"); self.add("كريم", 0); self.add("مريم"); self.assertRaises(ValueError, self.add, "حد كمان"); self.assertRaises(ValueError, P.more_op, {"set": {"id": "k9", "name": "س"}}); self.assertRaises(ValueError, P.more_op, {"set": {"name": " "}})
    def test_her_phone_reaches_its_place_alone(self):
        k = self.add(); o = A.farida_places_op({"more": {"code": k}}); code = o["farida_more_code"]; post = lambda p, x, key=KEY: A._board_post(p, "10.0.0.9", key, x)
        with mock.patch.object(A, "_via_of", return_value="ts"): self.assertEqual(post("/board/pair", {"code": "000000" if code != "000000" else "111111", "key": KEY})[0], 403)   # (away: a wrong code is a wrong code)
        with mock.patch.object(A, "_via_of", return_value="lan"):
            self.assertEqual(post("/board/pair", {"code": "000000" if code != "000000" else "111111", "key": KEY})[0], 403); self.assertEqual(post("/board/pair", {"code": code, "key": KEY}), (200, {"ok": True, "only": "place"})); self.assertEqual(post("/board/pair", {"code": code, "key": "cd" * 20})[0], 403)   # (once)
            for x in ({"op": "farida_board"}, {"op": "farida_board_add", "k": "star"}): self.assertEqual(post("/board/op", x)[0], 403)
            self.assertEqual(A._board_get("10.0.0.9", "cd" * 20)[0], 403); self.assertEqual(mock.patch.object(B, "get", lambda: {"name": "ليلى", "items": [1]})(lambda: A._board_get("10.0.0.9", KEY))(), (200, {"mine": False})); self.assertEqual(post("/board/fix", {"ask": 1}, "cd" * 20)[0], 403)   # (Dec 29: her own stars only, test_farida_kid)
        with mock.patch.object(A, "_via_of", return_value="ts"), mock.patch.object(A, "_farida_place_news") as news:
            fix = {"la": 10.0, "lo": 20.0, "acc": 20, "age": 0, "map": True}; self.assertEqual(post("/board/fix", fix), (200, {"ok": True, "on": True})); self.assertEqual(P._st[k]["at"], "home"); self.assertIn(k, P._seen); self.assertEqual(P._st["her"]["t"], 0.0)
            w = [x for x in P.where()["people"] if x["who"] == k][0]; self.assertEqual((w["name"], w["g"], w["home"]), ("سلمى", 1, True)); self.assertEqual(P.more()[0]["ago"], 0); self.assertTrue(P.more()[0]["linked"])
            A.farida_places_op({"more": {"set": {"id": k, "on": False}}}); self.assertNotIn(k, P._seen); self.assertEqual(post("/board/fix", fix), (200, {"ok": True, "on": False})); self.assertNotIn(k, P._seen); self.assertEqual(P._st[k]["at"], ""); news.assert_not_called()
        A.farida_places_op({"more": {"del": k}}); self.assertEqual(post("/board/fix", fix)[0], 403)
    def test_said_at_home_with_no_picture_of_his(self):
        k = self.add(); x = C.msg_in({"kind": "arrive", "place": "home", "_src": "phone", "_who": k}); self.assertEqual((x[3]["say"], x[3]["who"]), ("سلمى وصلت البيت", k)); self.assertNotEqual(A.farida_map.COLOR[k], A.farida_map.COLOR["him"])
        y = C.msg_in({"kind": "arrive", "place": "home", "_src": "phone", "_who": "him"}); self.assertEqual(y[3]["say"], "بابا وصل البيت")
    def test_his_pictures_reach_the_screens(self):
        import base64; J = lambda n: b"\xff\xd8\xff" + bytes([n]) * 50 + b"\xff\xd9"; b64 = lambda b: "data:image/jpeg;base64," + base64.b64encode(b).decode(); k = self.add(); put = lambda n, b: A.farida_places_op({"pic": {"k": n, "jpg": b}})
        with mock.patch.object(A.farida_map, "pin_jpg", return_value=b"OLD"):
            C.msg_in({"kind": "arrive", "place": "work", "_src": "phone", "_who": "him"}); self.assertEqual([A._arr_pic(x) for x in ("who", "place", "home")], [b"OLD", b"", b""])
            for i, n in enumerate(("me", "her", k, "pl:work", "pl:home")): o = put(n, b64(J(i)))
            self.assertEqual(set(o["farida_pl_pics"]), {"him", "her", k, "pl:work", "pl:home"}); self.assertEqual([A._arr_pic(x) for x in ("who", "place", "home")], [J(0), J(3), J(4)])
            C.msg_in({"kind": "arrive", "place": "home", "_src": "phone", "_who": k}); self.assertEqual([A._arr_pic(x) for x in ("who", "place")], [J(2), J(4)])
            both = dict(C.arrive(), whos=[k, "him"], who=k); self.assertEqual([A._arr_pic(x, both) for x in ("who", "w0", "w1", "w2")], [A._arr_pic("who", both), A._arr_pic("who", both), A._arr_pic("who", dict(both, who="him")), b""]); self.assertNotEqual(A._arr_pic("w0", both), A._arr_pic("w1", both))   # (several of them on one card: each one's own picture)
            for f in os.listdir(P._pic_dir()): self.assertEqual(os.stat(os.path.join(P._pic_dir(), f)).st_mode & 0o777, 0o600)
            for n, b in (("pl:../x", b64(J(1))), ("k4", b64(J(1))), ("pl:p9999", b64(J(1))), ("her", b64(b"GIF89a")), ("her", "@@"), ("her", b64(b"\xff\xd8\xff" + b"0" * 250000 + b"\xff\xd9"))): self.assertRaises(ValueError, put, n, b)
            self.assertEqual(P.pic_jpg("../places"), b""); A.farida_places_op({"more": {"del": k}}); A.farida_places_op({"del": "work"}); o = put("me", ""); self.assertEqual(set(o["farida_pl_pics"]), {"her", "pl:home"})
            C.msg_in({"kind": "arrive", "place": "home", "_src": "phone", "_who": "him"}); self.assertEqual(A._arr_pic("who"), b"OLD")   # (taken away: the one kept before)
    def test_codes_end(self):
        k = self.add(); c = P.more_op({"code": k}, 1000)[1]; self.assertFalse(P.more_pair(c, KEY, 1000 + 601)); c = P.more_op({"code": k}, 1000)[1]
        for _ in range(5): self.assertFalse(P.more_pair("%06d" % ((int(c) + 1) % 1000000), KEY, 1001))
        self.assertFalse(P.more_pair(c, KEY, 1002)); self.assertEqual(P.more_who(KEY), ""); self.assertEqual(P.more_who("x"), "")
if __name__ == "__main__": unittest.main()

class Together(More):
    """Dec 30 (he said): several moving to / from one place at about the same time = ONE announcement and one card with all of them;
    «وصل / وصلت / وصلوا» by each one's gender, guessed from the name until he chooses (shared helper)"""
    def test_gender_from_the_name_until_he_chooses(self):
        for n, f in (("نوره", True), ("ليلى", True), ("سلمى", True), ("طه", False), ("عمر", False), ("أسماء", True), ("عبدالله", False), ("عبد الله", False), ("نزيه", False), ("وجيه", False)): self.assertEqual(P.she(n), f, n)
        A.farida_places_op({"more": {"set": {"name": "نوره", "g": 0}}}); A.farida_places_op({"more": {"set": {"name": "نوره2"}}})
        self.assertEqual(P.more()[1]["g"], 0)   # («نوره2» ends in a digit: no guess)
    def test_one_line_for_several(self):
        a, b = self.add("ليان"), self.add("نورة")
        self.assertEqual(P.say_many("home", False, [a, b]), "ليان ونورة وصلوا البيت")
        self.assertEqual(P.say_many("work", True, ["him", a, b]), "بابا، ليان ونورة خارجين من الشغل")
        self.assertEqual(P.say_many("home", True, [a, b]), "ليان ونورة نزلوا من البيت")
        self.assertEqual(P.say_many("home", P.NEAR, [a, b]), "ليان ونورة داخلين على البيت")
        self.assertEqual(P.say_many("home", False, [b]), "نورة وصلت البيت")
    def test_together_is_one_announcement(self):
        a, b = self.add("ليان"), self.add("نورة"); out = []
        import time; it = lambda w: {"id": "i" + w, "t": time.time(), "kind": "arrive", "lat": 10.0, "lon": 20.0, "place": "home", "name": "", "who": w, "say": "x"}
        with mock.patch.object(A, "farida_car_msg_out", side_effect=out.append), mock.patch.object(A, "PLACE_GROUP_S", 0.3):
            A._place_group("arrive", "home", a, it(a)); A._place_group("leave", "work", "him", it("him")); time.sleep(.1); A._place_group("arrive", "home", b, it(b))   # (a clear moment apart: each group has a timer of its own)
            time.sleep(0.8)
        self.assertEqual(len(out), 2); many = [x for x in out if x.get("whos")][0]
        self.assertEqual((many["whos"], many["who"], many["say"]), ([a, b], a, "ليان ونورة وصلوا البيت")); self.assertEqual(C.arrive()["whos"], [a, b])
        self.assertFalse([x for x in out if x["who"] == "him"][0].get("whos")); self.assertFalse(C.ARRIVE.get("whos") and C.ARRIVE["who"] == "him")
        self.assertFalse(any("ليان" in s for s in self.said))   # (never a name in a log)
    def test_the_try_for_several(self):
        a, b = self.add("ليان"), self.add("نورة"); seen = {}
        with mock.patch.object(A, "farida_act", side_effect=lambda *x: seen.setdefault("a", dict(C.ARRIVE))), mock.patch.object(A, "farida_tv_arrive", return_value="shown"), mock.patch.object(A, "_place_tablet", return_value="✓ ظهرت"), mock.patch.object(A, "PLACE_WAIT", 0.2):
            r = A.farida_place_test("home", "arrive", f"{a},{b}")
        self.assertIn("ليان ونورة وصلوا البيت", r); self.assertEqual(seen["a"]["whos"], [a, b])
        self.assertRaises(ValueError, A.farida_place_test, "home", "arrive", f"{a},k9")
