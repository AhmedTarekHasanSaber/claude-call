# The stars board's sentences in Farida's voice, ready before a star is touched (Dec 24, AGREEMENTS 24.77: «لما بنضغط عالنجوم او الاكس فالتابلت تبقي اسرع فشرح السبب»)
import array, base64, json, math, os, shutil, sys, tempfile, unittest
from unittest import mock
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import farida_board as B, farida_say as Y


def voice(sec, quiet=.3, amp=8000):
    """a made-up voice: a quiet start, a tone, a quiet end"""
    n = int(24000 * quiet); return bytes(array.array("h", [0] * n + [int(amp * math.sin(i / 9)) for i in range(int(24000 * sec))] + [0] * n).tobytes())


class Google:
    """a made-up line: each session says `say(ask)` = seconds of voice | bytes | an Exception | "closed" """
    def __init__(self, say): self.say, self.asks, self.setups, self.open = say, [], [], 0
    def __call__(self):
        g = self; g.open += 1
        class WS:
            closed = ""
            def __init__(s): s.q = []
            def send(s, m):
                if "setup" in m: g.setups.append(m["setup"]); s.q.append({"setupComplete": {}}); return
                a = m["clientContent"]["turns"][0]["parts"][0]["text"]; g.asks.append(a); x = g.say(a)
                if x == "closed": s.q.append(None); s.closed = "1011 You exceeded your current quota"; return
                x = voice(x) if isinstance(x, (int, float)) else x
                for i in range(0, len(x), 9600): s.q.append({"serverContent": {"modelTurn": {"parts": [{"inlineData": {"mimeType": "audio/pcm;rate=24000", "data": base64.b64encode(x[i:i + 9600]).decode()}}]}}})
                s.q.append({"serverContent": {"generationComplete": True}})
            def recv(s, t):
                x = s.q.pop(0); return None if x is None else json.dumps(x).encode()
            def close(s): g.open -= 1
        return WS()


