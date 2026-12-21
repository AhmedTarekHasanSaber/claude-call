"""Dec 21: the app's own Tailscale (tsnet in ":ts") got stuck when the phone left the home Wi-Fi for mobile data; only
the Tailscale app got through. APK 44 starts it afresh on a network change and after a minute with no answer through
it, and falls back to the Tailscale app's address. These checks keep those pieces in place (no Android test runner here).
Run: python3 -m unittest discover android/tests"""
import os, re, unittest
J = os.path.join(os.path.dirname(__file__), "..", "app", "src", "main")
def src(name): return open(os.path.join(J, "java", "com", "claudecall", name), encoding="utf-8").read()

class TsRecovers(unittest.TestCase):
    def test_network_change_restarts_it(self):
        s = src("ListenService.java")
        self.assertIn("registerDefaultNetworkCallback", s)
        self.assertRegex(s, r"onAvailable[\s\S]{0,600}Ts\.restart\(")
        self.assertRegex(s, r"onAvailable[\s\S]{0,600}Lan\.lanBadUntil = 0")
        self.assertIn("watchNet();", s)
        self.assertIn('android.permission.ACCESS_NETWORK_STATE', open(os.path.join(J, "AndroidManifest.xml")).read())

    def test_no_answer_restarts_it(self):
        s = src("Lan.java")
        self.assertIn("Ts.note(c,", s)
        t = src("Ts.java")
        self.assertRegex(t, r"now - badSince < 60_000")
        self.assertIn('"NeedsLogin".equals(st)', t)   # never logged in here: leave it

    def test_restart_kills_ts_process_and_forgives(self):
        t = src("Ts.java")
        m = re.search(r"static void restart\([\s\S]*?\n    }\n", t); self.assertTrue(m)
        body = m.group(0)
        self.assertIn('endsWith(":ts")', body); self.assertIn("killProcess", body)
        self.assertIn('"early_deaths"', body)   # a kill on purpose is not one of its own early deaths
        self.assertIn("gapMs", body)            # never in a loop

    def test_falls_back_to_the_tailscale_app(self):
        self.assertRegex(src("Lan.java"), r'"0"\.equals\(r\[0\]\) && !tb\.equals\(ts\)\) r = fetch1\(ts \+ rest')

    def test_never_loads_tsn_in_the_main_process(self):
        for f in ("Ts.java", "Lan.java", "ListenService.java", "JsBridge.java"):
            self.assertNotIn("tsn.Tsn", src(f), f)

if __name__ == "__main__": unittest.main()
