"""Dec 26 23:10-23:15 he filmed the TV's live view 4 times: of 4 cameras only 2 showed, a different 2 each time (the
Haier TV has two hardware video decoders). At most HW_MAX tiles take the hardware decoder, the rest decode in software."""
import os, unittest

SRC = os.path.join(os.path.dirname(__file__), "..", "..", "tv", "app", "src", "main", "java", "com", "claudecall", "tv", "LiveActivity.java")


class LiveDecoders(unittest.TestCase):
    def test_at_most_two_hardware_decoders(self):
        s = open(SRC, encoding="utf-8").read()
        self.assertIn("static final int HW_MAX = 2;", s)
        self.assertIn("hw = fails < 2 && hwUsed < HW_MAX;", s)
        self.assertIn("m.setHWDecoderEnabled(false, false);", s)          # the others: software, not «HW if it can»
        self.assertNotIn("setHWDecoderEnabled(true, fails < 2)", s)


if __name__ == "__main__":
    unittest.main()


class Arrive(unittest.TestCase):
    """Dec 26 «لما اوصل لاي مكان يتفتح خريطه علي ال TV … Pin بصورتي و فريده تتكلم»: shown only while the TV is on."""
    def test_shown_only_while_on_and_gone_after_20s(self):
        sh = open(os.path.join(os.path.dirname(__file__), "..", "tv.sh"), encoding="utf-8").read()
        case = sh.split("  arrive)")[1].split(";;")[0]
        self.assertIn('awake || { echo "TV off: not shown"; exit 0; }', case)   # never wakes the TV
        self.assertNotIn("KEYCODE_WAKEUP", case)
        self.assertIn("--es say64", case)
        act = open(os.path.join(os.path.dirname(SRC), "ArriveActivity.java"), encoding="utf-8").read()
        self.assertIn('getIntExtra("secs", 20)', act); self.assertIn("this::finish", act)

    def test_the_houses_vector_map_is_drawn_with_its_licence(self):
        act = open(os.path.join(os.path.dirname(SRC), "ArriveActivity.java"), encoding="utf-8").read()
        self.assertIn('tileUrl.contains("map.json")', act)
        self.assertIn("© OpenStreetMap", act)
        self.assertIn("EVEN_ODD", act)                       # the areas' rings, as arrive.js fills them

    def test_the_map_is_ready_before_anything_shows(self):
        # Dec 28 «بيجيب صورتي الأول … وبعد كده بيجيب صورة الخريطة»: nothing drawn, nothing said till map + photo + sound are in
        act = open(os.path.join(os.path.dirname(SRC), "ArriveActivity.java"), encoding="utf-8").read()
        self.assertIn("if (!shown) return;", act)
        self.assertIn("READY_MS = 6000", act)
        self.assertNotIn("setOnPreparedListener(MediaPlayer::start)", act)   # the sound waits for the card
        self.assertIn('optJSONArray("wide")', act)                           # the wider view's road widths
        man = open(os.path.join(os.path.dirname(SRC), "..", "..", "..", "..", "AndroidManifest.xml"), encoding="utf-8").read()
        self.assertIn("Theme.Translucent", man.split(".ArriveActivity")[1].split("/>")[0])

    def test_home_and_the_place_both_on_the_map(self):
        # Dec 29 «يظهر دايمًا location البيت فين بالنسبة للمكان بتاعه … وينفع كمان يكتب ETA» (TV 33)
        act = open(os.path.join(os.path.dirname(SRC), "ArriveActivity.java"), encoding="utf-8").read()
        for k in ('optJSONArray("at")', 'optJSONArray("home")', 'optString("color"', 'optString("eta"', "DashPathEffect", "0xFF1E8E5A", "\u0627\u0644\u0628\u064a\u062a"):
            self.assertIn(k.encode().decode("unicode_escape") if "\\u" in k else k, act)

    def test_his_pictures_of_the_place_and_home(self):
        # Dec 29: the pictures he puts in «أماكني» show on the screens (map.json logo / hlogo -> place.jpg / home.jpg)
        act = open(os.path.join(os.path.dirname(SRC), "ArriveActivity.java"), encoding="utf-8").read()
        for k in ('optBoolean("logo"', 'optBoolean("hlogo"', '"place.jpg"', '"home.jpg"', "circlePic(cv, hlogo"):
            self.assertIn(k, act)

    def test_the_real_road_not_a_straight_line(self):
        # Dec 29 «متعملش خط مستقيم بين 2 locations … ارسم path حقيقي»: map.json way, else the dotted line
        act = open(os.path.join(os.path.dirname(SRC), "ArriveActivity.java"), encoding="utf-8").read()
        for k in ('optJSONArray("way")', "0xFF0B57D0", "0xFF4C8DF6", "DashPathEffect"):
            self.assertIn(k, act)

    def test_the_tv_shows_its_version(self):
        # rule 11 (Dec 30): «الإصدار N» + «✓ آخر نسخة» / «فيه أحدث: M», the last from the house (tvlast)
        show = open(os.path.join(os.path.dirname(SRC), "PhotoShow.java"), encoding="utf-8").read()
        self.assertIn('"الإصدار " + appVer', show)
        self.assertIn("addView(verT, vlp)", show)   # Dec 30: top right, not in the clock's box
        self.assertNotIn("clockBox.addView(verT", show)
        self.assertIn("Gravity.TOP | Gravity.RIGHT", show)
        for k in ("آخر نسخة", "فيه أحدث", "\u00b7 "):   # Dec 30: the TV shows only «الإصدار N»
            self.assertNotIn(k, show)


