"""Jan 1, 2027 (he said «ابدا ابني كود نسخه حديثه … عشان مشكله ال updates»): Android 17 lets an app put in its own update with no question only when the new
file is made for Android 15 (35) or newer, so his phone app and Heba's are made for 36. Not 37 yet: from there the house's Wi-Fi needs
ACCESS_LOCAL_NETWORK and a ring from a service that started at boot is silent. Run: python3 -m unittest discover android/tests"""
import os, re, unittest
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
def read(p): return open(os.path.join(R, p), encoding="utf-8").read()
def num(p, k): return int(re.search(rf"^\s*{k} (?:layan \? )?(\d+)", read(p), re.M)[1])

class Target(unittest.TestCase):
    def test_own_updates_need_no_question(self):
        for p in ("android", "board-phone", "farida"):
            self.assertEqual(36, num(p + "/app/build.gradle", "targetSdk"), p)
            self.assertGreaterEqual(num(p + "/app/build.gradle", "compileSdk"), 36, p)

    def test_the_tablet_and_the_car_stay(self):
        self.assertRegex(read("farida/app/build.gradle"), r"targetSdk layan \? 36 : 28\b")

    def test_back_still_comes(self):
        for p in ("android", "board-phone"):
            self.assertIn('android:enableOnBackInvokedCallback="false"', read(p + "/app/src/main/AndroidManifest.xml"), p)
            self.assertIn("onBackPressed", "".join(read(os.path.join(d, f)) for d, _, fs in os.walk(os.path.join(R, p, "app/src/main/java")) for f in fs if f.endswith("Activity.java")), p)
        self.assertIn("enableOnBackInvokedCallback", read("farida/app/build.gradle"))

    def test_silent_update_is_asked_for(self):
        for p, u in (("android", "android/app/src/main/java/com/claudecall/Updater.java"), ("board-phone", "board-phone/app/src/main/java/com/claudecall/board/Updater.java")):
            self.assertIn("USER_ACTION_NOT_REQUIRED", read(u)); self.assertIn("UPDATE_PACKAGES_WITHOUT_USER_ACTION", read(p + "/app/src/main/AndroidManifest.xml"))

if __name__ == "__main__": unittest.main()
