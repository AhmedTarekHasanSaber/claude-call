"""Farida's voices lab (Dec 25): the turns she heard, in numbers only (farida_lab.py)"""
import json, os, random, stat, sys, tempfile, time, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import farida_lab as L
import farida_voice as V


class World:
    def __init__(s, seed=3):
        s.r = random.Random(seed); s.who = {}; s.t = 1_800_000_000.0; s.path = os.path.join(tempfile.mkdtemp(), "lab.json"); L.clear(); L._L["dirty"] = False
    def ball(s): return V.unit([s.r.gauss(0, 1) for _ in range(V.N)])
    def voice(s, n, shake=.85):
        c = s.who.setdefault(n, s.ball()); return V.unit([a + shake * b for a, b in zip(c, s.ball())])
    def turn(s, n, talk="t", turn="", sec=3.0, near=(), strange=False, res=None, shake=.85):
        s.t += 4; L.heard(talk, turn, s.voice(n, shake), sec, 200, res if res is not None else {"kid": .1, "n": 1, "l": [["id-" + n, .95]], "j": [["id-" + n, .97]], "o": [["id-" + n, .96]], "g": .02, "jg": .01, "z": .7}, near, strange, now=s.t)


class Lab(unittest.TestCase):
    def test_the_end_of_an_older_sentence_takes_its_first_breath_s_place(self):
        """Dec 25: the tablet sends what waits newest first: a turn's longer piece that comes after a newer turn is still that turn, once"""
        w = World(); w.turn("a", "t", "1", sec=.7); w.turn("b", "t", "2"); w.turn("b", "t", "3"); w.turn("a", "t", "1", sec=2.4)
        self.assertEqual(L.report(now=w.t)["turns"], 3); w.turn("a", "u", "1"); self.assertEqual(L.report(now=w.t)["turns"], 4, "another talk's turn of the same number is another turn")

    def test_what_a_turn_leaves(self):
        w = World(); w.turn("a", "t", "1", sec=1.0); w.turn("a", "t", "1", sec=2.5, near=["id-a"]); w.turn("b", "t", "2", near=["id-a", "id-b"]); w.turn("b", "u", "1", res={})
        r = L.report(now=w.t); self.assertEqual((r["turns"], r["talks"], r["near"], r["eyes"]), (3, 2, {"0": 1, "1": 1, "2": 1}, 0), "a longer piece of the same turn takes the shorter one's place")
        self.assertEqual((r["alone"], r["got"]), ({"none": 1, "sure": 2}, {"-": 3}), "a turn the house said nothing of is nobody's")
        self.assertTrue(L.eyes("t", "2", "id-b", "wait", 1, True)); self.assertFalse(L.eyes("t", "9", "id-b", "wait")); self.assertFalse(L.eyes("t", "", "id-b", "wait"), "a turn with no number is no turn")
        r = L.report(now=w.t); self.assertEqual((r["eyes"], r["got"], [p["#"] for p in r["people"]]), (1, {"-": 2, "wait": 1}, ["#1", "#2"]))
        raw = json.dumps(r); self.assertNotIn("id-", raw); self.assertNotIn('"v"', raw, "never a turn's own numbers")

    def test_nothing_old_and_never_too_much(self):
        w = World(); w.turn("a"); w.t += L.HOURS * 3600 + 5; w.turn("b"); self.assertEqual(L.report(now=w.t)["turns"], 1, "a day and a half at the most")
        for i in range(L.KEEP + 20): w.turn("a", "t%d" % i)
        for i in range(L.NAMES + 9): L.name(w.voice("a"), .9, 210, now=w.t)
        r = L.report(now=w.t); self.assertEqual((r["turns"], r["names"]), (L.KEEP, L.NAMES))

    def test_written_once_and_read_again(self):
        w = World(); self.assertFalse(L.save(w.path), "nothing heard: nothing written"); self.assertFalse(os.path.exists(w.path))
        for n in "aabb": w.turn(n, near=["id-" + n])
        L.name(w.voice("a"), 1.1, 180, now=w.t); a = L.report(now=w.t)
        self.assertTrue(L.save(w.path)); self.assertEqual(stat.S_IMODE(os.stat(w.path).st_mode), 0o600); self.assertFalse(L.save(w.path)); self.assertFalse(os.path.exists(w.path + ".tmp"))
        L.clear(); self.assertFalse(L._L["dirty"], "emptied: nothing to write"); self.assertEqual(L.load(w.path, now=w.t), 5); b = L.report(now=w.t); self.assertEqual((b["turns"], b["names"], b["groups"], b["like"]), (a["turns"], a["names"], a["groups"], a["like"]))
        self.assertTrue(L._L["dirty"], "what was read is written again at the next stop (its file is removed after the reading)"); os.remove(w.path); self.assertTrue(L.save(w.path, now=w.t)); good = open(w.path).read()
        self.assertFalse(L.save(w.path, now=w.t + L.HOURS * 3600 + 60) or L._L["turns"] or L._L["names"], "what got too old is neither kept nor written")
        L.clear(); self.assertEqual(L.load(w.path, now=w.t + L.HOURS * 3600 + 60), 0, "what is too old isn't read"); self.assertFalse(L._L["dirty"])
        o = json.loads(good); o["turns"][0]["near"] = [7, {"x": 1}, "id-a"]; o["turns"][1]["l"] = "odd"; o["turns"][2].pop("sec"); o["names"].append({"t": w.t, "v": o["names"][0]["v"]}); o["names"].append("odd"); o["turns"].append(None)
        with open(w.path, "w") as fh: json.dump(o, fh)
        L.clear(); self.assertEqual(L.load(w.path, now=w.t), 4, "a row that lacks something is left out, the others are read"); r = L.report(now=w.t); self.assertEqual((r["turns"], r["names"], r["near"]), (3, 1, {"1": 3}))
        for bad in ("{", "[]", json.dumps({"ver": "another-model", "turns": [{}]}), json.dumps({"ver": V.VERSION, "turns": [{"v": "@@"}], "names": {"a": 1}}), json.dumps({"ver": V.VERSION, "turns": "x"})):
            with open(w.path, "w") as fh: fh.write(bad)
            L.clear(); self.assertEqual(L.load(w.path), 0); self.assertEqual(L.report()["turns"], 0)
        self.assertEqual(L.load(os.path.join(os.path.dirname(w.path), "none.json")), 0)
        w2 = World(); w2.turn("a"); real = os.open
        def full(*a, **k): raise OSError(28, "No space left on device")
        os.open = full
        try:
            with self.assertRaises(OSError): L.save(w2.path)
        finally: os.open = real
        self.assertTrue(L._L["dirty"], "a write that failed is still owed"); self.assertTrue(L.save(w2.path))

    def test_people_he_deleted(self):
        """AGREEMENTS 24.75: whoever he deletes loses his voice too. Here: every turn he stood in, or that was likely his, goes with its numbers; where he was a far guess only his id goes"""
        w = World(); w.turn("a", "t", "1", near=["id-a", "id-b"]); L.eyes("t", "1", "id-a", "wait"); w.turn("b", "t", "2", near=["id-b"])   # (b's own turn, a alone nowhere)
        w.turn("a", "t", "3"); w.turn("c", "t", "4", res={"l": [["id-a", .04]], "j": [["id-a", .2]], "o": [["id-b", .3]]}); w.turn("c", "t", "5", near=["id-b"], res={})
        self.assertEqual(L.only({"id-b"}), 4, "the turn he stood in, the turn that was surely his voice, and his id in two far guesses"); r = L.report(now=w.t)
        self.assertEqual(([p["turns"] for p in r["people"]], r["eyes"], r["turns"]), ([2], 0, 3)); self.assertEqual(L.only({"id-b"}), 0)
        self.assertEqual([(x["l"], x["j"], x["o"][0]) for x in L._L["turns"] if x["turn"] == "4"], [([None, 0], [None, 0], "id-b")]); self.assertNotIn("id-a", json.dumps([{k: v for k, v in x.items() if k != "v"} for x in L._L["turns"]]))
        self.assertTrue(L.save(w.path, now=w.t)); self.assertNotIn("id-a", open(w.path).read(), "nor in what is written at the stop")

    def test_whose_turn_it_likely_was(self):
        """the review: a turn her eyes named and the learning then refused (a voice that can't be his, another one's from beside, one of two) is nobody's in the numbers the limits rest on"""
        w = World()
        for i, got in enumerate(("wait", "more", "unfit", "other", "both", "gone")): w.turn("a", "t", str(i), near=["id-a", "id-b"]); L.eyes("t", str(i), "id-a", got)
        r = L.report(now=w.t); self.assertEqual(([(p["turns"], p["eyes"]) for p in r["people"]], r["eyes"]), ([(3, 3)], 6))

    def test_the_numbers_tell_people_apart(self):
        """two sisters who sound alike, a father and a visitor: the report says how far apart they lie, who has a print, and how telling a call of her name is"""
        w = World(7); w.who["s2"] = V.unit([.75 * a + .66 * b for a, b in zip(w.who.setdefault("s1", w.ball()), w.ball())])

        class Voices:   # (what the report asks of farida_voice.Voices)
            import threading; lock = threading.RLock()
            def known(s): return ["id-s1", "id-dad"]
            def size(s, i): return 6
            def print(s, i): return w.who[i[3:]]
        for k in range(40):
            n = ("s1", "s2", "dad", "s1", "s2", "x")[k % 6]; w.t += 700 if k % 6 == 0 else 0; w.turn(n, "t%d" % (k // 6), str(k), sec=1.0 if k % 10 == 0 else 2.4, near=[] if n == "x" else ["id-" + n] if k % 4 else ["id-s1", "id-s2"])
            if n != "x" and k % 3 == 0: L.eyes("t%d" % (k // 6), str(k), "id-" + n, "wait")
            if k % 6 == 0: L.name(w.voice("s1", 1.4), .8, 300, now=w.t - 6)   # (her call, a little before her turn, the first of a talk)
        t0 = time.time(); r = L.report(Voices(), now=w.t); self.assertLess(time.time() - t0, 3)
        self.assertEqual((r["turns"], r["sec"]["lt1.2"], r["calls"]["n"]), (40, .1, 7)); self.assertEqual(len(r["people"]), 3)
        self.assertGreater(r["like"]["same"][1], r["like"]["other"][1] + .15)
        self.assertEqual(len(r["prints"]), 1); self.assertLess(abs(r["prints"][0][2]), .2)
        have = [p for p in r["people"] if p["print"]]; self.assertEqual(len(have), 2); self.assertTrue(all(p["own"][1] > .5 and p["own"][0] >= 4 and p["other"][1] < .3 for p in have), have)
        self.assertGreaterEqual(len(r["groups"]), 3); self.assertGreater(r["groups"][0]["in"], .6)
        self.assertGreater(r["calls"]["next"][1], r["calls"]["far"][1] + .2, "a call is like the turn that follows it, and unlike turns of other times")
        raw = json.dumps(r)
        for x in ("id-", "s1", "s2", "dad"): self.assertNotIn(x, raw)


if __name__ == "__main__":
    unittest.main()
