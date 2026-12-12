import io, os, sys, tempfile, time, unittest, urllib.error
from unittest import mock
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import importlib.util
# a fresh copy: other tests swap ntfy.publish for a fake on the shared module
_spec = importlib.util.spec_from_file_location("ntfy_fresh", os.path.join(os.path.dirname(__file__), "..", "ntfy.py"))
ntfy = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(ntfy)


class Budget(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp(); ntfy.BUDGET_FILE = os.path.join(self.d, "b.json")
        ntfy._sent.clear(); ntfy.BLOCKED[0] = 0

    def test_heartbeat_held_back_near_the_limit_calls_still_go(self):
        ntfy._sent.extend([time.time()] * 220)
        with mock.patch("urllib.request.urlopen") as u:
            u.return_value.read.return_value = b""
            self.assertFalse(ntfy.publish("hb", {"t": 1}))
            self.assertTrue(ntfy.publish("q", {"id": "x"}))
        self.assertEqual(u.call_count, 1)
        self.assertEqual(ntfy.kept("hb", 0)[-1]["m"], {"t": 1})   # the phone on the Wi-Fi still reads it

    def test_429_waits_and_does_not_retry(self):
        err = urllib.error.HTTPError("u", 429, "Too Many", {"Retry-After": "600"}, io.BytesIO(b""))
        with mock.patch("urllib.request.urlopen", side_effect=err) as u:
            self.assertFalse(ntfy.publish("st", {"a": 1}))
            self.assertFalse(ntfy.publish("q", {"a": 2}))
        self.assertEqual(u.call_count, 1)
        self.assertGreater(ntfy.budget()["blocked_until"], time.time() + 500)

    def test_count_survives_a_restart(self):
        with mock.patch("urllib.request.urlopen") as u:
            u.return_value.read.return_value = b""
            ntfy.publish("st", {"a": 1})
        ntfy._sent.clear(); ntfy._load()
        self.assertEqual(ntfy.used(), 1)


if __name__ == "__main__":
    unittest.main()
