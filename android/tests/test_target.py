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

def manifest(apk):
    """package, versionCode and target as Android reads them out of an APK's binary manifest (no build tools needed)"""
    import struct, zipfile
    x = zipfile.ZipFile(apk).read("AndroidManifest.xml"); n, = struct.unpack_from("<I", x, 16); u8 = struct.unpack_from("<I", x, 24)[0] & 256; ss, = struct.unpack_from("<I", x, 28); st = []
    for i in range(n):
        o = 8 + ss + struct.unpack_from("<I", x, 36 + 4 * i)[0]
        if u8:
            p = o + (2 if x[o] & 128 else 1); l = x[p]; p += 1
            if l & 128: l = ((l & 127) << 8) | x[p]; p += 1
            st.append(x[p:p + l].decode("utf-8", "replace"))
        else: l, = struct.unpack_from("<H", x, o); st.append(x[o + 2:o + 2 + 2 * l].decode("utf-16le", "replace"))
    out, p = {}, 8 + struct.unpack_from("<I", x, 12)[0]
    while p < len(x):
        t, _, s = struct.unpack_from("<HHI", x, p)
        if t == 0x102 and st[struct.unpack_from("<I", x, p + 20)[0]] in ("manifest", "uses-sdk"):
            a0, az, c = struct.unpack_from("<HHH", x, p + 24)
            for k in range(c): _, an, rv, _, _, _, dv = struct.unpack_from("<IIIHBBI", x, p + 16 + a0 + k * az); out[st[an]] = st[rv] if rv != 0xffffffff else dv
        p += s
    return out

class OneApk(unittest.TestCase):
    """Jan 1, 2027: dist/farida.apk is the one APK (-Pphone), the tablet's and every phone's. The tablet's build of before has the same name, so only its target tells it: put there it would pull the tablet back"""
    def test_dist_holds_the_one_apk(self):
        import json
        m = manifest(os.path.join(R, "dist/farida.apk")); self.assertEqual("com.claudecall.farida", m["package"])
        self.assertEqual(36, m["targetSdkVersion"], "this is the tablet's old build, not the one APK: farida/ship-kid.sh phone N")
        self.assertEqual(json.loads(read("dist/farida-version.json"))["versionCode"], m["versionCode"])

    def test_the_old_command_stops(self):
        g = read("farida/app/build.gradle"); self.assertIn("hasProperty('back')", g); self.assertIn("farida/ship-kid.sh phone N", g)

if __name__ == "__main__": unittest.main()
