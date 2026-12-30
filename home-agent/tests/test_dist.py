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
        for bad in ("../agent.py", "secret.json", "farida.apk", ""):
            self.assertIsNone(agent.dist_file(bad))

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
