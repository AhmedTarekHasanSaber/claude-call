"""Dec 29 (threads «Farida Koky» / «Farida Layan»): a young one's own «فريدة» app, let in with the code of HER row in his «أماكني» page.
It reads HER OWN stars of the week (the board only when its name is hers), never another's, never a change; a stars-board code never lets it in."""
import os, sys, tempfile, unittest
from unittest import mock
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..")); import agent as A, farida_places as P, farida_car as C, farida_board as B
KEY = "ef" * 20

class KidApp(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.TemporaryDirectory(); d = self.d.name
        for o, n, v in ((C, "PLACES", d + "/places.json"), (P, "KEEP", d + "/at"), (P, "SEEN", d + "/seen"), (B, "KEYS", d + "/keys"), (B, "PATH", d + "/b.json")): p = mock.patch.object(o, n, v); p.start(); self.addCleanup(p.stop)
        B._mem["s"] = None; self.addCleanup(lambda: B._mem.update(s=None)); B._code.update(c="", at=0, tries=0); P._more_read(); P._codes.clear(); self.addCleanup(self.d.cleanup); self.addCleanup(lambda: (P._more.clear(), P._more_all()))
        self.said = []; p = mock.patch.object(A, "diag", side_effect=self.said.append); p.start(); self.addCleanup(p.stop)
        A.farida_places_op({"more": {"set": {"name": "سلمى", "g": 1}}}); self.k = P.WHO[-1]
        p = mock.patch.object(A, "_via_of", return_value="lan"); p.start(); self.addCleanup(p.stop)
        code = A.farida_places_op({"more": {"code": self.k}})["farida_more_code"]
        self.assertEqual(A._board_post("/board/pair", "10.0.0.9", KEY, {"code": code, "key": KEY, "kid": 1}), (200, {"ok": True, "only": "place"}))
        B.add("star", "رتبت أوضتها"); B.add("x", "زعقت")

    def test_her_own_stars_only_when_the_board_is_hers(self):
        B.set_name("سلمي")   # (ى / ي alike, as on the tablet)
        c, v = A._board_get("10.0.0.9", KEY); self.assertEqual(c, 200); self.assertTrue(v["mine"]); self.assertEqual((v["star"], v["x"]), (1, 1)); self.assertEqual(len(v["items"]), 2)
        B.set_name("ليلى"); c, v = A._board_get("10.0.0.9", KEY); self.assertEqual((c, v), (200, {"mine": False}))   # another child's board: nothing of it
        B.set_name(""); self.assertEqual(A._board_get("10.0.0.9", KEY)[1], {"mine": False})
        self.assertFalse(any("سلمى" in s or "رتبت" in s for s in self.said))   # never a name or a reason in a log

    def test_never_a_change(self):
        B.set_name("سلمى")
        for x in ({"op": "farida_board_add", "k": "star", "why": "x"}, {"op": "farida_board_clear"}, {"op": "farida_board"}): self.assertEqual(A._board_post("/board/op", "10.0.0.9", KEY, x)[0], 403)
        self.assertEqual(B.get()["star"], 1)

    def test_a_board_code_never_lets_a_kid_app_in(self):
        c = B.pair_code(); r = A._board_post("/board/pair", "10.0.0.9", "ab" * 20, {"code": c, "key": "ab" * 20, "kid": 1})
        self.assertEqual(r[0], 403); self.assertIn("أماكني", r[1]["error"]); self.assertFalse(B.key_ok("ab" * 20))
        self.assertEqual(A._board_post("/board/pair", "10.0.0.9", "ab" * 20, {"code": c, "key": "ab" * 20})[0], 200)   # (Heba's app, as before)

if __name__ == "__main__": unittest.main()


class KidRole(KidApp):
    """Dec 30 (he asked for Layan's app to be the tablet's Farida, minus the weather, the news and the cameras): her key = role «kid»"""
    def test_role_and_gate(self):
        import farida_kidapp as K
        self.assertEqual(A._farida_role(KEY, "10.0.0.9"), "kid")
        for p in ("/farida/conf.json", "/farida/hear", "/farida/talk", "/farida/moves.json", "/farida/board.json", "/farida/think", "/farida/people"): self.assertIsNone(A._farida_gate(p, "10.0.0.9", KEY), p)
        for p in ("/farida/cams.json", "/farida/news.json", "/farida/cmd", "/farida/devices", "/farida/event.mp4", "/farida/carplace.json", "/farida/out", "/farida/still", "/farida/tickets.json"):
            self.assertEqual(A._farida_gate(p, "10.0.0.9", KEY)[0], 403, p)
        self.assertEqual(A._farida_role("ab" * 20, "10.0.0.9") == "kid", False)   # (another key: never hers)
        self.assertEqual(K.home()["role"], "kid"); self.assertEqual(K.home()["cams"], []); self.assertIsNone(K.home()["wx"]); self.assertIsNone(K.home()["weather"]); w = {"now": {"t": 19, "kind": "partly", "hum": 60}, "days": [], "hours": []}; self.assertEqual(K.home(wx=w)["wx"], {"t": 19, "kind": "partly"}); self.assertEqual(K.home(wx=w)["weather"], w)   # (Jan 2: the sky and the degrees beside the date, no place)

    def test_conf_and_mind_are_hers_alone(self):
        import farida_kidapp as K
        c = K.conf({"key": "k" * 20, "voice": "Kore", "meet": {"x": 1}, "places": {"home": "1,2"}, "enroll": 5})
        self.assertEqual(set(c), {"key", "voice", "role"}); self.assertEqual(c["role"], "kid")
        view = {"people": {"p1": {"facts": ["بتحب الرسم"]}, "p0": {"facts": ["سرّه"]}}, "kids": {"p1": {"a": 1}}, "house": ["الراوتر"], "bd": {"p0": "1-1"}, "self": ["أنا فريدة"]}
        n = {"p1": {"name": "سلمى", "role": "kid"}, "p0": {"name": "طارق", "role": "owner"}}; w = {"kids": {"p1": [1, 1]}, "nicks": {"p1": "سوسو", "p0": "تيتو"}}   # (Dec 31: whose copy it is, for her page: her own name and pet name, nobody else's)
        self.assertEqual(K.me({"name": "س"}, n, w, "p1"), {"n": "سلمى", "nick": "سوسو", "g": 1}); self.assertEqual(K.me({"name": "هنا", "g": 1}, n, w, ""), {"n": "هنا", "nick": "", "g": 1})
        self.assertEqual(K.conf({}, None, None, K.me({}, n, w, "p1"))["me"]["n"], "سلمى"); self.assertNotIn("me", K.conf({}, None, None, K.me({}, {}, {}, ""))); self.assertEqual(K.mind(dict(w, people={}), n, "p1")["nicks"], {"p1": "سوسو"})
        m = K.mind(view, {"p1": {"name": "سلمى", "role": "kid"}, "p0": {"name": "طارق", "role": "owner"}}, "p1")
        self.assertEqual(list(m["people"]), ["p1"]); self.assertEqual(m["house"], []); self.assertEqual(m["bd"], {}); self.assertEqual(list(m["names"]), ["p1"])
        self.assertEqual(K.mind(view, {}, "")["people"], {})
        n = {"p1": {"name": "سلمى"}, "p2": {"name": "كريم حسن"}}; v = {"self": ["بحب الضحك", "سلمى بتضحكني", "بحب أرغي مع كريم"], "lessons": ["أرد بسرعة", {"t": "ماقولش لكريم كده"}]}
        m = K.mind(v, n, "p1"); self.assertEqual((m["self"], m["lessons"]), (["بحب الضحك", "سلمى بتضحكني"], ["أرد بسرعة"]))   # (nobody else's name reaches her phone)

    def test_her_build_and_update_reach_the_diag_on_a_change(self):
        import farida_kidapp as K
        K.S.pop("st", None); K.S.pop("told", None)
        K.diag_in({"v": 167, "ui": 10, "upd": "waits: the screen is off"}); self.assertEqual(K.S.pop("told"), "build 167, page 10, update: waits: the screen is off")
        K.diag_in({"dev": {"v": 167, "ui": 10, "upd": "waits: the screen is off"}}); self.assertNotIn("told", K.S)   # (once per change)
        K.diag_in({"dev": {"v": 176, "ui": 50, "src": "1.asks"}}); self.assertEqual(K.S.pop("told"), "build 176, page 50, update: -, installs: Android asks")
        K.diag_in({"dev": {"v": 176, "ui": 50, "src": "x<b>"}}); self.assertEqual(K.S.pop("told"), "build 176, page 50, update: -")
        K.diag_in({"dev": {"v": 167, "ui": 10, "sdk": 35, "upd": "waits: the screen is off"}, "errors": ["update: the installer said 3 INSTALL_FAILED_ABORTED: User rejected permissions"]})
        self.assertIn("android sdk 35 · update: the installer said 3 INSTALL_FAILED_ABORTED", K.S.pop("told"))

    def test_a_noisy_place_is_not_heard_for_ever(self):
        import farida_kidapp as K
        K.S.pop("hear", None); self.addCleanup(lambda: K.S.pop("hear", None))
        self.assertEqual([K.noisy(100.0 + i) for i in range(41)], [False] * 40 + [True]); self.assertFalse(K.noisy(161.0))

    def test_talk_hear_board(self):
        import farida_kidapp as K
        t = K.talk({"lines": [{"r": "he", "t": "ازيك"}, {"r": "she", "t": "تمام"}, {"r": "x", "t": "?"}], "who": ["p0"], "place": "office"})
        self.assertEqual(t["lines"], [{"r": "he", "t": "ازيك"}, {"r": "she", "t": "تمام"}]); self.assertNotIn("who", t)
        h = K.hear({"pcm": "x", "keep": 1, "who": ["p0"]}); self.assertNotIn("keep", h); self.assertNotIn("who", h); self.assertTrue(h["_car"])
        same = lambda a, b: a.replace("ى", "ي") == b.replace("ى", "ي")
        self.assertTrue(K.board({"name": "سلمي", "star": 2}, "سلمى", same)["mine"]); o = K.board({"name": "ليلى", "star": 3, "x": 1, "items": [{"k": "star", "why": "سر"}]}, "سلمى", same)   # another child's: an empty board, never its reasons
        self.assertEqual((o["mine"], o["star"], o["x"], o["items"]), (False, 0, 0, []))
        self.assertTrue(K.board({"name": "", "star": 1, "items": [1]}, "سلمى", same)["mine"])   # nobody's yet: the tablet's board, as it shows it
        self.assertIsNone(K.gate("/farida/board/0123456789abcdef.ogg")); self.assertEqual(K.gate("/farida/board/x.ogg")[0], 403)   # (a star's reason in her voice)
        self.assertEqual(K.mind_in({"add": {"pid": "house", "fact": "بتحب القطط"}}), {"add": "بتحب القطط"}); self.assertIsNone(K.mind_in({}))


class Switches(KidApp):
    """Dec 30 (he asked: one Farida on every person's phone, what each has switched from «أماكني»)"""
    def g(self, p, **k):
        import farida_kidapp as K
        return K.gate(p, f=P.switches(self.k), **k)
    def test_each_switch_opens_and_shuts_its_own_paths(self):
        for sw, p in (("mic", "/farida/hear"), ("face", "/farida/people"), ("cams", "/farida/cams.json"), ("cams", "/farida/still/x.jpg"), ("news", "/farida/news.json"), ("news", "/farida/news/0123456789abcdef.ogg"), ("news", "/farida/news/0123456789abcdef.more"),
                      ("cams", "/farida/speaker"), ("cams", "/farida/events"), ("cams", "/farida/event.jpg"), ("cams", "/farida/event.mp4"), ("meet", "/farida/meet"), ("meet", "/farida/meet/0123456789ab"), ("board", "/farida/board.json")):
            A.farida_places_op({"sw": {"id": self.k, "k": sw, "v": 0}}); self.assertEqual(self.g(p, post=p.endswith("hear"))[1].get("off"), sw, p)
            A.farida_places_op({"sw": {"id": self.k, "k": sw, "v": 1}}); self.assertIsNone(self.g(p, post=p.endswith("hear")), p)
        for p in ("/farida/cams.json", "/farida/still/x.jpg", "/farida/stills.json", "/farida/speaker", "/farida/events", "/farida/event.jpg", "/farida/event.mp4"): self.assertEqual(self.g(p, lan=False)[0], 403)   # (a camera's link can carry a password)
        self.assertEqual(A._farida_gate("/farida/cams.json", "10.0.0.9", KEY), None)
        for p in ("/farida/tickets.json", "/farida/out", "/farida/cmd", "/farida/devices"): self.assertEqual(self.g(p)[0], 403, p)
        self.assertIsNone(self.g("/farida/news", post=True)); self.assertEqual(self.g("/farida/news", post=True, lan=False)[0], 403)   # (Dec 31: only to put the bulletin on the TV, at home; the thumbs: over the door, below)
    def test_the_board_is_changed_only_by_the_phone_he_gave_it_to(self):
        self.assertEqual(self.g("/farida/board", post=True)[0], 403); A.farida_places_op({"sw": {"id": self.k, "k": "board", "v": 2}}); self.assertIsNone(self.g("/farida/board", post=True)); self.assertIsNone(self.g("/farida/board.json"))
    def test_what_the_cameras_caught_comes_up_on_her_phone_only_with_the_cameras_switch(self):
        """Dec 31, he: «لو فتحت الكاميرات معناها برضو ان لو ظهر ايفنت يظهر عندهم. فاوبشن الكاميرات كله باكج واحدة»"""
        import json, socket, threading, time, urllib.error, urllib.request
        s = socket.socket(); s.bind(("127.0.0.1", 0)); port = s.getsockname()[1]; s.close()
        it = {"id": "a" * 12, "t": time.time(), "at": time.time(), "cam": "باب", "label": "باب", "img": b"jpg", "name": "x.mp4", "from": 0, "till": 5}
        import collections
        for o, n, v in ((A, "FACE_PORT", port), (A, "CLIPS", self.d.name), (A, "_farida_live", lambda: {"id": "b" * 12, "at": 1, "last": 2}), (A, "_farida_acts_out", lambda: [{"id": 9}]), (A, "_via_of", lambda ip: "lan")): p = mock.patch.object(o, n, v); p.start(); self.addCleanup(p.stop)
        p = mock.patch.dict(A._fev, {"q": collections.deque([it]), "asked": 0.0, "via": ""}); p.start(); self.addCleanup(p.stop); threading.Thread(target=A.serve_clips, daemon=True).start()
        def ask(path):
            for _ in range(40):
                try:
                    with urllib.request.urlopen(urllib.request.Request("http://127.0.0.1:%d/farida/%s" % (port, path), headers={"X-Farida-Key": KEY}), timeout=10) as a: return a.status, a.read()
                except urllib.error.HTTPError as e: return e.code, e.read()
                except OSError: time.sleep(.1)
        A.farida_places_op({"sw": {"id": self.k, "k": "cams", "v": 0}})
        for x in ("events?since=0", "event/%s.jpg" % it["id"], "event/%s.mp4" % it["id"]): self.assertEqual(ask(x)[0], 403, x)
        A.farida_places_op({"sw": {"id": self.k, "k": "cams", "v": 1}}); c, b = ask("events?since=0"); o = json.loads(b)
        self.assertEqual((c, [x["id"] for x in o["items"]], o["live"]["id"], "act" in o), (200, [it["id"]], "b" * 12, False)); self.assertEqual(A._fev["asked"], 0.0)
        self.assertEqual(ask("event/%s.jpg" % it["id"]), (200, b"jpg"))
    def test_the_boards_three_values_over_the_door_itself(self):
        """Dec 31, his complaint of the switch in «أماكني»: 0 = no board, 1 = the tablet's board to look at, 2 = the same and its control, over «farida/star» (the path the installed apps carry)"""
        import json, socket, threading, time, urllib.error, urllib.request, farida_say
        s = socket.socket(); s.bind(("127.0.0.1", 0)); port = s.getsockname()[1]; s.close()
        for o, n, v in ((A, "FACE_PORT", port), (A, "CLIPS", self.d.name)): p = mock.patch.object(o, n, v); p.start(); self.addCleanup(p.stop)
        p = mock.patch.object(farida_say, "kick"); p.start(); self.addCleanup(p.stop); threading.Thread(target=A.serve_clips, daemon=True).start()
        def ask(path, o=None, key=KEY):
            r = urllib.request.Request("http://127.0.0.1:%d/farida/%s" % (port, path), data=None if o is None else json.dumps(o).encode(), headers={"X-Farida-Key": key, "Content-Type": "application/json"})
            for i in range(50):
                try:
                    with urllib.request.urlopen(r, timeout=10) as a: return a.status, json.loads(a.read())
                except urllib.error.HTTPError as e:
                    with e: return e.code, json.loads(e.read() or b"{}")
                except urllib.error.URLError: time.sleep(.05)
        turn = lambda v: A.farida_places_op({"sw": {"id": self.k, "k": "board", "v": v}}); add = {"op": "farida_board_add", "k": "star", "why": "ساعدت أختها"}
        B.set_name("ليلى")   # the board is one for the house: who he opened it for sees it as the tablet does, whoever's name is on it
        turn(0); self.assertEqual((ask("board.json")[0], ask("star", add)[0]), (403, 403))
        turn(1); c, v = ask("board.json"); self.assertEqual((c, len(v["items"]), v["items"][1]["why"]), (200, 2, "زعقت")); self.assertEqual(ask("star", add)[0], 403); self.assertEqual(B.get()["star"], 1)
        turn(2); c, v = ask("star", add); self.assertEqual((c, v["farida_board"]["star"]), (200, 2)); i = v["farida_board"]["items"][-1]["id"]
        c, v = ask("star", {"op": "farida_board_edit", "iid": i, "why": "رتبت"}); self.assertEqual((c, v["farida_board"]["items"][-1]["why"]), (200, "رتبت")); self.assertEqual(ask("board.json")[1]["items"][-1]["why"], "رتبت")
        c, v = ask("star", {"op": "farida_board_del", "iid": i}); self.assertEqual((c, v["farida_board"]["star"]), (200, 1)); self.assertEqual(ask("star", {"op": "farida_board_add", "k": "star", "why": ""})[0], 400)
        ask("star", {"game": "read", "pid": '"farida_board'}); self.assertEqual(B.get()["star"], 1)   # (the words inside a value are no order)
        self.assertNotEqual(ask("star", add, key="cd" * 20)[0], 200); self.assertEqual(B.get()["star"], 1)   # (somebody else's key: nothing)
        import farida_news; got = []; farida_news.setup(ontv=lambda o, his=True: got.append((o.get("tv"), his)) or {"ok": True, "why": ""}); self.addCleanup(farida_news.setup, ontv=None)
        news = lambda v: A.farida_places_op({"sw": {"id": self.k, "k": "news", "v": v}})   # Dec 31 (he said «من اي فريده»): the bulletin on the TV from a person's phone
        news(0); self.assertEqual(ask("news", {"tv": 1})[0], 403); news(1); self.assertEqual(ask("news", {"tv": 1, "_kid": False}), (200, {"ok": True, "why": ""})); self.assertEqual(ask("news", {"tv": 0})[0], 200)
        self.assertEqual(got, [(1, False), (0, False)], "without what is his alone"); self.assertEqual((ask("news", {"id": "a" * 16, "v": 1})[0], ask("news", {"id": "a" * 16, "share": True})[0]), (403, 403), "the thumbs and the links are his")
        turn(0); self.assertEqual((ask("board.json")[0], ask("star", add)[0]), (403, 403)); self.assertFalse(any("رتبت" in x or "ساعدت" in x for x in self.said))
    def test_the_meetings_are_the_houses_on_every_copy(self):
        """Dec 31, he said: his switch «الاجتماعات» on a person's phone = the same meetings for all; shut = not a word of them"""
        import farida_kidapp as K
        c = {"meeting": {"id": "a" * 12, "state": "done"}, "meet_del": []}
        self.assertEqual(K.conf({}, {"meet": 1}, c)["meeting"]["id"], "a" * 12); self.assertNotIn("meeting", K.conf({}, {"meet": 0}, c)); self.assertNotIn("meeting", K.conf({}, None, c))
        for path in ("/farida/meet", "/farida/meet/" + "a" * 12): self.assertIsNone(K.gate(path, f={"meet": 1})); self.assertEqual(K.gate(path, f={"meet": 0})[0], 403)
    def test_her_bulletin_has_nothing_of_his(self):
        import farida_news as N, time
        r = [{"k": "hello", "h": "h", "say": "صباح الخير يا طارق", "id": "hello"}, {"k": "house", "h": "h", "say": "البيت كان هادي بالليل.", "id": "house", "priv": True}, {"k": "eg", "h": "h", "say": "خبر مهم من مصر النهارده.", "id": "0" * 16}]
        with mock.patch.object(N, "_load", return_value={"day": time.strftime("%F"), "done": 1}), mock.patch.object(N, "rows", return_value=r), mock.patch.object(N, "_has", return_value=True), mock.patch.object(N, "_votes", return_value=[{"id": "0" * 16, "v": 1}]):
            self.assertEqual([(x["k"], x.get("v")) for x in N.view(house=False, cams=False, his=False)["items"]], [("eg", 0)]); self.assertEqual(len(N.view()["items"]), 3); self.assertEqual(N.view()["items"][2]["v"], 1)
    def test_the_location_switch_is_the_old_one(self):
        A.farida_places_op({"sw": {"id": self.k, "k": "loc", "v": 0}}); self.assertFalse(P.on(self.k)); self.assertEqual(P.switches(self.k)["loc"], 0)
    def test_bad_switches(self):
        for o in ({"id": "k9", "k": "mic", "v": 1}, {"id": self.k, "k": "nope", "v": 1}, {"id": self.k, "k": "mic", "v": 2}, {"id": self.k, "k": "board", "v": 3}, {"id": self.k, "k": "mic", "v": "1"}):
            with self.assertRaises(ValueError): P.switch(o)
    def test_todays_phone_keeps_what_it_has(self):
        self.assertEqual(P.switches(self.k)["board"], 1); P.as_today(self.k, "koky"); self.assertEqual(P.switches(self.k)["board"], 0); P.as_today(self.k, "layan"); self.assertEqual(P.switches(self.k)["board"], 0)   # (once)
    def test_the_one_farida_is_linked_with_nothing_he_did_not_open(self):
        A.farida_places_op({"more": {"set": {"name": "هنا", "g": 1}}}); k = P.WHO[-1]; code = P.more_op({"code": k})[1]; key = "ef" * 32
        self.assertEqual(A._board_post("/board/pair", "10.0.0.9", "", {"code": code, "key": key, "kid": 1}, "", "phone")[0], 200)
        self.assertEqual(P.more_who(key), k); self.assertTrue(P.settled(k)); self.assertEqual({x for x, v in P.switches(k).items() if v and not x.startswith("app:")}, {"mic", "spk", "face", "loc", "draw", "riddle", "joke", "story", "q20", "games", "song", "photo", "apps", "pray", "sfx", "dress", "quip", "count", "wx"}); self.assertFalse(B.key_ok(key))
        code = P.more_op({"code": self.k})[1]; P.switch({"id": self.k, "k": "mic", "v": 0})   # (a phone of before moved to it: his switches stay, the old key is out)
        A._board_post("/board/pair", "10.0.0.9", "", {"code": code, "key": "ab" * 32, "kid": 1}, "", "phone"); self.assertEqual(P.switches(self.k)["mic"], 0); self.assertEqual(P.more_who(KEY), ""); self.assertEqual(P.more_who("ab" * 32), self.k)
        self.assertIn("farida-phone.apk", A.DIST_APPS.values())
    def test_who_the_phone_is(self):
        import farida_kidapp as K
        names = {"p0": {"name": "طارق", "role": "owner"}, "p1": {"name": "سلمى"}, "p2": {"name": "هدى", "role": "family"}}; same = lambda a, b: a == b
        with mock.patch.object(A, "_mind_people_names", return_value=names):
            A.farida_places_op({"tie": {"id": self.k, "pid": "p2"}})
            with self.assertRaises(ValueError): A.farida_places_op({"tie": {"id": self.k, "pid": "p0"}})   # (never him)
        self.assertEqual(K.pid(self.k, P._more[self.k], names, {"p2": [False, None]}, same), "p2")   # (a grown one too: his own choice)
        self.assertEqual(K.pid(self.k, dict(P._more[self.k], pid="gone"), names, {}, same), "")
        self.assertEqual(P.more()[-1]["pid"], "p2")
    def test_the_boards_phone_becomes_hers(self):
        old = "cd" * 20; B.pair(B.pair_code(), old); A.farida_places_op({"more": {"set": {"name": "هدى", "g": 1}}}); k = P.WHO[-1]
        A.farida_places_op({"adopt": k}); self.assertEqual(P.more_who(old), k); self.assertTrue(B.key_ok(old)); f = P.switches(k); self.assertEqual((f["board"], f["mic"], f["face"], f["spk"]), (2, 0, 0, 0))
    def test_two_phones_never_share_a_state(self):
        import farida_kidapp as K
        K.R.clear(); K.diag_in({"v": 167}, row="k1"); K.diag_in({"v": 168}, row="k2"); self.assertEqual((K.of("k1")["v"], K.of("k2")["v"]), (167, 168))
        for i in range(41): K.noisy(100.0 + i, "k1")
        self.assertFalse(K.noisy(141.0, "k2")); K.R.clear()
    def test_the_countdowns_sentences_follow_their_own_switch(self):
        """Jan 2, 2027: they come by the stars' path (the apps let that one through), and the board's switch has nothing to do with them"""
        import farida_kidapp as K, farida_say as Y
        k = next(iter(Y.count_keys())); p, star = f"/farida/board/{k}.ogg", f"/farida/board/{'0' * 16}.ogg"; f = dict(P.SW_DEF, board=0, count=1)
        self.assertIsNone(K.gate(p, f=f)); self.assertEqual(K.gate(star, f=f)[0], 403); f.update(board=1, count=0); self.assertEqual(K.gate(p, f=f)[1]["off"], "count"); self.assertIsNone(K.gate(star, f=f))
        self.assertIsNone(K.tab_gate(p, {"board": 0, "count": 1})); self.assertEqual(K.tab_gate(p, {"board": 1, "count": 0})[0], 403); self.assertEqual(K.conf({"count": {"end": k}}, P.switches(self.k))["count"], {"end": k})
    def test_each_app_is_a_switch(self):
        """Dec 31 («اقدر اتحكم انهي برنامج يظهر وانهي برنامج ما يظهرش»)"""
        import farida_apps; sw = lambda x, v: A.farida_places_op({"sw": {"id": self.k, "k": x, "v": v}}); f = lambda: P.switches(self.k); ids = farida_apps.IDS
        self.assertTrue(all(f()["app:" + i] == 1 for i in ids)); sw("app:prime", 0); self.assertEqual((f()["app:prime"], f()["app:plex"], f()["apps"]), (0, 1, 1))
        sw("apps", 0); self.assertFalse(any(f()["app:" + i] for i in ids)); sw("app:plex", 1); self.assertEqual((f()["app:plex"], f()["app:vlc"], f()["apps"]), (1, 0, 1)); sw("app:plex", 0); self.assertEqual(f()["apps"], 0)
        sw("apps", 1); self.assertTrue(all(f()["app:" + i] == 1 for i in ids))
        for bad in ("app:", "app:xx", "app:plex2"):
            with self.assertRaises(ValueError): P.switch({"id": self.k, "k": bad, "v": 1})
        with self.assertRaises(ValueError): P.switch({"id": self.k, "k": "app:plex", "v": 2})
        self.assertEqual([a["id"] for a in A.farida_places_op({}).get("farida_apps", []) or farida_apps.names()], ids)
    def test_her_page_hears_her_switches(self):
        import farida_kidapp as K
        f = K.conf({"key": "x" * 20}, P.switches(self.k))["f"]; self.assertEqual(f["mic"], 1); self.assertEqual([f[x] for x in ("meet", "cams", "news", "cal")], [0] * 4); self.assertEqual(K.SOON, ())   # (Dec 31: none of them is «قريب» any more)
        for x in ("draw", "riddle", "joke", "story", "q20", "games", "song", "photo", "apps", "pray", "sfx", "dress", "quip", "count", "wx"):   # (he asked Dec 30, 23:20: open like before, each closed by itself)
            self.assertEqual(f[x], 1); A.farida_places_op({"sw": {"id": self.k, "k": x, "v": 0}}); self.assertEqual(K.conf({}, P.switches(self.k))["f"][x], 0)
