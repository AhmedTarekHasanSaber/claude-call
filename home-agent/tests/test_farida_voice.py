"""build 98: whose voice is it (home-agent/farida_voice.py). Made-up voices only: numbers, no sound, no names."""
import json, math, os, random, stat, sys, tempfile, threading, time, unittest
from unittest import mock
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import farida_voice as V


class World:
    """people = points on a ball; a turn = its person's point and a shake, more of it the shorter it is (as measured: turns of one person are .5-.7 alike, of two people 0-.3)"""
    def __init__(s, seed=1, clock=None):
        s.r = random.Random(seed); s.t = 1_700_000_000.0; s.who = {}; s.talk = 0
        s.path = os.path.join(tempfile.mkdtemp(), "voices.json"); s.v = V.Voices(s.path, clock=lambda: s.t)
    def ball(s): return V.unit([s.r.gauss(0, 1) for _ in range(V.N)])
    def person(s, n, like=None, how=0.0, kid=None):
        c = s.ball()
        if kid is not None: k = V.unit(list(V.KID) + [0.0] * (V.N - len(V.KID))); d = V.dot(c, k); w = {1: .5, 0: -.25}.get(kid, kid); c = V.unit([a + (w - d) * b for a, b in zip(c, k)])   # (a child's voice, or none)
        if like: c = V.unit([how * a + math.sqrt(1 - how * how) * b for a, b in zip(s.who[like], c)])
        s.who[n] = c; return n
    def say(s, n, sec=3.0):
        k = {1: 1.15, 2: .95, 3: .85}.get(round(min(sec, 3)), .85); z = s.ball()
        return V.unit([a + k * b for a, b in zip(s.who[n], z)])
    def later(s, sec): s.t += sec; s.talk += sec >= 300   # (so long a pause: another talk)
    def saw(s, pid, n=None, sec=3.0, **o): s.later(8); return s.v.saw(pid, s.say(n or pid, sec), sec, s.t, **{"talk": str(s.talk), **o})
    def teach(s, *l, k=4, n=None):   # (in two talks)
        for p in l:
            for i in range(k):
                if i == 2: s.later(400)
                s.saw(p, n)
    def told(s, n, sec=3.0, talk="t", turn=""): s.later(5); return s.v.told(s.say(n, sec), sec, talk, turn, s.t)


