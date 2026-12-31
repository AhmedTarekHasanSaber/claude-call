"""the picture of a camera's event (farida_prints.py): made-up eyes; real ffmpeg when it is here"""
import os, shutil, subprocess, sys, tempfile, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import farida_prints as P


class Eyes:
    """a person walks in at 10 s, is nearest at 20 s (his face to the camera at 20.5), gone at 26 s"""
    PERSON_MIN = .45
    def __init__(self, mode=""): self.mode = mode
    def frames(self, fp, span, n=0, ss=0.0): return [(fp, ss + (i + .5) * span / n) for i in range(n)]
    def look(self, l):
        if self.mode == "down": return None
        out = []
        for fp, t in l:
            g = {"p": 0.1, "n": 0, "sz": [1920, 1080]}
            if self.mode != "nobody" and fp == "door" and 10 < t < 26:
                h = 260 + 50 * (8 - abs(t - 20)); g = {"p": .9, "n": 1, "sz": [1920, 1080], "b": [900, 300, h * .4, h]}
                if self.mode == "old": del g["b"]
            out.append(g)
        return out
    def look_faces(self, l): return [[{"s": .9, "b": [960, 330, 70, 80]}] if 20.2 < t < 20.9 else [] for _f, t in l]


class Prints(unittest.TestCase):
    CL = [{"fp": "yard", "ss": 0, "span": 40}, {"fp": "door", "ss": 0, "span": 40}]
    def go(self, mode="", sharp=lambda j: 9000):
        e = Eyes(mode); return P.best(self.CL, e, lambda fp, ss, span, n=9: e.frames(fp, span, n, ss), lambda j, b, sz: b"x" * int(sharp(j)))
    def test_the_nearest_with_a_face(self):
        r = self.go(); self.assertEqual(r[1]["fp"], "door"); self.assertGreater(r[2], 20.2); self.assertLess(r[2], 20.9); self.assertGreater(r[3]["face"], .5)
    def test_a_blurred_one_gives_way(self):
        r = self.go(sharp=lambda j: 5000 if 20.2 < j[1] < 20.9 else 40000); self.assertFalse(20.2 < r[2] < 20.9); self.assertTrue(17 < r[2] < 23)
    def test_nobody_and_no_eyes(self):
        self.assertIsNone(self.go("nobody")); self.assertIs(self.go("down"), False); self.assertIs(self.go("old"), False)
    def test_the_square(self):
        for b in ([0, 0, 100, 300], [1800, 700, 120, 380], [400, 0, 700, 1080], [900, 500, 20, 50]):
            x, y, s = P.square(b, [1920, 1080]); self.assertTrue(x >= 0 and y >= 0 and x + s <= 1920 and y + s <= 1080); cx = b[0] + b[2] / 2; self.assertTrue(x <= cx <= x + s); self.assertGreaterEqual(s, 1080 * P.SIDE - 1)
    @unittest.skipUnless(shutil.which("ffmpeg"), "no ffmpeg")
    def test_real_frames(self):
        with tempfile.TemporaryDirectory() as d:
            fp = os.path.join(d, "a.mp4"); subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc2=s=1280x720:r=15:d=8", "-pix_fmt", "yuv420p", fp], check=True)
            l = P.whole(fp, 2, 3); self.assertEqual(len(l), 9); b = P.cut(l[4], [500, 200, 120, 300], [1280, 720]); self.assertEqual(b[:3], b"\xff\xd8\xff")
            q = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=width,height", "-of", "csv=p=0", "-f", "mjpeg", "-i", "pipe:0"], input=b, capture_output=True).stdout.decode().strip(); self.assertEqual(q, "720,720")

    def test_an_events_own_clips(self):   # Dec 31: a clip's json has no end: every event had «0 clips»
        import json; from unittest import mock; import agent
        with tempfile.TemporaryDirectory() as d, mock.patch.object(agent, "CLIPS", d), mock.patch.object(agent, "clip_meta", lambda n: {"face_a.mp4": (1000, 1030, "A"), "face_b.mp4": (1040, 1070, "B"), "face_c.mp4": (900, 930, "C"), "face_d.mp4": (1500, 1530, "D")}[n]):
            for n, s in (("a", 1000), ("b", 1040), ("c", 900), ("d", 1500), ("gone", 1010)):
                json.dump({"start": s, "camera": n}, open(os.path.join(d, f"face_{n}.json"), "w"))
                if n != "gone": open(os.path.join(d, f"face_{n}.mp4"), "w").close()
            agent_e = {"k": "mix-1.mp4", "t": 1000.0, "end": 1070.0}
            json.dump({"start": 1000, "end": 1070, "clips": ["face_a.mp4", "face_gone.mp4"]}, open(os.path.join(d, "mix-1.json"), "w"))
            self.assertEqual(agent._news_clips(agent_e), ["face_a.mp4", "face_b.mp4"])
            os.remove(os.path.join(d, "mix-1.json")); self.assertEqual(agent._news_clips(dict(agent_e, k="mix-1.mp4")), ["face_a.mp4", "face_b.mp4"])
            self.assertEqual(agent._news_clips({"k": "face_d.mp4", "t": 1500.0, "end": 1530.0}), ["face_d.mp4"])


if __name__ == "__main__": unittest.main()
