"""Jan 1 (he asked: every person, he too, has any number of devices, each linked to its owner, each with its own switches): what was linked before stays linked, forward and back, whatever file breaks.
The older house (main of Jan 1, d3e3859) is here in its own words (`Old`), so «back» is its real reading and writing."""
import hashlib, json, os, re, secrets, sys, tempfile, unittest
from unittest import mock
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..")); import agent as A, farida_places as P, farida_devices as D, farida_car as C, farida_board as B, farida_kidapp as K
K1, K2, K3, K4, K5 = ("a1" * 32, "b2" * 32, "c3" * 32, "d4" * 32, "e5" * 32); H = lambda k: hashlib.sha256(k.encode()).hexdigest()


class Old:
    """farida_places of d3e3859: how it reads, writes, links and knows a phone (its own lines)"""
    def __init__(self, f): self.f, self.m = f, {}; self.read()
    def read(self):
        try:
            with open(self.f, encoding="utf8") as fh: d = json.load(fh)
            self.m.clear(); self.m.update({k: v for k, v in d.items() if k in ("k1", "k2", "k3", "k4") and isinstance(v, dict) and v.get("name")})
        except (OSError, ValueError, AttributeError): self.m.clear()
    def write(self):
        fd = os.open(self.f + ".tmp", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, "w", encoding="utf8") as fh: json.dump(self.m, fh, ensure_ascii=False)
        os.replace(self.f + ".tmp", self.f)
    def pair(self, k, key):
        for v in self.m.values():
            if v.get("h") == H(key): v.pop("h")
        self.m[k]["h"] = H(key); self.write()
    def who(self, key): return next((k for k, v in self.m.items() if v.get("h") and v["h"] == H(key)), "")


