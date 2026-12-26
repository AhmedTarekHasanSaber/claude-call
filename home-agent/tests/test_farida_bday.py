"""The birthdays of the people she knows (Dec 26, «سجل عيد ميلاد كل شخص …»): read from his words, kept at home, who may say one, and where they go. All names are made up."""
import calendar, json, os, stat, sys, threading, unittest
sys.path.insert(0, os.path.dirname(__file__))
import test_farida2 as f2  # noqa: E402
agent, b = f2.agent, f2.agent.farida_bday
NOW = calendar.timegm((2026, 12, 26, 10, 0, 0))
P = [("a", "مريم", "ميرو"), ("b", "كريم علي", ""), ("c", "كريم حسن", ""), ("o", "أحمد", "")]


class Words(unittest.TestCase):
    def setUp(self):
        import tempfile
        self.d = tempfile.mkdtemp(); self.was, b.FILE = b.FILE, os.path.join(self.d, "b.json"); b._st["d"] = None
    def tearDown(self): b.FILE = self.was; b._st["d"] = None

    def test_dates_as_he_says_them(self):
        for t, d in (("٥ مارس ٢٠١٧", "2017-03-05"), ("5/3/2017", "2017-03-05"), ("2017-03-05", "2017-03-05"), ("يوم خمسة وعشرين أكتوبر ألفين وتسعتاشر", "2019-10-25"), ("5 شهر 3 سنة 2017", "2017-03-05"),
                     ("يوم 5 شهر تلاتة", "03-05"), ("1/1/80", "1980-01-01"), ("خمستاشر أبريل ألف تسعمية وتمانين", "1980-04-15"), ("29 فبراير 2016", "2016-02-29"), ("5 مارس وعندها 9 سنين", "03-05"),
                     ("خمسة مارس ألفين سبعتاشر", "2017-03-05"), ("خمسة وعشرين مارس عشرين سبعتاشر", "2017-03-25"), ("5 مارس ألف تسعمية تمانية وتمانين", "1988-03-05"), ("تلاتاشر مارس 2017", "2017-03-13"),
                     ("يوم 5 في شهر 3 سنة 2017", "2017-03-05"), ("خمسة تلاتة ألفين وسبعتاشر", "2017-03-05"), ("30 فبراير 2015", ""), ("5 مارس 2030", ""), ("بعد 3 أيام", ""), ("29 فبراير 2015", "")): self.assertEqual(b.date_of(t, NOW), d, t)

    def test_ages(self):
        self.assertEqual(b.count("2017-03-05", NOW), (9, 69, 10)); self.assertEqual(b.count("2017-12-26", NOW), (9, 0, 9)); self.assertEqual(b.count("12-28", NOW), (None, 2, None))
        self.assertEqual(b.count("2016-02-29", NOW), (10, 65, 11)); self.assertEqual(b.count("2026-12-25", NOW), (0, 364, 1))

    def say(self, t, **k): return b.said(t, P, girls={"a": 1}, now=NOW, **k)

    def test_he_says_and_asks(self):
        self.assertIn("هتكمل 10 سنين", self.say("سجلي عيد ميلاد مريم يوم 5 مارس 2017", boss=True, me="o")); self.assertEqual(b.dates(), {"a": "2017-03-05"})
        self.assertEqual(stat.S_IMODE(os.stat(b.FILE).st_mode), 0o600); b._st["d"] = None; self.assertEqual(b.dates(), {"a": "2017-03-05"})
        self.assertIn("5 مارس", self.say("عيد ميلاد ميرو إمتى؟")); self.assertIn("سنة كام", self.say("عيد ميلاد كريم حسن 28 ديسمبر", boss=True)); self.assertTrue(self.say("مين عيد ميلاده قرّب؟").startswith("عيد ميلاد كريم حسن"))
        self.assertIn("بالكامل", self.say("عيد ميلاد كريم 6 مارس 2017", boss=True)); self.assertIn("مش عارفة ده مين", self.say("عيد ميلاد سلمى 6 مارس 2017", boss=True))
        self.say("عيد ميلاد مريم 5 مارس", boss=True); self.assertEqual(b.dates()["a"], "2017-03-05")   # the year she knew stays
        self.assertIn("كمّل 46", self.say("أنا مولود 26 ديسمبر 1980", boss=True, me="o")); self.assertIn("شلت", self.say("امسحي عيد ميلاد مريم", boss=True)); self.assertNotIn("a", b.dates())

    def test_other_orders_go_on_as_before(self):
        for t in ("شغلي أغنية عيد ميلاد", "احجزي تورتة لعيد ميلاد مريم يوم 5 مارس", "ابعتي لكريم علي إن عيد ميلاد مريم بكرة", "افتحي التلفزيون", "فكريني أجيب هدية عيد ميلاد مريم 5 مارس", "سجلي تذكير بكرة أجيب تورتة عيد ميلاد مريم", "سجلي تذكير يوم 4 مارس عشان عيد ميلاد مريم", "اكتبي رسالة لكريم حسن بمناسبة عيد ميلاده",
                  "مريم نفسها في عجلة في عيد ميلادها", "مريم اتولدت في اسكندرية", "عيد ميلاد مريم مش 5 مارس", "عيد ميلاد مريم وسلمى 5 مارس"):
            self.assertIsNone(self.say(t, boss=True), t); self.assertIsNone(self.say(t, boss=True, force=True), t)
        self.assertEqual(b.dates(), {})

    def test_a_child_moves_no_date(self):
        self.assertIn("حفظت", self.say("عيد ميلادي 5 مارس 2017", me="a", force=True)); self.assertIn("صاحب البيت", self.say("عيد ميلادي 5 مارس 2010", me="a", force=True))
        self.assertIn("صاحب البيت", self.say("عيد ميلاد كريم علي 5 مارس 2010", me="a", force=True)); self.assertIn("صاحب البيت", self.say("امسحي عيد ميلاد مريم", me="a", force=True))
        self.assertIn("مش عارفة", self.say("عيد ميلادي 5 مارس 2010", me="", force=True)); self.assertEqual(b.dates(), {"a": "2017-03-05"})

    def test_forget_never_writes_and_two_names_are_asked(self):
        self.assertIn("واحد واحد", self.say("عيد ميلاد مريم وكريم علي 5 مارس 2017", boss=True)); self.assertIsNone(self.say("عيد ميلاد مريم 5 مارس 2017", boss=True, force=True, off=True)); self.assertEqual(b.dates(), {})
        self.say("عيد ميلاد مريم 5 مارس 2017", boss=True); self.assertIn("شلت", self.say("انسي عيد ميلاد مريم 5 مارس 2017", boss=True)); self.assertEqual(b.dates(), {})
        self.assertIn("مين", self.say("عيد ميلادي 5 مارس 2017", boss=True, me="o")); self.assertEqual(b.dates(), {})   # a child's words while he stands in front

    def test_a_disk_that_refuses(self):
        b.FILE = "/nowhere/x.json"
        with self.assertRaises(ValueError): self.say("عيد ميلاد مريم 5 مارس 2017", boss=True)
        self.assertEqual(b.dates(), {})