class ArrivalCardNotBlank(unittest.TestCase):
    """Dec 30, his photo of the TV: an arrival card on a blank map (no home, no road, no ETA): the TV asked
    for map.json while the road was still being made and gave up after 10 s. Now the picture is made before the TV is told,
    kept, and handed over at once; and the line says «وصلت» for a girl and «جامعة» with its ة."""
    def setUp(self):
        import importlib, sys, os
        sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
        self.A = importlib.import_module("agent")

    def test_the_tv_ask_never_waits_for_the_road(self):
        A = self.A; from unittest import mock
        A._tvarr.update(key="a" * 32, till=9e18, a={"lat": 10.5, "lon": 20.5, "place": "uni", "say": "x"}, both=True, map={"w": 1, "roads": [], "home": [1, 2], "way": [1, 2, 3, 4], "eta": "e"})
        with mock.patch.object(A, "_tv_map", side_effect=AssertionError("made again on the TV's ask")), mock.patch.object(A, "_arr_pic", return_value=b""):
            code, v, _ = A._tv_arrive_get("/arrive/" + "a" * 32 + "/map.json")
        self.assertEqual(code, 200); self.assertEqual(v["way"], [1, 2, 3, 4]); self.assertEqual(v["eta"], "e")

    def test_the_road_starts_at_the_saved_place(self):
        A = self.A; from unittest import mock
        with mock.patch.object(A.farida_places, "point", return_value=(10.5, 20.5)):
            self.assertEqual(A._tv_way_from({"lat": 10.501, "lon": 20.501, "place": "uni"}), (10.5, 20.5))
            self.assertEqual(A._tv_way_from({"lat": 10.9, "lon": 20.9, "place": "uni"}), (10.9, 20.9))   # (not there: from the fix)

    def test_the_tablets_map_takes_the_same_road_and_answers_in_time(self):
        with open(os.path.join(os.path.dirname(self.A.__file__), "agent.py"), encoding="utf-8") as f: s = f.read()
        l = next(x for x in s.split("\n") if '"v=2" in self.path' in x)
        self.assertIn("way=farida_places.way(_tv_way_from(a), wait=5)", l)   # (the saved place's road, made ahead; the tablet's own ask gives up after a few seconds)

    def test_her_words_and_the_taa(self):
        P = self.A.farida_places; old = dict(P._more)
        try:
            P._more.clear(); P._more["k1"] = {"name": "سارة", "g": 0, "on": True}; P._more["k2"] = {"name": "عمر", "g": 0, "on": True}
            self.assertEqual(P._auto("uni", False, "مدرسه النور", "k1"), "سارة وصلت مدرسة النور")
            self.assertEqual(P._auto("uni", False, "مدرسه النور", "k2"), "عمر وصل مدرسة النور")
            P._more["k1"]["gset"] = 1; self.assertEqual(P._auto("uni", False, "النادي", "k1"), "سارة وصل النادي")   # (his own choice wins)
        finally: P._more.clear(); P._more.update(old)


