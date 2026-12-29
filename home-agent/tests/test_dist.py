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

    def test_a_bad_file_is_never_offered(self):
        self.v["sha256"] = "0" * 64
        agent.dist_sync_once()
        self.assertIsNone(agent.dist_file("koky.apk")); self.assertIsNone(agent.dist_file("koky-version.json"))

    def test_only_known_names(self):
        agent.dist_sync_once()
        for bad in ("../agent.py", "secret.json", "farida.apk", ""):
            self.assertIsNone(agent.dist_file(bad))

if __name__ == "__main__": unittest.main()