class Base(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.TemporaryDirectory(); d = self.d.name; self.more, self.devs, self.tab = d + "/farida_more.json", d + "/farida_devices.json", d + "/farida.json"
        for o, n, v in ((C, "PLACES", d + "/places.json"), (P, "KEEP", d + "/at"), (P, "SEEN", d + "/seen"), (P, "SEEN_DISK", d + "/seen_disk"), (B, "KEYS", d + "/keys"), (B, "PATH", d + "/b.json"), (A, "FARIDA_FILE", self.tab), (C, "FILE", d + "/car.json")): p = mock.patch.object(o, n, v); p.start(); self.addCleanup(p.stop)
        self.said = []; p = mock.patch.object(A, "diag", side_effect=self.said.append); p.start(); self.addCleanup(p.stop)
        self.via = "lan"; p = mock.patch.object(A, "_via_of", side_effect=lambda ip: self.via); p.start(); self.addCleanup(p.stop)
        self.addCleanup(self.d.cleanup); self.addCleanup(lambda: (P._more.clear(), D._d.clear(), P._more_all(), P._more_bad.update(why=""), D._st.update({"sick": "", "try": 0.0})))
        P._codes.clear(); D.SEEN.clear(); K.R.clear(); P._seen.clear(); D._st.update({"sick": "", "try": 0.0}); B._mem["s"] = None; self.addCleanup(lambda: B._mem.update(s=None)); P._more_read()
        P.write({"home": {"p": "10.000000,20.000000"}, "work": {"p": "10.200000,20.000000"}})
    def put(self, d, f=None):
        with open(f or self.more, "w", encoding="utf8") as fh: fh.write(d if isinstance(d, str) else json.dumps(d, ensure_ascii=False))
    def get(self, f=None):
        with open(f or self.more, encoding="utf8") as fh: return json.load(fh)
    def before(self):
        """a house of today: two linked phones, one not linked yet"""
        self.put({"k1": {"name": "سلمى", "g": 1, "on": True, "h": H(K1), "f": {"board": 2, "cams": 1}, "pid": "p1"}, "k2": {"name": "ياسين", "g": 0, "on": True, "h": H(K2)}, "k3": {"name": "هدى", "g": 1, "on": False}}); P._more_read()
    def post(self, p, x, key="", **k): return A._board_post(p, "10.0.0.9", key, x, **k)
    def add(self, who, key, app="phone", **c):
        code = A.farida_places_op({"dev": {"code": {"who": who, **c}}})["farida_more_code"]; r = self.post("/board/pair", {"code": code, "key": key, "dev": 1}, app=app); self.assertEqual(r[0], 200, r); return D.of(key) or D.TAB
    FIX = {"la": 10.0, "lo": 20.0, "acc": 20, "age": 0, "map": True}


class ForwardAndBack(Base):
    def test_every_phone_of_before_is_known_and_its_file_untouched(self):
        self.before(); raw = open(self.more, "rb").read()
        self.assertEqual([P.more_who(k) for k in (K1, K2, K3)], ["k1", "k2", ""]); self.assertEqual(open(self.more, "rb").read(), raw)   # (reading it changes nothing of it)
        i = D.of(K1); self.assertTrue(D.says_place(i)); self.assertEqual(D.switches(i), P.switches("k1")); self.assertEqual((D.switches(i)["board"], D.switches(i)["cams"]), (2, 1)); self.assertFalse(D.settled(D.of(K2)))
        self.assertEqual(os.stat(self.devs).st_mode & 0o777, 0o600); ids = [D.of(K1), D.of(K2)]; P._more_read(); self.assertEqual([D.of(K1), D.of(K2)], ids)   # (the same names after every restart)
        self.assertEqual(self.post("/board/fix", self.FIX, K1), (200, {"ok": True, "on": True})); self.assertEqual(self.post("/board/fix", self.FIX, K3)[0], 403)
    def test_back_to_the_older_house_and_forward_again(self):
        self.before(); two = self.add("k1", K3); own = self.add("him", K4); A.farida_places_op({"sw": {"id": D.of(K1), "k": "cams", "v": 0}})
        o = Old(self.more); self.assertEqual([o.who(k) for k in (K1, K2)], ["k1", "k2"]); self.assertEqual(o.m["k1"]["f"]["cams"], 0); self.assertEqual(o.m["k1"]["pid"], "p1")   # (every phone it knew, with its switches as they are now)
        o.m["k2"]["f"] = {"mic": 0}; o.write(); P._more_read()   # (he turned one off on the older house)
        self.assertEqual(D.switches(D.of(K2))["mic"], 0); self.assertEqual([D.of(K3), D.of(K4)], [two, own]); self.assertEqual(P.more_who(K1), "k1"); self.assertEqual(D.who(own), "him")
    def test_a_phone_the_older_house_linked_meanwhile(self):
        self.before(); i, two = D.of(K1), self.add("k1", K3); o = Old(self.more); o.pair("k1", K5); P._more_read()
        self.assertEqual((D.of(K5), D.of(K1)), (i, "")); self.assertEqual(D.of(K3), two); self.assertTrue(D.says_place(i))   # (in the other's place, as it did it)
        o = Old(self.more); o.pair("k2", K5); P._more_read(); self.assertEqual(P.more_who(K5), "k2"); self.assertEqual(P.more_who(K2), "")   # (given to somebody else there)
        self.assertEqual((D.head("k1"), P.more_who(K3)), (two, "k1"))   # (her other one says her place from now)
    def test_a_person_deleted_by_the_older_house(self):
        self.before(); self.add("k1", K3); o = Old(self.more); o.m.pop("k1"); o.write(); P._more_read(); self.assertEqual([D.of(K1), D.of(K3)], ["", ""]); self.assertEqual(P.more_who(K2), "k2")


class EachItsOwnSwitches(Base):
    def test_one_devices_switch_is_that_devices_alone(self):
        self.before(); one, two = D.of(K1), self.add("k1", K3); own = self.add("him", K4); g = lambda key: A._farida_gate("/farida/cams.json", "1", key); self.assertEqual([g(k) for k in (K1, K3, K4)], [None] * 3)
        A.farida_places_op({"sw": {"id": two, "k": "cams", "v": 0}}); self.assertEqual([bool(g(k)) for k in (K1, K3, K4)], [False, True, False]); A.farida_places_op({"sw": {"id": own, "k": "cams", "v": 0}}); self.assertEqual([bool(g(k)) for k in (K1, K3, K4)], [False, True, True])
        A.farida_places_op({"sw": {"id": "k1", "k": "mic", "v": 0}}); self.assertEqual([D.switches(i)["mic"] for i in (one, two, own)], [0, 1, 1])   # (a person's = the main device's, as his app of before means it)
        A.farida_places_op({"sw": {"id": two, "k": "app:plex", "v": 0}}); self.assertEqual((D.switches(two)["app:plex"], D.switches(one)["app:plex"]), (0, 1)); P._more_read(); self.assertEqual((D.switches(two)["app:plex"], D.switches(two)["cams"], D.switches(one)["mic"]), (0, 0, 0))
        for x in ({"id": two, "k": "loc", "v": 0}, {"id": "dffffff", "k": "mic", "v": 0}, {"id": two, "k": "zzz", "v": 0}, {"id": two, "k": "mic", "v": 2}): self.assertRaises(ValueError, A.farida_places_op, {"sw": x})
        A.farida_places_op({"dev": {"set": {"id": two, "main": 1}}}); self.assertEqual((P.switches("k1")["cams"], D.switches(one)["cams"], D.switches(one)["mic"]), (0, 1, 0)); self.assertEqual(Old(self.more).m["k1"]["f"]["cams"], 0)   # (each keeps its own when the main one changes)


class NothingIsLost(Base):
    def test_a_broken_people_file_unlinks_nobody(self):
        self.before(); self.add("k1", K3); self.put('{"k1": {"na'); P._more_read()   # (its copy is read)
        self.assertEqual([P.more_who(k) for k in (K1, K2, K3)], ["k1", "k2", "k1"]); self.assertEqual(D.sick(), "")
        for f in (self.more, self.more + ".bak"): self.put("{{{", f)
        P._more.clear(); D._d.clear(); P._more_read()   # (a house just started, neither readable)
        self.assertTrue(D.sick()); self.assertEqual(self.post("/board/fix", self.FIX, K1)[0], 503); self.assertEqual(A._board_get("10.0.0.9", K1)[0], 503); self.assertEqual(self.post("/board/pair", {"code": "123456", "key": K5})[0], 503)
        for o in ({"more": {"set": {"name": "حد"}}}, {"dev": {"code": {"who": "him"}}}, {"sw": {"id": "k1", "k": "mic", "v": 0}}): self.assertRaises(ValueError, A.farida_places_op, o)   # (and nothing is written over it)
        self.assertEqual(open(self.more).read(), "{{{"); self.assertIn("CAN'T BE READ", D.view())
        C.S["till"] = 9e12; self.addCleanup(C.S.update, till=0.0); self.put({"key": H("ff" * 32)}, self.tab); self.assertEqual(A._farida_role(K1, "10.0.0.9"), "other"); self.assertFalse(C.is_car(K1)); C.S["till"] = 0.0
        self.put({"k1": {"name": "سلمى", "h": H(K1)}}); D._st["try"] = 0; self.assertEqual(D.sick(), ""); self.assertEqual(self.post("/board/fix", self.FIX, K1)[0], 200); self.assertEqual(self.post("/board/fix", self.FIX, K5), (403, {"error": "not paired", "gone": 1}))
    def test_a_people_file_of_before_this_that_broke(self):
        self.put("x"); P._more_read(); self.assertTrue(D.sick()); self.assertEqual(self.post("/board/fix", self.FIX, K1)[0], 503)
    def test_a_broken_devices_file(self):
        self.before(); self.add("him", K4); self.put("", self.devs); P._more_read(); self.assertEqual((D.who(D.of(K4)), P.more_who(K1)), ("him", "k1"))
        for f in (self.devs, self.devs + ".bak"): self.put("[]", f)
        P._more_read(); self.assertTrue(D.sick()); self.assertEqual(D.who(D.of(K4)), "him")   # (running: what it knew stays)
        self.assertEqual(self.post("/board/fix", self.FIX, K5)[0], 503)
    def test_stopped_between_the_two_files(self):
        self.before(); real = D.put_file
        def half(f, d):
            if f == self.devs: raise OSError("the power went")
            real(f, d)
        code = A.farida_places_op({"more": {"code": "k3"}})["farida_more_code"]
        with mock.patch.object(D, "put_file", side_effect=half): self.assertRaises(OSError, P.more_pair, code, K3)
        D._d.clear(); P._more_read(); self.assertEqual([P.more_who(k) for k in (K1, K2, K3)], ["k1", "k2", "k3"])
        two = self.add("k1", K4); one = D.of(K1)
        with mock.patch.object(D, "put_file", side_effect=half): self.assertRaises(OSError, D.op, {"set": {"id": two, "main": 1}})
        D._d.clear(); P._more_read(); self.assertEqual([D.of(K1), D.of(K4)], [one, two]); self.assertEqual(D.head("k1"), two)
    def test_no_file_at_all_is_a_new_house(self): self.assertEqual((D.sick(), D.hashes()), ("", [])); self.assertEqual(self.post("/board/fix", self.FIX, K1)[0], 403)


class Several(Base):
    def test_one_more_phone_never_throws_the_first_out(self):
        self.before(); two = self.add("k1", K3, n="تابلتها"); self.assertEqual([P.more_who(K1), P.more_who(K3)], ["k1", "k1"])
        l = P.more()[0]["devs"]; self.assertEqual([(x["id"], x["n"], x["main"], x["kind"]) for x in l], [(D.of(K1), "", True, "phone"), (two, "تابلتها", False, "phone")]); self.assertEqual(D.switches(two), dict(D.switches(D.of(K1)), loc=0))   # (a copy of its owner's)
        self.assertNotIn("تابلتها", open(self.more, encoding="utf8").read()); self.assertFalse(any("سلمى" in s or "تابلتها" in s or K3[:8] in s for s in self.said))
        self.assertEqual(len({h for h in D.hashes()}), 3); self.assertEqual(self.add("k1", K3), two)   # (the same phone again: the same device)
    def test_one_device_says_where_its_person_is(self):
        self.before(); self.add("k1", K3); far = dict(self.FIX, la=10.2)
        with mock.patch.object(A, "_farida_place_news") as news:
            self.assertEqual(self.post("/board/fix", self.FIX, K1)[1]["on"], True); self.assertEqual(self.post("/board/fix", far, K3), (200, {"ok": True, "on": False})); self.assertEqual(self.post("/board/fix", {"ask": 1, "map": False}, K3)[1]["on"], False)
            self.assertEqual(P._st["k1"]["at"], "home"); self.assertIn("k1", P._seen); self.assertAlmostEqual(P._seen["k1"]["la"], 10.0)
            A.farida_places_op({"dev": {"set": {"id": D.of(K3), "main": 1}}}); self.via = "ts"; self.assertEqual(P._st["k1"]["at"], ""); self.assertIn("k1", P._seen)   # (the last place stays on the map)
            self.assertEqual(self.post("/board/fix", far, K3)[1]["on"], True); self.assertEqual(self.post("/board/fix", self.FIX, K1)[1]["on"], False); self.assertEqual(P._st["k1"]["at"], "work"); news.assert_not_called()   # (the other device isn't a move of hers)
        self.assertEqual(Old(self.more).who(K3), "k1")
    def test_letting_one_go(self):
        self.before(); one, two = D.of(K1), self.add("k1", K3); A.farida_places_op({"dev": {"del": one}}); self.assertEqual((D.of(K1), D.head("k1")), ("", two)); self.assertEqual(self.post("/board/fix", self.FIX, K1)[1].get("gone"), 1); self.assertEqual(self.post("/board/fix", self.FIX, K3)[1]["on"], True)
        A.farida_places_op({"dev": {"del": two}}); self.assertEqual(P.more()[0]["linked"], False); self.assertNotIn("h", self.get()["k1"]); self.assertEqual(self.get()["k1"]["f"]["cams"], 1)   # (her switches wait for the next one)
        self.add("k2", K4); A.farida_places_op({"more": {"del": "k2"}}); self.assertEqual([D.of(K2), D.of(K4)], ["", ""])
    def test_the_same_device_with_a_new_app(self):
        self.before(); self.add("k1", K3); i = D.of(K3); A.farida_places_op({"dev": {"set": {"id": i, "n": "مدرسة"}}}); code = A.farida_places_op({"dev": {"code": {"dev": i}}})["farida_more_code"]
        self.assertEqual(self.post("/board/pair", {"code": code, "key": K5})[0], 200); self.assertEqual((D.of(K5), D.of(K3), D._d[i]["n"], len(D.mine("k1"))), (i, "", "مدرسة", 2))
    def test_his_app_of_before_still_changes_the_one_phone(self):
        self.before(); i = D.of(K1); code = A.farida_places_op({"more": {"code": "k1"}})["farida_more_code"]; self.post("/board/pair", {"code": code, "key": K5}); self.assertEqual((D.of(K5), D.of(K1), len(D.mine("k1"))), (i, "", 1))
    def test_a_phone_given_to_somebody_else(self):
        self.before(); self.add("k3", K1); self.assertEqual(P.more_who(K1), "k3"); self.assertEqual(D.mine("k1"), []); self.assertEqual(Old(self.more).who(K1), "k3")
    def test_the_codes(self):
        self.before(); new = lambda **c: A.farida_places_op({"dev": {"code": c}})["farida_more_code"]; a, b = new(who="k1"), new(who="him"); self.assertNotEqual(a, b)
        for _ in range(5): self.assertEqual(P.more_pair(next(x for x in ("000000", "111111", "222222") if x not in (a, b)), K5), "")
        self.assertEqual((P.more_pair(a, K5), P.more_pair(b, K5)), ("", "")); new(who="k1"); new(who="k2"); new(who="k3"); new(who="him"); new(dev=D.of(K1)); self.assertLessEqual(len(P._codes), 4)
        for c in ({"who": "k9"}, {"dev": "d000000"}, {"who": "k1", "kind": "tablet"}, {"dev": "tab"}): self.assertRaises(ValueError, D.op, {"code": c})
        self.via = "ts"   # Jan 1, 2027, 22:44 («عشان يشتغل حتي لو بره البيت»): a new device over his own tailnet too, with the same code, and it is told where the house is on its own Wi-Fi
        with mock.patch.object(A, "_clips_url", lambda: "http://10.0.0.2:8973"): r = self.post("/board/pair", {"code": new(who="k1"), "key": K5}); self.assertEqual((r[0], r[1].get("lan")), (200, "http://10.0.0.2:8973")); self.assertTrue(D.of(K5))
        with mock.patch.object(A.farida_board, "pair", side_effect=AssertionError("the board's phones pair at home alone")): self.assertEqual(self.post("/board/pair", {"code": "123456", "key": "ab" * 20})[0], 403)
        self.via = "lan"; n = 0
        with self.assertRaises(ValueError):
            for n in range(9): self.add("k2", "%064x" % n)
        self.assertEqual(len(D.mine("k2")), D.MAX_ONE)
    def test_each_one_has_its_own_state(self):
        self.before(); i, j = D.of(K1), self.add("k1", K3); K.diag_in({"v": 176, "ui": 50}, row=i); K.diag_in({"v": 180, "ui": 60}, row=j); self.assertEqual([x["v"] for x in P.more(runs=K.R)[0]["devs"]], [176, 180]); self.assertIn("build 180", D.view(K.R)); self.assertNotIn("سلمى", D.view(K.R))
        for _ in range(K.HEAR_MIN): K.noisy(100.0, row=i)
        self.assertTrue(K.noisy(101.0, row=i)); self.assertFalse(K.noisy(101.0, row=j))
        import kid_ui; self.assertEqual([kid_ui._phone_h(hashlib.sha256(H(k).encode()).hexdigest()) for k in (K1, K3, K5)], [H(K1), H(K3), ""])   # (the page's list is signed for every device)


class His(Base):
    """a device of his own (at work, at home): his memory, his switches; never his place"""
    NAMES = {"p0": {"name": "أبو سلمى", "role": "owner"}, "p1": {"name": "سلمى", "role": "family"}}
    def test_his_own_device(self):
        self.before(); i = self.add("him", K4, n="الشغل"); self.assertEqual(A._farida_role(K4, "1"), "kid"); self.assertEqual(P.more_who(K4), ""); r = D.person(i, "أبو سلمى"); self.assertEqual(K.pid(i, r, self.NAMES, {}, None), "p0"); self.assertEqual(K.me(r, self.NAMES, {}, "p0"), {"n": "أبو سلمى", "nick": "", "g": 0, "own": 1})
        m = K.mind({"people": {"p0": {"facts": ["بيحب القهوة"]}, "p1": {"facts": ["سرّها"]}}, "house": ["الراوتر"]}, self.NAMES, "p0"); self.assertEqual((list(m["people"]), m["house"]), (["p0"], []))   # (his own memory; the house's news stay at home)
        self.assertEqual({v for x, v in D.switches(i).items() if x not in ("loc", "board")}, {1}); self.assertEqual(D.switches(i)["board"], 2); self.assertEqual(D.switches(i)["loc"], 0)
        self.assertEqual(self.post("/board/fix", self.FIX, K4), (200, {"ok": True, "on": False})); self.assertEqual(P._st["him"]["at"], "")
        for p in ("/farida/cmd", "/farida/devices", "/farida/out", "/farida/carplace.json"): self.assertEqual(A._farida_gate(p, "1", K4)[0], 403, p)
        self.via = "ts"; self.assertEqual(A._farida_gate("/farida/cams.json", "1", K4)[0], 403); self.assertIsNone(A._farida_gate("/farida/conf.json", "1", K4))
        o = A.farida_places_op({}); self.assertEqual([(x["id"], x["n"]) for x in o["farida_mine"]], [(i, "الشغل")]); self.assertEqual([x["id"] for x in o["farida_more"]], ["k1", "k2", "k3"])
        self.assertEqual(Old(self.more).who(K4), "")
    def test_what_he_says_there_is_filed_under_him(self):
        self.add("him", K4); got = []
        with mock.patch.object(A, "_mind_people_names", return_value=self.NAMES), mock.patch.object(A, "_farida_mind_view", return_value={"people": {}, "kids": {}}), mock.patch.object(A, "farida_talk_in", side_effect=lambda o: got.append(o) or (200, {"ok": True})):
            self.assertEqual(A._pal("/pal/talk", "1", K4, {"lines": [{"r": "he", "t": "ازيك"}]})[0], 200)
        self.assertEqual(got[0]["who"], ["p0"])
    def test_a_row_is_never_his(self): self.before(); self.assertRaises(ValueError, P.tie, {"id": "k1", "pid": "p0"}, self.NAMES); self.assertEqual(K.pid("x", {"pid": "p0"}, self.NAMES, {}, None), "")


class HomeTablet(Base):
    def test_the_tablet_is_his_first_device_with_nothing_done(self):
        self.put({"key": H(K5)}, self.tab); self.before(); l = A.farida_places_op({})["farida_mine"]; self.assertEqual([(x["id"], x["kind"]) for x in l], [("tab", "tablet")]); self.assertEqual(A._farida_role(K5, "1"), "tablet"); self.assertEqual(D.of(K5), "")
        A.farida_places_op({"dev": {"set": {"id": "tab", "n": "الصالة"}}}); self.assertEqual(A.farida_places_op({})["farida_mine"][0]["n"], "الصالة"); P._more_read(); self.assertEqual(D.out("him")[0]["n"], "الصالة"); self.assertEqual(self.get(self.tab), {"key": H(K5)})
        self.assertRaises(ValueError, D.op, {"del": "tab"}); self.assertEqual({v for x, v in D.switches("tab").items() if x != "loc"}, {1}); self.assertIsNone(D.tab_f())
    def test_what_he_shuts_of_the_tablet(self):
        self.put({"key": H(K5)}, self.tab); self.before(); g = lambda p: A._farida_gate(p, "1", K5); ps = ("/farida/cams.json", "/farida/still", "/farida/event.mp4", "/farida/hear", "/farida/people", "/farida/meet", "/farida/news", "/farida/board", "/farida/conf.json", "/farida/cmd", "/farida/events")
        self.assertEqual([p for p in ps if g(p)], []); turn = lambda x, v: A.farida_places_op({"sw": {"id": "tab", "k": x, "v": v}})
        for x, p in (("cams", "/farida/cams.json"), ("cams", "/farida/still"), ("cams", "/farida/event.mp4"), ("mic", "/farida/hear"), ("face", "/farida/people"), ("meet", "/farida/meet"), ("news", "/farida/news"), ("board", "/farida/board")):
            turn(x, 0); self.assertEqual(g(p), (403, {"error": "closed from his phone", "off": x}), p); self.assertIsNone(g("/farida/events")); self.assertIsNone(g("/farida/cmd")); self.assertEqual(D.tab_f()[x], 0); turn(x, 1); self.assertIsNone(g(p))
        turn("cams", 0); P._more_read(); self.assertEqual(D.tab_f()["cams"], 0); self.assertEqual(A._farida_role(K5, "1"), "tablet"); self.assertEqual(self.get(self.tab), {"key": H(K5)})   # (kept, and the tablet is still the tablet)
        import collections
        it = {"id": "a" * 12, "t": 5.0, "at": 5.0, "cam": "x", "label": "x", "img": b"", "name": "x", "from": 0, "till": 1}
        with mock.patch.dict(A._fev, {"q": collections.deque([it])}), mock.patch.object(A, "_fev_prune"), mock.patch.object(A, "_farida_acts_out", return_value=[{"id": 7}]): o = A._farida_events(0, "1", cams=0); self.assertEqual((o["items"], o["act"], o["live"]), ([], 7, None)); self.assertEqual(len(A._farida_events(0, "1")["items"]), 1)   # (his orders still reach her)
        turn("board", 2); self.assertEqual(D.tab_f()["board"], 1); self.assertRaises(ValueError, turn, "loc", 0); self.assertEqual(D.switches(D.of(K1))["cams"], 1)   # (nobody else's)
    def test_another_tablet_takes_its_place_by_his_code_alone(self):
        self.put({"key": H(K5)}, self.tab); self.before(); code = A.farida_places_op({"dev": {"code": {"who": "him", "kind": "tablet"}}})["farida_more_code"]
        self.assertEqual(self.post("/board/pair", {"code": code, "key": K4, "kid": 1})[0], 403)   # (a person's app of before can't be the tablet)
        self.assertEqual(self.post("/board/pair", {"code": code, "key": K4, "dev": 1}), (200, {"ok": True, "only": "place", "kind": "tablet"})); self.assertEqual([A._farida_role(k, "1") for k in (K4, K5)], ["tablet", "other"]); self.assertEqual(os.stat(self.tab).st_size > 0, True)
    def test_the_first_tablet_of_a_house(self): self.assertEqual(A.farida_places_op({})["farida_mine"], []); self.add("him", K4, kind="tablet"); self.assertEqual(A._farida_role(K4, "1"), "tablet")


class BoardKey(Base):
    def test_a_phone_he_unlinks_loses_the_board_too(self):
        """Jan 1, 2027: the board's own key stayed behind, and a key tied to nobody had the whole board"""
        self.before(); i = D.of(K1)
        B._keys_save([{"h": H(K1), "at": 1}, {"h": H(K5), "at": 1}])
        self.assertTrue(B.key_ok(K1)); D.op({"del": i}); self.assertFalse(B.key_ok(K1)); self.assertTrue(B.key_ok(K5))   # (another phone of the board's own is nobody's business here)
        self.assertEqual(self.post("/board/op", {"op": "farida_board"}, K1)[0], 403)
    def test_its_app_of_before_goes_when_a_new_code_takes_its_place(self):
        self.before(); i = D.of(K1)
        B._keys_save([{"h": H(K1), "at": 1}])
        with C._lock: self.assertEqual(D.let_in({"dev": i}, H(K1)), i)
        self.assertTrue(B.key_ok(K1))   # (the same phone again: nothing of it changes)
        with C._lock: self.assertEqual(D.let_in({"dev": i}, H(K4)), i)
        self.assertFalse(B.key_ok(K1))


if __name__ == "__main__": unittest.main()