class Say(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp(); self.addCleanup(shutil.rmtree, self.d, True)
        B.PATH = os.path.join(self.d, "b.json"); B._mem["s"] = None; Y.DIR = os.path.join(self.d, "say"); self.lines, self.heard = [], lambda text: text
        self.conf = {"key": "K", "voice": "Kore"}; self.last = ""
        Y._st.update(have=None, tries={}, made=0, bad=0, why="", day="", n=0, ms=0, ltries={}, lmade=0, lbad=0, rest=(0, 0.0), fg=0.0); Y.setup(conf=lambda: self.conf, heard=lambda pcm: self.heard(self.last), diag=self.lines.append)
        if not shutil.which("ffmpeg"): self.skipTest("no ffmpeg here")

    def google(self, sec=None):
        def say(a):
            self.last = a[a.index("«") + 1:a.rindex("»")]; return sec(self.last) if callable(sec) else Y._letters(self.last) * .11
        return Google(say)

    def run_all(self, g, now=1000.0, times=20):
        for _ in range(times):
            w = Y.once(g, now)
            if w is None or w > Y.GAP: return w

    def test_a_line_made_just_in_time(self):   # Dec 29: a card on the TV whose sentence wasn't there yet
        with mock.patch.object(Y, "_voice", return_value=("k", "Kore")), mock.patch.object(Y, "make", return_value=b"x" * 2000) as mk:
            Y._st.update(ptries={}, day="", n=0, busy=None); self.assertTrue(Y.phrase_soon("مريم وصلت البيت")); self.assertTrue(Y.phrase_soon("مريم وصلت البيت")); self.assertEqual(mk.call_count, 1)
            mk.return_value = b""; self.assertFalse(Y.phrase_soon("مريم وصلت الشغل")); self.assertFalse(any(n.endswith(".new") for n in os.listdir(os.path.join(Y.DIR, "p"))))

    def test_her_countdowns_sentences(self):   # Jan 2, 2027 («مع التنبيهات الصوتيه بصوت فريده»): made once for every device, in her own voice, outside the board's cleaning
        Y._st.update(ptries={}, busy=None); g = self.google(); self.assertEqual(Y.count_conf(), {}); self.assertEqual(Y.phrases(Y.COUNT.values(), g, 1000.0, how=Y.count_asks), 0); self.assertEqual(len(g.asks), 7)
        c = Y.count_conf(); self.assertEqual(set(c), set(Y.COUNT)); self.assertTrue(all(Y.is_count(k) and Y.sound(k)[:4] == b"OggS" for k in c.values())); self.assertIn("وقفة", next(a for a in g.asks if "خمسة، أربعة" in a))
        Y.phrases(Y.COUNT.values(), g, 2000.0, how=Y.count_asks); self.run_all(g); self.assertEqual(len(g.asks), 7); self.assertEqual(len(Y.count_conf()), 7)   # never twice, and the board's cleaning leaves them
        self.assertFalse(Y.is_count("0" * 16)); self.conf["voice"] = "Aoede"; self.assertEqual(Y.count_conf(), {})   # (another voice: made again in it)
    def test_the_numbers_heard_as_digits(self):
        self.last = Y.COUNT["last"]; self.heard = lambda t: "5, 4, 3, 2, 1"; self.assertGreaterEqual(Y.judge(self.last, voice(2.6))[0], Y.GOOD)
        self.heard = lambda t: "شكرا على المشاهدة"; self.assertLess(Y.judge(self.last, voice(2.6))[0], Y.FAIR)

    def test_the_reason_comes_first_and_the_name_last(self):
        L = Y.line
        self.assertEqual(L({"k": "star", "why": "رتبت أوضتها"}, "مريم"), "النجمة دي عشان رتبت أوضتها يا مريم.")   # (Jan 2: no «برافو» for every star; her look comes after it)
        self.assertEqual(L({"k": "x", "why": "زعقت لأختها"}, "مريم"), "الإكس دي عشان زعقت لأختها يا مريم.")
        self.assertEqual(L({"k": "star", "why": "رتبت أوضتها", "lesson": "الأوضة المترتبة بتخليكي تلاقي لعبك بسرعة."}, "مريم"), "النجمة دي عشان رتبت أوضتها يا مريم. الأوضة المترتبة بتخليكي تلاقي لعبك بسرعة.")
        for w in ("عشان رتبت أوضتها", "علشان رتبت أوضتها.", "لأنها رتبت أوضتها", "عشان إنها رتبت أوضتها", "«رتبت أوضتها»", " رتبت   أوضتها ! ", "بسبب إنها رتبت أوضتها", "السبب: رتبت أوضتها"):
            self.assertEqual(L({"k": "star", "why": w}), "النجمة دي عشان رتبت أوضتها.", w)
        for w in ("من غير سبب", "بدون سبب", "", None, "كده", "..."):
            self.assertNotIn("عشان", L({"k": "star", "why": w}, "مريم")); self.assertIn("يا مريم", L({"k": "x", "why": w}, "مريم")); self.assertIn("بابا", L({"k": "x", "why": w}))
        self.assertIn("عشانها", L({"k": "star", "why": "عشانها ساعدت"}))   # (not a «because» of ours)

    def test_each_one_gets_its_own_look(self):   # Jan 2 «عايزك تحلل كل موقف … فكل موقف يبقى الرد بتاعه مختلف»
        B.set_name("مريم"); B.add("star", "رتبت أوضتها"); B.add("x", "زعقت لأختها"); B.add("star", "ساعدت ماما"); asks = []
        looks = iter(["برافو عليكي، كان موقف حلو!", "الأوضة المترتبة بتخليكي تلاقي لعبك بسرعة.", "لما تزعلي قولي بهدوء إنتي زعلانة ليه، من غير زعيق.", "Good job!", "لما بتساعدي ماما البيت كله بيبقى مبسوط، وده بيخليكي كبيرة."])
        def think(p, good):
            asks.append(p)
            for t in looks:
                if good(t): return t
            return ""
        Y.setup(conf=lambda: self.conf, heard=lambda pcm: self.heard(self.last), diag=self.lines.append, think=think)
        self.assertEqual(Y.lessons(now=1000), 3); v = B.get()
        ls = [x["lesson"] for x in v["items"]]; self.assertEqual(len(set(ls)), 3); self.assertFalse(any("برافو" in t or "Good" in t for t in ls))
        self.assertIn("«رتبت أوضتها»", asks[0]); self.assertIn("إكس", asks[1]); self.assertNotIn("مريم", "".join(asks))   # (no name goes to the model)
        self.assertIn(ls[0], asks[2]); self.assertIn(ls[1], asks[2])   # what she said before: not again
        self.assertEqual(Y.lessons(now=1001), 0); self.assertEqual(len(asks), 3)   # once
        self.assertIn(ls[1], Y.line(v["items"][1], "مريم"))
        B.edit(v["items"][0]["id"], "رتبت أوضتها ولعبها"); self.assertNotIn("lesson", B.get()["items"][0])   # a new reason: a new look
        self.assertFalse(B.set_lesson(v["items"][1]["id"], "سبب تاني", "كلام"))   # made for another reason: not kept
        self.assertEqual(Y.good_lesson(ls[1], ls), ""); self.assertEqual(Y.good_lesson("هاي 你好 دي", []), "")
        looks = iter([]); self.assertEqual(Y.lessons(now=1002), 0); self.assertEqual(Y.lessons(now=1003), 0); self.assertEqual(len(asks), 4)   # (failed: again minutes later, not at once)
        self.assertTrue(all("مريم" not in l and "رتبت" not in l for l in self.lines))

    def test_one_session_a_star_and_the_tablet_gets_it(self):
        B.set_name("مريم"); B.add("star", "رتبت أوضتها"); B.add("x", "زعقت لأختها"); g = self.google(); self.run_all(g)
        self.assertEqual(len(g.asks), 2); self.assertEqual(g.open, 0); self.assertIn("الإكس", g.asks[0])   # the newest first
        v = Y.view(B.get()); self.assertEqual([len(x["s"]) for x in v["items"]], [16, 16]); self.assertEqual(v["ver"], B.get()["ver"]); self.assertNotIn("s", B.get()["items"][0])
        b = Y.sound(v["items"][0]["s"]); self.assertGreater(len(b), 1000); self.assertEqual(b[:4], b"OggS")
        f = os.path.join(Y.DIR, v["items"][0]["s"] + ".ogg"); self.assertEqual(oct(os.stat(f).st_mode & 0o777), "0o600"); self.assertEqual(oct(os.stat(Y.DIR).st_mode & 0o777), "0o700")
        self.assertIsNone(self.run_all(g)); self.assertEqual(len(g.asks), 2)   # never twice
        Y._st["have"] = None; self.assertEqual(len(Y.view(B.get())["items"][0]["s"]), 16)   # a new start of the house: the file is there
        s = g.setups[0]; self.assertIn("09-2025", s["model"]); self.assertEqual(s["generationConfig"]["speechConfig"]["voiceConfig"]["prebuiltVoiceConfig"]["voiceName"], "Kore")

    def test_one_at_a_time_and_never_in_a_meeting(self):
        """the review of build 100: a whole board of sentences back to back kept her name's ears busy for minutes; and in a meeting not a session with Google is opened"""
        for w in ("رتبت أوضتها", "نامت بدري النهارده", "ساعدت ماما في المطبخ"): B.add("star", w)
        g = self.google(); self.assertEqual(Y.once(g, 1000.0), Y.GAP); self.assertGreaterEqual(Y.GAP, 5); self.assertEqual(len(g.asks), 1)   # one, then a rest
        busy = [True]; Y.setup(conf=lambda: self.conf, heard=lambda pcm: self.heard(self.last), diag=self.lines.append, busy=lambda: busy[0])
        self.assertEqual(Y.once(g, 1010.0), 120); self.assertEqual(len(g.asks), 1)
        busy[0] = False; self.assertEqual(Y.once(g, 1130.0), Y.GAP); self.assertEqual(len(g.asks), 2); self.assertIsNone(Y.once(g, 1140.0)); self.assertEqual(len(os.listdir(Y.DIR)), 3)

    def test_a_star_that_is_gone_takes_its_sound_along(self):
        B.add("star", "ساعدت ماما في المطبخ"); v = B.add("star", "نامت بدري النهارده"); g = self.google(); self.run_all(g); self.assertEqual(len(os.listdir(Y.DIR)), 2)
        k = {x["id"]: x["s"] for x in Y.view(v)["items"]}; B.delete(v["items"][0]["id"]); Y.once(g, 1000)
        self.assertEqual(os.listdir(Y.DIR), [k[v["items"][1]["id"]] + ".ogg"]); self.assertIsNone(Y.sound(k[v["items"][0]["id"]]))
        B.edit(v["items"][1]["id"], "نامت بدري من غير ما حد يقولها"); self.assertNotIn("s", Y.view(B.get())["items"][0]); self.run_all(g); self.assertIn("s", Y.view(B.get())["items"][0]); self.assertEqual(len(os.listdir(Y.DIR)), 1)
        B.clear(); Y.once(g, 1000); self.assertEqual(os.listdir(Y.DIR), [])

    def test_other_words_or_a_cut_answer_are_not_kept(self):
        B.add("star", "ساعدت ماما في المطبخ"); said = iter(["أهلا يا حبيبي عامل إيه النهارده", "النجمة دي", None]); self.heard = lambda t: next(said) or t
        g = self.google(); self.run_all(g); self.assertEqual(len(g.asks), 3); self.assertEqual(len(set(g.asks)), 3); self.assertIn("s", Y.view(B.get())["items"][0])   # the third take was right
        B.clear(); B.add("star", "أكلت طبقها كله"); g = self.google(lambda t: .9); w = self.run_all(g); self.assertEqual(len(g.asks), 3); self.assertNotIn("s", Y.view(B.get())["items"][0]); self.assertEqual(w, 75)   # cut after a second: three takes, then later
        self.assertEqual(self.run_all(g, 1010), 65); self.assertEqual(len(g.asks), 3); self.run_all(g, 1080); self.assertEqual(len(g.asks), 6)
        self.heard = lambda t: None; self.run_all(self.google(), 2000); self.assertIn("s", Y.view(B.get())["items"][0])   # her ears at home aren't up: its length is enough

    def test_the_limit_of_google_and_no_key(self):
        B.add("star", "ساعدت ماما في المطبخ"); g = Google(lambda a: "closed"); self.assertEqual(self.run_all(g), 600); self.assertEqual(len(g.asks), 1)   # not three times in a row
        self.assertIn("later", Y._st["why"]); self.assertEqual(g.open, 0)
        B.add("star", "نامت بدري النهارده"); self.assertEqual(Y.once(g, 1100), 500); self.assertEqual(len(g.asks), 1, "another sentence doesn't ask either (Jan 2: 20 refused in 6 minutes)")
        self.assertEqual(Y.once(g, 1700), 1200); self.assertEqual(len(g.asks), 2)
        import time; Y._st.update(rest=(1, time.time() + 500), ptries={}); self.assertEqual(Y.phrases(["مريم وصلت"], g, gap=1), 1); self.assertEqual(len(g.asks), 2, "nobody waits for it")
        self.assertEqual(Y.phrases(["مريم وصلت"], g), 1); self.assertEqual(len(g.asks), 3, "a card that waits is asked for once")
        B.delete(B.get()["items"][-1]["id"]); Y._st.update(rest=(0, 0.0), tries={}, fg=1095.0); self.assertEqual(Y.once(g, 1100), 55, "the news' voice is being made"); Y._st["fg"] = 0.0
        def dead(): raise OSError("https://host/?key=K")
        self.assertEqual(self.run_all(dead, 1100), 75); self.assertNotIn("key=", " ".join(self.lines)); self.assertNotIn("key", Y._st["why"])
        self.conf = {"key": "", "voice": "Kore"}; n = Y._st["bad"]; self.assertIsNone(Y.once(g, 5000)); self.assertEqual(Y._st["bad"], n)
        self.conf = {"key": "K", "voice": "Kore"}; Y._st.update(n=Y.DAY_MAX, day=__import__("time").strftime("%F", __import__("time").localtime(9000))); self.assertEqual(Y.once(self.google(), 9000), 3600)

    def test_another_voice_says_them_again(self):
        B.add("star", "ساعدت ماما في المطبخ"); g = self.google(); self.run_all(g); a = Y.view(B.get())["items"][0]["s"]; self.conf["voice"] = "Puck"
        self.assertNotIn("s", Y.view(B.get())["items"][0]); self.run_all(g); b = Y.view(B.get())["items"][0]["s"]; self.assertNotEqual(a, b); self.assertEqual(len(os.listdir(Y.DIR)), 1)

    def test_not_a_word_of_it_in_a_line_or_a_name(self):
        B.set_name("مريم"); B.add("star", "ساعدت ماما في المطبخ"); self.run_all(self.google()); self.run_all(Google(lambda a: "closed"))
        out = " ".join(self.lines) + Y.counts() + " ".join(os.listdir(Y.DIR))
        for w in ("مريم", "ساعدت", "المطبخ", "K"): self.assertNotIn(w, out.replace("Kore", ""))
        self.assertIn("1 of 1 ready", Y.counts())
        for k in ("../b", "b.json", "x" * 16, "", None): self.assertIsNone(Y.sound(k))

    def test_quiet_ends_are_cut(self):
        p = Y.trim(voice(1.0, .5)); self.assertAlmostEqual(len(p) / 48000, 1.15, delta=.03); self.assertEqual(Y.trim(bytes(48000)), b"")


if __name__ == "__main__": unittest.main()
