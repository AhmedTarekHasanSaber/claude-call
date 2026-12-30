# The tablet's Farida on a young one's own phone (farida_kidphone.py, Dec 30): what is listed and nothing else, and hers alone
import os, sys, json, unittest
from unittest import mock
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import farida_kidphone as K, farida_board as B, agent

NAMES = {"o1": {"name": "كريم", "role": "owner"}, "a1": {"name": "سلمى", "role": "family"}, "b2": {"name": "هدى", "role": "family"}}
VIEW = {"people": {"a1": {"facts": ["بتحب الرسم"]}, "b2": {"facts": ["سر هدى"]}, "o1": {"facts": ["سر كريم"]}}, "nicks": {"a1": "سوسو", "b2": "دودو"}, "bd": {"a1": "2014-05-01", "b2": "2020-01-01"},
        "kids": {"a1": [1, 1, 3], "b2": [1, 1, 2]}, "house": ["سر البيت"], "self": ["سر عنها"], "lessons": ["سر الدرس"], "gone": [{"pid": "b2", "t": "سر قديم"}, {"pid": "a1", "t": "حاجة"}], "at": 5}
CONF = {"key": "K", "voice": "Kore", "v": 3, "models": {"a": 1}, "hear": {"v": 2}, "call": "يا باشا", "tune": {"x": 1}, "acts": [1], "places": {"home": 1}, "apps": 4, "meeting": 1, "talk": {"models": ["m"]}}
KEY = "ab" * 32

