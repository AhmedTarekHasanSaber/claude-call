"""Dec 30 «لما فريدة تابلت تتحط على وضع الاجتماع … مستقبلش اي مكالمات بقى من فريدة او رن او حاجة»: nothing reaches his phone in a meeting, by the Wi-Fi or outside, and one call after it."""
import io, json, os, sys, tempfile, unittest
from contextlib import redirect_stdout
from unittest import mock
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, ".."))
import importlib.util
import farida_dnd as D, hook  # noqa: E402
_s = importlib.util.spec_from_file_location("ntfy_dnd", os.path.join(HERE, "../ntfy.py")); N = importlib.util.module_from_spec(_s); _s.loader.exec_module(N)   # (its own: other tests swap publish on the shared one)
import mcp_server  # noqa: E402


class Dnd(unittest.TestCase):
    def setUp(self):
        d = tempfile.mkdtemp(); self.meet, self.out, self.said = True, [], []
        old = (D.FILE, D.FLAG, dict(D._hooks), dict(D.S)); self.addCleanup(lambda: (setattr(D, "FILE", old[0]), setattr(D, "FLAG", old[1]), D._hooks.update(old[2]), D.S.update(old[3]), setattr(D, "H", None)))
        D.FILE, D.FLAG, D.H = d + "/held.json", d + "/flag", None; D.S["off"] = 0.0; D.BOOT[:] = [0.0, False]
        D.setup(on=lambda: self.meet, send=lambda q: N.publish("q", q), diag=self.said.append); N.GATE[0] = D.gate; N.OUTBOX.clear()
        for p in (mock.patch.object(N, "_post", side_effect=lambda s, q, t="": self.out.append((s, q)) or True), mock.patch.object(N, "phone_home", return_value=False)): p.start(); self.addCleanup(p.stop)

    def q(self, i, text, **k): return {"id": i, "title": "البيت", "question": text, "options": [], "source": "nas", "topic": "report", **k}
    def over(self, t=1000.0): self.meet = False; D.tick(t); self.assertEqual(self.out, []); return D.tick(t + 31)

    def test_nothing_rings_then_one_call(self):
        self.assertEqual(N.publish("q", self.q("a", "الكهربا رجعت")), "held"); N.publish("q", self.q("b", "الكاميرا وقفت. أحاول تاني؟", options=["أيوه"], topic="decision")); N.publish("q", self.q("c", "الكاميرا وقفت. أحاول تاني؟"))
        self.assertTrue(N.publish("st", {"kind": "x"})); self.assertEqual([s for s, _ in self.out], ["st"]); self.out.clear()   # (what he asks from his app still answers)
        self.assertEqual(N.kept("q", 0), []); self.assertFalse(D.tick(990.0)); self.assertEqual(self.out, [])
        D.H = None   # the agent began again in the middle of it
        self.assertTrue(self.over()); (s, got), = self.out; self.assertEqual((s, got["title"], got["kind"], len(N.kept("q", 0))), ("q", "بعد الاجتماع", "report", 1))
        for w in ("مكالمتين", "الكهربا رجعت", "الكاميرا وقفت", "قرارك"): self.assertIn(w, got["question"])
        self.assertFalse(os.path.exists(D.FILE)); self.assertFalse(D.tick(2000.0)); self.assertEqual(len(self.out), 1); N.publish("q", self.q("d", "بعدها")); self.assertEqual(len(self.out), 2)
        self.assertNotIn("الكهربا", " ".join(self.said))

    def test_alone_it_goes_as_it_was(self):
        a = self.q("a", "أرجّعه؟", options=["أيوه", "لأ"], decisions=["approve", "deny"], topic="alert"); N.publish("q", a); self.assertEqual(os.stat(D.FILE).st_mode & 0o777, 0o600); self.assertTrue(self.over()); self.assertEqual(self.out[0][1], {**a, "dnd": 0})

    def test_not_lost_when_it_does_not_go(self):
        N.publish("q", self.q("a", "حاجة"))
        with mock.patch.dict(D._hooks, send=lambda q: False): self.assertFalse(self.over())
        self.assertEqual(D.counts()["held_now"], 1); self.assertFalse(D.tick(1060.0)); self.assertTrue(D.tick(1092.0)); self.assertEqual(len(self.out), 1)

    def test_a_new_meeting_right_after(self):
        N.publish("q", self.q("a", "حاجة")); self.meet = False; D.tick(1000.0); self.meet = True; D.tick(1031.0); self.meet = False; self.assertFalse(D.tick(1040.0)); self.assertEqual(self.out, [])

    def test_many_and_a_chat_he_did_not_switch_on(self):
        for i in range(14): N.publish("q", self.q(f"m{i}", f"{i} " + "كلام " * 60))
        N.publish("q", self.q("z", "سر المحادثة التانية", ask_first=True)); self.assertTrue(self.over()); t = self.out[0][1]["question"]
        self.assertLess(len(t), 1500); self.assertIn("14 مكالمة", t); self.assertIn("غيرهم", t); self.assertNotIn("سر المحادثة", t)

    def test_the_chat_is_told_and_the_nas_does_not_wait(self):
        with mock.patch.object(mcp_server, "ntfy", N): r = mcp_server.call({"message": "أكمّل؟", "kind": "decision", "chat": "فريدة · التابلت"})
        self.assertIn("في اجتماع", r["content"][0]["text"]); self.assertFalse(r["isError"]); self.assertEqual(self.out, [])
        D.tick(); o = io.StringIO()
        with mock.patch.object(hook.ntfy, "publish", side_effect=AssertionError), mock.patch("sys.stdin", io.StringIO(json.dumps({"tool_name": "Bash", "tool_input": {"command": "rm -rf /x"}}))), redirect_stdout(o): hook.main()
        self.assertIn('"deny"', o.getvalue()); self.assertIn("اجتماع", o.getvalue()); self.meet = False; D.tick(); self.assertFalse(D.flagged())

    def test_a_call_that_never_passed_the_house(self):
        ans = []; q = self.q("pc1", "أكمّل الملف؟", options=["أيوه"], source="laptop"); ev = lambda i, m: json.dumps({"event": "message", "id": i, "message": m if isinstance(m, str) else json.dumps(m)}).encode() + b"\n"
        class Stop(Exception): pass
        lines = [json.dumps({"event": "open"}).encode(), ev("e1", q), ev("e2", {"id": "pc1", "cancel": True}), ev("e3", {"id": "n", "open": "https://x"}), ev("e4", {"update": True}), ev("e5", "not json"), ev("e6", q)]
        seen = []
        def opened(url, timeout=0): seen.append(url); return io.BytesIO(b"".join(l if l.endswith(b"\n") else l + b"\n" for l in lines))
        def wait(_): raise Stop
        with mock.patch.dict(D._hooks, url=lambda: "https://ntfy.test/c-q", answer=ans.append, out=lambda m: self.out.append(("q", m))), mock.patch.object(D.urllib.request, "urlopen", side_effect=lambda *a, **k: opened(*a, **k) if not seen else (_ for _ in ()).throw(OSError())):
            with self.assertRaises(Stop): D.watch(wait)
            self.assertEqual(self.out[0], ("q", {"id": "pc1", "cancel": True})); self.assertEqual((ans[0]["id"], ans[0]["answer"]), ("pc1", "__blocked__")); self.assertEqual(D.counts()["held_now"], 1); self.out.clear()
            self.meet = False; n = len(seen)
            with self.assertRaises(Stop): D.watch(wait)   # (no meeting: nobody listens there)
            self.assertEqual(len(seen), n); self.assertFalse(D.foreign(q))
        self.assertTrue(self.over()); m = self.out[0][1]; self.assertEqual((m["question"], m.get("options")), ("أكمّل الملف؟ (الرد على الكمبيوتر)", [])); self.assertNotEqual(m["id"], "pc1")   # (news: its answer is on the computer)

    def test_a_meeting_begins_as_it_is_given(self):
        N.publish("q", self.q("a", "حاجة")); self.meet = False; D.tick(1000.0); real = D._hooks["send"]
        def send(q): self.meet = True; return real(q)
        with mock.patch.dict(D._hooks, send=send): self.assertFalse(D.tick(1031.0))
        self.assertEqual((self.out, D.counts()["held_now"]), ([], 1)); self.assertTrue(self.over(2000.0)); self.assertEqual(self.out[0][1]["question"], "حاجة")

    def test_one_id_however_often_it_is_tried(self):
        two = [self.q("a", "حاجة"), self.q("b", "تانية")]; self.assertEqual(D.one(two)["id"], D.one(two)["id"]); self.assertEqual((D.one(two)["dnd"], D.one(two[:1])["dnd"]), (0, 0))

    def test_the_agent_begins_again_in_a_meeting(self):
        D.tick(); N.publish("q", self.q("a", "حاجة")); self.meet = False; D.H = None; D.booted()   # (nothing heard from the tablet yet)
        self.assertTrue(D.on()); self.assertEqual(N.publish("q", self.q("b", "تانية")), "held"); D.tick(); self.assertEqual(self.out, [])
        D.BOOT[0] -= 200; self.assertFalse(D.on()); self.assertTrue(self.over(5000.0)); self.assertEqual(len(self.out), 1)
        N.publish("q", self.q("c", "عادي")); self.assertEqual(len(self.out), 2)

    def test_the_mark_for_his_phone(self):
        self.assertEqual(D.until(1000), 2500); self.meet = False; self.assertEqual(D.until(1000), 0)
        a = open(os.path.join(HERE, "../agent.py"), encoding="utf-8").read(); self.assertIn('"dnd": farida_dnd.until()} if parts[1] == "q"', a); self.assertIn('hb["dnd"] = farida_dnd.until()', a)

    def test_the_agent_wires_it(self):
        a = open(os.path.join(HERE, "../agent.py"), encoding="utf-8").read(); self.assertIn("farida_dnd.setup(on=farida_meet.busy", a); self.assertIn("ntfy.GATE[0] = farida_dnd.gate", a)


if __name__ == "__main__": unittest.main()
