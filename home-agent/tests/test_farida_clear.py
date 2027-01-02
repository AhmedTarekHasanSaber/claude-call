import os, subprocess, sys, tempfile, unittest
from unittest import mock
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import agent, farida_clear as C

def pic(vf=""):   # a detailed square, then the same one blurred / darker
    return subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc2=s=192x192:d=1", "-frames:v", "1", "-vf", "format=yuvj420p" + vf, "-q:v", "3", "-f", "image2pipe", "-c:v", "mjpeg", "-"], capture_output=True).stdout
SHARP, BLUR, DARK = pic(), pic(",gblur=sigma=6"), pic(",eq=brightness=-0.25:contrast=0.5")

class Clear(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.TemporaryDirectory(); self.addCleanup(self.d.cleanup); C.seen.clear(); C.S.update(busy="", last="", gone=0)
        for o, k, v in ((C, "PATH", "clear.json"), (agent, "FARIDA_PICS", "pics"), (agent, "FARIDA_PEOPLE", "people.json")):
            m = mock.patch.object(o, k, os.path.join(self.d.name, v)); m.start(); self.addCleanup(m.stop)
        m = mock.patch.dict(agent._FARIDA_MEM, {"list": None, "wrote": 0, "dirty": False}); m.start(); self.addCleanup(m.stop); os.makedirs(agent.FARIDA_PICS)
        m = mock.patch.object(agent, "diag", lambda *a, **k: None); m.start(); self.addCleanup(m.stop)

    def put(self, k, b): open(os.path.join(agent.FARIDA_PICS, k + ".jpg"), "wb").write(b)
    def eyes(self, js, **k): return [[] if j == b"\xff\xd8\xffnone" else [{"s": .9, "w": 110, "b": [40, 40, 110, 110], "e": []}] for j in js]

    def test_sharp_blurred_dark(self):
        a, b, c = (x["f"] for x in C.measure([SHARP, BLUR, DARK], self.eyes)); self.assertGreater(a, 3 * b); self.assertGreater(c, 2 * b)
        self.assertEqual(C.measure([b"\xff\xd8\xffnone"], self.eyes), [{"s": 0.0, "w": 0, "f": 0.0}]); self.assertIsNone(C.measure([SHARP], lambda j: None))

    def test_a_face_that_fills_its_picture(self):   # missed as it is, found with a border round it
        n = []; eyes = lambda js: n.append(len(js)) or [[{"s": .9, "w": 110, "b": [136, 136, 110, 110], "e": []}] if len(n) == 2 and i == 0 else [] for i, j in enumerate(js)]
        a, b = C.measure([SHARP, BLUR], eyes); self.assertEqual((a["s"], a["w"], b["s"], n), (.9, 110, 0.0, [2, 2])); self.assertGreater(a["f"], 5)
        self.assertIsNone(C.measure([SHARP], lambda js: [[]] if not n.append(0) and len(n) == 3 else None))   # the eyes went away in the middle: not «no face»

    def test_his_line(self):   # «تسيب لكل شخص أحسن صور عنده نسبه التعرف فيها عالوجه فوق ال ٥٠% على الأقل، عشان محدش يفضل من غير صور»
        m = {"s": .8, "w": 100, "f": 10}; l = {**C.LINE, "s": .9}; self.assertFalse(C.bad(m, 51, l)); self.assertTrue(C.bad(m, 50, l)); self.assertFalse(C.bad({**m, "s": 0}, 99, l)); self.assertTrue(C.bad({**m, "s": 0}, 50, C.LINE)); self.assertFalse(C.bad({**m, "s": .95}, 20, l))
        C.seen.update(a=m, b=m, c=m); self.assertEqual(C.worst(["a", "b", "c"], {"a": 10, "b": 40, "c": 0}, l), ["a", "c"])

    def test_the_best_one_stays_and_the_rest_never_come_back(self):
        e = [[float(i == j) for j in range(128)] for i in range(3)]
        agent._farida_people_save([{"id": "p1", "name": "هدى", "role": "family", "lk": ["lgood1", "lblur1", "lnone1"], "emb": e}, {"id": "p2", "name": "كريم", "role": "guest", "lk": ["lblur2", "lnone2"], "emb": e[:2]}, {"id": "p3", "name": "ليلى", "role": "guest", "lk": ["lwait1"], "emb": e[:1]}])
        for k, b in (("lgood1", SHARP), ("lblur1", BLUR), ("lnone1", b"\xff\xd8\xffnone"), ("lblur2", BLUR), ("lnone2", b"\xff\xd8\xffnone")): self.put(k, b)
        with mock.patch.object(agent.cam_eyes, "look_faces", self.eyes):
            self.assertEqual(agent.farida_clear_run(True), 0); self.assertEqual(len(C.seen), 5)   # (only measured: no line yet)
            f = (C.seen["lgood1"]["f"] + C.seen["lblur1"]["f"]) / 2
            self.assertIn("go 2", agent._farida_clear_cmd("try s=.8 f=%s" % f)); self.assertEqual(C.line()["on"], 0)
            C.keep({**C.LINE, "on": 1, "s": .8, "f": f}); C.seen.clear(); self.assertEqual(agent.farida_clear_run(), 0); self.assertEqual(len(agent._farida_people()[0]["lk"]), 3); C.seen.clear()   # (not before the big first look)
            with mock.patch.object(C.farida_name, "_ssh", lambda *a, **k: (1, b"")): self.assertEqual(agent.farida_clear_run(True), 0); self.assertEqual(len(agent._farida_people()[0]["lk"]), 3); C.seen.clear()   # the HDDs say no: nothing goes
            sent = []
            with mock.patch.object(C.farida_name, "_ssh", lambda c, b=b"", **k: sent.append((c, b)) or (0, str(len(b)).encode())): self.assertEqual(agent.farida_clear_run(True), 3)
            import io, json, tarfile
            tf = tarfile.open(fileobj=io.BytesIO(sent[0][1])); self.assertEqual(sorted(tf.getnames()), ["lblur1.jpg", "lnone1.jpg", "lnone2.jpg", "who.json"]); self.assertEqual([x["e"] for x in json.load(tf.extractfile("who.json"))], [e[1], e[2], e[1]]); self.assertEqual(C.line()["first"], 1)
            gone = []; ssh = lambda c, b=b"", **k: gone.append(c) or (0, b""); t = C.line()["held"]; self.assertFalse(C.empty(ssh, t + 6 * 86400)); self.assertEqual(gone, []); self.assertTrue(C.empty(ssh, t + 8 * 86400)); self.assertIn("farida-name/cleared", gone[0]); self.assertFalse(C.empty(ssh, t + 9 * 86400))
        a, b, c = agent._farida_people(); self.assertEqual((a["lk"], a["emb"], sorted(a["drop"])), (["lgood1"], e[:1], ["lblur1", "lnone1"])); self.assertEqual(b["lk"], ["lblur2"]); self.assertEqual(c["lk"], ["lwait1"])   # nobody is left with none
        self.assertEqual(sorted(os.listdir(agent.FARIDA_PICS)), ["lblur2.jpg", "lgood1.jpg"])
        with mock.patch.object(agent.cam_eyes, "look_faces", lambda *a, **k: None): self.put("lwait1", SHARP); self.assertEqual(agent.farida_clear_run(), 0); self.assertNotIn("lwait1", C.seen)   # the eyes are away: at the next look
        self.assertNotRegex(agent._farida_clear_cmd(""), "هدى|كريم|lblur")

if __name__ == "__main__": unittest.main()
