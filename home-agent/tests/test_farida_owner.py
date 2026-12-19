import os, sys, unittest
from unittest import mock
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import agent

POL = """Current Device Policy Manager state:
  Device Owner: 
    admin=ComponentInfo{com.claudecall.farida/com.claudecall.farida.Admin}
    name=
    package=com.claudecall.farida
"""

class OwnerAlreadyHers(unittest.TestCase):
    def run_with(self, pol):
        calls = []
        def fadb(*a, t=30):
            calls.append(a)
            if "device_policy" in a: return 0, pol
            if "set-device-owner" in a: return 0, "java.lang.IllegalStateException\n\tat com.android.server.devicepolicy.HwDevicePolicyManagerService.onTransact"
            return 0, "ok"
        d = {}
        with mock.patch.object(agent, "_fadb", fadb), mock.patch.object(agent, "diag", lambda *a: None), \
             mock.patch.object(agent, "house_event", lambda *a: None):
            agent._farida_take_over("S1", d)
        return d, calls

    def test_already_owner_reads_yes_and_does_not_set_again(self):
        d, calls = self.run_with(POL)
        self.assertEqual(d["owner"], "yes")
        self.assertFalse(any("set-device-owner" in c for c in calls))

    def test_not_owner_tries_to_set(self):
        d, calls = self.run_with("Current Device Policy Manager state:\n")
        self.assertTrue(any("set-device-owner" in c for c in calls))
        self.assertTrue(d["owner"].startswith("no"))

if __name__ == "__main__": unittest.main()