class Book(unittest.TestCase):
    def test_a_voice_gets_its_owner_from_the_face_after_three_turns_of_two_talks_that_are_alike(self):
        w = World(); w.person("a")
        self.assertEqual([w.saw("a") for _ in range(5)], ["wait"] * 5); self.assertEqual(w.v.known(), [])   # one talk, long as it is: his mother may be the one who talks
        self.assertEqual(w.told("a")["l"], [])   # nobody is known yet: she says so, she never guesses
        w.later(250); self.assertEqual(w.saw("a", talk="0"), "wait"); w.later(400); self.assertEqual(w.saw("a", talk="0"), "wait")   # … also one of eleven minutes
        self.assertEqual(w.saw("a"), "known"); self.assertEqual(w.v.known(), ["a"])
        r = w.told("a"); self.assertEqual(r["j"][0][0], "a"); self.assertGreater(r["j"][0][1], .9); self.assertEqual(r["k"], 1)

    def test_short_turns_and_none_teach_nothing(self):
        w = World(); w.person("a")
        for _ in range(6): self.assertEqual(w.saw("a", sec=1.0), "")
        self.assertEqual(w.v.saw("a", None, 3.0, w.t), ""); self.assertEqual(w.v.p, {})

    def test_the_television_speaks_while_a_child_stands_there(self):
        """a turn or two of other voices among his: they never come into his print"""
        w = World(3); w.person("a"); w.person("tv1"); w.person("tv2")
        l = [w.saw("a"), w.saw("a", "tv1"), w.saw("a"), w.saw("a", "tv2")]; self.assertEqual(set(l), {"wait"})
        w.later(400); l = [w.saw("a") for _ in range(3)]; self.assertIn("known", l)
        for v, _, _ in w.v.p["a"]["a"]: self.assertGreater(V.dot(v, w.who["a"]), .5)
        self.assertEqual(w.saw("a", "tv1"), "not his")

    def test_two_children_one_in_front_the_other_talks(self):
        w = World(4); w.person("a"); w.person("b"); w.teach("a", "b")
        self.assertEqual(set(w.v.known()), {"a", "b"})
        was = w.v.print("a"); l = [w.saw("a") for _ in range(3)] + [w.saw("a", "b") for _ in range(5)]; w.later(400); l += [w.saw("a", "b") for _ in range(5)]   # b talks from where her eyes don't see: nothing of it goes to a
        self.assertLessEqual(set(l[3:]), {"not his", "other"}); self.assertEqual((w.v.n["moved"], w.v.n["again"]), (0, 0)); self.assertGreater(V.dot(was, w.v.print("a")), .9); self.assertEqual(w.told("b")["j"][0][0], "b")

    def test_one_she_does_not_know_yet_stands_there_and_a_known_one_talks_from_beside(self):
        w = World(4); [w.person(p) for p in "abc"]; w.teach("b", k=5); [w.saw("b") for _ in range(3)]; w.later(400); l = [w.saw("c", "b") for _ in range(3)]; w.later(400); l.append(w.saw("c", "b"))
        self.assertEqual((l, w.v.whose), (["wait"] * 3 + ["other"], "b")); self.assertEqual((w.v.known(), w.v.p["c"]["c"]), (["b"], [])); self.assertEqual(w.saw("c", "b"), "wait"); self.assertEqual(w.v.whose, "")
        l = [w.saw("c") for _ in range(2)]; w.later(400); l.append(w.saw("c")); self.assertEqual(l[-1], "known"); self.assertEqual(w.told("c", talk="z")["j"][0][0], "c")   # (her own three outvote it)

    def test_sisters_who_sound_alike_each_get_their_own(self):
        """the review: each turn of the second one alone was called the first one's, so she never got a voice, and the first one's went over to her"""
        for seed in range(6):
            w = World(30 + seed); w.person("a"); w.person("b", like="a", how=.7); w.teach("a", k=6); mine = w.v.print("a"); near = 0; got = []
            for i in range(8): near += w.told("b", talk="q%d" % i)["j"][0][1] >= V.OTHER; got.append(w.saw("b")); w.later(200 + 200 * (i == 2))
            self.assertGreater(near, 1, "alike enough to be taken for her"); self.assertIn("known", got[:5]); self.assertEqual((w.v.n["moved"], w.v.n["other"]), (0, 0)); self.assertGreater(V.dot(mine, w.v.print("a")), .99)
            r = w.told("b", talk="z"); r = w.told("b", talk="z"); self.assertEqual(r["j"][0][0], "b"); self.assertEqual(w.told("a", talk="y")["j"][0][0], "a")

    def test_how_near_it_is_to_the_print(self):
        w = World(12); [w.person(p) for p in "ab"]; w.person("c", like="a", how=.7); w.teach("a", "b", k=6); w.told("a", talk="x"); self.assertGreater(w.told("a", talk="x")["z"], V.SAME); w.told("c", talk="y"); self.assertLess(w.told("c", talk="y")["z"], V.SAME)
        self.assertEqual(World(2).v.told(w.say("a"), 3.0)["z"], 0)   # (nobody is known)

    def test_quickly_to_ten_then_two_a_day(self):
        w = World(5); w.person("a"); w.teach("a", k=3); l = [w.saw("a") for _ in range(12)]
        self.assertEqual(l.count("more"), 3, l)   # (three were taken at once: six a day)
        for _ in range(4):
            w.later(86400)
            for _ in range(8): w.saw("a")
        q = w.v.p["a"]; self.assertEqual(len(q["a"]), V.QUICK); self.assertTrue(2 <= len(q["l"]) <= 8, len(q["l"]))

    def test_a_print_that_is_somebody_else_s_is_learnt_anew(self):
        w = World(6); w.person("a"); w.person("x"); w.teach("a", n="x"); self.assertEqual(w.v.known(), ["a"])
        l = [w.saw("a") for _ in range(9)]; self.assertNotIn("again", l); w.later(400); l = [w.saw("a") for _ in range(3)]; self.assertIn("again", l); self.assertGreater(V.dot(w.v.print("a"), w.who["a"]), .8)
        self.assertEqual(w.told("a")["j"][0][0], "a")

    def test_one_hoarse_evening_changes_nothing(self):
        w = World(7); w.person("a"); w.person("x"); w.teach("a", k=6); before = w.v.print("a")
        for _ in range(5): w.saw("a", "x")
        for _ in range(3): w.saw("a")
        self.assertGreater(V.dot(before, w.v.print("a")), .9)

    def test_a_visitor_is_nobody_she_knows(self):
        w = World(8); [w.person(p) for p in "abcg"]; w.teach("a", "b", "c", k=6); n = 0
        for _ in range(30): r = w.told("g", talk=str(_)); n += r["j"][0][1] >= .9
        self.assertEqual(n, 0); self.assertGreater(w.told("g")["jg"], .5)

    def test_brothers_who_sound_alike_get_no_sure_name_from_one_unclear_turn_and_the_right_one_together(self):
        w = World(9); w.person("a"); w.person("b", like="a", how=.6); w.teach("a", "b", k=8); sure = right = 0
        half = lambda: V.unit([x + y + .9 * 2 ** .5 * z for x, y, z in zip(w.who["a"], w.who["b"], w.ball())])   # as near to the one as to the other
        for i in range(30):
            r = w.v.told(half(), 2.0, "x%d" % i, "", w.t); sure += r["j"][0][1] >= .9
            for _ in range(2): r = w.told("a", 2.0, "x%d" % i)
            right += r["j"][0][0] == "a" and r["j"][0][1] >= .9; self.assertGreaterEqual(r["n"], 2)
        self.assertLessEqual(sure, 6); self.assertGreaterEqual(right, 28)

    def test_turns_of_two_people_are_never_joined(self):
        w = World(10); w.person("a"); w.person("b"); w.teach("a", "b", k=6)
        for _ in range(3): w.told("a")
        r = w.told("b"); self.assertEqual((r["n"], r["j"][0][0]), (1, "b"))
        r = w.told("a"); self.assertEqual((r["n"], r["j"][0][0]), (4, "a"))   # hers of before count again
        w.later(3600); self.assertEqual(w.told("a")["n"], 1)   # (another talk)

    def test_a_longer_piece_of_a_turn_takes_the_shorter_one_s_place(self):
        """asked at his first breath, and again when he has said more: one turn, counted once, joined with nothing of itself"""
        w = World(20); w.person("a"); w.person("b"); w.teach("a", "b", k=6); h = w.v.n["heard"]
        a = w.told("a", 1.5, "t", "1"); b = w.told("a", 3.0, "t", "1"); self.assertEqual((a["n"], b["n"], w.v.n["heard"] - h), (1, 1, 1)); self.assertEqual(len(w.v.talks["t"]), 1)
        c = w.told("a", 3.0, "t", "2"); self.assertEqual((c["n"], w.v.n["heard"] - h, sum(w.v.n[k] for k in ("sure", "maybe", "guest"))), (2, 2, w.v.n["heard"]))
        self.assertEqual(w.told("a", 3.0, "t")["n"], 3); self.assertEqual(w.told("a", 3.0, "t")["n"], 4)   # (no number: each its own turn)

    def test_the_end_of_an_older_sentence_that_comes_after_a_newer_turn_is_still_that_turn(self):
        """Dec 25 (the tablet sends what waits newest first): his first breath, then two turns of his sister, then the rest of HIS sentence: it is one turn of his, counted once, and her eyes' word for it meets the
        whole sentence, not the first breath (only the LAST entry was replaced: «n» was 2 of one turn, and the short piece taught nothing)"""
        w = World(21); w.person("a"); w.person("b"); h = w.v.n["heard"]
        w.told("a", .7, "t", "2000"); w.told("b", 1.5, "t", "2400"); w.told("b", 1.4, "t", "2200"); r = w.told("a", 2.4, "t", "2000")
        self.assertEqual(([(x[3], x[2]) for x in w.v.talks["t"]], r["n"], w.v.n["heard"] - h), ([("2400", 1.5), ("2200", 1.4), ("2000", 2.4)], 1, 3))
        self.assertEqual(sum(w.v.n[k] for k in ("sure", "maybe", "guest")), w.v.n["heard"], "what the short piece was counted as is taken back with it")
        self.assertEqual(w.v.mine("a", "t", "2000", w.t), "wait"); self.assertEqual([x[1] for x in w.v.p["a"]["c"]], [2.4], "the whole sentence waits for its owner")
        self.assertEqual(w.v.mine("a", "t", "2000", w.t), "", "once"); w.told("a", 2.9, "t", "2000"); self.assertEqual(len(w.v.talks["t"]), 4, "a turn that was somebody's already isn't replaced: it is his, what comes later is heard anew")

    def test_a_turn_becomes_somebody_s_once_and_only_the_one_that_was_heard(self):
        w = World(21); w.person("a"); l = []
        for i in range(3): w.told("a", 3.0, "t", str(i)); l.append(w.v.mine("a", "t", str(i), w.t)); self.assertEqual(w.v.mine("a", "t", str(i), w.t), "")   # told twice: once
        self.assertEqual(l, ["wait"] * 3); w.later(400); w.told("a", 3.0, "u", "7"); self.assertEqual(w.v.mine("a", "u", "7", w.t), "known"); self.assertEqual(w.v.known(), ["a"])
        self.assertEqual([w.v.mine("a", "t", "9", w.t), w.v.mine("a", "u", "1", w.t), w.v.mine("a", "t", "", w.t)], ["", "", ""])   # no such turn, another talk, no number
        w.told("a", 3.0, "t", "5"); w.later(3600); self.assertEqual(w.v.mine("a", "t", "5", w.t), "")   # (an hour ago)

    def test_a_face_is_a_weight_never_the_answer(self):
        w = World(11); w.person("a"); w.person("b"); w.teach("a", "b", k=6); v = w.say("a")
        p, q = w.v.score(v, 3.0), w.v.score(v, 3.0, prior={"b": 9}); self.assertLess(q["a"], p["a"] + 1e-9); self.assertGreater(q["a"], .9)
        self.assertAlmostEqual(sum(q.values()), 1, places=6)

    def test_kept_as_numbers_readable_by_the_program_alone(self):
        w = World(12); w.person("a"); w.person("b"); w.teach("a", k=5); w.saw("b"); self.assertTrue(w.v.save())
        self.assertEqual(stat.S_IMODE(os.stat(w.path).st_mode), 0o600); self.assertFalse(w.v.save())   # nothing new: nothing written
        o = V.Voices(w.path, clock=lambda: w.t); self.assertTrue(o.load()); self.assertEqual(o.known(), ["a"]); self.assertEqual(len(o.p["b"]["c"]), 1)
        self.assertGreater(V.dot(o.print("a"), w.v.print("a")), .999)
        with open(w.path) as f: raw = json.load(f)
        raw["v"] = "another"; json.dump(raw, open(w.path, "w")); self.assertFalse(V.Voices(w.path).load())

    def test_what_only_waits_is_written_seldom(self):
        w = World(13); w.person("a"); w.saw("a"); self.assertTrue(w.v.save()); w.saw("a"); self.assertFalse(w.v.save()); w.later(1900); self.assertTrue(w.v.save()); self.assertEqual(w.saw("a"), "known"); self.assertTrue(w.v.save())   # (the third: she knows him now)
        self.assertEqual(w.saw("a"), "more"); self.assertFalse(w.v.save()); w.later(1900); self.assertTrue(w.v.save())   # one more sentence of a voice she knows: the house's disks can wait for it

    def test_people_go(self):
        w = World(14); w.person("a"); w.person("b"); w.person("c"); w.teach("a", "b", "c"); self.assertEqual(sorted(w.v.known()), ["a", "b", "c"])
        self.assertTrue(w.v.forget("b")); self.assertFalse(w.v.forget("b")); self.assertEqual(w.v.only({"z", "a", "c"}, gone={"c"}), 1); self.assertEqual(w.v.known(), ["a"]); w.v.clear(); self.assertEqual((w.v.known(), w.v.save(True)), ([], True))   # (whom he deleted: at once, in her list or not)

    def test_a_list_that_came_short_takes_no_voice_away(self):
        """Dec 25, his «حتى لما بتقولي حفظت الصوت بترجع تنساه»: the people list came shorter for a while (a tablet wiped, half filled again) and five minutes later every other voice was gone for good"""
        w = World(14); w.person("a"); w.person("b"); w.teach("a", "b"); self.assertEqual(w.v.only({"a"}), 0); self.assertEqual(sorted(w.v.known()), ["a", "b"]); self.assertGreater(w.v.p["b"]["g"], 0)
        w.later(6 * 86400); self.assertEqual(w.v.only({"a"}), 0); self.assertEqual(w.v.only({"a", "b"}), 0); self.assertEqual(w.v.p["b"]["g"], 0)   # he is back in her list: nothing ran against him
        self.assertEqual(w.v.only({"a"}), 0); w.later(6 * 86400); self.assertEqual(w.v.only({"a"}), 0); w.later(2 * 86400); self.assertEqual(w.v.only({"a"}), 1); self.assertEqual(w.v.known(), ["a"])   # a week missing: gone
        self.assertEqual(w.v.only(None, gone={"zz"}), 0); self.assertEqual(w.v.only(None, gone={"a"}), 1, "no list at all: only whom he deleted goes"); self.assertEqual(w.v.known(), [])
        w = World(14); w.person("a"); w.teach("a"); w.v.only(set()); self.assertTrue(w.v.save(True)); v = V.Voices(w.path, clock=lambda: w.t); self.assertTrue(v.load()); self.assertEqual(v.p["a"]["g"], int(w.t), "since when he is missing is kept with the print")

    def test_the_house_people_she_has_no_voice_for_are_a_nobody_too(self):
        """Dec 25, his «مش بتعرف تميز حد»: with ONE voice known «nobody» stayed 2 in 10, so his sister's voice, which is half like his, was «surely» him"""
        def sure(house): w = World(33); w.person("a"); w.person("b", like="a", how=.62); w.v.house = house; w.teach("a", k=5); return w, sum((r["l"][0][1] if r["l"] else 0) >= .9 for r in (w.told("b", talk="t%d" % i) for i in range(12)))
        w, n = sure(set()); self.assertGreater(n, 2, "(the rule before: nobody of the house but him)"); self.assertEqual(w.v.guest(), V.GUEST)
        w, n = sure({"a", "b"}); self.assertEqual(n, 0); self.assertAlmostEqual(w.v.guest(), .6); self.assertGreater(w.told("a", talk="own")["l"][0][1], .9, "his own voice is still surely his")
        self.assertAlmostEqual(w.v.guest({"b": 9}), 1 - .8 * 1 / 10, msg="she stands in front, and it is her voice that isn't known: «nobody» nearly for sure"); self.assertAlmostEqual(w.v.guest({"a": 9}), 1 - .8 * 9 / 10)
        w.teach("b", k=5); self.assertAlmostEqual(w.v.guest(), V.GUEST, msg="every voice of the house known: 2 in 10 again, what the limits were measured with"); w.v.house = {"a", "b", "u9"}; w.v.clear(); self.assertEqual(w.v.guest(), 1.0)

    def test_three_that_are_a_chain_are_no_one_voice(self):
        """Dec 25: each turn was held against a middle that contained itself, which a chain a-b-c of two people passes"""
        at = lambda deg: [math.cos(math.radians(deg)), math.sin(math.radians(deg))] + [0.0] * (V.N - 2); l = [(at(d), 3.0, 0.0) for d in (0, 55, 110)]
        self.assertGreater(V.dot(l[0][0], l[1][0]), V.LIKE); self.assertLess(V.dot(l[0][0], l[2][0]), 0); self.assertEqual(len(V.alike(l)), 2)
        self.assertEqual(sorted(V.alike([(at(d), 3.0, 0.0) for d in (0, 40, 20)])), [0, 1, 2]); self.assertEqual(V.alike([(at(0), 3.0, 0.0), (at(80), 3.0, 0.0)]), []); self.assertEqual(V.alike([(at(0), 3.0, 0.0)]), [])
        w = World(3); w.person("a"); self.assertEqual(sorted(V.alike([(w.say("a"), 3.0, 0.0) for _ in range(5)])), [0, 1, 2, 3, 4])

    def test_what_she_was_taught_isnt_given_to_whoever_stood_there(self):
        """Dec 25, «حتى لما بتقولي حفظت الصوت بترجع تنساه»: a print fresh from its owner's lesson had no proof yet, and five turns of him from beside a child's lone face gave his voice to the child"""
        w = World(22); w.person("a"); w.person("b"); self.assertEqual([w.saw("a", lesson=True) for _ in range(2)], ["wait", "known"]); self.assertEqual(w.v.p["a"]["b"], 1)
        l = [w.saw("b", "a") for _ in range(4)]; w.later(400); l += [w.saw("b", "a") for _ in range(8)]; self.assertEqual((w.v.known(), w.v.n["moved"]), (["a"], 0)); self.assertIn("other", l); self.assertEqual(w.told("a", talk="z")["j"][0][0], "a")
        self.assertTrue(w.v.save(True)); v = V.Voices(w.path, clock=lambda: w.t); v.load(); self.assertEqual(v.p["a"]["b"], 1, "born in a lesson: kept with the print")
        [w.saw("a") for _ in range(4)]; self.assertEqual(w.v.proof(w.v.p["a"]), 1)   # … and once he has spoken with it himself it is his for good
        w = World(22); w.person("a"); w.person("b"); w.teach("a", n="b", k=5); self.assertEqual(w.v.p["a"]["b"], 0)   # (learnt by the way, never proved: that one still moves to the face that keeps coming with it, as before)
        l = [w.saw("b") for _ in range(3)]; w.later(400); l += [w.saw("b") for _ in range(2)]; self.assertEqual(l, ["wait"] * 3 + ["other", "moved"])

    def test_a_lesson_a_sister_took_is_put_right_in_her_own(self):
        """Dec 25 (240 made-up houses): his sister answered in his lesson and her voice went under his name; in her own lesson it was «his» for good and each ended with the other's voice"""
        w = World(27); w.person("a"); w.person("b"); self.assertEqual([w.saw("a", "b", lesson=True) for _ in range(2)], ["wait", "known"]); self.assertEqual(w.told("b", talk="z")["j"][0][0], "a"); w.later(400)
        l = [w.saw("b", lesson=True) for _ in range(5)]; self.assertEqual(l[-1], "moved"); self.assertEqual(set(l[:-1]), {"wait"}, "five of her own turns in her own lesson, not three"); self.assertEqual(w.v.known(), ["b"]); self.assertEqual(w.told("b", talk="y")["j"][0][0], "b")
        w.later(400); self.assertEqual([w.saw("a", lesson=True) for _ in range(2)], ["wait", "known"]); self.assertEqual(sorted(w.v.known()), ["a", "b"])
        w = World(27); w.person("a"); w.person("b", like="a", how=.72); w.teach("a", k=5); w.later(400)   # a sister whose voice is NEAR his: her own lesson needs five turns that are alike, then she is known beside him
        l = [w.saw("b", lesson=True) for _ in range(5)]; self.assertEqual(l, ["wait"] * 4 + ["known"]); self.assertEqual(sorted(w.v.known()), ["a", "b"])

    def test_a_sister_beside_his_face_says_nothing_against_his_voice(self):
        w = World(26); w.person("a"); w.person("b"); w.teach("a", "b", k=5); [w.saw("a") for _ in range(3)]; h = list(w.v.p["a"]["h"]); self.assertEqual(set(h), {1})
        l = [w.saw("a", "b") for _ in range(6)]; self.assertEqual(w.v.p["a"]["h"], h, "her voice, surely hers, beside his face: no proof against the voice she has for him"); self.assertEqual(set(l), {"not his"})

    def test_a_file_she_cant_read_is_put_aside_and_a_write_that_failed_is_owed(self):
        w = World(15); w.person("a"); w.teach("a"); self.assertTrue(w.v.save(True)); o = json.load(open(w.path)); o["v"] = "another-model"; json.dump(o, open(w.path, "w"))
        v = V.Voices(w.path, clock=lambda: w.t); self.assertFalse(v.load()); self.assertTrue(os.path.exists(w.path + ".bad"), "another model's numbers: put aside, not written over"); self.assertFalse(os.path.exists(w.path))
        w = World(15); w.person("a"); w.person("b"); w.teach("a", "b"); w.v.save(True); o = json.load(open(w.path)); o["p"]["a"]["a"][0] = ["short"]; o["p"]["b"]["h"] = "x"; o["p"]["zz"] = 7; json.dump(o, open(w.path, "w"))
        v = V.Voices(w.path, clock=lambda: w.t); self.assertTrue(v.load()); self.assertEqual((v.size("a"), v.size("b"), sorted(v.known())), (3, 4, ["a", "b"]), "a row that is no row is left out; the rest of the file stays")
        w = World(15); w.person("a"); w.teach("a")
        with mock.patch.object(V.os, "replace", side_effect=OSError("disk")): self.assertRaises(OSError, w.v.save)
        self.assertFalse(os.path.exists(w.path)); self.assertTrue(w.v.save(), "what could not be written is still owed, at once"); self.assertTrue(os.path.exists(w.path))

    def test_two_prints_that_got_swapped_are_put_right_and_a_sister_on_the_sofa_changes_nothing(self):
        """the advisor, Dec 25: «a turn that is surely another voice she knows says nothing against his print» left two swapped prints wrong for ever (each one's own turn was «surely the other one»)"""
        for seed in (31, 32, 33):
            w = World(seed); w.person("a"); w.person("b", like="a", how=.3); w.teach("a", n="b"); w.teach("b", n="a"); right = lambda p: max(w.who, key=lambda n: V.dot(w.v.print(p), w.who[n])) == p
            self.assertFalse(right("a") or right("b")); self.assertTrue(w.v.beside("b", "a"))   # (each has the other one's voice; nothing says so yet)
            for i in range(40):
                if i % 6 == 0: w.later(400)
                w.saw("a" if i % 2 == 0 else "b")
            self.assertTrue(right("a") and right("b"), "each speaks before his own face: forty turns put both right")
        # … and proved wrong ones too (her eyes called each by the other one's name for a while)
        w = World(34); w.person("a"); w.person("b", like="a", how=.3); w.teach("a", n="b"); w.teach("b", n="a")
        for i in range(12):
            if i % 6 == 0: w.later(400)
            w.saw("a", "b"); w.saw("b", "a")
        self.assertEqual((w.v.proof(w.v.p["a"]), w.v.proof(w.v.p["b"])), (1, 1))
        for i in range(60):
            if i % 6 == 0: w.later(400)
            w.saw("a" if i % 2 == 0 else "b")
        self.assertTrue(max(w.who, key=lambda n: V.dot(w.v.print("a"), w.who[n])) == "a" and max(w.who, key=lambda n: V.dot(w.v.print("b"), w.who[n])) == "b")
        # the big sister on the sofa: she talks while he stands there alone, twelve times in a row, and never before her own face. One side only: nothing against his print
        w = World(35); w.person("a"); w.person("b", like="a", how=.4); w.teach("a", "b"); [w.saw("a") for _ in range(3)]; h = list(w.v.p["a"]["h"])
        for i in range(12):
            if i % 4 == 0: w.later(400)
            w.saw("a", "b")
        self.assertEqual(w.v.p["a"]["h"], h); self.assertGreaterEqual(w.v.p["b"]["f"].count("a"), 5); self.assertTrue(w.v.beside("b", "a"), "her voice is heard with his face, his isn't heard with hers: no swap")

    def test_a_lesson_counts_only_what_was_said_in_it(self):
        """the advisor, Dec 25: his sister's two turns beside his lone face waited there; within ten minutes he said «احفظي صوتي» in the same talk, and his FIRST answer made «known» of her voice"""
        w = World(36); w.person("a"); w.person("b", like="a", how=.3); self.assertEqual([w.saw("a", "b"), w.saw("a", "b")], ["wait", "wait"])
        self.assertEqual(w.saw("a", lesson=True), "wait", "what was said before the lesson isn't the lesson's"); self.assertEqual(w.saw("a", lesson=True), "known")
        self.assertGreater(V.dot(w.v.print("a"), w.who["a"]), .6); self.assertLess(V.dot(w.v.print("a"), w.who["b"]), .5)
        # a slow lesson: nine minutes after his first answer it still counts (LESSON_S), somebody else's answer in between or not
        w = World(37); w.person("a"); w.person("b"); self.assertEqual(w.saw("a", lesson=True), "wait"); w.later(250); w.saw("a", "b", lesson=True); w.later(250); self.assertEqual(w.saw("a", lesson=True), "known")
        # a lesson's turn and the other turns of the same talk are ONE talk by the way (the mark is no talk of its own)
        v = w.say("a"); l = [(v, 3.0, 0.0, "!7"), (v, 3.0, 200.0, "7"), (v, 3.0, 400.0, "7")]; self.assertEqual(V.Voices.group(l, 400.0), []); self.assertEqual(V.Voices.group(l[:2] + [(v, 3.0, 400.0, "8")], 400.0), [0, 1, 2])
        self.assertEqual(V.Voices.group(l, 400.0, True, "7"), [], "one turn of the lesson alone"); self.assertEqual(V.Voices.group([(v, 3.0, 0.0, "!7"), (v, 3.0, 9.0, "!7"), (v, 3.0, 20.0, "7")], 20.0, True, "7"), [0, 1])

    def test_a_print_born_in_his_lesson_isnt_replaced_by_three_turns_whatever_the_tablet_calls_them(self):
        """the advisor, Dec 25: the tablet says lesson «new» for EVERY turn of a lesson whose voice isn't the print's, so «new = he says it himself» switched the guard off exactly where it was made for"""
        w = World(38); w.person("a"); w.person("b"); self.assertEqual([w.saw("a", lesson=True), w.saw("a", lesson=True)], ["wait", "known"]); self.assertEqual(w.v.p["a"]["b"], 1)
        w.later(700); l = [w.saw("a", "b", lesson="new") for _ in range(5)]; self.assertEqual(l, ["not his"] * 4 + ["again"], "his sister answers in his next lesson: four answers change nothing; five teach it again")
        # … and a print that was taught again by the way is no lesson's print any more
        w = World(39); w.person("a"); w.person("b"); [w.saw("a", "b", lesson=True) for _ in range(2)]; self.assertEqual((w.v.size("a") > 0, w.v.p["a"]["b"]), (True, 1)); l = []
        for i in range(16):
            if i % 5 == 0: w.later(400)
            l.append(w.saw("a"))
        self.assertIn("again", l); self.assertEqual(w.v.p["a"]["b"], 0); self.assertGreater(V.dot(w.v.print("a"), w.who["a"]), .6)

    def test_turns_that_agree_dont_rewrite_the_file_and_old_waiting_turns_go(self):
        """the advisor, Dec 25: every turn of a known one marked the book to be written, changed or not: the whole file six times as often (the house's disks)"""
        w = World(40); w.person("a"); w.teach("a"); l = [w.saw("a") for _ in range(14)]; self.assertEqual((w.v.p["a"]["h"], l[-1]), ([1] * 10, "his")); w.v.save(True); self.assertFalse(w.v.dirty)
        self.assertEqual({w.saw("a") for _ in range(6)}, {"his"}); self.assertFalse(w.v.dirty, "the same ten of ten: nothing to write"); self.assertFalse(w.v.save())
        w = World(41); w.person("a"); self.assertEqual(w.saw("a"), "wait"); w.later(V.AGE + 60); self.assertEqual(w.saw("a"), "wait"); self.assertEqual(len(w.v.p["a"]["c"]), 1, "what waited for three days is dropped")
        w = World(42); w.person("a"); l = [w.saw("a", sec=1.6), w.saw("a", sec=1.6)]; w.later(400); l.append(w.saw("a", sec=1.6)); self.assertEqual(l, ["wait", "wait", "known"], "three turns of 1.6 s are enough seconds (NEED_S)")

    def test_a_disk_that_doesnt_answer_is_no_empty_book(self):
        """the advisor, Dec 25: a read that failed left an empty book that counted as read, and the first voice she learnt was written over every one she had"""
        w = World(43); w.person("a"); w.teach("a"); self.assertTrue(w.v.save(True)); v = V.Voices(w.path, clock=lambda: w.t)
        with mock.patch.object(V.Voices, "_read", side_effect=PermissionError("no")): self.assertRaises(OSError, v.load)
        self.assertTrue(v.unread); v.p["zz"] = v.new(); v.dirty = "print"; self.assertFalse(v.save(True), "nothing is written over a file she could not read"); self.assertEqual(sorted(json.load(open(w.path))["p"]), ["a"])
        self.assertTrue(v.load()); self.assertEqual((v.unread, v.known()), (False, ["a"])); os.remove(w.path); self.assertFalse(V.Voices(w.path).load()); self.assertFalse(V.Voices(w.path).unread, "no file at all is an empty book")
        # a file put aside bears the date of NOW (it kept the old file's, and one not written for a week was removed as «old» minutes later)
        w = World(43); w.person("a"); w.teach("a"); w.v.save(True); o = json.load(open(w.path)); o["v"] = "another-model"; json.dump(o, open(w.path, "w")); os.utime(w.path, (1e9, 1e9))
        self.assertFalse(V.Voices(w.path).load()); self.assertLess(abs(time.time() - os.path.getmtime(w.path + ".bad")), 60)
        with mock.patch.object(V.os, "fsync") as fs: w.v.dirty = "print"; self.assertTrue(w.v.save(True)); self.assertEqual(fs.call_count, 1, "really on the disk before the old file goes")
        w.saw("a"); w.v.dirty = "wait"   # what only waits is owed too when its write failed
        with mock.patch.object(V.os, "replace", side_effect=OSError("disk")): self.assertRaises(OSError, w.v.save, True)
        self.assertEqual(w.v.dirty, "wait"); w.v.save(True); w.v.only({"zz"}); self.assertTrue(w.v.dirty, "since when he is missing is written too"); w.v.save(True); w.v.only({"a"}); self.assertTrue(w.v.dirty, "and that he is back")

    def test_a_face_in_front_that_has_no_voice_is_nobody_she_knows_of_the_house_or_not(self):
        """the advisor, Dec 25: only the house's own people counted; a guest she knows by face standing in front left «nobody» at 2 in 10 and her turns were «maybe dad»"""
        w = World(44); w.person("a"); w.person("b", like="a", how=.5); w.teach("a"); w.v.house = {"a"}; self.assertEqual((w.v.guest(), w.v.guest({"zz": 1})), (V.GUEST, V.GUEST)); self.assertGreater(w.v.guest({"zz": 6}), .8)
        x = w.say("b"); g0 = w.v.told(x, 3.0, "t1", "1", w.t)["g"]; g1 = w.v.told(x, 3.0, "t2", "1", w.t, prior={"zz": 6})["g"]; self.assertGreater(g1, g0 + .2, "and it reaches the answer")
        w.v.house = {"a", "c", "d"}; self.assertGreater(w.v.guest(), .6); w.v.house = set(); self.assertEqual(w.v.guest({"a": 6}), V.GUEST, "(one whose voice she has is no nobody, in front or not)")

    def test_how_much_a_child_it_is_doesnt_grow_with_the_talk(self):
        w = World(5); w.person("a", kid=1); l = [w.told("a", talk="k", turn=str(i))["kid"] for i in range(7)]; self.assertLess(max(l) - min(l), .8); self.assertLess(l[-1], 1.25 * l[0]); self.assertGreater(min(l), .5)

    def test_nothing_of_a_voice_in_the_counts(self):
        w = World(15); w.person("a"); w.teach("a"); w.told("a"); self.assertNotIn("a", [str(k) for k in w.v.view().values()]); self.assertEqual(w.v.view()["known"], 1)
        # Dec 25: after a start of the house «known» read 0 with a voice on the disk (the count of the voices she has was written over by «how many became known since the start»)
        w.v.save(True); v = V.Voices(w.v.path, w.v.clock); self.assertTrue(v.load()); self.assertEqual((v.view()["known"], v.view()["learnt"], v.view()["sentences"] == w.v.view()["sentences"]), (1, 0, True))

    def test_a_child_s_voice_and_a_grown_up_s(self):
        w = World(17); w.person("c", kid=1); w.person("o", kid=0); c = [w.say("c") for _ in range(20)]; o = [w.say("o") for _ in range(20)]
        self.assertTrue(all(V.child(v) > .5 for v in c), [round(V.child(v), 1) for v in c]); self.assertTrue(all(V.child(v) < -.5 for v in o), [round(V.child(v), 1) for v in o])
        for v, hz, kind, ok in ((c[0], 260, "kid", 1), (c[0], 0, "kid", 1), (c[0], 130, "kid", 0), (o[0], 250, "kid", 0), (c[0], 260, "man", 0), (c[0], 260, "woman", 0), (o[0], 120, "man", 1), (o[0], 250, "man", 0), (o[0], 250, "woman", 1),
                                (o[0], 110, "woman", 0), (o[0], 0, "old", 1), (c[0], 250, "", 1), (o[0], 110, "", 1)): self.assertEqual(V.fits(v, hz, kind), bool(ok), (kind, hz, round(V.child(v), 2)))

    def test_a_mother_who_speaks_for_the_little_one_never_becomes_her_voice(self):
        w = World(18); w.person("c", kid=1); w.person("o", kid=0); l = []
        for _ in range(3): l += [w.saw("c", "o", kind="kid", hz=250) for _ in range(4)]; w.later(4000)
        self.assertEqual(set(l), {"unfit"}); self.assertEqual((w.v.known(), w.v.p, w.v.n["unfit"]), ([], {}, 12))
        self.assertEqual([w.saw("o", "c", kind="woman", hz=260), w.saw("o", "c", kind="old")], ["unfit"] * 2)   # … nor does a child's voice become hers
        w.teach("c"); self.assertEqual(w.v.known(), ["c"]); self.assertEqual(w.told("c")["kid"] > .5, True)
        u = next(i for i in range(-25, 50) if V.child(World(18).ball() and [a + b for a, b in zip([0.0] * V.N, w.who[w.person("t%d" % i, kid=i / 100)])]) > -.4); w.person("m", kid=u / 100); l = []   # a mother whose voice is between: one turn says nothing, three together do
        for _ in range(8):
            for _ in range(3): l.append(w.saw("d", "m", kind="kid", hz=250))
            w.later(400)
        self.assertIn("wait", l); self.assertIn("unfit", l); self.assertNotIn("known", l); self.assertNotIn("d", w.v.known())

    def test_a_lesson_is_one_talk_and_puts_right_what_was_wrong(self):
        w = World(19); w.person("a"); w.person("x"); self.assertEqual([w.saw("a", lesson=True) for _ in range(2)], ["wait", "known"]); self.assertEqual((w.v.known(), w.v.size("a")), (["a"], 2)); self.assertEqual(w.told("a", talk="z")["j"][0][0], "a")   # (build 100: the words he asked with and one good answer)
        w = World(19); w.person("a"); self.assertEqual([w.saw("a", sec=1.4, lesson=True) for _ in range(5)][:4], ["wait", "wait", "wait", "known"])   # (short answers: as many as it takes)
        w = World(19); w.person("a"); w.person("x"); w.saw("a", "x"); w.saw("a", "x"); w.later(400); self.assertEqual([w.saw("a", lesson=True) for _ in range(2)], ["wait", "known"])   # (what waited from before isn't counted)
        w = World(19); w.person("a"); w.person("x"); w.teach("a", n="x", k=4); l = [w.saw("a", lesson=True) for _ in range(3)]; self.assertEqual(l, ["not his", "not his", "again"]); self.assertEqual(w.told("a")["j"][0][0], "a")
        w = World(19); w.person("a"); w.person("x"); w.teach("a", n="x", k=6); l = [w.saw("a", lesson=True) for _ in range(5)]; self.assertEqual(l, ["not his"] * 4 + ["again"]); self.assertEqual(w.told("a")["j"][0][0], "a")   # (she had talked beside him so often that it seemed his: five)
        w = World(19); w.person("a"); w.person("x"); w.teach("a", n="x", k=4); self.assertEqual((w.saw("a", "x", lesson="new"), w.v.size("a")), ("his", 4)); self.assertEqual((w.saw("a", "x", lesson=True), w.v.size("a")), ("more", 5))   # (the one whose voice it is talks beside him: nothing more of hers for him)

    def test_a_sister_who_answers_for_him_in_his_lesson(self):
        w = World(24); [w.person(p) for p in "abc"]; w.teach("b", k=5); [w.saw("b") for _ in range(3)]; w.later(400)
        self.assertEqual([w.saw("a", "b", lesson=True) for _ in range(3)], ["wait", "wait", "other"]); self.assertEqual((w.v.whose, w.v.known()), ("b", ["b"]))
        self.assertEqual([w.saw("a", lesson=True) for _ in range(2)], ["wait", "known"])   # now he speaks himself
        [w.saw("a") for _ in range(3)]; was = w.v.print("a"); l = [w.saw("a", "c", lesson="new") for _ in range(4)]; self.assertEqual(set(l), {"not his"}); self.assertEqual(was, w.v.print("a"))   # his print has proved right: one hoarse turn and a visitor who chats don't take it away
        self.assertEqual(w.saw("a", "c", lesson="new"), "again")   # … five of five in his own lesson do: then it was never his

    def test_several_faces_there_and_the_kind_of_the_voice_says_whose_it_is(self):
        """build 100: his house, where two of them mostly stand there and only 2 of 30 turns taught her anything"""
        w = World(41); w.person("dad", kid=-.6); w.person("mum", kid=-.6); w.person("a", kid=.6); w.person("b", kid=.6); of = lambda n, hz, kind, *o: w.v.sole(w.say(n, .1), 3.0, hz, kind, o); K, M, F = "kid", "man", "woman"
        self.assertGreater(V.child(w.say("a", .1)), .5); self.assertLess(V.child(w.say("dad", .1)), -.5)
        self.assertTrue(of("dad", 120, M, ("a", K))); self.assertTrue(of("a", 260, K, ("dad", M), ("mum", F))); self.assertTrue(of("mum", 220, F, ("a", K), ("dad", M)))
        for n, hz, kind, o, why in (("a", 260, M, [("dad", K)], "a child's voice isn't the man's"), ("dad", 120, K, [("a", M)], "nor a man's the child's"), ("a", 260, K, [("b", K)], "two children"), ("dad", 120, M, [("a", K), ("g", "")], "somebody of whom nobody said what he is"), ("dad", 120, M, [("g", "old")], "a grown-up, man or woman"),
                                    ("dad", 0, M, [("a", K)], "no tone in it"), ("mum", 150, F, [("dad", M)], "a woman as deep as a man"), ("a", 150, K, [("dad", M)], "a child as deep as a man"), ("dad", 120, "", [("a", K)], "nobody said what he is himself")): self.assertFalse(of(n, hz, kind, *o), why)
        w.teach("b", k=6); self.assertTrue(of("a", 260, K, ("b", K)), "her sister's voice is known, and this isn't it"); self.assertFalse(of("b", 260, K, ("a", K)), "the sister's own")
        t = w.told("a", 3.0, "t", "1"); self.assertEqual(w.v.mine("a", "t", "1", w.t, K, others=[("dad", M), ("c", K)]), "both"); self.assertEqual(w.v.mine("a", "t", "1", w.t, K, others=[("b", K)]), "wait")   # (both: it may still be told rightly)

    def test_a_voice_given_to_the_wrong_face_goes_to_its_owner(self):
        w = World(22); w.person("a"); w.person("b"); w.teach("a", n="b", k=5); self.assertEqual(w.told("b")["j"][0][0], "a")   # b talked from beside a: her voice carries a's name
        l = [w.saw("b") for _ in range(3)]; w.later(400); l += [w.saw("b") for _ in range(4)]; self.assertEqual(l[:5], ["wait"] * 3 + ["other", "moved"]); self.assertEqual(w.v.known(), ["b"]); self.assertEqual(w.told("b", talk="z")["j"][0][0], "b")
        w.teach("a", k=5); self.assertEqual(sorted(w.v.known()), ["a", "b"]); self.assertEqual(w.told("a", talk="y")["j"][0][0], "a")
        l = [w.saw("a", "b") for _ in range(4)]; w.later(400); l += [w.saw("a", "b") for _ in range(4)]; self.assertEqual((set(l[:7]), w.v.n["moved"], sorted(w.v.known())), ({"not his"}, 1, ["a", "b"])); self.assertLessEqual(set(l), {"not his", "other"})   # (she talks from beside a again: known both, nothing moves)
        w = World(22); w.person("a"); w.person("b"); w.teach("a", n="b", k=5); [w.saw("a") for _ in range(4)]; self.assertEqual(w.v.proof(w.v.p["a"]), -1)   # a has spoken herself since, and it wasn't that voice: b's first three are enough
        l = [w.saw("b") for _ in range(2)]; w.later(400); l.append(w.saw("b")); self.assertEqual(l, ["wait", "wait", "moved"]); self.assertEqual(w.v.known(), ["b"]); self.assertGreaterEqual(w.v.size("b"), 8)
        w = World(22); w.person("a"); w.person("b"); w.teach("b", k=5); [w.saw("b") for _ in range(4)]; w.later(400); l = []   # b's own voice, proved: she stands beside a and talks, however often, it stays hers
        for _ in range(12): l.append(w.saw("a", "b")); w.later(310)
        self.assertEqual((w.v.known(), w.v.n["moved"]), (["b"], 0)); self.assertIn("other", l)

    def test_two_write_at_once_and_a_half_written_file(self):
        w = World(23); w.person("a"); w.teach("a", k=5); err = []
        def go():
            for _ in range(25):
                w.v.dirty = "print"
                try: w.v.save()
                except Exception as e: err.append(e)
        t = [threading.Thread(target=go) for _ in range(4)]; [x.start() for x in t]; [x.join() for x in t]; self.assertEqual(err, []); self.assertTrue(V.Voices(w.path).load())
        with open(w.path, "w") as f: f.write('{"v": "redimnet2-b3-1", "p": {"a"')
        self.assertFalse(V.Voices(w.path).load()); self.assertTrue(os.path.exists(w.path + ".bad")); self.assertFalse(os.path.exists(w.path)); self.assertFalse(V.Voices(w.path).load())

    def test_a_broken_answer_of_the_container(self):
        for bad in ("", "AAAA", V.base64.b64encode(bytes(768)).decode()):
            with self.assertRaises(ValueError): V.unpack(bad)
        v = World(16).ball(); self.assertGreater(V.dot(V.unpack(V.pack(v)), v), .9999)


