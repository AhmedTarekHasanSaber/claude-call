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
        a, j = self.one(177); self.v["versionCode"] = 178; agent.dist_sync_once()
        self.assertEqual(agent._farida_tab_apk()[2], 178); self.assertTrue(agent._farida_tab_apk()[0].endswith("farida-tablet.apk")); self.assertEqual(agent.dist_file("farida.apk")[0], a)   # the phones stay on the one APK
        sent = []; run = lambda a, **k: sent.append(a[-1]) or mock.Mock(stdout="", stderr="")   # by the NAS's cable too: the file is the one whose number is asked for
        with mock.patch.object(agent.subprocess, "run", run): agent._farida_usb({}, 178, 0)
        self.assertIn("$D/dist/farida-tablet.apk:/f.apk:ro", sent[0])
        self.one(179)
        with mock.patch.object(agent.subprocess, "run", run): agent._farida_usb({}, 179, 0)
        self.assertIn("$D/farida.apk:/f.apk:ro", sent[1]); self.assertEqual(agent._farida_tab_apk()[2], 179)   # forward again: the next number

    def test_the_tablet_alone_stays(self):   # Jan 2, 2027: the others go to 183, the tablet waits for his word on 182
        a, j = self.one(182); self.v.update(versionCode=182, hold=1); agent.dist_sync_once(); f = agent._farida_tab_apk(); self.assertEqual(f[2], 182); self.assertTrue(f[0].endswith("farida-tablet.apk"))
        self.one(183); self.assertEqual(agent._farida_tab_apk(), f); self.assertEqual(agent._farida_apk_v(), 183); self.assertEqual(json.load(open(agent.dist_file("farida-version.json")[0]))["versionCode"], 183)   # everybody else
        gets = []; real = agent._gh_whole
        with mock.patch.object(agent, "_gh_whole", lambda *x, **k: gets.append(x) or real(*x, **k)):
            self.v["hold"] = 0; agent.dist_sync_once(); self.assertEqual(agent._farida_tab_apk()[2], 183); self.assertFalse(gets)   # let go: one word, no file again
            self.v["hold"] = 1; agent.dist_sync_once(); self.assertEqual(agent._farida_tab_apk(), f); self.assertFalse(gets)

    def test_a_phone_takes_the_file(self):
        """what Play Protect refuses in an app that comes from a browser (developers.google.com, «Play Protect warnings»): reading SMS, a notification listener, an accessibility service, open or shut. The published files a phone takes have none, from 183"""
        import zipfile
        R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "dist"); WORDS = ("android.accessibilityservice.AccessibilityService", "BIND_ACCESSIBILITY_SERVICE", "android.service.notification.NotificationListenerService", "BIND_NOTIFICATION_LISTENER_SERVICE", "android.permission.READ_SMS", "android.permission.RECEIVE_SMS")
        def has(f): b = zipfile.ZipFile(os.path.join(R, f)).read("AndroidManifest.xml"); return [w for w in WORDS if w.encode() in b or w.encode("utf-16-le") in b]
        v = lambda f: json.load(open(os.path.join(R, f))).get("versionCode", 0)
        self.assertTrue(has("farida-car.apk"))   # (the way of looking sees one)
        for f in ("farida.apk", "farida-32.apk"):
            if v(f.replace(".apk", "-version.json")) > 182: self.assertEqual(has(f), [], f)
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


class TomTomBackup(unittest.TestCase):
    """Jan 2: TomTom's key for the one backup file of his keys: at the home door only, once, gone in 90 s"""
    def test_only_at_home_and_not_kept(self):
        import ntfy, farida_road as R
        KEY = "Zq9" * 10; told = []
        def ask(**k):
            ntfy.OUTBOX["st"].clear(); agent.devices({"id": "b1", "kind": "devices", "command": json.dumps({"op": "farida_road", "backup": 1}), **k}); return [x["m"] for x in ntfy.kept("st", 0)]
        with tempfile.TemporaryDirectory() as d, mock.patch.object(R, "FILE", d + "/r.json"), mock.patch.object(agent, "diag", lambda *a, **k: told.append(str(a))), mock.patch.object(agent.threading, "Timer") as T:
            with unittest.mock.patch.object(R, "op", lambda q: {"key": True, "way": {"say": "x"}}):   # (one's way on the map: the same door, gone as soon)
                go = lambda **k: (agent.devices({"id": "w1", "kind": "devices", "command": json.dumps({"op": "farida_road", "map": "him"}), **k}), [x[1] for x in ntfy.OUTBOX["st"]][-1])[1]
                w = go(_lan=True, _door="in"); self.assertEqual(w["farida_road"]["way"], {"say": "x"}); self.assertIsNone(ntfy.public(w)); self.assertEqual(T.call_args[0][2][1], "farida_road_way"); self.assertEqual(go(_lan=True, _door="out")["error"], "home door only"); ntfy.drop_key("st", "farida_road_way"); self.assertNotIn("'way'", str(ntfy.OUTBOX["st"]))
            R._save({"key": KEY}); m = ask(_lan=True, _door="in"); self.assertEqual(m[-1]["farida_road"], {"key_text": KEY}); self.assertIsNone(ntfy.public(m[-1]))
            self.assertEqual(T.call_args[0], (90, ntfy.drop_key, ("st", "farida_road_key", 80))); ntfy.drop_key("st", "farida_road_key"); self.assertNotIn(KEY, str(ntfy.kept("st", 0)))
            for k in ({}, {"_lan": True, "_door": "out"}, {"_lan": True, "_door": "in", "_farida": True}): self.assertNotIn(KEY, str(ask(**k)))
            self.assertNotIn(KEY, str(R.op({})) + R.cmd() + str(told)); R._save({}); self.assertEqual(ask(_lan=True, _door="in")[-1]["farida_road"], {"key_text": ""})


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
