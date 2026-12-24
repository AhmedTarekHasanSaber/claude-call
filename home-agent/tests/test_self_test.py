"""self_test.py (Dec 22): the job of the tablet's silent self test goes out once, what happened comes back, all in RAM.
python3.11 -m unittest home-agent/tests/test_self_test.py"""
import json, os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import self_test as st  # noqa: E402

JOB = {"ready": True, "x": 1, "steps": [{"name": "time", "clip": "AA=="}, {"name": "joke", "clip": "BB=="}, {"name": "empty"}]}


class SelfTest(unittest.TestCase):
    def setUp(self):
        st._st.update(id=0, run="", at=0.0, given=0.0, job=None, err="", res=[], here=None); self.acts = []; self.load, st._load = st._load, lambda *a: json.loads(json.dumps(JOB))
    def tearDown(self): st._load = self.load
    def cmd(self, w): return st.cmd(w, "o/r", lambda c, a: self.acts.append((c, a)))
    def test_it_goes_out_once_and_comes_back(self):
        self.assertIn("2 sentences", self.cmd("br/job")); self.assertEqual(self.acts, [("selftest", "")])
        j = st.out(); self.assertEqual(([s["name"] for s in j["steps"]], j["ready"], "x" in j, j["name"]), (["time", "joke"], True, False, "br/job")); self.assertEqual(st.out(), {"steps": []})
        code, _ = st.took({"id": j["id"], "v": "64", "why": "", "model": "m", "ready": True, "end": "idle selftest", "junk": "z", "steps": [
            {"name": "time", "ms": {"hit": 900, "up": 950, "ask": 1200, "aloud": 2600, "sure": None}, "words": ["me: الساعة كام", "ai: تسعة"], "tools": []}, "bad"]})
        self.assertEqual(code, 200); o = json.loads(self.cmd("")); self.assertEqual((o["run"], o["id"], len(o["res"])), ("br/job", j["id"], 1))
        self.assertEqual(o["res"][0]["steps"], ["time | hit=900 up=950 ask=1200 aloud=2600 | me: الساعة كام / ai: تسعة"]); self.assertEqual(o["res"][0]["v"], "64")
        self.assertNotIn("junk", json.dumps(json.loads(self.cmd("full"))["res"]))
    def test_the_steps_asked_for_in_their_order(self):
        self.cmd("br/job joke,time"); self.assertEqual([s["name"] for s in st.out()["steps"]], ["joke", "time"])
        self.assertIn("not started", self.cmd("br/job nothing")); self.assertEqual(len(self.acts), 1)
        self.cmd("br/job time force"); j = st.out(); self.assertEqual((len(j["steps"]), j.get("force")), (1, True))
        self.cmd("br/job force"); j = st.out(); self.assertEqual((len(j["steps"]), j.get("force")), (2, True))
    def test_one_at_a_time_and_a_wrong_order(self):
        self.cmd("br/job"); self.assertIn("waiting", self.cmd("br/job")); st.out(); self.assertIn("sentences", self.cmd("br/job"))
        self.assertIn("selftest <branch>", self.cmd("../x")); self.assertEqual(st.took([])[0], 400)
        for i in range(20): st.took({"id": i, "steps": []})
        self.assertEqual(len(st._st["res"]), st.KEEP)
    def test_her_line_beside_this_box(self):
        class Fake:   # one session: the setup taken, then every ask gets a note, its words, two pieces of sound and the end
            closed = ""
            def __init__(self): self.q, self.sent = [], []
            def send(self, m):
                self.sent.append(m)
                self.q += [{"setupComplete": {}}] if "setup" in m else [{"usageMetadata": {}}, {"serverContent": {"outputTranscription": {"text": "باريس"}}}, {"serverContent": {"modelTurn": {"parts": [{"inlineData": {"data": "AA=="}}]}}},
                    {"serverContent": {"modelTurn": {"parts": [{"inlineData": {"data": "AA=="}}]}}}, {"serverContent": {"generationComplete": True}}, {"serverContent": {"turnComplete": True}}]
            def recv(self, t): return json.dumps(self.q.pop(0)).encode()
            def close(self): self.closed = "1000"
        f = Fake(); r = st.here("SECRETKEY", connect=lambda: f); self.assertEqual((len(r["asks"]), sorted(r["asks"][0]), "err" in r, f.closed), (3, ["ack", "done", "first", "last", "text", "whole"], False, "1000"))
        self.assertEqual(f.sent[0]["setup"]["generationConfig"]["speechConfig"]["voiceConfig"]["prebuiltVoiceConfig"]["voiceName"], "Kore")
        def broken(): raise ConnectionError("no way with SECRETKEY")
        r = st.here("SECRETKEY", connect=broken); self.assertIn("ConnectionError", r["err"]); self.assertNotIn("SECRETKEY", json.dumps(r))
        old, st.here = st.here, lambda key: {"door": [90], "key": len(key)}
        try:
            self.assertIn("her line", st.cmd("net", "o/r", lambda c, a: self.acts.append((c, a)), "K" * 5)); self.assertEqual(self.acts, [("selftest", "")])
            j = st.out(); self.assertEqual((j["net"], j["steps"]), (1, [])); st.took({"id": j["id"], "v": "75", "net": {"lan": [4], "voice": []}, "steps": []})
            for _ in range(50):
                if st._st["here"]: break
                st.time.sleep(0.02)
            o = json.loads(self.cmd("full")); self.assertEqual((o["res"][0]["net"]["lan"], o["here"]["door"], o["here"]["key"]), ([4], [90], 5))
            self.assertIn("waiting", self.cmd("net") + self.cmd("net bare,blob")); self.assertEqual(st.out()["net"], 1); self.cmd("net bare,blob"); self.assertEqual(st.out()["net"], {"kinds": ["bare", "blob"]}); self.assertIn("selftest <branch>", self.cmd("net what"))
            self.assertIn("her line", self.cmd("room")); j = st.out(); self.assertEqual((j["net"], j["steps"]), ({"room": 5}, []))
            st._st["here"] = None; self.assertIn("her line", self.cmd("still")); j = st.out(); self.assertEqual((j["net"], j["steps"]), ({"still": 15}, [])); st.time.sleep(0.05); self.assertIsNone(st._st["here"])
        finally: st.here = old


if __name__ == "__main__": unittest.main()
