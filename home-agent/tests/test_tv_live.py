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
