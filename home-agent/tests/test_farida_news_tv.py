"""His bulletin on the TV (Dec 31): only by his word, from the story she was at; drawn in RAM; the TV noted and put back; a camera's event has it first."""
import os, shutil, subprocess, sys, tempfile, threading, time, unittest
from unittest import mock
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import farida_news as N, farida_news_tv as T

def ogg(k, s=1): subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", f"sine=300:d={s}", "-c:a", "libopus", N._path(k + ".ogg")], check=True)
A, B, C, P = "a" * 16, "b" * 16, "c" * 16, "d" * 16
L = [{"k": "hello", "h": "صباح الخير", "s": [A], "pic": "", "src": ""}, {"k": "house", "h": "البيت من امبارح بالليل", "s": [B], "pic": "", "src": "", "priv": 1, "prints": [{"id": P, "t": 1798700000}]},
     {"k": "ai", "id": "e" * 16, "h": "نموذج جديد {\\b1} من شركة", "s": [A, C], "pic": P, "src": "موقع"}]

@unittest.skipUnless(shutil.which("ffmpeg"), "no ffmpeg")
class TV(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp(); self.addCleanup(shutil.rmtree, self.d, True); os.makedirs(self.d + "/n")
        self.calls, self.log, self.org, self.focus = [], [], {}, "com.google.launcher/x"
        for p in (mock.patch.object(N, "DIR", self.d + "/n"), mock.patch.object(N, "view", lambda *a, **k: {"ready": True, "items": [dict(x) for x in L]}), mock.patch.object(T, "SPARE", 0)): p.start(); self.addCleanup(p.stop)
        for k in (A, B, C): ogg(k)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "color=red:s=640x360:d=1", "-frames:v", "1", N._path(P + ".jpg")], check=True)
        def tv(*a):
            self.calls.append(a)
            if a[0] == "focus": return self.focus
            if a[0] == "clipwith": self.focus = a[1] + "/player"; self.url = a[2]
            if a[0] == "close": self.focus = "com.google.launcher/x"
            return ""
        def take(why): self.org.clear(); self.org.update(by=why, t=time.time(), before="com.plexapp.android/x"); self.calls.append(("take",))
        T.setup(tv=tv, base=lambda: "http://nas:1", diag=self.log.append, hold=lambda: False, take=take, restore=lambda w: (self.calls.append(("restore",)), self.org.clear()), release=lambda w: self.calls.append(("release",)),
                player=lambda: "vlc", wake=lambda: "", origin=lambda: self.org, room=lambda: self.d, vol=lambda v: self.calls.append(("vol", v)), keep=lambda: None)
        T._st.update(on=False, stop=False, key="", till=0.0, now=None, why="", bad={})
        self.nap = T.time.sleep; p = mock.patch.object(T.time, "sleep", lambda s: self.nap(min(s, .05))); p.start(); self.addCleanup(p.stop)

    def over(self, t=60):
        end = time.time() + t
        while T._st["on"] and time.time() < end: self.nap(.05)
        self.assertFalse(T._st["on"]); return self.log[-1]

    def test_drawn_ahead_and_swept(self):
        old = os.path.join(T.folder(), "f" * 16 + ".ts"); open(old, "w").close()
        self.assertEqual(T.ahead(), 3, T._st["why"]); self.assertFalse(os.path.exists(old))
        f = [T.make(x, i, 3) for i, x in enumerate(L)]; self.assertAlmostEqual(T._dur(f[2]), 2.6, delta=.3); self.assertEqual(self.calls, [], "never on the TV by itself")
        self.assertNotIn("{\\b1}", T.ass(L[2], 2, 3, 5))   # (a site's words are only words)
        g = T.make(L[2], 1, 2, True); self.assertEqual(g, f[2], "he is waiting: the same story from another place in the bar"); h = T.make(L[2], 1, 2); self.assertNotEqual(h, f[2]); self.assertFalse(os.path.exists(f[2]))
        with mock.patch.object(T, "SPARE", 1 << 60): self.assertEqual(T.ahead(), 0); self.assertFalse([x for x in os.listdir(T.folder()) if x.endswith(".ts")], "the cameras need the room")

    def test_a_story_that_fails_isnt_tried_for_ever(self):
        with mock.patch.object(T, "_run", side_effect=OSError) as r:
            for _ in range(5): T.ahead()
            self.assertLessEqual(r.call_count, 2 * 3)

    def test_stopped_or_taken_before_it_began(self):
        gate = threading.Event(); T.ahead(); T.setup(wake=lambda: gate.wait(20) and ""); T.post({"tv": 1}); self.nap(.3); T.post({"tv": 0}); self.assertEqual(T.post({"tv": 1}), {"ok": False, "why": "stopping"}); self.nap(.3)
        self.assertNotIn(("restore",), self.calls, "not while the TV is still waking"); gate.set(); self.assertIn("stopped", self.over()); self.assertIn(("restore",), self.calls); self.assertFalse([c for c in self.calls if c[0] == "clipwith"])
        gate.clear(); self.calls.clear(); T.post({"tv": 1}); self.nap(.3); self.org["by"] = "live view"; gate.set(); self.assertIn("camera", self.over()); self.assertFalse([c for c in self.calls if c[0] in ("clipwith", "restore", "vol")]); self.assertIn("camera", T.post({"tv": "?"})["why"])

    def test_to_its_end_and_back_as_it_was(self):
        T.ahead(); self.assertEqual(T.post({"tv": 1, "at": "house"}), {"ok": True, "why": ""})
        while not T._st["now"] and T._st["on"]: self.nap(.01)
        self.assertEqual([k for k, _ in T._st["now"][1]], ["house", "e" * 16]); p = self.url[len("http://nas:1"):]; self.assertTrue(T.film(p)); self.assertIsNone(T.film("/newstv/" + "0" * 32 + ".mp4"))
        self.assertAlmostEqual(T._dur(T.film(p)), sum(s for _, s in T._st["now"][1]), delta=.4)
        self.focus = "com.google.launcher/x"; self.over(); self.assertIn(("restore",), self.calls); t0 = time.time()
        while os.path.exists(os.path.join(T.folder(), "now.mp4")) and time.time() - t0 < 5: time.sleep(.02)   # (thrown away a moment after the TV is put back)
        self.assertIsNone(T.film(p)); self.assertFalse(os.path.exists(os.path.join(T.folder(), "now.mp4")))
        self.assertIn(("vol", 20), self.calls)

    def test_his_word_ends_it(self):
        T.ahead(); T.post({"tv": 1})
        while not T._st["now"]: self.nap(.01)
        r = T.post({"tv": 0}); self.assertTrue(r["was"]); self.assertEqual(r["at"], "hello"); self.assertIn("stopped", self.over()); self.assertIn(("close", "vlc"), self.calls); self.assertIn(("restore",), self.calls); self.assertFalse(T.post({"tv": 0})["was"])

    def test_the_cameras_first(self):
        self.org.update(by="clips", t=time.time()); self.assertEqual(T.post({"tv": 1}), {"ok": False, "why": "cameras"}); self.org.clear()
        T.ahead(); T.post({"tv": 1})
        while not T._st["now"]: self.nap(.01)
        self.org["by"] = "clips"; self.assertIn("camera", self.over()); self.assertNotIn(("restore",), self.calls); self.assertNotIn(("close", "vlc"), self.calls)

    def test_he_opened_something_else(self):
        T.ahead(); T.post({"tv": 1})
        while not T._st["now"]: self.nap(.01)
        self.focus = "com.netflix/x"; self.assertIn("something else", self.over()); self.assertIn(("release",), self.calls); self.assertNotIn(("restore",), self.calls)

    def test_a_tv_that_wont_wake(self):
        T.setup(wake=lambda: "the TV wouldn't wake"); T.ahead(); T.post({"tv": 1}); self.assertIn("wake", self.over()); self.assertFalse([c for c in self.calls if c[0] == "clipwith"]); self.assertIn(("restore",), self.calls)

    def test_the_vote_door(self):
        N.setup(ontv=T.post)
        try: self.assertEqual(N.vote({"tv": 0})[0], 200)
        finally: N.setup(ontv=None)
        self.assertEqual(N.vote({"tv": 1}), (200, {"ok": False, "why": "no tv"}))

    # Dec 31 (he said «لما اطلب من اي فريده تشغلي نشره الاخبار عالتلفزيون»): the order as the phone's and the car's Farida send it
    def test_what_is_this_order(self):
        for t in ("شغل نشرة الأخبار على التلفزيون", "تشغيل نشرة الأخبار على تلفزيون الصالة", "شغّلي النشرة عالتلفزيون", "افتح التلفزيون وشغل نشرة أخبار فريدة", "عايز نشرة الأخبار على التليفزيون", "اعرض النشرة المسائية على شاشة التلفزيون",
                  "شغل الأخبار على التلفزيون\n(كلامه زي ما اتكتب أوتوماتيك: «يا فريدة مش سامعة»)", "Play the news bulletin on the TV"): self.assertEqual(T.said(t), "on", t)
        for t in ("شغل قناة الجزيرة على التلفزيون", "شغل قناة الأخبار على التلفزيون", "شغل فيلم على التلفزيون", "إيه الأخبار", "شغل النشرة", "هي النشرة شغالة على التلفزيون؟", "ماتشغلش النشرة على التلفزيون", "شغل النشرة على التلفزيون الساعة 9",
                  "وريني الكاميرات على التلفزيون", "اقفل النشرة", "شغل النشرة على تلفزيون الأوضة", "قولي أخبار البيت", "", None): self.assertIsNone(T.said(t), t)
        T._st["on"] = True; self.assertEqual(T.said("اقفل النشرة اللي على التلفزيون"), "off"); self.assertIsNone(T.said("اقفل التلفزيون")); T._st["on"] = False

    def test_done_and_looked_at(self):
        with mock.patch.object(N, "EVE", 25):
            self.assertIsNone(T.order("شغل فيلم على التلفزيون")); self.assertEqual(self.calls, []); T.ahead()
            ok, w = T.order("شغل نشرة الأخبار على التلفزيون"); self.assertTrue(ok, w); self.assertTrue(T._st["now"]); self.assertEqual([k for k, _ in T._st["now"][1]][:2], ["hello", "house"], "the tablet's own, from its beginning")
            self.assertTrue(T.order("وقف النشرة اللي على التلفزيون")[0]); self.over()
            self.org.update(by="live view"); ok, w = T.order("شغل النشرة على التلفزيون"); self.assertFalse(ok); self.assertIn("الكاميرات", w); self.org.clear()
            T.setup(hold=lambda: True); ok, w = T.order("شغل النشرة على التلفزيون"); self.assertFalse(ok); self.assertIn("اجتماع", w); T.setup(hold=lambda: False)
            T.setup(wake=lambda: "the TV wouldn't wake"); ok, w = T.order("شغل النشرة على التلفزيون"); self.assertFalse(ok); self.assertIn("مارضيش", w); self.over()
        self.calls.clear()
        with mock.patch.object(N, "EVE", 0): ok, w = T.order("شغل النشرة على التلفزيون"); self.assertFalse(ok); self.assertIn("مش جاهزة", w); self.assertEqual(self.calls, [], "the evening's isn't written yet: the morning's isn't put for it")

    def test_the_house_takes_it_before_its_claude(self):
        import agent as A
        with mock.patch.object(A, "run_claude", return_value=("x", "s")) as cl, mock.patch.object(A, "report") as rep, mock.patch.object(A, "_farida_out_add") as out, mock.patch.object(A, "_farida_listens", return_value=True), mock.patch.object(A.farida_car, "answer") as car, mock.patch.object(A.farida_car, "listens", return_value=True):
            with mock.patch.object(T, "order", return_value=(True, "شغالة")): A.handle("شغل النشرة على التلفزيون"); rep.assert_not_called(); A.handle("x", origin="farida", cid="1"); out.assert_called_once_with("answer", "شغالة", "1"); A.handle("x", origin="car", cid="2"); car.assert_called_once_with("شغالة", "2")
            with mock.patch.object(T, "order", return_value=(False, "لأ")): A.handle("x"); rep.assert_called_once_with("لأ", None)
            cl.assert_not_called(); A.handle("شغل فيلم على التلفزيون"); self.assertEqual(cl.call_count, 1)

    def test_a_persons_phone(self):
        got = []; N.setup(ontv=lambda o, his=True: got.append(his) or {"ok": True})
        try: N.vote({"tv": 1, "_kid": True}); N.vote({"tv": 1})
        finally: N.setup(ontv=None)
        self.assertEqual(got, [False, True]); seen = []
        with mock.patch.object(N, "view", lambda *a, **k: seen.append(k) or {"ready": False}): T.start("", False); T.start()
        self.assertEqual(seen, [{"house": False, "cams": False, "his": False}, {}], "nothing that is his alone when somebody else asks")

if __name__ == "__main__": unittest.main()