class Phone(unittest.TestCase):
    """Dec 26: his voice from his phone's calls is a print of its own beside the tablet's"""
    def call(self, w, n, talk, k=4, pid="d", sec=3.0, kind="man", hz=0): return [w.v.phone(pid, talk, i, w.say(n, sec), sec, hz, kind, w.t) for i in range(k)]
    def world(self, seed=5):
        w = World(seed); w.person("d", kid=-.25); w.person("m", kid=-.25); w.person("k", kid=.5); w.person("dp", like="d", how=.8); return w

    def test_two_calls_make_it_and_she_knows_him_on_the_tablet(self):
        w = self.world(); self.assertEqual(self.call(w, "dp", "c1", 8), ["wait"] * 8); w.later(4000)
        l = self.call(w, "dp", "c2"); self.assertEqual(l[0], "known"); self.assertEqual(w.v.known(), ["d"]); self.assertEqual(w.v.size("d"), 0)   # nothing of it is in the tablet's print
        self.assertEqual(w.told("d")["j"][0][0], "d"); r = w.told("m", talk="q"); self.assertGreater(r["g"], .5)
        self.assertEqual(w.v.view()["phone"], len(w.v.p["d"]["ph"])); self.assertLessEqual(sum(x[3] == "c1" for x in w.v.p["d"]["ph"]), V.PH_CALL)

    def test_kept_over_a_restart_and_gone_with_him(self):
        w = self.world(); self.call(w, "dp", "c1"); self.call(w, "dp", "c2"); w.v.save(); v = V.Voices(w.path, clock=lambda: w.t); v.load(); self.assertEqual(len(v.p["d"]["ph"]), len(w.v.p["d"]["ph"])); self.assertEqual(v.known(), ["d"])
        a = v.near("d", w.say("d"))[0]; self.assertGreater(a, .2); self.assertTrue(v.forget("d")); self.assertEqual(v.known(), []); self.assertEqual(v.m, {})
        w = self.world(); self.call(w, "dp", "c1"); w.v.save(); v = V.Voices(w.path, clock=lambda: w.t); v.load(); self.assertEqual(len(v.p["d"]["pw"]), 4)   # those that wait too

    def test_a_child_with_his_phone_another_grown_up_the_same_turn_twice(self):
        w = self.world(); self.assertEqual(set(self.call(w, "k", "c1", hz=330) + self.call(w, "k", "c2", hz=330)), {"unfit"}); self.assertEqual(w.v.known(), [])
        self.call(w, "dp", "c1"); self.call(w, "dp", "c2"); n = len(w.v.p["d"]["ph"]); self.assertEqual(set(self.call(w, "m", "c3")), {"not his"}); self.assertEqual(len(w.v.p["d"]["ph"]), n)
        x = w.say("dp"); self.assertEqual([w.v.phone("d", "c4", i, x, 3.0, 0, "man", w.t) for i in (0, 1)], ["more", "again"]); self.assertEqual(self.call(w, "dp", "c4", 6)[-1], "enough"); self.assertEqual(w.v.phone("d", "c5", 0, x, 1.0), "")

    def test_somebody_else_had_his_phone_first_and_he_gets_it_back(self):
        """the advisor: his wife's two calls made the print, and every turn of his own was «not his» for good"""
        w = self.world(11); self.call(w, "m", "c1"); self.call(w, "m", "c2"); self.assertEqual(w.v.known(), ["d"]); self.assertGreater(V.dot(w.v.phoned("d"), w.who["m"]), .7)
        l = self.call(w, "dp", "c3") + self.call(w, "dp", "c4"); self.assertEqual(set(l), {"not his"}); l = self.call(w, "dp", "c5"); self.assertEqual((l[0], l[1]), ("known", "more")); self.assertGreater(V.dot(w.v.phoned("d"), w.who["dp"]), .7)
        w = self.world(12); w.teach("d", k=5); self.call(w, "m", "c1"); self.call(w, "m", "c2"); self.assertIsNone(w.v.phoned("d")); l = self.call(w, "dp", "c3") + self.call(w, "dp", "c4"); self.assertIn("known", l); self.assertIsNotNone(w.v.phoned("d"))   # (the tablet knows him: two calls are enough)
        l = [x for t in range(6) for x in self.call(w, "m", "e%d" % t)]; self.assertEqual(set(l), {"not his"}); self.assertGreater(V.dot(w.v.phoned("d"), w.who["dp"]), .7)   # … and nobody takes it from him then

    def test_its_first_turns_stay(self):
        w = self.world(13); self.call(w, "dp", "c1"); self.call(w, "dp", "c2"); a = [x[0] for x in w.v.p["d"]["ph"][:V.PH_NEED]]
        for t in range(9): self.call(w, "dp", "g%d" % t)
        self.assertEqual(len(w.v.p["d"]["ph"]), V.PHONES); self.assertEqual([x[0] for x in w.v.p["d"]["ph"][:V.PH_NEED]], a)

    def test_two_people_on_his_phone_half_and_half_wait(self):
        w = self.world(8); l = self.call(w, "dp", "c1", 3) + self.call(w, "m", "c1", 3) + self.call(w, "dp", "c2", 1) + self.call(w, "m", "c2", 1); self.assertEqual(set(l), {"wait"})

    def test_never_mixed_with_the_tablet_s_and_the_nearer_one_counts(self):
        w = self.world(6); w.teach("d", "m", k=5); was = w.v.print("d"); self.call(w, "dp", "c1"); self.call(w, "dp", "c2"); self.assertEqual(w.v.print("d"), was); self.assertIsNotNone(w.v.phoned("d"))
        x = w.say("dp"); self.assertAlmostEqual(w.v.near("d", x)[0], max(V.dot(was, x), V.dot(w.v.phoned("d"), x)))

    def test_a_phone_s_print_that_is_not_him_counts_for_nothing_once_the_tablet_knows_him(self):
        w = self.world(7); w.person("z", kid=-.25); self.call(w, "z", "c1"); self.call(w, "z", "c2"); self.assertEqual(w.v.known(), ["d"]); w.teach("d", k=5)
        self.assertGreaterEqual(w.v.size("d"), V.FEW); self.assertIsNone(w.v.phoned("d")); self.assertGreater(w.told("z", talk="q")["g"], .5); self.assertEqual(w.told("d", talk="r")["j"][0][0], "d")

    def test_the_very_voice_of_another_she_knows_is_never_his(self):
        w = self.world(9); w.teach("m", k=8); self.call(w, "m", "c1"); self.assertIn("other", self.call(w, "m", "c2")); self.assertNotIn("d", w.v.known())

    def test_his_face_and_his_phone_s_voice_begin_the_tablet_s_print_at_once(self):
        w = self.world(5); self.call(w, "dp", "c1"); self.call(w, "dp", "c2"); l = [w.saw("d") for _ in range(4)]; self.assertIn("more", l); self.assertGreater(w.v.size("d"), 0)
        w = self.world(5); self.call(w, "dp", "c1"); self.call(w, "dp", "c2"); l = [w.saw("d", "k") for _ in range(3)]; self.assertEqual(w.v.size("d"), 0)   # (a child talks beside him: nothing of it)


if __name__ == "__main__": unittest.main()
