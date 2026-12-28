# what he says is wrong in her is really kept, and her talks are read once an hour (Dec 28). No real name, place or talk in here.
import json, os, sys, tempfile, time, unittest
from unittest import mock
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import farida_review as R
def talk(at, *l, **k): return dict({"at": at, "mins": 1, "lines": [{"r": "he" if i % 2 == 0 else "she", "t": t} for i, t in enumerate(l)]}, **k)
MASK = lambda t: str(t).replace("كريم", "[ضيف]")
class Review(unittest.TestCase):
    def setUp(self):
        self.wrote = []; R._s.update(d={"reports": [], "hours": [], "last": 0.0}, busy=False, ticket=None); self.w = lambda p, o: self.wrote.append(json.loads(json.dumps(o)))
    def test_complaints(self):
        for t, k in {"انتي بتصوريني من غير ما اطلب منك": "photo", "محدش طلب مني بتصوريني": "photo", "ما تصورينيش": "", "ابعتي رسالة لماما ان في مشكلة": "", "محدش نادى عليا وانا نايم": "", "محدش كلمك يا فريدة": "butt", "المفروض انت ما تتكلمش": "butt", "بنادي عليكي ومبترديش": "deaf",
                     "طيب بلغها ان الغلطة دي عشان ما تتعملش تاني": "fix", "دي غلط ابعتيها عشان تتصلح": "fix", "صوريني": "", "الإجابة غلط": "", "ابعتي رسالة لماما": "", "شغلي الكاميرات": "", "الساعة كام": ""}.items(): self.assertEqual(R.complaint(t), k, t)
    def test_a_report_is_kept_once_or_not_said_to_be(self):
        now = time.time(); o = {"id": "r1", "k": "photo", "at": now, "said": "بتصوريني ليه", "lines": [{"r": "he", "t": "x"}, "bad"], "log": ["12 photo-hand", "كلام"]}
        c, b, k = R.report_in(o, self.w); self.assertEqual((c, b["ok"], b["n"], k), (200, True, 1, "photo")); self.assertEqual(self.wrote[-1]["reports"][0]["log"], ["12 photo-hand"])
        self.assertEqual(R.report_in(o, self.w)[1:], ({"ok": True, "n": 1, "dup": True}, "")); self.assertEqual(len(self.wrote), 1)
        def full(p, o): raise OSError("full")
        self.assertEqual(R.report_in(dict(o, id="r2"), full)[0], 503); self.assertEqual(len(R._s["d"]["reports"]), 1)
        for bad in (None, {}, {"id": "x", "k": "hack"}, {"k": "fix"}): self.assertEqual(R.report_in(bad, self.w)[0], 400)
    def test_the_hour(self):
        now = time.time(); T = [talk(now - 1000, "فريدة الساعة كام", "الساعة تسعة"), talk(now - 900, "طيب بلغها ان الغلطة دي عشان ما تتعملش تاني", "بلغتها خلاص"),
                                talk(now - 800, "أهلا", "التلفزيون اتفتح في الصالة", "ماشي", "التلفزيون اتفتح في الصالة", "طيب", "التلفزيون اتفتح في الصالة"), talk(now - 700, log=["2 open-written-silent"])]
        self.assertTrue(R.due(T, now)); asked = []
        def ask(p, s): asked.append(p); return {"faults": [{"talk": 1, "kind": "claim", "why": "قالت لـ كريم بلغتها وماحصلش"}, {"talk": 9, "kind": "claim", "why": "x"}, {"talk": 0, "kind": "nope", "why": "x"}, "junk"]}
        r = R.hour(T, MASK, ask, self.w, now); self.assertIn("4 talks", r); self.assertIn("again 1", r); self.assertIn("claim 1", r); self.assertIn("1 late reports", r); self.assertNotIn("كريم", r)
        d = self.wrote[-1]; self.assertEqual([(x["k"], x.get("late")) for x in d["reports"]], [("fix", 1)]); self.assertEqual(len(asked), 1)
        self.assertFalse(R.due(T, now + 7200)); self.assertNotIn("كريم", R.view(MASK)); self.assertIn("[ضيف]", R.view(MASK))
    def test_one_already_reported_is_not_twice(self):
        now = time.time(); R.report_in({"id": "a", "k": "fix", "at": now - 910, "said": "x"}, self.w); R.hour([talk(now - 900, "بلغي ان دي غلط", "x")], MASK, lambda p, s: {"faults": []}, self.w, now); self.assertEqual(len(R._s["d"]["reports"]), 1)
    def test_quiet_hours_cost_nothing(self):
        now = time.time(); self.assertFalse(R.due([], now)); R.hour([talk(now - 600, "الساعة كام", "تسعة")], MASK, mock.Mock(side_effect=RuntimeError("quota day")), self.w, now); self.assertEqual(self.wrote, []); self.assertFalse(R._s["busy"])
        self.assertFalse(R.due([talk(now - 30, "x")], now))
    def test_agent_side(self):
        import agent
        with mock.patch.object(agent, "_write600", self.w), mock.patch.object(agent, "house_event") as ev, mock.patch.object(agent, "diag") as dg:
            c, b = agent.farida_report_in({"id": "z", "k": "butt", "said": "كريم قال محدش كلمك"}); self.assertEqual((c, b["ok"]), (200, True)); self.assertEqual(ev.call_count, 1); self.assertNotIn("كريم", str(dg.call_args_list) + str(ev.call_args_list))
        self.assertFalse(agent.farida_oncall()); n = len(agent._fout["q"]); agent.farida_call_op(True); agent.farida_call_op(True); self.assertTrue(agent.farida_oncall()); self.assertEqual(len(agent._fout["q"]), n + 1); agent.farida_call_op(False); self.assertFalse(agent.farida_oncall())
if __name__ == "__main__": unittest.main()
