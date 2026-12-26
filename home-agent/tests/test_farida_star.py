"""Build 100 (Dec 24): the stars board's doors at home (her sentence of a star as sound, a star won in a game), who is in which school year, and that how many
stars a child has never enters nor leaves her memory. All names here are made up.
python3.11 -m unittest home-agent/tests/test_farida_star.py"""
import json, os, sys, tempfile, time, unittest, urllib.error, urllib.request
from unittest import mock
sys.path.insert(0, os.path.dirname(__file__)); sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import test_farida2 as T2  # noqa: E402  (its NAS: a real server on this machine, everything it writes in a temp folder)
import agent, farida_board as B, farida_say as SAY  # noqa: E402

PPL = {"people": [{"id": "own111", "name": "كريم تجربة", "role": "owner", "emb": [], "notes": []}, {"id": "kidaaa", "name": "نونة تجربة", "role": "family", "emb": [], "notes": [], "who": "بنتي"},
                  {"id": "kidbbb", "name": "سوسة تجربة", "role": "family", "emb": [], "notes": [], "who": "بنتي"}]}


class Star(unittest.TestCase):
    setUpClass, tearDown, req = classmethod(T2.Farida2.setUpClass.__func__), T2.Farida2.tearDown, T2.Farida2.req

    def setUp(self):
        T2.Farida2.setUp(self); d = tempfile.mkdtemp()
        for o, k, v in ((B, "PATH", os.path.join(d, "b.json")), (SAY, "DIR", os.path.join(d, "say"))): self.addCleanup(setattr, o, k, getattr(o, k)); setattr(o, k, v)
        B._mem["s"] = None; SAY._st.update(have=None, tries={}); SAY._st["wake"].clear(); self.addCleanup(B._mem.update, s=None); self.addCleanup(SAY._st.update, have=None)
        with open(agent.FARIDA_PEOPLE, "w", encoding="utf-8") as f: json.dump(PPL["people"], f)
        agent._FARIDA_MEM.update(list=None)

    def raw(self, path, key=T2.KEY):
        r = urllib.request.Request(f"http://127.0.0.1:{self.port}{path}", headers={"X-Farida-Key": key})
        try:
            with urllib.request.urlopen(r, timeout=10) as x: return x.status, x.headers.get("Content-Type"), x.read()
        except urllib.error.HTTPError as e:
            with e: return e.code, "", e.read()

    def test_a_star_won_in_her_game(self):
        B.set_name("نونه"); self.assertIn("kidaaa", agent._mind_people_names())
        self.assertEqual(self.req("/farida/star", {"game": "read", "pid": "kidaaa"}), (200, {"earn": "added"})); v = self.req("/farida/board.json")[1]
        self.assertEqual((v["star"], v["x"], v["items"][0]["by"]), (1, 0, "read")); self.assertIn("عشرين سؤال صح", v["items"][0]["why"]); self.assertIn("عشرين سؤال", v["items"][0]["t"]); self.assertIn("كسبتيها بنفسك", v["items"][0]["t"])
        self.assertTrue(SAY._st["wake"].is_set())   # its sentence is made now
        self.assertEqual(self.req("/farida/star", {"game": "read", "pid": "kidbbb"})[1], {"earn": "other"}); self.assertEqual(self.req("/farida/star", {"game": "read", "pid": "nobody"})[1], {"earn": "other"})
        self.assertEqual(self.req("/farida/star", {"game": "read", "pid": "kidaaa", "why": "أي كلام", "k": "x"})[1], {"earn": "added"}); self.assertEqual(self.req("/farida/board.json")[1]["star"], 1)   # (the same round asked again; nothing of the tablet's words is taken)
        self.assertEqual(self.req("/farida/star", {"game": "other", "pid": "kidaaa"})[0], 400); self.assertEqual(self.req("/farida/star", {"game": "read", "pid": "kidaaa"}, key=T2.OTHER)[0], 403)
        with mock.patch.object(agent, "_via_of", return_value="ts"): self.assertEqual(self.req("/farida/star", {"game": "read", "pid": "kidaaa"}), (403, {"error": "home Wi-Fi only"}))
        self.assertEqual(self.req("/farida/board.json")[1]["star"], 1); said = " ".join(self.diag); self.assertIn("a star won in her game: added", said); self.assertNotIn("نون", said)

    def test_her_sentence_of_a_star_as_sound(self):
        SAY.setup(conf=lambda: {"key": "k", "voice": "Kore"}); v = B.add("star", "رتبت أوضتها"); x = self.req("/farida/board.json")[1]["items"][0]; self.assertEqual((x["id"], x.get("s")), (v["items"][0]["id"], None)); self.assertIn("عشان رتبت أوضتها", x["t"])
        k = SAY.key(x["t"], "Kore"); self.assertEqual(self.raw(f"/farida/board/{k}.ogg")[0], 404); SAY._keep(k, b"OggS" + b"x" * 900)
        self.assertEqual(self.req("/farida/board.json")[1]["items"][0]["s"], k); code, kind, b = self.raw(f"/farida/board/{k}.ogg"); self.assertEqual((code, kind, len(b)), (200, "audio/ogg", 904))
        self.assertEqual(self.raw(f"/farida/board/{k}.ogg", key=T2.OTHER)[0], 403); self.assertEqual(self.raw("/farida/board/..%2f..%2fb.json")[0], 404); self.assertEqual(self.raw(f"/farida/board/{k[:15]}.ogg")[0], 404)

    def test_how_many_stars_is_never_remembered(self):
        for t in ("عندها خمس نجوم", "معاها ٣ نجوم وإكس", "كسبت نجمة النهارده", "بابا إداها إكسين", "خدت إكس عشان زعقت", "النجوم اللي معاها 5", "مفيش أي إكسات"): self.assertTrue(agent._mind_stale(t), t)
        for t in ("بتحب النجوم", "بتحب ترسم نجوم في السما", "نفسها تروح الملاهي", "عندها خمس سنين", "بتلعب إكس أو", "عندها قطتين", "كسبت في لعبة الاستغماية"): self.assertFalse(agent._mind_stale(t), t)
        r = {"people": [{"id": "kidaaa", "add": ["بتحب النجوم", "عندها خمس نجوم"], "bond": ["كسبت نجمة"], "ask": ["عندها كام نجمة: خمسة؟", "الرحلة كانت حلوة؟"]}], "house": {"add": ["اللوحة عليها 4 نجوم", "بيتعشوا الساعة تسعة"]}, "self": {"add": []}}
        with agent._mind["lock"]: agent._mind_apply(r)
        v = agent._farida_mind_view(); p = v["people"]["kidaaa"]; self.assertEqual((p["facts"], p["bond"], p["ask"], v["house"]), (["بتحب النجوم"], [], ["الرحلة كانت حلوة؟"], ["بيتعشوا الساعة تسعة"]))
        with agent._mind["lock"]: s = agent._mind_store(); agent._mind_add(agent._mind_person(s, "kidaaa")["facts"], "معاها أربع نجوم", "talk", 40, time.time())   # what an older digest left there
        self.assertEqual(agent._farida_mind_view()["people"]["kidaaa"]["facts"], ["بتحب النجوم"])

    def test_which_school_year(self):
        self.assertEqual(agent._farida_mind_view()["kids"]["kidaaa"], [1, 1]); self.assertIn("kg2", agent.farida_cmd("kid نونة تجربة=kg2")); self.assertEqual(agent._farida_mind_view()["kids"], {"kidaaa": [1, 1, 2], "kidbbb": [1, 1]})
        self.assertNotIn("نون", agent.farida_cmd("kid")); self.assertNotIn("نون", " ".join(self.diag)); agent.farida_cmd("kid نونة تجربة=-"); self.assertEqual(agent._farida_mind_view()["kids"]["kidaaa"], [1, 1])


if __name__ == "__main__": unittest.main()
