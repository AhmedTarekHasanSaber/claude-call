"""Dec 26 he said «عايز كل ال apps تبقي بنفس الايكون … فريده تطبيق واحد علي كل الاجهزه … ليهم identity واحده»:
every app's icon is a copy of the one master, android/app/src/main/res/drawable/ic_launcher.xml (the phone)."""
import os, re, unittest

ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
MASTER = "android/app/src/main/res/drawable/ic_launcher.xml"
COPIES = ["farida/app/src/main/res/drawable/ic_farida.xml",   # the tablet and «فريدة كار» (the same app, -Pcar)
          "tv/app/src/main/res/drawable/ic_farida.xml"]       # Farida TV


def read(p):
    return open(os.path.join(ROOT, p), encoding="utf-8").read()


class OneIcon(unittest.TestCase):
    def test_every_app_has_the_masters_icon(self):
        m = read(MASTER)
        for c in COPIES:
            self.assertEqual(read(c), m, c + " is not the master icon: copy " + MASTER)

    def test_every_launcher_entry_uses_it(self):
        self.assertIn('android:icon="@drawable/ic_launcher"', read("android/app/src/main/AndroidManifest.xml"))
        self.assertIn('android:icon="@drawable/ic_farida"', read("farida/app/src/main/AndroidManifest.xml"))
        tv = read("tv/app/src/main/AndroidManifest.xml")
        icons = re.findall(r'android:(?:icon|banner)="@drawable/(\w+)"', tv)
        self.assertTrue(icons)
        self.assertEqual(set(icons), {"ic_farida", "banner_farida"}, icons)   # the app and «كليبات الكاميرات» alike
        self.assertIn("@drawable/ic_farida", read("tv/app/src/main/res/drawable/banner_farida.xml"))


if __name__ == "__main__":
    unittest.main()


class TvName(unittest.TestCase):
    def test_the_tv_app_is_called_farida(self):
        # Dec 29, he said «سميها فريدة» (every Farida app: one icon, one name)
        import re
        man = open(os.path.join(os.path.dirname(__file__), "..", "..", "tv", "app", "src", "main", "AndroidManifest.xml"), encoding="utf-8").read()
        self.assertEqual(set(re.findall(r'android:label="([^"]*)"', man)), {"فريدة"})

    def test_one_entry_on_the_tv_home(self):
        # Dec 30: one app «فريدة» per device, everything inside it: only LiveActivity is on the TV's home screen
        man = open(os.path.join(os.path.dirname(__file__), "..", "..", "tv", "app", "src", "main", "AndroidManifest.xml"), encoding="utf-8").read()
        self.assertEqual(man.count("LEANBACK_LAUNCHER"), 1)
        self.assertLess(man.index("LEANBACK_LAUNCHER"), man.index(".ClipsActivity"))
