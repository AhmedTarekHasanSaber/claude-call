"""build 98: whose voice is it (home-agent/farida_voice.py). Made-up voices only: numbers, no sound, no names."""
import json, math, os, random, stat, sys, tempfile, threading, unittest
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
        self.assertTrue(w.v.forget("b")); self.assertFalse(w.v.forget("b")); self.assertEqual(w.v.only({"z", "a"}), 1); self.assertEqual(w.v.known(), ["a"]); w.v.clear(); self.assertEqual((w.v.known(), w.v.save(True)), ([], True))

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


if __name__ == "__main__": unittest.main()
