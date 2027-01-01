from unittest import mock
import hashlib, json, os, sys, tempfile, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import agent  # noqa: E402

class DistMirror(unittest.TestCase):
    """Dec 29 rule 1: at home every app takes its update from the house; only a new versionCode is downloaded."""
    def setUp(self):
        self.d = tempfile.mkdtemp()
        p = mock.patch.object(agent, "DIST_DIR", self.d); p.start(); self.addCleanup(p.stop)
        p = mock.patch.object(agent, "diag", lambda *a: None); p.start(); self.addCleanup(p.stop)
        self.apk = b"PK" + b"x" * 100
        self.v = {"versionCode": 3, "sha256": hashlib.sha256(self.apk).hexdigest()}
        self.gets = []
        def urlopen(url, timeout=0):
            return mock.Mock(read=lambda: json.dumps(self.v).encode())
        def whole(url):
            self.gets.append(url); return self.apk
        for k, v in (("urlopen", urlopen),):
            p = mock.patch.object(agent.urllib.request, k, v); p.start(); self.addCleanup(p.stop)
        p = mock.patch.object(agent, "_gh_whole", whole); p.start(); self.addCleanup(p.stop)

    def test_taken_once_then_only_on_a_new_version(self):
        self.assertEqual(len(agent.dist_sync_once()), len(agent.DIST_APPS))
        n = len(self.gets)
        self.assertEqual(agent.dist_sync_once(), []); self.assertEqual(len(self.gets), n)
        self.assertEqual(open(agent.dist_file("koky.apk")[0], "rb").read(), self.apk)
        self.assertEqual(json.load(open(agent.dist_file("koky-version.json")[0]))["versionCode"], 3)

    def test_the_same_number_made_again_is_taken_once(self):   # Dec 30: a build corrected before anybody took it
        agent.dist_sync_once(); n = len(self.gets)
        self.apk = b"PK" + b"y" * 50; self.v = {"versionCode": 3, "sha256": hashlib.sha256(self.apk).hexdigest()}
        self.assertEqual(len(agent.dist_sync_once()), len(agent.DIST_APPS)); self.assertEqual(len(self.gets), 2 * n)
        self.assertEqual(open(agent.dist_file("koky.apk")[0], "rb").read(), self.apk)
        self.assertEqual(agent.dist_sync_once(), []); self.assertEqual(len(self.gets), 2 * n)
        self.v = {"versionCode": 2, "sha256": "1" * 64}; self.assertEqual(agent.dist_sync_once(), [])   # (never an older one)

    def test_a_bad_file_is_never_offered(self):
        self.v["sha256"] = "0" * 64
        agent.dist_sync_once()
        self.assertIsNone(agent.dist_file("koky.apk")); self.assertIsNone(agent.dist_file("koky-version.json"))

    def test_an_old_small_app_takes_the_bridge_first(self):   # Dec 30: the girls' apps up to 165 / 164 can't take the big one
        p = mock.patch.dict(agent._kid_v, v=None); p.start(); self.addCleanup(p.stop)
        name = lambda: os.path.basename(agent.dist_file("koky.apk")[0]) + " " + os.path.basename(agent.dist_file("koky-version.json")[0])
        agent.dist_sync_once(); self.assertEqual(name(), "koky.apk koky-version.json")   # (no bridge here yet: as before)
        agent._bridge_sync(); n = len(self.gets); agent._bridge_sync(); self.assertEqual(len(self.gets), n); self.assertTrue(any("/58aac948/dist/koky.apk" in g for g in self.gets))
        small, big = "bridge-koky.apk bridge-koky-version.json", "koky.apk koky-version.json"
        with mock.patch.object(agent.time, "time", lambda: 7200 * 9 + 5): self.assertEqual(name(), small)   # never said its build: the two in turn
        with mock.patch.object(agent.time, "time", lambda: 7200 * 9 + 3605): self.assertEqual(name(), big)
        agent.kid_app_seen("", "165"); self.assertEqual(name(), small)
        agent.kid_app_seen("", "166"); self.assertEqual(name(), big)
        agent._kid_v["v"] = None; self.assertEqual(name(), big)   # (kept over a restart)
        for bad in (("heba", "1"), ("koky", "x"), ("koky", ""), ("koky", "99999")): agent.kid_app_seen(*bad)
        self.assertEqual(agent._kid_vs(), {"koky": 166}); self.assertEqual(os.path.basename(agent.dist_file("board.apk")[0]), "board.apk")

    def test_only_known_names(self):
        agent.dist_sync_once()
        for bad in ("../agent.py", "secret.json", "farida_apk.json", ""):
            self.assertIsNone(agent.dist_file(bad))

    def one(self, v, body=b"PKone"):
        a, j = os.path.join(self.d, "one.apk"), os.path.join(self.d, "one.json"); open(a, "wb").write(body); json.dump({"versionCode": v, "sha256": hashlib.sha256(body).hexdigest(), "size": len(body)}, open(j, "w"))
        for k, x in (("FARIDA_APK", a), ("FARIDA_APK_INFO", j)): p = mock.patch.object(agent, k, x); p.start(); self.addCleanup(p.stop)
        return a, j

    def test_the_one_apk_is_one_file_for_the_tablet_and_the_phones(self):   # Jan 1, 2027
        with mock.patch.object(agent, "FARIDA_APK", "/none"): self.assertIsNone(agent.dist_file("farida.apk")); self.assertIsNone(agent.dist_file("farida-version.json"))
        a, j = self.one(177); self.assertEqual(agent.dist_file("farida.apk")[0], a); d = json.load(open(agent.dist_file("farida-version.json")[0])); self.assertEqual((d["versionCode"], len(d["sha256"])), (177, 64))
        self.assertTrue(agent.farida_places_op({})["farida_door"]); self.assertEqual(agent._farida_tab_apk(), (a, j, 177)); self.assertIn("farida-phone.apk", agent.DIST_APPS.values())   # (the app of before is still given, as it was)

    def test_the_tablet_alone_can_go_back(self):
        a, j = self.one(177); self.v["versionCode"] = 178; agent.dist_sync_once(); os.remove(os.path.join(agent.DIST_DIR, "farida-hands.apk"))   # (a house with no file with her hands yet, as on that day)
        self.assertEqual(agent._farida_tab_apk()[2], 178); self.assertTrue(agent._farida_tab_apk()[0].endswith("farida-tablet.apk")); self.assertEqual(agent.dist_file("farida.apk")[0], a)   # the phones stay on the one APK
        sent = []; run = lambda a, **k: sent.append(a[-1]) or mock.Mock(stdout="", stderr="")   # by the NAS's cable too: the file is the one whose number is asked for
        with mock.patch.object(agent.subprocess, "run", run): agent._farida_usb({}, 178, 0)
        self.assertIn("$D/dist/farida-tablet.apk:/f.apk:ro", sent[0])
        self.one(179)
        with mock.patch.object(agent.subprocess, "run", run): agent._farida_usb({}, 179, 0)
        self.assertIn("$D/farida.apk:/f.apk:ro", sent[1]); self.assertEqual(agent._farida_tab_apk()[2], 179)   # forward again: the next number

    def test_the_tablet_keeps_the_file_with_her_hands(self):   # Jan 1, 2027, 22:40: Play Protect refused the one APK on a phone for its accessibility services: the plain file has none, the tablet goes on with the other
        a, j = self.one(182); json.dump({**json.load(open(j)), "light": True}, open(j, "w")); self.assertEqual(agent._farida_tab_apk()[2], 0); self.one(182); self.assertEqual(agent._farida_tab_apk()[2], 0)   # (a house of before that kept only its number, too)   # the plain one is known to be plain and the other isn't here yet: nothing, never the plain one
        os.makedirs(agent.DIST_DIR, exist_ok=True)
        for n, v in (("farida-hands", 182), ("farida-tablet", 170)): open(os.path.join(agent.DIST_DIR, n + ".apk"), "wb").write(b"PK" + n.encode()); json.dump({"versionCode": v}, open(os.path.join(agent.DIST_DIR, n + "-version.json"), "w"))
        f = agent._farida_tab_apk(); self.assertEqual((os.path.basename(f[0]), f[2]), ("farida-hands.apk", 182)); self.assertEqual(agent.dist_file("farida.apk")[0], a); self.assertEqual(os.path.basename(agent.dist_file("farida-hands.apk")[0]), "farida-hands.apk")
        sent = []
        with mock.patch.object(agent.subprocess, "run", lambda a, **k: sent.append(a[-1]) or mock.Mock(stdout="", stderr="")): agent._farida_usb({}, 182, 0)
        self.assertIn("$D/dist/farida-hands.apk:/f.apk:ro", sent[0])
        json.dump({"versionCode": 190}, open(os.path.join(agent.DIST_DIR, "farida-tablet-version.json"), "w")); self.assertEqual(os.path.basename(agent._farida_tab_apk()[0]), "farida-tablet.apk")   # (his way back still wins by its number)

    def test_a_phone_takes_the_file(self):
        """what Play Protect refuses in an app that comes from a browser (developers.google.com, «Play Protect warnings»): reading SMS, a notification listener, an accessibility service, open or shut. The published files a phone takes have none, from 182"""
        import zipfile
        R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "dist"); WORDS = ("android.accessibilityservice.AccessibilityService", "BIND_ACCESSIBILITY_SERVICE", "android.service.notification.NotificationListenerService", "BIND_NOTIFICATION_LISTENER_SERVICE", "android.permission.READ_SMS", "android.permission.RECEIVE_SMS")
        def has(f): b = zipfile.ZipFile(os.path.join(R, f)).read("AndroidManifest.xml"); return [w for w in WORDS if w.encode() in b or w.encode("utf-16-le") in b]
        v = lambda f: json.load(open(os.path.join(R, f))).get("versionCode", 0)
        self.assertTrue(has("farida-car.apk"))   # (the way of looking sees one)
        for f in ("farida.apk", "farida-32.apk"):
            if v(f.replace(".apk", "-version.json")) > 181: self.assertEqual(has(f), [], f)
        self.assertEqual(has("layan.apk"), [])

    def test_no_way_back_up_there_says_nothing(self):
        said = []; real = agent.urllib.request.urlopen
        def up(url, timeout=0):
            if "farida-tablet" in url: raise agent.urllib.error.HTTPError(url, 404, "Not Found", None, None)
            return real(url, timeout)
        with mock.patch.object(agent.urllib.request, "urlopen", up), mock.patch.object(agent, "diag", said.append): agent.dist_sync_once()
        self.assertFalse([x for x in said if "farida-tablet" in x])

    def test_her_screen_bundle_too(self):   # Dec 30: APKs as rare as possible: the tablet's page comes from the house
        agent.dist_sync_once()
        fp, ct = agent.dist_file("farida-ui.zip")
        self.assertEqual(ct, "application/zip"); self.assertEqual(open(fp, "rb").read(), self.apk)
        self.assertTrue(agent.dist_file("farida-ui.json")[1].startswith("application/json"))


class UiPack(unittest.TestCase):
    """tools/farida_ui_pack.py: the same files give the same zip (one number per real change); only page text, never vendor/"""
    def test_same_files_same_sha_and_no_vendor(self):
        sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "tools"))
        import farida_ui_pack as P
        names = P.files()
        self.assertIn("index.html", names)
        self.assertFalse([n for n in names if n.startswith("vendor/") or not n.endswith(P.KINDS)])
        a, b = P.build_zip(names), P.build_zip(names)
        self.assertEqual(hashlib.sha256(a).hexdigest(), hashlib.sha256(b).hexdigest())
        self.assertTrue(a.startswith(b"PK"))

    def test_the_car_may_ask_for_it(self):
        import farida_car
        self.assertIsNone(farida_car.gate("/farida/ui.json")); self.assertIsNone(farida_car.gate("/farida/ui.zip"))


if __name__ == "__main__": unittest.main()
