"""Dec 22 «فريدة · اسمها»: the trainer (farida_name_train.py) end to end on made-up sounds, with the tablet's own two
models read out of an APK-like zip. It needs numpy + onnxruntime (the training container has them; the NAS agent's own
image doesn't): skipped without them. Run with a venv that has both:  <venv>/bin/python -m unittest tests.test_farida_name_train"""
import json, os, sys, tempfile, unittest, zipfile
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
VENDOR = os.path.join(os.path.dirname(__file__), "..", "..", "farida", "app", "src", "main", "assets", "vendor")
try:
    import numpy as np, onnxruntime  # noqa: F401
    HAVE = True
except ImportError: HAVE = False


@unittest.skipUnless(HAVE, "numpy + onnxruntime only in the training container")
class Trainer(unittest.TestCase):
    def test_takes_to_a_model_the_tablet_can_run(self):
        import farida_name_train as T
        d = tempfile.mkdtemp(); apk = os.path.join(d, "farida.apk")
        with zipfile.ZipFile(apk, "w") as z:
            for n in ("oww-mel.onnx", "oww-emb.onnx"): z.write(os.path.join(VENDOR, n), "assets/vendor/" + n)
        r = np.random.default_rng(1)
        def word(f0, f1, dur, amp):
            n = int(16000 * 2.5); t = np.arange(n) / 16000; s = .5 + r.uniform(-.1, .2)
            env = ((t > s) & (t < s + dur)).astype(float)
            ph = 2 * np.pi * np.cumsum(np.interp(t, [s, s + dur], [f0, f1])) / 16000
            return (amp * env * (np.sin(ph) + .5 * np.sin(2 * ph)) + r.standard_normal(n) * 30).astype(np.float32)
        takes = [("pos", word(220, 380, .7, 3000 * r.uniform(.4, 1.4))) for _ in range(10)] + \
                [("neg", word(600, 900, .5, 3000)) for _ in range(4)]
        bag = [__import__("base64").b64encode(np.clip(r.standard_normal(96) * 40, -127, 127).astype(np.int8).tobytes()).decode() for _ in range(6)]
        m, thr, rep = T.run(takes, [bag] * 6, apk, aug=1, epochs=4, log=lambda *a: None)
        out = T.export(m, thr, rep)
        self.assertEqual((out["W"], out["H"], len(out["w1"]), len(out["b1"]), len(out["w2"])), (10, 32, 10 * 96 * 32, 32, 32))
        self.assertTrue(.5 <= out["thr"] <= .95)
        for k in ("ta", "fa_h", "neg_min", "pos_mid", "neg_top", "pos", "neg", "bags"): self.assertIn(k, out["rep"])
        self.assertEqual((out["rep"]["pos"], out["rep"]["neg"], out["rep"]["bags"]), (10, 4, 6))
        json.dumps(out)   # plain JSON (no numpy left in it)
        # the voice found in a take, and the tablet's window padding
        s0, s1 = T.voice_span(word(220, 380, .7, 3000))
        self.assertTrue(.35 < s0 < .75 and .6 < s1 - s0 < .8)
        E = np.arange(3 * 96, dtype=np.float32).reshape(3, 96)
        Xw = T.windows(E)
        self.assertEqual(Xw.shape, (3, 960)); self.assertTrue((Xw[0][:96] == E[0]).all() and (Xw[2][-96:] == E[2]).all())

if __name__ == "__main__":
    unittest.main()
