import os, subprocess, sys, tempfile, unittest
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import farida_phone_usb as U

ADB = r"""#!/bin/sh
shift 2; [ "$1" = -s ] && shift 2
D=$(dirname "$0"); echo "$*" >> $D/log
case "$*" in
 devices) echo "List of devices attached"; cat $D/devs;;
 *ro.product.manufacturer) cat $D/maker;;
 *sdk) echo 34;;
 *"dumpsys package"*) [ -s $D/v ] && { echo "    versionCode=$(cat $D/v) minSdk=24"; [ -f $D/plain ] || echo "        com.claudecall.farida/.AutoTap filter"; };;
 "install -r"*) echo 175 > $D/v; echo Success;;
 *"settings get secure enabled"*) cat $D/acc;;
 *"settings put secure enabled"*) printf '%s\n' "$*" | sed "s/.*services '//; s/'$//" > $D/acc;;
 *"pm grant"*) [ -f $D/noleave ] && printf "\nException occurred while executing grant:\njava.lang.SecurityException: grantRuntimePermission\n\tat android.os.X\n";;
 *"dumpsys accessibility"*) echo "Bound services:{Service[label=farida]}";;
esac
"""

class T(unittest.TestCase):
    def go(self, devs="SER1\tdevice\n", maker="Xiaomi", v="171", acc="null", want=175, leave=True, plain=False):
        d = tempfile.mkdtemp(); w = lambda n, t: open(os.path.join(d, n), "w").write(t)
        w("adb", ADB); os.chmod(d + "/adb", 0o755); w("devs", devs); w("maker", maker); w("v", v); w("acc", acc); w("log", ""); w("apk", "x"); leave or w("noleave", ""); plain and w("plain", "")
        w("sleep", "#!/bin/sh\n"); os.chmod(d + "/sleep", 0o755)
        s = U.script(want).replace("/f.apk", d + "/apk")
        p = subprocess.run(["sh", "-c", s], capture_output=True, text=True, env={"PATH": d + ":" + os.environ["PATH"]}, timeout=60)
        r = lambda n: open(os.path.join(d, n)).read()
        return U._clean(p.stdout + p.stderr), r("log"), r("acc").strip()

    def test_her_phone_is_updated_and_helped(self):
        out, log, acc = self.go(acc="a.b/c.D")
        for x in ("on=171", "install=Success", "after=175", "secure=ok", "tap=on", "done"): self.assertIn(x, out)
        self.assertEqual(acc, "a.b/c.D:" + U.TAP); self.assertNotIn("SER1", out)
        self.assertNotIn("-g", log.split()); self.assertNotIn("tcpip", log)   # her own permissions and ports stay as they are

    def test_nothing_twice(self):
        out, log, acc = self.go(v="175", acc=U.TAP)
        self.assertNotIn("install", log.split("appops")[0]); self.assertEqual(acc, U.TAP); self.assertIn("tap=on", out)

    def test_an_empty_list_and_a_broken_answer(self):
        self.assertEqual(self.go()[2], U.TAP); out, _, acc = self.go(acc="Failure calling service settings: Broken pipe")
        self.assertIn("tap=no", out); self.assertNotIn(U.TAP, acc)

    def test_the_one_farida_has_no_helper(self):   # Jan 1, 2027: from 182 (Google refuses a file with one): nothing is written into the phone's list, and it is said
        out, _, acc = self.go(plain=True); self.assertIn("one tap for each update", out); self.assertEqual(acc, "null"); self.assertIn("done", out)

    def test_a_list_with_noise_is_never_written(self):
        for acc in ("a.b/c.D\nnull", "null\n\nx y"): self.assertIn("the list wasn't read", self.go(acc=acc)[0])

    def test_xiaomis_own_switches_are_named(self):
        out = self.go(leave=False)[0]; self.assertIn("SecurityException", out); self.assertIn("Install via USB", out)

    def test_another_phone_is_never_touched(self):
        for kw in ({"maker": "HUAWEI"}, {"v": ""}, {"devs": "A\tdevice\nB\tdevice\n"}, {"devs": "A\tunauthorized\n"}):
            out, log, acc = self.go(**kw); self.assertEqual(acc, "null", kw); self.assertNotIn("appops", log); self.assertNotIn("done", out)

    def test_only_when_asked(self):
        U._st.update(busy=False, at=0, out=""); self.assertIn("never done", U.cmd("", 175, None)); started = []
        class Th:
            def __init__(s, target, args, daemon): started.append(args)
            def start(s): pass
        U.cmd("usb", 175, None, Th); self.assertEqual(U.cmd("usb", 175, None, Th), "already looking"); self.assertEqual(len(started), 1); U._st["busy"] = False
        said = []; U.run(175, said.append, lambda s: type("P", (), {"stdout": "usb: on=171\nserial X9\n", "stderr": ""})); self.assertEqual(said, ["farida phone on the cable: on=171"])

if __name__ == "__main__": unittest.main()
