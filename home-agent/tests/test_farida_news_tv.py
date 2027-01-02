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
        self.snd = []; self.calls, self.log, self.org, self.focus = [], [], {}, "com.google.launcher/x"
        for p in (mock.patch.object(N, "DIR", self.d + "/n"), mock.patch.object(N, "view", lambda *a, **k: {"ready": True, "items": [dict(x) for x in L]}), mock.patch.object(T, "SPARE", 0)): p.start(); self.addCleanup(p.stop)
        for k in (A, B, C): ogg(k)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "color=red:s=640x360:d=1", "-frames:v", "1", N._path(P + ".jpg")], check=True)
        def tv(*a):
            self.calls.append(a)
            if a[0] == "focus": return self.focus
            if a[0] == "dreamstate": return "wake=Awake dream=0 top=" + getattr(self, "top", "?")
            if a[0] == "clipwith": self.focus = a[1] + "/player"; self.url = a[2]
            if a[0] == "close": self.focus = "com.google.launcher/x"
            return ""
        def take(why): self.org.clear(); self.org.update(by=why, t=time.time(), before="com.plexapp.android/x"); self.calls.append(("take",))
        T.setup(tv=tv, base=lambda: "http://nas:1", diag=lambda t: (self.snd if "its sound" in t else self.log).append(t), hold=lambda: False, take=take, restore=lambda w: (self.calls.append(("restore",)), self.org.clear()), release=lambda w: self.calls.append(("release",)),
                player=lambda: "vlc", wake=lambda: "", origin=lambda: self.org, room=lambda: self.d, vol=lambda v: self.calls.append(("vol", v)), keep=lambda: None)
        T._st.update(on=False, stop=False, key="", till=0.0, now=None, why="", bad={}, line=[], cut=None, more=None, films={}, his=True)
        self.nap = T.time.sleep; p = mock.patch.object(T.time, "sleep", lambda s: self.nap(min(s, .05))); p.start(); self.addCleanup(p.stop)

    def over(self, t=60):
        end = time.monotonic() + t   # (real seconds: a test that runs the clock ahead would end this wait at once)
        while T._st["on"] and time.monotonic() < end: self.nap(.05)
        self.assertFalse(T._st["on"]); return self.log[-1]

    def test_drawn_ahead_and_swept(self):
        old = os.path.join(T.folder(), "f" * 16 + ".ts"); open(old, "w").close()
        self.assertEqual(T.ahead(), 3, T._st["why"]); self.assertFalse(os.path.exists(old))
        f = [T.make(x, i, 3) for i, x in enumerate(L)]; self.assertAlmostEqual(T._dur(f[2]), 2.6, delta=.3); self.assertEqual(self.calls, [], "never on the TV by itself")
        self.assertNotIn("{\\b1}", T.ass(L[2], 2, 3, 5))   # (a site's words are only words)
        g = T.make(L[2], 1, 2, True); self.assertEqual(g, f[2], "he is waiting: the same story from another place in the bar"); h = T.make(L[2], 1, 2); self.assertNotEqual(h, f[2]); self.assertFalse(os.path.exists(f[2]))
        with mock.patch.object(T, "SPARE", 1 << 60): self.assertEqual(T.ahead(), 0); self.assertFalse([x for x in os.listdir(T.folder()) if x.endswith(".ts")], "the cameras need the room")

    def test_the_way_on_the_map_and_louder(self):   # Jan 2: «الخريطه مش بتظهر», «الصوت واطي جدا»
        j = subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "color=green:s=1180x800:d=1", "-frames:v", "1", "-f", "mjpeg", "-"], capture_output=True).stdout; q = lambda n, **k: {"who": "him", "n": n, "min": 40, "usual": 30, "km": 9, "why": "accident", "lv": "slow", **k}
        x = {"k": "road", "h": "الطريق", "s": [A, C], "pic": "", "src": "TomTom", "road": {"t": 1, "l": [q("شغلك", m="1" * 16, c=30, alt={"min": 20, "via": "المحور"}), q("مشوار سلمى", m="", c=10)], "no": [{"n": "مشوار هنا", "t": "المكان المختار بعيد"}]}}
        w = T._ways(x, 8); self.assertEqual([(a, b) for a, b, _ in w], [(0, 6), (6, 9)]); t = T.ass(x, 0, 3, 8); [self.assertIn(y, t) for y in ("طريق أسرع: 20 دقيقة من المحور", "مشوار سلمى", "مشوار هنا: المكان المختار بعيد", "حادثة")]
        with mock.patch.dict(T.farida_road._st["pics"], {"1" * 16: j}): f = T.make(x, 0, 3); self.assertTrue(f, T._st["why"])
        p = subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-frames:v", "1", "-vf", "select=gte(n\\,20),crop=20:20:500:300,scale=1:1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True).stdout; self.assertGreater(p[1], p[0] + 60, "the map is there")
        y = dict(x, road={"t": 1, "l": [q("شغلك", m=""), q("مشوار سلمى")]}); self.assertEqual(T._ways(y, 8), []); self.assertNotEqual(T.sig(x), T.sig(dict(x, road=dict(x["road"], no=[])))); self.assertTrue(T.make(y, 0, 3), T._st["why"])
        r = subprocess.run(["ffmpeg", "-hide_banner", "-i", f, "-vn", "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr; import re; self.assertAlmostEqual(float(re.findall(r"I:\s+(\S+) LUFS", r)[-1]), T.LOUD, delta=1.6); self.assertLess(float(re.findall(r"Peak:\s+(\S+)", r)[-1]), -.8)

    def test_a_story_that_fails_isnt_tried_for_ever(self):
        with mock.patch.object(T, "_run", side_effect=OSError) as r:
            for _ in range(5): T.ahead()
            self.assertLessEqual(r.call_count, 2 * 3)

    def test_stopped_or_taken_before_it_began(self):
        gate = threading.Event(); T.ahead(); T.setup(wake=lambda: gate.wait(20) and ""); T.post({"tv": 1}); self.nap(.3); T.post({"tv": 0}); self.assertEqual(T.post({"tv": 1}), {"ok": False, "why": "stopping"}); self.nap(.3)
        self.assertNotIn(("restore",), self.calls, "not while the TV is still waking"); gate.set(); self.assertIn("stopped", self.over()); self.assertIn(("restore",), self.calls); self.assertFalse([c for c in self.calls if c[0] == "clipwith"])
        gate.clear(); self.calls.clear(); T.post({"tv": 1}); self.nap(.3); self.org["by"] = "live view"; gate.set(); self.assertIn("camera", self.over()); self.assertFalse([c for c in self.calls if c[0] in ("clipwith", "restore", "vol")]); self.assertIn("camera", T.post({"tv": "?"})["why"])

    def test_a_player_that_didnt_come_up(self):   # Jan 2, 2027: the remote's INFO key, twice, and nothing on the TV
        real, n, now = T._h["tv"], [0], time.time
        def tv(*a):
            if a[0] == "clipwith": n[0] += 1; self.url = a[2]; self.calls.append(a); return "playing in vlc: http://nas:1/x · Warning: Activity not started" if n[0] <= lost else real(*a)
            return "01-02 10:33:20.1 I/ClaudeTV( 991): clip error: " + "a" * 32 + ".mp4 http://nas:1/x" if a[0] == "tvlog" else real(*a)
        k = [0.0]; T.ahead(); T.setup(tv=tv)
        with mock.patch.object(T.time, "time", lambda: now() + k[0]), mock.patch.object(T.time, "sleep", lambda s: (k.__setitem__(0, k[0] + s), self.nap(.01))):
            lost = 1; T.post({"tv": 1}); t = now()
            while not T._st["now"] and T._st["on"] and now() - t < 30: self.nap(.01)
            self.assertTrue(T._st["now"], "the second time it came"); self.assertEqual(n[0], 2); self.assertIn(("close", "vlc"), self.calls); self.focus = "com.google.launcher/x"; self.over()
            lost, n[0] = 9, 0; self.log.clear(); self.focus = "com.google.launcher/x"; T.post({"tv": 1}); self.assertIn("no player", self.over()); self.assertEqual(n[0], 2)
        self.assertIn("on it com.google.launcher", self.log[0]); self.assertIn("asked for 0 times", self.log[0]); self.assertIn("am start: Warning: Activity not started,", self.log[0]); self.assertIn("clip error: *.mp4 *", self.log[0]); self.assertNotIn("http", " ".join(self.log)); self.assertIn(("restore",), self.calls)

    def test_how_much_is_ready_and_its_sound(self):   # Jan 2, he said «يطلع شاشة فيها لودينج… فيها برسنتج وخط بيلود… لحد ما تكتمل», and «الصوت بتاع النشره بقي مكتوم و بايظ»
        self.assertEqual(T.progress()["on"], False); gate, seen = threading.Event(), []; T.setup(wake=lambda: gate.wait(20) and ""); real = T.make
        with mock.patch.object(T, "make", lambda *a: (seen.append(T.progress()), real(*a))[1]):
            T.post({"tv": 1})
            while T.progress()["step"] != "wake": self.nap(.01)
        self.assertEqual([(x["step"], x["n"], x["of"], x["pct"]) for x in seen], [("draw", 0, 3, 0), ("draw", 1, 3, 27), ("draw", 2, 3, 53)]); self.assertFalse(T.progress()["up"]); gate.set()
        while not T._st["now"] and T._st["on"]: self.nap(.01)
        self.assertEqual({k: T.progress()[k] for k in ("step", "pct", "up")}, {"step": "play", "pct": 100, "up": True}); t = time.time()
        while not self.snd and time.time() - t < 20: self.nap(.02)
        self.assertRegex(self.snd[0], r"its sound: aac 48000 stereo, -[\d.]+ LUFS, peak -[\d.]+ dB"); self.focus = "com.google.launcher/x"; self.over(); self.assertEqual(T.progress()["pct"], 0); self.assertEqual(T.progress()["why"], "")
        T._st["why"] = "no player came up"; self.assertEqual(T.progress()["why"], "التلفزيون مافتحش النشرة"); self.assertTrue(T.progress()["card"])
        with mock.patch.object(T, "CARD_OFF", self.d + "/off"): T.cmd("card off"); self.assertFalse(T.progress()["card"]); T.cmd("card on"); self.assertTrue(T.progress()["card"])

    def test_to_its_end_and_back_as_it_was(self):
        T.ahead(); self.assertEqual(T.post({"tv": 1, "at": "house"}), {"ok": True, "why": ""})
        while not T._st["now"] and T._st["on"]: self.nap(.01)
        self.assertEqual([k for k, _ in T._st["now"][1]], ["house", "e" * 16]); p = self.url[len("http://nas:1"):]; self.assertTrue(T.film(p)); self.assertIsNone(T.film("/newstv/" + "0" * 32 + ".mp4"))
        self.assertAlmostEqual(T._dur(T.film(p)), sum(s for _, s in T._st["now"][1]), delta=.4)
        self.focus = "com.google.launcher/x"; self.over(); self.assertIn(("restore",), self.calls); t0 = time.time()
        while os.path.exists(os.path.join(T.folder(), "now.mp4")) and time.time() - t0 < 5: time.sleep(.02)   # (thrown away a moment after the TV is put back)
        self.assertIsNone(T.film(p)); self.assertFalse(os.path.exists(os.path.join(T.folder(), "now.mp4")))
        self.assertIn(("vol", T.VOL), self.calls)

    def test_a_player_the_focus_doesnt_show(self):   # Jan 2: the INFO key's bulletin was called «no player came up» while the TV played it, and the remote got no answer
        real = T._h["tv"]; url = []
        def tv(*a):
            if a[0] == "clipwith": self.calls.append(a); url.append(a[2]); return ""   # (the focus stays the launcher's)
            return real(*a)
        T._h["tv"] = tv; self.top = "vlc/.Player"; T.ahead(); self.assertEqual(T.post({"tv": 1}), {"ok": True, "why": ""})
        while not url and T._st["on"]: self.nap(.01)
        p = url[0][len("http://nas:1"):]; self.nap(.3); self.assertIsNone(T._st["now"], "not up before the TV asks for the film"); self.assertTrue(T.film(p))
        while not T._st["now"] and T._st["on"]: self.nap(.01)
        self.assertTrue(T._st["on"]); self.assertIn("seek", T.remote(p[:-4] + "/next", {"pos": ["0"]}), "the remote is answered")
        self.top = "com.google.launcher/x"; self.assertRegex(self.over(), "he closed it|to its end"); self.assertIn(("restore",), self.calls)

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

    def test_a_guest_in_front(self):
        """he said Dec 31 «مسموحه لاهل البيت فقط مش الضيوف»: the tablet sees a guest → the news alone, without the house's part and the night's prints"""
        seen = []
        with mock.patch.object(N, "view", lambda *a, **k: seen.append(k) or {"ready": False}):
            T.post({"tv": 1, "g": 1}); T.post({"tv": 1}); T.post({"tv": 1, "g": 1}, his=False)
        self.assertEqual(seen, [{"house": False, "cams": False, "his": False}, {}, {"house": False, "cams": False, "his": False}])

    def test_a_guest_whoever_asked_and_midway(self):
        """Jan 1: the tablet's eyes count for an order of his phone or the car too, and for a guest who comes in while it plays"""
        here = [True]; T.setup(guest=lambda: here[0]); self.addCleanup(lambda: T.setup(guest=None)); seen = []
        with mock.patch.object(N, "view", lambda *a, **k: seen.append(k) or {"ready": False}), mock.patch.object(N, "EVE", 25): T.order("شغل نشرة الأخبار على التلفزيون"); here[0] = False; T.order("شغل نشرة الأخبار على التلفزيون")
        self.assertIn({"house": False, "cams": False, "his": False}, seen); self.assertEqual(seen[-1], {})
        p = self.on_tv("house"); self.assertEqual(T._story(), "house"); n = len([c for c in self.calls if c[0] == "clipwith"]); here[0] = True; t0 = time.time()
        while (T._st["his"] or not T._st["now"]) and time.time() - t0 < 20: self.nap(.01)
        self.assertEqual([k for k, _ in T._st["now"][1]], ["e" * 16], "the house's part went, the news goes on"); self.assertEqual(len([c for c in self.calls if c[0] == "clipwith"]), n + 1)
        self.assertIsNone(T.film(p[:-1] + ".mp4"), "the old film can't be opened any more"); self.assertNotIn(("restore",), self.calls); self.focus = "com.google.launcher/x"; self.over(); self.assertIn(("restore",), self.calls)
        here[0] = False; self.calls.clear(); p = self.on_tv(); b = T._at(0)[1]; T._st["now"] = (time.time() - b[2] - .1, T._st["now"][1]); here[0] = True   # (past the house's part already: nothing is cut, and the remote doesn't go back into it)
        with mock.patch.dict(T._st, {"line": T._st["line"]}): self.assertEqual(T.remote(p + "prev", {"pos": [str(round(b[2] * 1000) + 50)]}), {})
        self.assertTrue(T._st["his"]); self.focus = "com.google.launcher/x"; self.over()

    def test_the_tablet_says_a_guest(self):
        import agent as A
        with mock.patch.dict(A._fnow):
            A._farida_now_in("0000-face", g="1"); self.assertFalse(A._farida_guest(), "one glimpse"); A._fnow["g"] -= 5; A._farida_now_in("0000-face", g="1"); self.assertTrue(A._farida_guest())
            A._fnow["t"] -= 60; self.assertFalse(A._farida_guest(), "the tablet is silent"); A._farida_now_in("0000-face"); self.assertFalse(A._farida_guest())

    # Dec 31, his notes after he watched it there
    def on_tv(self, at=""):
        T.ahead(); T.post({"tv": 1, "at": at})
        while not T._st["now"]: self.nap(.01)
        return "/newstv/" + T._st["key"] + "/"

    def test_the_prints_stay_longer(self):
        l = [dict(x) for x in L]; l[1]["prints"] = [{"id": P, "t": 1798700000 + i} for i in range(8)]
        f = T.make(l[1], 1, 3); self.assertAlmostEqual(T._dur(f), 14, delta=.5); self.assertEqual([round(b - a) for a, b, _ in T._pages(l[1]["prints"], 14)], [7, 8])

    def test_the_remote(self):
        p = self.on_tv(); q = lambda ms, m=0: {"pos": [str(ms)], "more": [str(m)]}; b = T._at(0)[1]; st = [round(x * 1000) for x in b]
        self.assertIsNone(T.remote("/newstv/" + "0" * 32 + "/next", q(0))); self.assertIsNone(T.remote(p + "off", q(0)))
        self.assertEqual(T.remote(p + "next", q(100)), {"seek": st[1]}); self.assertEqual(T.remote(p + "prev", q(st[2] + 50)), {"seek": st[1]}); self.assertEqual(T.remote(p + "prev", q(0)), {"seek": 0}); self.assertLess(T.remote(p + "next", q(st[2] + 50))["seek"], st[3])
        T.remote(p + "prev", q(st[2] + 9)); self.assertEqual(T._story(), "house", "where he is follows his keys")
        got = []
        with mock.patch.object(N, "vote", lambda o: got.append(o) or (200, {"ok": True})):
            self.assertIn("أكتر", T.remote(p + "up", q(st[2] + 9))["say"]); self.assertIn("مش هجيبلك", T.remote(p + "down", q(st[2] + 9))["say"]); self.assertNotIn("تمام", T.remote(p + "up", q(0))["say"])
            T._st["his"] = False; self.assertEqual(T.remote(p + "up", q(st[2] + 9)), {}); T._st["his"] = True
        self.assertEqual(got, [{"id": "e" * 16, "v": 1}, {"id": "e" * 16, "v": -1}]); self.assertIn("مفيش", T.remote(p + "ok", q(0))["say"])
        v = [{"st": "write", "parts": []}, {"st": "voice", "parts": [{"h": "الخلاصة", "t": "كلام", "src": ["موقع"], "s": [A], "ok": True}, {"h": "وبعدين؟", "t": "كلام", "src": [], "s": [C], "ok": False}]}]
        with mock.patch.object(T.M, "view", lambda i, **k: v[0] if len(v) > 1 and v.pop(0)["st"] == "write" else v[0]):
            r = T.remote(p + "ok", q(st[2] + 9)); f = T.film(r["play"][len("http://nas:1"):]); self.assertAlmostEqual(T._dur(f), 1.45, delta=.3); self.assertEqual(T._story(), "e" * 16)
            with mock.patch.object(T.time, "sleep", lambda s: self.nap(.01)), mock.patch.object(T, "_chapter", lambda j, w, g=T._chapter: g(j, .1)): self.assertEqual(T.remote(p + "on", q(st[2] + 9, 1))["again"], 3)
            v[0]["parts"][1]["ok"] = True; v[0]["st"] = "done"; self.assertIn("play", T.remote(p + "on", q(st[2] + 9, 1))); self.assertEqual(T.remote(p + "on", q(st[2] + 9, 1)), {}, "over: back to the bulletin")
            T.remote(p + "ok", q(st[2] + 9)); self.assertEqual(T.remote(p + "back", q(st[2] + 9)), {}); self.assertIsNone(T._st["more"]); self.assertEqual(T.remote(p + "on", q(0)), {})
        with mock.patch.object(T.M, "view", lambda i, **k: {"st": "fail", "parts": []}): self.assertIn("مالقيتش", T.remote(p + "ok", q(st[2] + 9))["say"])
        self.focus = "com.google.launcher/x"; self.over(); self.assertIsNone(T.remote(p + "next", q(0))); self.nap(.2); self.assertFalse([x for x in os.listdir(T.folder()) if x.endswith(".mp4")])

    def test_on_again_after_a_cameras_event(self):
        p = self.on_tv(); T.remote(p + "next", {"pos": ["0"]}); self.org["by"] = "live view"; self.assertIn("camera", self.over()); self.assertNotIn(("restore",), self.calls)
        self.assertTrue(T.resume()); t0 = time.time()
        while not T._st["now"] and time.time() - t0 < 20: self.nap(.01)
        self.assertEqual(T._st["now"][1][0][0], "house"); self.focus = "com.google.launcher/x"; self.over(); self.assertIn(("restore",), self.calls); self.assertFalse(T.resume(), "once")
        T._st["cut"] = ("house", time.time(), True); self.assertEqual(T.said("اقفل النشرة"), "off"); T.stop(); self.assertFalse(T.resume(), "he stopped it while the cameras were on")

    def test_drawn_well_as_often_as_asked(self):
        for _ in range(4): f = T.make(L[0], 0, 3); self.assertTrue(f); os.remove(f)

    def test_the_tv_back_as_before_the_news(self):
        import agent as A
        calls = []; on = {"focus": "com.google.android.apps.tv.launcherx/x", "playing": ""}
        def tv(*a, **k): calls.append(a); return "on" if a[0] == "status" else on.get(a[0], "")
        o = {"was_on": False, "before": "", "playing": "", "at0": None, "vol0": "7", "t": time.time(), "by": "live view", "news": True}
        with mock.patch.object(A, "tv", tv), mock.patch.object(A, "cam_log"), mock.patch.object(A, "diag"), mock.patch.object(A, "_tvo_save"), mock.patch.object(A, "TV_ORIGIN_FILE", self.d + "/o.json"), mock.patch.object(A.time, "sleep"), mock.patch.object(T, "resume", return_value=True) as again:
            A.TV_ORIGIN.clear(); A.TV_ORIGIN.update(o); A._tv_restore("live view"); again.assert_called_once(); self.assertTrue(A.TV_ORIGIN); self.assertNotIn(("off",), calls)
            A._tv_restore("bulletin"); self.assertIn(("vol", "7"), calls); self.assertIn(("off",), calls); self.assertFalse(A.TV_ORIGIN); calls.clear()
            A._tv_news_off(0); self.assertIn(("off",), calls); calls.clear(); on["focus"] = "com.netflix/x"; A._tv_news_off(0); self.assertNotIn(("off",), calls); on["focus"] = ""; A._tv_news_off(0); self.assertNotIn(("off",), calls, "a TV that can't be read is left alone")
            on["focus"] = "com.google.android.apps.tv.launcherx/x"; A._news_woke[0] = time.time(); A._tv_take("live view"); self.assertFalse(A.TV_ORIGIN["was_on"], "a second event in that minute"); A.TV_ORIGIN.clear(); A._tv_take("live view"); self.assertTrue(A.TV_ORIGIN["was_on"]); A.TV_ORIGIN.clear()
            A.TV_ORIGIN.update(o, vol_back="7"); A.TV_ORIGIN.pop("news"); A._tv_take("bulletin"); self.assertTrue(A.TV_ORIGIN["news"]); self.assertNotIn("vol_back", A.TV_ORIGIN); A.TV_ORIGIN.clear()

if __name__ == "__main__": unittest.main()
