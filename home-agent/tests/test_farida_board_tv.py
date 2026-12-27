# A new star / X on the TV too (Dec 27, he said «عايز ال naughty board تظهر عالتلفزيون مع كل نجمه او x زياده زي مابتظهر عالتابلت بالظبط كانها announcment»)
import os, sys, tempfile, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import farida_board as B, farida_say as S, farida_board_tv as T
from datetime import datetime


class FakeTv:
    def __init__(self, ver="25", focus="com.google.android.youtube.tv/.Main", on=True):
        self.ver, self.focus, self.on, self.calls, self.wakes = ver, [focus], on, [], True

    def __call__(self, *a, **kw):
        self.calls.append(a)
        if a[0] == "on": self.on = self.wakes; return "TV is on" if self.on else "TV still asleep"
        if a[0] == "off": self.on = False; return "TV is off (sleep)"
        if a[0] == "appver": return self.ver
        if a[0] == "status": return "on" if self.on else "off (not on the network)"
        if a[0] == "focus": return self.focus.pop(0) if len(self.focus) > 1 else self.focus[0]
        if a[0] == "board": return "board shown" if self.on else "TV off: not shown"
        return ""


class BoardTv(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp(); B.PATH = os.path.join(self.d, "b.json"); B._mem["s"] = None
        S.DIR = os.path.join(self.d, "say"); os.makedirs(S.DIR); S._st["have"] = None; S._st["conf"] = lambda: {"key": "k", "voice": "Kore"}; S._st["tries"] = {}; S._st["n"] = 0
        T._st.update(seen=None, key="", till=0.0, show=None, sounds={}, n=0, last="", under=None, handed=None, ended="", ended_ok=False, ver=(0, 0.0))
        self.tv = FakeTv(); T.setup(tv=self.tv, base=lambda: "http://192.168.3.10:8973", diag=None)
        self.slept = []; self.clock = [1000.0]

    def sleep(self, s): self.slept.append(s); self.clock[0] += s
    def now(self): return self.clock[0]

    def voice_of(self, x):   # her sentence made at home, as farida_say leaves it
        v = B.get(); it = [i for i in S.view(v)["items"] if i["id"] == x][0]
        k = S.key(it["t"], "Kore"); open(os.path.join(S.DIR, k + ".ogg"), "wb").write(b"O" * 900); S._st["have"] = None; return k

    def test_a_restart_never_announces_an_old_star(self):
        B.add("star", "رتبت أوضتها"); T.fresh(B.get())   # (the loop's first look)
        self.assertEqual(T.once(sleep=self.sleep, now=self.now), ""); self.assertEqual(self.tv.calls, [])

    def test_a_new_star_is_announced_with_her_voice(self):
        T.fresh(B.get())
        v = B.add("star", "رتبت أوضتها"); k = self.voice_of(v["items"][-1]["id"])
        self.assertEqual(T.once(sleep=self.sleep, now=self.now), "shown")
        b = [c for c in self.tv.calls if c[0] == "board"][0][1]
        self.assertRegex(b, r"^http://192\.168\.3\.10:8973/boardtv/[0-9a-f]{32}/v\.json$")
        st, body, ct = T.serve(b.split("8973")[1], now=self.now())
        import json; s = json.loads(body)
        self.assertEqual((st, s["star"], s["x"], len(s["say"]), s["say"][0]["s"], s["say"][0]["k"]), (200, 1, 0, 1, k, "star"))
        self.assertIn("رتبت أوضتها", s["say"][0]["t"]); self.assertTrue(s["items"][-1]["new"])
        self.assertEqual(T.serve(b.split("8973")[1].replace("v.json", k + ".ogg"), now=self.now())[0], 200)
        self.assertEqual(T.serve(b.split("8973")[1].replace("v.json", "0" * 16 + ".ogg"), now=self.now())[0], 404)   # only its own sentences
        self.assertEqual(T.serve(b.split("8973")[1], now=self.now() + 301)[0], 404)                                 # 5 minutes
        self.assertEqual(T.serve("/boardtv/" + "a" * 32 + "/v.json", now=self.now())[0], 404)                        # its key only

    def test_two_put_together_are_one_announcement_and_it_doesnt_wait_forever_for_the_voice(self):
        T.fresh(B.get()); B.add("star", "ساعدت أختها")
        real = B.get
        def get_and_add():   # the second one comes during the few seconds it waits
            if not hasattr(self, "added"): self.added = 1; B.add("x", "زعقت")
            return real()
        sl = self.sleep
        def sleep(s):
            sl(s)
            if s == T.MORE_S: get_and_add()
        self.assertEqual(T.once(sleep=sleep, now=self.now), "shown")
        s = T._st["show"]; self.assertEqual(([x["k"] for x in s["say"]], s["star"], s["x"]), (["star", "x"], 1, 1))
        self.assertGreaterEqual(sum(x for x in self.slept if x == 2), T.VOICE_S - 2)   # it waited for her voice, then went without it
        self.assertEqual([x["s"] for x in s["say"]], ["", ""])
        self.assertEqual(len([c for c in self.tv.calls if c[0] == "board"]), 1)

    def test_never_over_a_camera_clip_and_never_on_a_sleeping_or_old_tv(self):
        T.fresh(B.get()); B.add("star", "أ")
        self.tv.focus = ["com.claudecall.tv/.ClipsActivity", "com.claudecall.tv/.ClipsActivity", "com.google.android.tvlauncher/.Main"]
        self.assertEqual(T.once(sleep=self.sleep, now=self.now), "shown"); self.assertIn(15, self.slept)
        B.add("star", "ب"); self.tv.on = False; self.tv.calls.clear()   # off: woken for it, put back after (Dec 27 «لو التلفزيون مطفي يشتغل»)
        self.assertEqual(T.once(sleep=self.sleep, now=self.now), "shown")
        i = [c[0] for c in self.tv.calls]; self.assertLess(i.index("on"), i.index("board")); self.assertEqual(i[-1], "off"); self.assertFalse(self.tv.on)
        B.add("star", "ج"); self.tv.on = True; self.tv.ver = "24"; T._st["ver"] = (0, 0.0)   # (a new install: the kept build asked again)
        self.assertIn("older", T.once(sleep=self.sleep, now=self.now))
        B.add("star", "د"); self.tv.ver = "25"; self.tv.focus = ["com.claudecall.tv/.LiveActivity"]
        self.assertEqual(T.once(sleep=self.sleep, now=self.now), "a camera clip held the TV")
        B.add("star", "ه"); self.tv.focus = ["org.videolan.vlc/.Player"]; T._st["busy"] = lambda: True   # a clip the house plays in VLC
        self.assertEqual(T.once(sleep=self.sleep, now=self.now), "a camera clip held the TV"); T._st["busy"] = None

    def test_a_film_waits_under_it_and_goes_on_after(self):
        T.fresh(B.get()); B.add("star", "أ")
        tv = self.tv; state = {"on": 2}
        def call(*a):
            tv.calls.append(a)
            if a[0] == "appver": return "25"
            if a[0] == "status": return "on"
            if a[0] == "playing": return "com.plexapp.android" if not any(c == ("key", "KEYCODE_MEDIA_PAUSE") for c in tv.calls) else ""
            if a[0] == "focus":
                if not any(c[0] == "board" for c in tv.calls): return "com.plexapp.android/.Player"
                state["on"] -= 1; return T.ME if state["on"] >= 0 else "com.plexapp.android/.Player"
            if a[0] == "board": return "board shown"
            return ""
        T.setup(tv=call, base=lambda: "http://n", diag=None)
        self.assertEqual(T.once(sleep=self.sleep, now=self.now), "shown")
        keys = [c[1] for c in tv.calls if c[0] == "key"]
        self.assertEqual(keys, ["KEYCODE_MEDIA_PAUSE", "KEYCODE_MEDIA_PLAY"])
        i = [c[0] for c in tv.calls]; self.assertEqual(i.index("key"), i.index("board") + 1)   # paused once it really shows (not before: a board that never came never stops a film)

    def test_a_slow_answer_is_no_end_and_a_board_left_on_is_sent_away_before_play(self):
        T.fresh(B.get()); B.add("star", "أ"); tv = self.tv
        def call(*a):
            tv.calls.append(a)
            if a[0] == "appver": return "25"
            if a[0] == "status": return "on"
            if a[0] == "playing": return "com.plexapp.android" if not any(c == ("key", "KEYCODE_MEDIA_PAUSE") for c in tv.calls) else ""
            if a[0] == "focus":
                if not any(c[0] == "board" for c in tv.calls): return "com.plexapp.android/.Player"
                if any(c == ("key", "KEYCODE_BACK") for c in tv.calls): return "com.plexapp.android/.Player"
                return "" if len(tv.calls) % 2 else T.ME   # adb slow now and then, the board never leaving
            if a[0] == "board": return "board shown"
            return ""
        T.setup(tv=call, base=lambda: "http://n", diag=None)
        self.assertEqual(T.once(sleep=self.sleep, now=self.now), "shown")
        keys = [c[1] for c in tv.calls if c[0] == "key"]
        self.assertEqual(keys, ["KEYCODE_MEDIA_PAUSE", "KEYCODE_BACK", "KEYCODE_MEDIA_PLAY"])

    def test_a_sleeping_tv_is_not_asked_its_version_and_a_voice_that_wont_come_isnt_waited_for(self):
        T.fresh(B.get()); B.add("star", "أ"); self.tv.on = False; self.tv.wakes = False
        self.assertEqual(T.once(sleep=self.sleep, now=self.now), "the TV wouldn't wake")
        self.assertNotIn("appver", [c[0] for c in self.tv.calls]); self.tv.wakes = True
        self.tv.on = True; B.add("star", "ب"); v = S.view(B.get()); x = v["items"][-1]
        S._st["tries"][S.key(x["t"], "Kore")] = (1, 0)   # it failed once: tried again only minutes later
        self.slept.clear(); self.assertEqual(T.once(sleep=self.sleep, now=self.now), "shown")
        self.assertEqual(self.slept.count(2), 1)   # (only the MORE_S look: no wait for a voice that won't come)

    def test_a_camera_clip_meanwhile_takes_the_film_over(self):
        with T._st["lock"]: T._st["under"] = {"focus": "com.plexapp.android/.Player", "playing": "com.plexapp.android"}
        self.assertEqual(T.under(T.ME, ""), ("com.plexapp.android/.Player", "com.plexapp.android"))
        self.assertIsNone(T._st["under"])   # (the board no longer resumes it: the clip does)
        self.assertEqual(T.under("com.netflix/.X", "com.netflix"), ("com.netflix/.X", "com.netflix"))
        with T._st["lock"]: T._st["under"] = {"focus": "com.plexapp.android/.Player", "playing": "com.plexapp.android"}
        self.assertEqual(T.under("com.plexapp.android/.Player", ""), ("com.plexapp.android/.Player", "com.plexapp.android"))   # (before the board shows: the film it paused is still handed over)

    def test_no_quiet_hours_on_the_tv(self):   # Dec 27 «متعملش وقت من ١١ ل ٦ ميشتغلش فيه»
        T.fresh(B.get()); B.add("star", "أ")
        T.night = (lambda f: (lambda now=None: True))(T.night)
        try: T.once(sleep=self.sleep, now=self.now); self.assertFalse(T._st["show"]["quiet"])
        finally: import importlib; importlib.reload(T)

    def test_its_sound_at_20_and_the_volume_back_after(self):   # Dec 27 «الصوت واطي … اتاكد انه علي ٢٠ مثلا عشان يبقي مسموع»
        T.fresh(B.get()); B.add("star", "أ"); tv = self.tv; vol = ["7"]
        real = tv.__call__
        def call(*a, **kw):
            if a[0] == "vol":
                tv.calls.append(a)
                if len(a) > 1: vol[0] = a[1]; return "set"
                return "volume is " + vol[0] + " in range [0..100]"
            return real(*a, **kw)
        T.setup(tv=call, base=lambda: "http://n", diag=None)
        self.assertEqual(T.once(sleep=self.sleep, now=self.now), "shown")
        sets = [c[1] for c in tv.calls if c[0] == "vol" and len(c) > 1]
        self.assertEqual(sets, ["20", "7"]); i = [c for c in tv.calls]
        self.assertLess(i.index(("vol", "20")), [n for n, c in enumerate(i) if c[0] == "board"][0])   # 20 before it shows

    def test_a_clip_that_comes_takes_the_volume_and_the_off_from_it(self):
        with T._st["lock"]: T._st["under"] = {"focus": "x/.Y", "playing": "", "vol0": "7", "woke": True}
        T.under(T.ME, ""); self.assertEqual(T.handed(), {"vol0": "7", "woke": True}); self.assertEqual(T.handed(), {})
        a = open(os.path.join(os.path.dirname(__file__), "..", "agent.py"), encoding="utf-8").read()
        self.assertIn('if bh.get("woke"): was_on = False', a); self.assertIn('bh.get("vol0") or tv("vol")', a)

    def test_the_tvs_own_spelling_of_it_is_it(self):   # Dec 27 «الشاشه بتقفل قبل الجمله بتاعه فريده ماتخلص»
        self.assertIn(T.ME, "com.claudecall.tv/com.claudecall.tv.BoardActivity"); self.assertIn(T.ME, "com.claudecall.tv/.BoardActivity")
        T.fresh(B.get()); B.add("star", "أ"); self.tv.on = False; n = {"f": 0}
        real = self.tv.__call__
        def call(*a, **kw):
            if a[0] == "focus" and any(c[0] == "board" for c in self.tv.calls):
                n["f"] += 1; self.tv.calls.append(a)
                return "com.claudecall.tv/com.claudecall.tv.BoardActivity" if n["f"] < 6 else "com.google.android.apps.tv.launcherx/.Home"
            return real(*a, **kw)
        T.setup(tv=call, base=lambda: "http://n", diag=None)
        self.assertEqual(T.once(sleep=self.sleep, now=self.now), "shown"); self.assertEqual(n["f"], 7)   # it waited for the board's own end before «off» (another app twice)

    def test_the_volume_bar_is_no_end_and_the_tvs_own_word_is(self):   # Dec 27 again «لسه الشاشه بتقفل قبل فريده ماتخلص»
        T.fresh(B.get()); B.add("x", "أ"); n = {"f": 0}; real = self.tv.__call__
        def call(*a, **kw):
            if a[0] == "focus" and any(c[0] == "board" for c in self.tv.calls):
                n["f"] += 1; self.tv.calls.append(a)
                if n["f"] == 8:   # the TV says it is over
                    k = T._st["key"]; self.assertEqual(T.serve(f"/boardtv/{k}/end", now=self.now())[0], 200)
                return "com.android.systemui/com.android.systemui.volume.VolumeDialog" if n["f"] < 5 else "com.claudecall.tv/com.claudecall.tv.BoardActivity"
            return real(*a, **kw)
        T.setup(tv=call, base=lambda: "http://n", diag=None)
        self.assertEqual(T.once(sleep=self.sleep, now=self.now), "shown"); self.assertEqual(n["f"], 8)
        self.assertEqual(T.serve("/boardtv/" + "0" * 32 + "/end")[0], 404)   # its key only

    def test_once_the_tv_says_its_end_another_app_on_the_screen_is_no_end(self):
        T._st["ended_ok"] = True; T.fresh(B.get()); B.add("x", "أ"); n = {"f": 0}; real = self.tv.__call__
        def call(*a, **kw):
            if a[0] == "focus" and any(c[0] == "board" for c in self.tv.calls):
                n["f"] += 1; self.tv.calls.append(a)
                if n["f"] == 6: T.serve(f"/boardtv/{T._st['key']}/end", now=self.now())
                return "com.google.android.apps.tv.launcherx/.Home"
            return real(*a, **kw)
        T.setup(tv=call, base=lambda: "http://n", diag=None)
        self.assertEqual(T.once(sleep=self.sleep, now=self.now), "shown"); self.assertEqual(n["f"], 6)

    def test_the_tv_wakes_while_her_sentence_is_made(self):   # Dec 27 «التلفزيون بيتاخر اوي … التابلت بيعرضها اسرع منه بكتير»
        T.fresh(B.get()); B.add("star", "أ"); self.tv.on = False; order = []; real = self.tv.__call__
        def call(*a, **kw):
            if a[0] in ("on", "board"): order.append(a[0])
            return real(*a, **kw)
        T.setup(tv=call, base=lambda: "http://n", diag=None)
        def sl(x): order.append("sleep"); self.sleep(x)
        self.assertEqual(T.once(sleep=sl, now=self.now), "shown")
        self.assertEqual(order[0], "on")   # woken before any wait (the 2 s look, her voice), not after them
        self.assertEqual(sum(1 for c in self.tv.calls if c[0] == "on"), 1)
        self.assertEqual(T.MORE_S, 2)

    def test_a_delete_is_only_learnt(self):
        v = B.add("star", "أ"); T.fresh(B.get()); B.delete(v["items"][0]["id"])
        self.assertEqual(T.once(sleep=self.sleep, now=self.now), ""); self.assertEqual(self.tv.calls, [])

    def test_night_is_quiet(self):
        t = lambda h: datetime(2026, 12, 27, h, tzinfo=B.CAIRO).timestamp()
        self.assertTrue(T.night(t(23))); self.assertTrue(T.night(t(5))); self.assertFalse(T.night(t(6))); self.assertFalse(T.night(t(20)))

    def test_no_name_or_reason_in_its_lines(self):
        src = open(os.path.join(os.path.dirname(__file__), "..", "farida_board_tv.py"), encoding="utf-8").read()
        self.assertNotIn('_d(f"', src.replace('_d("failed', ""))   # its -diag lines are fixed words + counts
        a = open(os.path.join(os.path.dirname(__file__), "..", "agent.py"), encoding="utf-8").read()
        self.assertIn('p.startswith("/boardtv/")', a); self.assertIn("farida_say.on_kick(farida_board_tv.kick)", a)
        sh = open(os.path.join(os.path.dirname(__file__), "..", "tv.sh"), encoding="utf-8").read()
        self.assertIn('awake || { echo "TV off: not shown"; exit 0; }\n    a shell am start -n com.claudecall.tv/.BoardActivity', sh)   # never wakes it


if __name__ == "__main__": unittest.main()
