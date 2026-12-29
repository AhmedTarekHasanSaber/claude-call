# Farida on a young one's own phone (farida_pal.py, Dec 29): hers alone, whatever the phone asks
import os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import farida_pal as P, farida_board as B

NAMES = {"o1": {"name": "كريم", "role": "owner"}, "a1": {"name": "سلمى", "role": "family"}, "b2": {"name": "هدى", "role": "family"}}
VIEW = {"people": {"a1": {"facts": ["بتحب الرسم"], "bond": ["بتضحك معايا"], "ask": []}, "b2": {"facts": ["سر هدى"], "bond": [], "ask": []}, "o1": {"facts": ["سر كريم"]}},
        "nicks": {"a1": "سوسو", "b2": "دودو"}, "bd": {"a1": "2014-05-01", "b2": "2020-01-01"}, "kids": {"a1": [1, 1, 3], "b2": [1, 1, 2]}, "house": ["سر البيت"], "gone": [{"pid": "b2", "t": "راح"}, {"pid": "a1", "t": "قديم"}]}
CONF = {"key": "K", "voice": "Kore", "talk": {"models": ["m"], "min": 60}, "call": "يا باشا", "places": {"home": 1}}

class Pal(unittest.TestCase):
    def test_hers_alone(self):
        m = P.me({"name": "سلمى", "g": 1}, CONF, NAMES, VIEW, B._same); t = str(m)
        self.assertEqual((m["facts"], m["nick"], m["girl"], m["small"], m["known"]), (["بتحب الرسم"], "سوسو", True, False, True))
        self.assertEqual(m["min"], 60); self.assertNotIn("gone", m); self.assertTrue(P.me({"name": "هدى", "g": 1}, CONF, NAMES, VIEW, B._same)["small"])   # (KG: still little)
        for x in ("هدى", "سر", "دودو", "2020", "باشا", "places"): self.assertNotIn(x, t)
    def test_somebody_she_does_not_know(self):
        m = P.me({"name": "ليلى", "g": 1}, CONF, NAMES, VIEW, B._same); self.assertEqual((m["known"], m["facts"], m["key"]), (False, [], "K"))
        self.assertEqual(P.pid_of("كريم", NAMES, B._same, VIEW["kids"]), "")   # (never the owner)
        self.assertEqual(P.pid_of("سلمى", {**NAMES, "c3": {"name": "سلمي", "role": "family"}}, B._same, VIEW["kids"]), "")   # (two of one name: nobody's)
        for r, k in (("guest", {}), ("family", {"c3": [0, 1]})): self.assertEqual(P.pid_of("ليلى", {**NAMES, "c3": {"name": "ليلى", "role": r}}, B._same, k), "")   # (a guest or a grown one of her name)
        self.assertFalse(P.talk({"lines": [{"r": "he", "t": "x"}]}, "", None)[1]["kept"]); self.assertEqual(P.note({"add": "x"}, "", None)[0], 404)
    def test_a_talk_is_filed_under_her(self):
        got = []; take = lambda o: got.append(o) or (200, {"ok": True})
        P.talk({"lines": [{"r": "he", "t": "أهلا", "w": "o1"}, {"r": "x", "t": "no"}, 5], "who": ["o1", "b2"], "place": "office", "mins": "3"}, "a1", take)
        self.assertEqual(got[0], {"lines": [{"r": "he", "t": "أهلا"}], "who": ["a1"], "place": "home", "mins": 3.0, "pal": 1}); self.assertEqual(P.talk({"lines": "x"}, "a1", take)[0], 400)
        P.note({"add": " بتحب\nالقطط ", "pid": "o1"}, "a1", take); self.assertEqual(got[1], {"add": {"pid": "a1", "fact": "بتحب القطط"}}); self.assertEqual(P.note({"set": 1}, "a1", take)[0], 400)
        for n in ("سلمى", "أهلا"): self.assertNotIn(n, P.counts())
    def test_once_and_only_hers(self):
        got = []; take = lambda o: got.append(o) or (200, {"ok": True, "changed": True}); o = {"id": "t1", "lines": [{"r": "he", "t": "أهلا"}]}
        P.talk(o, "a1", take); self.assertTrue(P.talk(o, "a1", take)[1]["dup"]); self.assertEqual(len(got), 1)
        like = lambda a, b: b in a; f = ["بتحب المدرسة", "زعلت في المدرسة"]
        self.assertEqual(P.note({"forget": "المدرسة"}, "a1", take, f, like)[1]["why"], "many"); self.assertEqual(P.note({"forget": "القطط"}, "a1", take, f, like)[1]["why"], "none"); self.assertEqual(len(got), 1)
        self.assertTrue(P.note({"forget": "زعلت في المدرسة"}, "a1", take, f, like)[1]["changed"])
    def test_the_digest_of_a_phone_talk(self):
        import agent
        from unittest import mock
        ppl = {k: {"name": v["name"], "role": v["role"], "notes": [], "who": "", "how": "", "seen_at": 0} for k, v in NAMES.items()}; seen = []
        res = {"people": [{"id": "a1", "add": ["بتحب القطط الصغيرة"]}, {"id": "b2", "add": ["بتخاف من الضلمة"]}], "house": {"add": ["البيت فيه تلفزيون جديد"]}, "self": {"add": ["بحب أغني لهم"]}, "lessons": {"add": ["ردي أسرع شوية"]}}
        with mock.patch.object(agent, "_mind_people_names", lambda: ppl), mock.patch.object(agent, "_mind_prompt", lambda t, h: seen.append((len(t), len(h)))), mock.patch.object(agent, "_gem_json", lambda *a, **k: res), \
             mock.patch.object(agent, "_mind_save", lambda *a, **k: None), mock.patch.object(agent, "diag", lambda *a: None), mock.patch.dict(agent._mind, {"talks": [], "heard": [{"at": 1, "who": [], "t": "x"}], "past": [], "off_until": 0, "n_day": 0}):
            L = [{"r": "he", "t": "أهلا يا فريدة"}]
            for o in ({"lines": L, "who": ["a1"], "pal": 1}, {"lines": L, "who": ["b2"]}): agent.farida_talk_in(o)
            s = agent._mind_store(); n = lambda: [len((s["people"].get(k) or {}).get("facts") or []) for k in ("a1", "b2")] + [len(s["house"]), len(s["self"]), len(s["lessons"])]
            agent.mind_digest(True); self.assertEqual((seen[-1], len(agent._mind["talks"])), ((1, 1), 1)); a = n()
            s["people"].clear(); s["house"].clear(); s["self"].clear(); s["lessons"].clear(); agent.mind_digest(True)
            self.assertEqual((seen[-1], n(), agent._mind["talks"]), ((1, 0), [1, 0, 0, 0, 0], [])); self.assertGreater(sum(a), 1)
            got = []
            with mock.patch.object(agent.farida_review, "hour", lambda l, *a, **k: got.extend(l) or ""): agent.farida_review_now()
            self.assertEqual([bool(x.get("pal")) for x in got], [False])

if __name__ == "__main__": unittest.main()
