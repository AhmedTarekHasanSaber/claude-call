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
        self.assertEqual(K.home()["role"], "kid"); self.assertEqual(K.home()["cams"], [])

    def test_conf_and_mind_are_hers_alone(self):
        import farida_kidapp as K
        c = K.conf({"key": "k" * 20, "voice": "Kore", "meet": {"x": 1}, "places": {"home": "1,2"}, "enroll": 5})
        self.assertEqual(set(c), {"key", "voice", "role"}); self.assertEqual(c["role"], "kid")
        view = {"people": {"p1": {"facts": ["بتحب الرسم"]}, "p0": {"facts": ["سرّه"]}}, "kids": {"p1": {"a": 1}}, "house": ["الراوتر"], "bd": {"p0": "1-1"}, "self": ["أنا فريدة"]}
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