class SeveralTogether(unittest.TestCase):
    """Dec 30 (he asked): several of the house at one place together = one card, a pin and a picture for each"""
    def test_the_house_gives_each_one(self):
        import importlib, sys, os; from unittest import mock
        sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..")); A = importlib.import_module("agent")
        A._tvarr.update(key="b" * 32, till=9e18, a={"lat": 10.5, "lon": 20.5, "place": "home", "say": "x", "who": "k1", "whos": ["k1", "k2", "k3"]}, both=True, map={"w": 1, "roads": []})
        pics = lambda what, a=None: (b"P-" + a["who"].encode()) if what == "who" and a["who"] in ("k1", "k2") else b""
        with mock.patch.object(A, "_arr_pic", side_effect=pics):
            _, v, _ = A._tv_arrive_get("/arrive/" + "b" * 32 + "/map.json")
            self.assertEqual([m["pic"] for m in v["more"]], [True, False]); self.assertEqual(v["more"][0]["color"], A.farida_map.COLOR["k2"])
            self.assertEqual(A._tv_arrive_get("/arrive/" + "b" * 32 + "/pin1.jpg")[1], b"P-k2")
            self.assertEqual(A._tv_arrive_get("/arrive/" + "b" * 32 + "/pin2.jpg")[0], 404)
        A._tvarr["a"] = {"lat": 10.5, "lon": 20.5, "say": "x", "who": "k1"}
        with mock.patch.object(A, "_arr_pic", return_value=b""):
            self.assertNotIn("more", A._tv_arrive_get("/arrive/" + "b" * 32 + "/map.json")[1])   # (one: as before)

    def test_the_tv_draws_a_pin_for_each(self):
        import os
        j = open(os.path.join(os.path.dirname(__file__), "../../tv/app/src/main/java/com/claudecall/tv/ArriveActivity.java")).read()
        self.assertIn('optJSONArray("more")', j); self.assertIn('"pin" + (i + 1) + ".jpg"', j); self.assertIn("void drawPin(", j)


class BulletinRemote(unittest.TestCase):
    """He said Dec 31: the bulletin on the TV follows the remote: RIGHT = the story before, LEFT = the next,
    UP = 👍, DOWN = 👎, OK = more about it, OK again = back to the line."""
    src = open(os.path.join(os.path.dirname(__file__), "..", "..", "tv", "app", "src", "main", "java", "com", "claudecall", "tv", "ClipsActivity.java")).read()

    def test_keys_are_his(self):
        s = self.src
        for k, a in (("DPAD_RIGHT", "prev"), ("DPAD_LEFT", "next"), ("DPAD_UP", "up"), ("DPAD_DOWN", "down"), ("DPAD_CENTER", "ok")):
            self.assertRegex(s, rf"KEYCODE_{k}: (?:case [^\n]*)?return \"{a}\"")

    def test_only_his_bulletin(self):
        self.assertIn('/newstv/([0-9a-f]{32})', self.src)
        self.assertIn("viewMode && newsKey != null", self.src)

    def test_more_comes_back_to_the_line(self):
        s = self.src
        self.assertIn('if (a.equals("ok") && mainPos >= 0)', s)
        self.assertIn("if (mainPos >= 0) { if (!waiting) { waiting = true;", s)   # a «more» chapter's end = the next chapter or the line, never the end
        self.assertIn('if (more && again > 0)', s)   # not ready: the line waits paused and asks again
        self.assertIn('if (mainPos >= 0 && (a.equals("prev") || a.equals("next")))', s)
        self.assertIn(':start-time=', s)
        self.assertIn('"/newstv/" + key + "/" + a + "?pos="', s)


class BulletinMoreWaits(unittest.TestCase):
    """Dec 31 he pressed OK and the details never came: the line went on while the house gathered them and every
    new press asked for another story. OK now pauses the line at once and waits; OK while waiting never asks again."""
    src = BulletinRemote.src

    def test_ok_pauses_at_once(self):
        self.assertRegex(self.src, r'if \(a.equals\("ok"\)\) \{\s*mainPos = [^\n]*waiting = true;\s*if \(p != null\) p.pause\(\);')

    def test_ok_while_waiting_asks_nothing(self):
        self.assertRegex(self.src, r'if \(a.equals\("ok"\) && waiting\) \{ say\([^\n]*\); return; \}')

    def test_nothing_more_goes_on(self):
        self.assertIn("} else if (more) {   // nothing (more): the line again", self.src)