class Kid(unittest.TestCase):
    def ask(self, p, qs=None, obj=None, key=KEY, board=None):
        pl = agent.farida_places
        with mock.patch.object(pl, "_more", {"k1": {"name": "سلمى", "g": 1, "h": pl._hash(KEY)}, "k2": {"name": "هدى", "g": 1}}), mock.patch.object(agent, "_mind_people_names", lambda: NAMES), \
             mock.patch.object(agent, "_farida_mind_view", lambda: VIEW), mock.patch.object(agent, "_farida_conf_out", lambda: dict(CONF)), mock.patch.object(agent, "diag", self.said.append), \
             mock.patch.object(agent.farida_board, "get", lambda: board or {"name": "سلمى", "items": [{"k": "star"}]}), mock.patch.object(agent, "farida_talk_in", lambda o: self.got.append(o) or (200, {"ok": True})), \
             mock.patch.object(agent, "farida_mind_in", lambda o: self.got.append(o) or (200, {"ok": True})), mock.patch.object(agent, "farida_hear_in", lambda o: self.got.append(o) or (200, {"v": 2})):
            return agent._farida_kidphone(p, "192.0.2.7", key, qs or {}, obj)
    def setUp(self): self.said, self.got = [], []; K.S.clear()
    def test_only_what_is_listed(self):
        self.assertIsNone(self.ask("/farida/conf.json", key="cd" * 32))   # (the tablet's, the car's, anybody's: as before)
        for p in ("/farida/cams.json", "/farida/people", "/farida/events", "/farida/out", "/farida/hb", "/farida/news.json", "/farida/news/0123456789abcdef", "/farida/stills.json", "/farida/still/a.jpg", "/farida/carplace.json",
                  "/farida/carpin.jpg", "/farida/tickets.json", "/farida/app.apk", "/farida/apps.json", "/farida/meet/x", "/farida/speaker", "/farida/hear"): self.assertEqual(self.ask(p)[0], 403, p)
        for p in ("/farida/cmd", "/farida/devices", "/farida/people", "/farida/think", "/farida/carmsg", "/farida/news", "/farida/pic", "/farida/voice", "/farida/report", "/farida/conf.json"): self.assertEqual(self.ask(p, obj={"text": "x"})[0], 403, p)
        self.assertEqual(self.got, [])
    def test_hers_alone(self):
        c = self.ask("/farida/conf.json")[1]; self.assertEqual((c["role"], c["call"], c["me"]), ("kid", "سلمى", {"id": "a1", "name": "سلمى", "g": 1})); self.assertEqual((c["key"], c["hear"]), ("K", {"v": 2}))
        m = self.ask("/farida/mind.json")[1]; self.assertEqual(m["people"], {"a1": {"facts": ["بتحب الرسم"]}}); self.assertEqual([g["pid"] for g in m["gone"]], ["a1"])
        for x in ("باشا", "places", "\"acts\"", "tune", "سر", "هدى", "دودو", "كريم", "2020"): self.assertNotIn(x, json.dumps([c, m], ensure_ascii=False))
        h = self.ask("/farida/home.json", {"v": "164"})[1]; self.assertEqual((h["role"], h["weather"], h["net"], h["cams"]), ("kid", None, None, []))
    def test_her_board_to_look_at(self):
        b = self.ask("/farida/board.json")[1]; self.assertEqual((b["mine"], len(b["items"])), (True, 1)); self.assertTrue(self.ask("/farida/board.json", {"sig": b["sig"]})[1]["same"])
        o = self.ask("/farida/board.json", board={"name": "هدى", "items": [{"k": "star"}]})[1]; self.assertEqual((o["mine"], o["items"]), (False, [])); self.assertNotIn("هدى", str(o))
    def test_her_board_by_the_name_he_calls_her(self):
        n = {"name": "سوسو", "items": [{"k": "star"}]}; self.assertTrue(self.ask("/farida/board.json", board=n)[1]["mine"])
        with mock.patch.object(agent.farida_say, "sound", lambda k: b"ogg"):
            self.assertEqual(self.ask("/farida/board/0123456789abcdef.ogg", board=n), (200, b"ogg", "audio/ogg"))
            self.assertEqual(self.ask("/farida/board/0123456789abcdef.ogg", board={"name": "هدى", "items": []})[0], 404)   # (another one's stars are never told)
    def test_a_noisy_place_is_not_in_the_way(self):
        r = [self.ask("/farida/hear", obj={"ulaw": "x"})[1].get("stale") for _ in range(K.HEAR_MIN + 5)]; self.assertEqual((r.count(None), r[-1], len(self.got)), (K.HEAR_MIN, True, K.HEAR_MIN))
    def test_a_star_won_is_hers(self):
        with mock.patch.object(agent.farida_board, "earn", lambda g, n: self.got.append((g, n)) or ("added", {})), mock.patch.object(agent.farida_board, "counts", lambda: "1 star"), mock.patch.object(agent.farida_say, "kick", lambda: None):
            self.assertEqual(self.ask("/farida/star", obj={"game": "read", "pid": "b2"}), (200, {"earn": "added"}))
        self.assertEqual(self.got, [("read", ["سلمى", "سلمى", "سوسو"])]); self.assertNotIn("سلمى", " ".join(self.said))
    def test_what_she_says_is_filed_under_her(self):
        self.ask("/farida/talk", obj={"lines": [{"r": "he", "t": "أهلا", "w": "o1"}], "who": ["b2"], "place": "office", "mins": 2})
        self.assertEqual((self.got[0]["who"], self.got[0]["pal"], self.got[0]["place"]), (["a1"], 1, "home")); self.assertNotIn("w", self.got[0]["lines"][0])
        self.ask("/farida/mind", obj={"add": {"pid": "o1", "fact": "بتحب القطط"}}); self.assertEqual(self.got[1], {"add": {"pid": "a1", "fact": "بتحب القطط"}}); self.assertEqual(self.ask("/farida/mind", obj={"add": "x"})[0], 400)
        self.ask("/farida/hear", obj={"ulaw": "x", "keep": 1, "who": ["o1"], "_lan": True}); self.assertEqual(self.got[2], {"ulaw": "x", "_car": True})
        for o in ([], 5, "x"): self.assertEqual(self.ask("/farida/talk", obj=o)[0], 400)
        self.assertFalse(any(n in " ".join(self.said) for n in ("سلمى", "القطط", "أهلا")))
    def test_her_failures_reach_the_house_once(self):
        for _ in range(3): self.assertEqual(self.ask("/farida/diag", obj={"errors": ["TypeError x at talk.js"]})[0], 200)
        self.assertEqual(sum("farida kid: " in s for s in self.said), 1); self.assertNotIn("سلمى", K.counts())

if __name__ == "__main__": unittest.main()
