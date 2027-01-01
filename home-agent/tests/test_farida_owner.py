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

class NoTapUpdates(unittest.TestCase):
    """Huawei refused the device owner (Dec 20): the NAS gives her what lets her updates install with no tap."""
    def tablet(self, services):
        st = {"enabled_accessibility_services": services, "accessibility_enabled": "0"}
        calls = []
        def fadb(*a, t=30):
            calls.append(a)
            a = list(a)
            if "settings" in a:
                i = a.index("settings"); op, key = a[i + 1], a[i + 3]
                if op == "get": return 0, st.get(key, "null")
                if op == "put": st[key] = a[i + 4].strip("'"); return 0, ""
            if "device_policy" in a: return 0, POL
            return 0, ""
        return st, calls, fadb

    def run_with(self, services):
        st, calls, fadb = self.tablet(services)
        d = {}
        with mock.patch.object(agent, "_fadb", fadb), mock.patch.object(agent, "diag", lambda *a: None), \
             mock.patch.object(agent, "house_event", lambda *a: None):
            agent._farida_take_over("S1", d)
        return st, calls, d

    def test_the_one_farida_has_no_autotap(self):   # Jan 1, 2027, 23:20: one file for every device, with no accessibility service in it: the tablet's list is left as it is, and she gets the leave to know what is in front
        st, calls, fadb = self.tablet("com.other.app/.Reader"); d = {}
        with mock.patch.object(agent, "_fadb", lambda *a, t=30: (0, "versionCode=182\n com.claudecall.farida/.KeepService") if "dumpsys" in a and "package" in a else fadb(*a, t=t)), mock.patch.object(agent, "diag", lambda *a: None), mock.patch.object(agent, "house_event", lambda *a: None): agent._farida_take_over("S1", d)
        self.assertEqual(d["steps"]["autotap"], "not in this build"); self.assertEqual(st["enabled_accessibility_services"], "com.other.app/.Reader"); self.assertTrue(any("GET_USAGE_STATS" in a for a in calls))

    W = """<hierarchy><node text="" package="com.huawei.x" clickable="false" bounds="[0,0][9,9]"><node text="Smart recovery" package="com.huawei.x" clickable="false" bounds="[0,0][1,1]" /><node text="Your tablet recovered from a serious error caused by فريدة" package="com.huawei.x" clickable="false" bounds="[0,0][1,1]" /><node text="CANCEL" package="com.huawei.x" clickable="true" enabled="true" bounds="[100,200][300,260]" /><node text="UNINSTALL" package="com.huawei.x" clickable="true" enabled="true" bounds="[400,200][600,260]" /></node></hierarchy>"""
    def test_huaweis_window_about_her_is_closed_by_its_cancel(self):   # (it was AutoTap's; he said «مش عايزها تطلع تاني»; never UNINSTALL, never another window)
        f = agent._farida_over; self.assertEqual(f(self.W), (200, 230))
        for a, b in (("فريدة", "Maps"), ("Smart recovery", "Hello"), ('text="CANCEL"', 'text="LATER"'), ('text="UNINSTALL"', 'text="Cancel"'), ('text="UNINSTALL"', 'text="Later"'), ("com.huawei.x", "com.whatsapp"), ("com.huawei.x", "com.android.packageinstaller"), ("com.huawei.x", agent.FARIDA_PKG)):
            self.assertIsNone(f(self.W.replace(a, b) if a != "Smart recovery" else self.W.replace(a, b).replace("serious error", "thing")), b)
        self.assertIsNone(f("")); done = []
        def adb(*a, t=30):
            if "input" in a: done.append(a[-3:])
            return 0, self.W if "uiautomator" in str(a) else "ok"
        with mock.patch.object(agent, "_fadb", adb), mock.patch.object(agent, "_farida_adb", lambda ip: ("S1", "device")), mock.patch.object(agent, "_ftab_load", lambda: {"serial": "X9"}), mock.patch.object(agent, "_farida_props", lambda s: {"ro.serialno": who[0]}):
            who = ["X9"]; self.assertEqual(agent._farida_over_look("10.0.0.5"), "closed"); self.assertEqual(done, [("tap", "200", "230")]); who[0] = "OTHER"; self.assertIn("no adb", agent._farida_over_look("10.0.0.5")); self.assertEqual(len(done), 1)

    def test_autotap_is_turned_on_when_none_is_there(self):
        st, calls, d = self.run_with("null")
        self.assertEqual(st["enabled_accessibility_services"], agent.FARIDA_AUTOTAP)
        self.assertEqual(st["accessibility_enabled"], "1")
        self.assertEqual(d["steps"]["autotap"], "on")

    def test_other_services_are_kept(self):
        st, calls, d = self.run_with("com.other.app/.Reader")
        self.assertEqual(st["enabled_accessibility_services"], "com.other.app/.Reader:" + agent.FARIDA_AUTOTAP)

    def test_already_on_is_not_written_again(self):
        st, calls, d = self.run_with("com.claudecall.farida/.AutoTap")
        self.assertEqual(d["steps"]["autotap"], "already")
        self.assertFalse(any("enabled_accessibility_services" in c and "put" in c for c in calls))

    def test_she_may_install_her_own_builds_and_come_back_by_herself(self):
        st, calls, d = self.run_with("null")
        flat = [" ".join(c) for c in calls]
        self.assertTrue(any("appops set com.claudecall.farida REQUEST_INSTALL_PACKAGES allow" in c for c in flat))
        self.assertTrue(any("appops set com.claudecall.farida SYSTEM_ALERT_WINDOW allow" in c for c in flat))
        self.assertTrue(any("pm grant com.claudecall.farida android.permission.WRITE_SECURE_SETTINGS" in c for c in flat))
        for k in ("source", "overlay", "secure", "autotap"): self.assertIn(k, d["steps"])

    def test_an_odd_name_on_the_tablet_is_never_put_through_the_shell(self):
        st, calls, d = self.run_with("com.x/.A;reboot")
        self.assertTrue(d["steps"]["autotap"].startswith("no"))
        self.assertFalse(any("enabled_accessibility_services" in c and "put" in c for c in calls))

    def test_a_failed_read_never_drops_the_other_services(self):
        # a timeout / system_server restarting / a killed shell is not an empty list: nothing is written then
        for said in ("timeout", "cmd: Failure calling service settings: Broken pipe (32)", "Killed"):
            st, calls, fadb = self.tablet("com.other.app/.Reader")
            def flaky(*a, t=30, fadb=fadb, said=said):
                if "settings" in a and "get" in a and "enabled_accessibility_services" in a: return 124, said
                return fadb(*a, t=t)
            d = {}
            with mock.patch.object(agent, "_fadb", flaky), mock.patch.object(agent, "diag", lambda *a: None), \
                 mock.patch.object(agent, "house_event", lambda *a: None):
                agent._farida_take_over("S1", d)
            self.assertTrue(d["steps"]["autotap"].startswith("no"), said)
            self.assertEqual(st["enabled_accessibility_services"], "com.other.app/.Reader", said)
            self.assertFalse(any("enabled_accessibility_services" in c and "put" in c for c in calls), said)

    def test_a_restart_puts_autotap_back(self):
        # house farida restart force-stops her, and Android drops a force-stopped app's service from its list
        st, calls, fadb = self.tablet("com.other.app/.Reader")
        with mock.patch.object(agent, "_fadb", fadb), mock.patch.object(agent, "_ftab_load", lambda: {"ip": "10.0.0.9"}), \
             mock.patch.object(agent, "_farida_adb", lambda ip: ("S1", "device")), mock.patch.object(agent.time, "sleep", lambda s: None):
            agent._farida_logs(restart=True)
        self.assertEqual(st["enabled_accessibility_services"], "com.other.app/.Reader:" + agent.FARIDA_AUTOTAP)

if __name__ == "__main__": unittest.main()