class House(unittest.TestCase):
    port = 0
    setUpClass = classmethod(lambda cls: f2.Farida2.setUpClass.__func__(cls))

    def setUp(self):
        f2.Farida2.setUp(self); self.was, b.FILE = b.FILE, os.path.join(self.d, "b.json"); b._st["d"] = None; self.said = []
        self.old = agent.diag; agent.diag = lambda *a: self.said.append(" ".join(map(str, a)))
        ppl = [{"id": i, "name": n, "role": r, "emb": [], "seen_at": 5, "met_at": 1, "notes": []} for i, n, r in (("own1", "أحمد", "owner"), ("kid1", "مريم", "family"))]
        agent._farida_people_put(ppl)
    def tearDown(self): agent.diag = self.old; b.FILE = self.was; b._st["d"] = None; f2.Farida2.tearDown(self)

    def op(self, req, **m):
        got, ev = {}, threading.Event()
        def out(p): got.update(p); ev.set()
        agent.devices({"id": "r1", "kind": "devices", "command": json.dumps(dict(req, op="farida_bday")), **m}, out=out); self.assertTrue(ev.wait(5)); return got

    def test_from_the_tablet_and_his_phone(self):
        r = self.op({"text": "عيد ميلاد أحمد 5 مارس 1980", "pid": "kid1", "own": False}, _farida=True); self.assertIn("صاحب البيت", r["result"])
        r = self.op({"text": "عيد ميلاد مريم 5 مارس 2017", "pid": "own1", "own": True}, _farida=True); self.assertIn("حفظت", r["result"]); self.assertNotIn("farida_people", r)
        self.assertEqual(agent._farida_mind_view()["bd"], {"kid1": "2017-03-05"}); self.assertEqual(agent._farida_mind_view()["kids"]["kid1"][0], 1)
        r = self.op({"text": "عيد ميلادها", "said": "سجلي عيد ميلاد مريم يوم ستة مارس ألفين وسبعتاشر", "pid": "own1", "own": True}, _farida=True); self.assertEqual(b.dates()["kid1"], "2017-03-06")
        self.assertEqual(self.op({"text": "مريم نفسها في عجلة في عيد ميلادها", "pid": "own1", "own": True}, _farida=True).get("none"), 1)
        self.assertIn("error", self.op({"id": "kid1", "d": "2017-03-07"})); self.assertIn("error", self.op({"id": "kid1", "d": "2017-02-30"}, _lan=True)); self.assertEqual(b.dates()["kid1"], "2017-03-06")
        r = self.op({"id": "kid1", "d": "2017-03-07"}, _lan=True); v = next(p for p in r["farida_people"] if p["id"] == "kid1"); self.assertEqual(v["bd"], "2017-03-07"); self.assertGreaterEqual(v["age"], 9)
        self.assertNotIn("bd", json.dumps([list(p) for p in agent._farida_people()])); agent._farida_forget("kid1"); self.assertEqual(b.dates(), {})
        log = " ".join(self.said); self.assertIn("birthdays: 1", log); self.assertNotIn("مريم", log); self.assertNotIn("2017", log); self.assertIn("birthdays: 0", agent.farida_cmd("birthdays"))

    def test_words_to_his_phone_are_answered_at_home(self):
        got = []; run, rep = agent.run_claude, agent.report; agent.run_claude = lambda p, r=None: (got.append(("claude", p)), ("x", None))[1]; agent.report = lambda t, s=None, **k: got.append(("said", t))
        try:
            agent.handle("سجلي عيد ميلاد مريم 5 مارس 2017\n(كلامه زي ما اتكتب أوتوماتيك، …: «سجلي عيد ميلاد مريم خمسة مارس»)"); self.assertEqual(got[0][0], "said"); self.assertIn("حفظت", got[0][1]); got.clear()
            agent.handle("احجزي تورتة لعيد ميلاد مريم"); self.assertEqual(got[0][0], "claude"); got.clear()
            agent.handle("عيد ميلاد مريم إمتى؟", origin="farida", cid="c"); self.assertEqual(got[0][0], "claude")
        finally: agent.run_claude, agent.report = run, rep


if __name__ == "__main__": unittest.main()
