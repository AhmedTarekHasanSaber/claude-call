import os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import farida_wit as W


class FaridaWit(unittest.TestCase):
    def test_his_own_lines_are_all_there(self):
        n = W.note(W.view({}, "2026-12-31"))
        for x in ("كده عيب. ربنا يسامحك", "الشارع اللي وراه", "كلبظ بجنيه", "شيبسي وكاراتيه", "اشرب نيسكافيه", "ازغط بط", "زي السكر في الشاي", "هي الشغلانة خدت هوا ولا إيه"):
            self.assertIn(x, n)
        for x in ("Never an insult back", "never a lecture", "one time in two", "one time in three", "meeting", "reading game", "serious", "drives"):
            self.assertIn(x, W.RULES)

    def test_he_adds_edits_and_removes_from_his_phone(self):
        s = {}
        self.assertEqual(len([x for x in W.phone_view(s)["wit"] if x["by"] == "his"]), 8)
        self.assertTrue(W.edit(s, "add", "على قلبي زي العسل", "لما حد يقولها بحبك")[0])
        self.assertFalse(W.edit(s, "add", "على قلبي زي العسل")[0])
        self.assertIn({"t": "على قلبي زي العسل", "w": "لما حد يقولها بحبك", "by": "his"}, W.phone_view(s)["wit"])
        self.assertTrue(W.edit(s, "set", "ازغط بطة", "لما حد يقول «what» بس", old="ازغط بط")[0])
        n = W.note(W.view(s, "2026-12-31")); self.assertIn("«ازغط بطة»", n); self.assertNotIn("«ازغط بط»", n)
        self.assertTrue(W.edit(s, "del", old="كلبظ بجنيه")[0]); self.assertNotIn("كلبظ", W.note(W.view(s, "2026-12-31")))
        self.assertTrue(W.edit(s, "del", old="أحلى من الشرف مفيش")[0])   # a book line he doesn't like: never again
        for d in range(1, 12): self.assertNotIn("أحلى من الشرف مفيش", [q for q, _ in W.today("2027-01-%02d" % d, off=W._off(s))])
        self.assertEqual(W.learn(s, [{"t": "كلبظ بجنيه"}, {"t": "أحلى من الشرف مفيش"}])["add"], 0)   # the digest can't bring them back
        self.assertEqual(W.learn(s, drop=["على قلبي زي العسل"])["drop"], 0)   # nor take a line of his
        self.assertFalse(W.edit(s, "del", old="مش موجود")[0])

    def test_an_edit_never_doubles_a_line_and_a_refused_one_changes_nothing(self):
        ts = lambda s: [x["t"] for x in W.phone_view(s)["wit"]]
        s = {}; self.assertTrue(W.edit(s, "set", "ازغط بط", "لما حد يقول وات", old="ازغط بط")[0])   # only its «when» changed
        self.assertEqual(ts(s).count("ازغط بط"), 1); self.assertIn({"t": "ازغط بط", "w": "لما حد يقول وات", "by": "his"}, W.phone_view(s)["wit"])
        s = {}; W.edit(s, "del", old="ازغط بط"); self.assertTrue(W.edit(s, "add", "ازغط بط")[0]); self.assertEqual(ts(s).count("ازغط بط"), 1)
        s = {}; self.assertFalse(W.edit(s, "set", "شيبسي وكاراتيه", old="كلبظ بجنيه")[0]); self.assertEqual(ts(s).count("كلبظ بجنيه"), 1); self.assertEqual(ts(s).count("شيبسي وكاراتيه"), 1)
        s = {}
        for i in range(W.HIS_N): W.edit(s, "add", "رد " + "ن" * (i + 1))
        n = len([x for x in W.phone_view(s)["wit"] if x["by"] == "his"]); self.assertEqual(n, W.HIS_N)
        before = ts(s); self.assertFalse(W.edit(s, "set", "كله في الجون يا معلم", old="كله في الجون")[0]); self.assertEqual(ts(s), before)   # full: the film line stays
        self.assertFalse(W.edit(s, "set", "", old="كله في الجون")[0]); self.assertEqual(ts(s), before)
        self.assertTrue(W.edit(s, "set", "رد متعدل", old="رد ن")[0])   # one of his own for another: still room
        s = {}; self.assertFalse(W.edit(s, "add", "😂😂")[0]); self.assertFalse(W.edit(s, "bad", "x")[0])

    def test_the_book_is_short_clean_lines_each_with_its_moment(self):
        self.assertGreaterEqual(len(W.BANK), 20)
        self.assertEqual(len({W._key(q) for q, _ in W.BANK}), len(W.BANK))
        for q, w in W.BANK:
            self.assertTrue(q and w and len(q.split()) <= 10, q)

    def test_other_lines_every_day_the_same_ones_all_day(self):
        a, b = W.today("2026-12-31"), W.today("2027-01-01")
        self.assertEqual(a, W.today("2026-12-31")); self.assertEqual(len(a), W.DAY_N)
        self.assertFalse(set(a) & set(b))
        seen = set()
        for d in range(1, 9): seen |= set(W.today("2027-01-%02d" % d))
        self.assertEqual(len(seen), len(W.BANK))   # the whole book goes round before a line comes back

    def test_what_she_learns_is_kept_clean_and_comes_first(self):
        s = {}
        r = W.learn(s, [{"t": "يا واد يا لعيب", "w": "a child wins"}, {"t": "كلمني على 01234567890"}, {"t": "hello"}, {"t": "أحلى من الشرف مفيش"}], day="2026-12-31")
        self.assertEqual(r["add"], 1); self.assertEqual([x["t"] for x in s["wit"]], ["يا واد يا لعيب"])
        self.assertEqual(W.learn(s, [{"t": "يا واد يا لعيب"}])["add"], 0)
        self.assertEqual(W.today("2027-01-05", s["wit"])[0][0], "يا واد يا لعيب")
        self.assertEqual(W.learn(s, drop=["يا واد يا لعيب"])["drop"], 1); self.assertEqual(s["wit"], [])
        for i in range(80): W.learn(s, [{"t": "قفشة رقم " + "ي" * (i + 1)}])
        self.assertEqual(len(s["wit"]), W.LEARNED_N)

    def test_view_and_note(self):
        v = W.view({}, "2026-12-31"); n = W.note(v)
        self.assertEqual(len(v["lines"]), W.DAY_N); self.assertIn("TODAY'S LINES", n); self.assertIn(v["lines"][0][0], n)
        self.assertEqual(W.note(None), "")
        self.assertLess(len(n), 4200)


if __name__ == "__main__":
    unittest.main()
