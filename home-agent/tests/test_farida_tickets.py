# every thing he wants put right gets a number, kept, and never one that isn't (build 150, Dec 28). No real name or talk in here.
import json, os, sys, tempfile, time, unittest
from unittest import mock
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import farida_review as R, farida_tickets as T, ntfy
NOW = 1_800_000_000
def w(p, o):
    with open(p, "w", encoding="utf-8") as f: json.dump(o, f)
def full(p, o): raise OSError("full")
class Tickets(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.TemporaryDirectory(); self.p = mock.patch.object(T, "PATH", os.path.join(self.d.name, "t.json")); self.p.start(); T._s["d"] = None
    def tearDown(self): self.p.stop(); self.d.cleanup(); T._s["d"] = None
    def test_numbers(self):
        a = T.add("fix", "الزرار ده غلط بلغيه", "r1", w, NOW); self.assertEqual((a["n"], a["new"]), (1, True)); self.assertEqual(T.add("fix", "الزرار ده غلط بلغيه", "r1", w, NOW + 5)["n"], 1)
        self.assertEqual(T.add("new", "عايز ساعة أكبر", "r2", w, NOW + 200, text="الساعة تبقى أكبر")["n"], 2); T._s["d"] = None   # (a restart)
        self.assertEqual(T.add("new", "عايز لعبة جديدة", "r3", w, NOW + 400)["n"], 3)
        with self.assertRaises(OSError): T.add("fix", "حاجة تانية خالص", "r4", full, NOW + 600)
        self.assertEqual(T.add("fix", "حاجة تانية خالص", "r4", w, NOW + 700)["n"], 4)   # the number that wasn't kept was never given
    def test_a_report_with_no_words_of_its_own(self):
        a = T.add("new", "ده بلاغ", "a", w, NOW, text="الساعة تبقى أكبر")["n"]; T.put(a, w, "done", 150, now=NOW + 10)
        r = T.add("ask", "ده بلاغ", "b", w, NOW + 60); self.assertTrue(r["new"]); self.assertNotEqual(r["n"], a)   # another thing: never the old number, and what is over stays over
        self.assertEqual(T.add("fix", "ده بلاغ", "c", w, NOW + 63, text="الصوت واطي")["n"], r["n"]); self.assertEqual(T.view()["n"]["done"], 1)
        self.assertEqual(R._about("ask", "ده بلاغ", {"lines": [{"r": "he", "t": "الصورة مقلوبة"}, {"r": "she", "t": "حاضر"}, {"r": "he", "t": "ده بلاغ"}]}), "الصورة مقلوبة — ده بلاغ")

    def test_one_sentence_by_two_roads(self):
        T.add("fix", "الصورة بتطلع مقلوبة بلغيها تتصلح", "a", w, NOW); b = T.add("fix", "الصورة بتطلع مقلوبة بلغيها تتصلح", "b", w, NOW + 6, text="الصورة بتظهر مقلوبة"); self.assertEqual((b["n"], b["new"], b["times"]), (1, False, 1)); self.assertEqual(T.view()["l"][0]["t"], "الصورة بتظهر مقلوبة")
        self.assertEqual(T.add("new", "وعايز كمان لون العينين أخضر", "c", w, NOW + 30, text="لون العينين أخضر")["n"], 2)
        T.add("ask", "ما ده كده بلاغ", "d", w, NOW + 500); self.assertEqual(T.add("new", "لما اقولك ارجعي", "e", w, NOW + 520, text="ترجع لوشها")["n"], 3)
    def test_a_named_fault_keeps_its_number(self):
        self.assertEqual([T.add("photo", "بتصوريني ليه", f"p{i}", w, NOW + i * 1000)["times"] for i in range(3)], [1, 2, 3]); T.put(1, w, "done", 149, "x", now=NOW + 5000)
        self.assertEqual(T.add("photo", "قديم", "old", w, NOW + 9000, at=NOW + 4000)["st"], "done"); x = T.add("photo", "تاني", "p9", w, NOW + 9000); self.assertTrue(x["back"]); self.assertEqual(T.counts()["new"], 1); self.assertEqual(T.view()["l"][0]["back"], 1)
    def test_the_table(self):
        for i in range(4): T.add("new", "", f"i{i}", w, NOW + i * 500, text=f"طلب {'ابتث'[i] * 4}")
        T.put(2, w, "done", 150, "اتعمل", now=NOW + 9000); T.put(3, w, "doing"); self.assertEqual([x["n"] for x in T.view()["l"]], [4, 3, 1, 2]); self.assertEqual(T.view()["l"][-1]["v"], 150)
        self.assertEqual(T.back(2, w)["st"], "new"); self.assertNotIn("v", T._find(T._load(), 2)); self.assertIsNone(T.back(99, w)); self.assertIsNone(T.put(99, w, "done")); self.assertRaises(ValueError, T.put, 1, w, "x")
        said = []; m = lambda t: t.replace("كريم", "[ضيف]"); self.assertIn("#1 done v151", T.cmd("set 1 done v151 كده اتصلح", m, w, said.append)); self.assertEqual(said[0]["how"], "كده اتصلح"); self.assertEqual(T.cmd("add new كريم عايز لعبة", m, w), "#5"); self.assertIn("[ضيف]", T.cmd("", m, w)); self.assertNotIn("كريم", T.cmd("all", m, w)); self.assertIn("tickets set", T.cmd("rubbish", m, w))
    def test_a_broken_file_is_never_written_over(self):
        with open(T.PATH, "w") as f: f.write("{oops")
        with self.assertRaises(OSError): T.add("fix", "x", "r", w, NOW)
        with open(T.PATH) as f: self.assertEqual(f.read(), "{oops")
    def test_never_out_of_the_house(self): self.assertIsNone(ntfy.public({"id": "1", "farida_tickets": {}})); self.assertIsNone(ntfy.public({"where": "home", "kind": "devices"})); self.assertEqual(ntfy.public({"id": "1"}), {"id": "1"})
    def test_his_words(self):
        for t, k in {"ما ده كده بلاغ المفروض يبقى ليه سيريال": "ask", "سجلي بلاغ جديد": "ask", "البلاغ وصل؟": "", "وريني البلاغات": "", "البلاغ رقم تلاتة وصل لفين": "", "المشكلة دي بلغيه تتصلح": "fix", "ده بلاغ خلص؟": ""}.items(): self.assertEqual(R.complaint(t), k, t)
    def test_the_house_side(self):
        import agent
        R._s.update(d={"reports": [], "hours": [], "last": 0.0}, busy=False, ticket=agent._ticket)
        with mock.patch.object(agent, "_write600", w), mock.patch.object(R, "PATH", os.path.join(self.d.name, "r.json")), mock.patch.object(agent, "house_event") as ev, mock.patch.object(agent, "diag") as dg:
            c, b = agent.farida_report_in({"id": "z", "k": "new", "said": "كريم عايز ساعة", "text": "ساعة أكبر", "by": "other"}); self.assertEqual((c, b["t"]["n"], b["t"]["new"]), (200, 1, True)); self.assertEqual(agent.farida_report_in({"id": "z", "k": "new", "said": "كريم عايز ساعة"})[1]["t"]["n"], 1)
            self.assertEqual(T.view()["l"][0]["by"], "other"); self.assertEqual(agent.farida_tickets_op({"op": "farida_ticket_add", "text": "حاجة من الموبايل"})["farida_tickets"]["n"]["new"], 2)
            T.put(1, w, "done", 150); self.assertEqual(agent.farida_report_in({"k": "back", "n": 1})[1]["t"]["back"], True); self.assertEqual(agent.farida_report_in({"k": "back", "n": 77})[0], 404); self.assertEqual(agent.farida_report_in({"k": "back", "n": "1"})[0], 404)
            self.assertRaises(ValueError, agent.farida_tickets_op, {"op": "farida_ticket_back", "n": 55}); self.assertNotRegex(str(dg.call_args_list) + str(ev.call_args_list), "كريم|ساعة")
            with mock.patch.object(agent, "_write600", side_effect=OSError("full")): self.assertEqual(agent.farida_report_in({"id": "y", "k": "fix", "said": "x"})[0], 503)
if __name__ == "__main__": unittest.main()