class InfoKey(unittest.TestCase):
    """He said Jan 2, 2027: «لما ادوس علي زرار info يقوم مشغل النشره عالتلفزيون», the whole bulletin (his answer)."""
    root = os.path.join(os.path.dirname(__file__), "..", "..")
    def read(self, *p): return open(os.path.join(self.root, *p)).read()

    def test_the_tv_takes_only_info(self):
        k = self.read("tv", "app", "src", "main", "java", "com", "claudecall", "tv", "Keys.java")
        self.assertIn("if (e.getKeyCode() != KeyEvent.KEYCODE_INFO) return false;", k)   # every other key goes on
        self.assertIn('"/newstv/info"', k)
        m = self.read("tv", "app", "src", "main", "AndroidManifest.xml")
        self.assertIn('android:name=".Keys"', m); self.assertIn("BIND_ACCESSIBILITY_SERVICE", m)
        x = self.read("tv", "app", "src", "main", "res", "xml", "keys.xml")
        self.assertIn('android:canRetrieveWindowContent="false"', x); self.assertIn("flagRequestFilterKeyEvents", x)

    def test_a_loading_card_while_it_is_gathered(self):
        """He said Jan 2: «يطلع شاشة فيها لودينج … برسنتج وخط بيلود»: at the press, real numbers only, gone at the next screen."""
        k = self.read("tv", "app", "src", "main", "java", "com", "claudecall", "tv", "Keys.java")
        self.assertIn("TYPE_ACCESSIBILITY_OVERLAY", k); self.assertIn("FLAG_NOT_FOCUSABLE", k)   # no activity, no focus taken
        self.assertIn("بجهّز النشرة", k); self.assertIn('"/newstv/progress"', k)
        self.assertIn('pct.setText(""); pct.setTextColor', k); self.assertIn('if (r.has("pct")) set(', k)   # never a made-up number
        self.assertIn('if (!r.optBoolean("card", true)) { hide(); return; }', k)   # the house can turn it off, no APK
        self.assertIn("else if (now - heardAt > 20_000) fail(", k)   # a house that doesn't answer: it says so and goes
        self.assertIn('if (r.optBoolean("up")) { set(100); hide(); return; }', k)
        self.assertIn("if (under != null && !now.equals(under)) h.post(this::hide);", k)   # another screen = it gives way
        self.assertLess(k.index("!ours() && show()"), k.index('new Thread(() -> {', k.index("!ours() && show()")) - 1 if False else k.index('String[] why = {null}'))   # drawn before the house is asked
        self.assertIn("if (rr == 1) { poll(b); return; }", k)   # its progress only once the house said it starts now

    def test_the_house_turns_it_on_and_answers_the_tv_alone(self):
        self.assertIn("settings put secure enabled_accessibility_services", self.read("home-agent", "tv.sh"))
        a = self.read("home-agent", "agent.py")
        i = a.index('if p == "/newstv/info":'); blk = a[i:i + 700]
        self.assertIn("self.client_address[0] != tvip", blk)
        self.assertIn("farida_news_tv.start()", blk)
        self.assertLess(i, a.index('if p.startswith("/newstv/"):'))


class TvNumbers(unittest.TestCase):
    """He said Jan 2, 2027: every app sends numbers about its device (notes/devices/stats.md); the TV adds its opens."""
    def test_the_line(self):
        k = open(os.path.join(os.path.dirname(__file__), "..", "..", "tv", "app", "src", "main", "java", "com", "claudecall", "tv", "TvStats.java")).read()
        for f in ("cores", "cpu_ms", "ram_free_mb", "her_mb", "opens", "ends", "a11y_ev"): self.assertIn(f'"{f}"', k)
        self.assertIn('"/tv/stats"', k); self.assertIn("if (r == 200)", k)
        self.assertIn('optBoolean("stop", false)', k)   # the house stops them, no APK
        self.assertIn("synchronized (OPENS)", k)   # a screen opening never waits for the sampling
        for bad in ("getSSID", "getLastKnownLocation", "getInstalledPackages", "getMacAddress"): self.assertNotIn(bad, k)
