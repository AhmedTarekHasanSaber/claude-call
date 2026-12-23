"""The tablet's other apps (Dec 23): the list, the links, the mirror's answer, his orders.
python3.11 -m unittest home-agent/tests/test_farida_apps.py"""
from unittest import mock
import base64, io, json, os, re, sys, tempfile, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import farida_apps as fa  # noqa: E402

PRIME = "com.amazon.avod.thirdpartyclient"
ROOT = os.path.join(os.path.dirname(__file__), "..", "..")


def read(path):
    with open(path, encoding="utf-8") as f: return f.read()


def cms(*files):   # the mirror's list, as it comes: «APKJ» / «XAPKJ», two bytes of length, the link
    b = b"\x0a\x12junk"
    for kind, code, pkg in files:
        name = base64.urlsafe_b64encode(f"{pkg}_{code}_0a1b2c3d".encode()).decode().rstrip("=")
        b += kind.encode() + b"J\xc8\x02" + f"https://download.pureapk.com/b/APK/{name}?_fn=x&k=1".encode() + b"\x12\x00"
    return b


class Apps(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp(); self.old = (fa.FILE, dict(fa.S), dict(fa._hooks))
        fa.FILE = os.path.join(self.d, "a.json"); fa.S.update(off=None, again=0, links={}, asked=0.0)

    def tearDown(self):
        fa.FILE = self.old[0]; fa.S.update(self.old[1]); fa._hooks.update(self.old[2])

    def test_only_makers_over_https(self):
        for a in fa.APPS:
            if a.get("web"): self.assertTrue(a["web"].startswith("https://")); continue
            self.assertTrue(re.fullmatch(r"[a-z][a-zA-Z0-9_.]+", a["pkg"])); self.assertGreater(a["code"], 0); self.assertGreater(a["mb"], 10)
            if "url" in a: self.assertRegex(a["url"], r"^https://(downloads\.plex\.tv|appgallery\.cloud\.huawei\.com|f-droid\.org|download\.videolan\.org)/")
            else: self.assertEqual(a["find"], "mirror")
            if not a.get("url", "").startswith(fa.STORE): self.assertRegex(a["sha"], r"^[0-9a-f]{64}$")   # (the store's link always gives its newest)

    def test_the_tablet_knows_each_of_them(self):
        """what may be installed is compiled into the tablet's app: the two lists must name the same packages"""
        src = read(os.path.join(ROOT, "farida/app/src/main/java/com/claudecall/farida/Apps.java"))
        may = {m.group(1): (m.group(2), m.group(3)) for m in re.finditer(r'\{"([a-z]+)", "([a-z]{2})", "([\w.]+)",\s*"[0-9a-f]{64}"\}', src)}
        self.assertEqual({k: v[1] for k, v in may.items()}, {a["id"]: a["pkg"] for a in fa.APPS if not a.get("web")})
        self.assertEqual({k: v[0] for k, v in may.items()}, fa.SHORT)
        man = read(os.path.join(ROOT, "farida/app/src/main/AndroidManifest.xml"))
        for _, pkg in may.values(): self.assertIn(f'<package android:name="{pkg}"', man)   # else a newer Android hides it from her

    def test_the_mirror_s_answer(self):
        raw = cms(("XAPK", 485004247, PRIME), ("APK", 485004147, PRIME), ("APK", 483004147, PRIME), ("APK", 485004111, PRIME))
        l = fa.links_in(raw, PRIME); self.assertEqual([c for c, _ in l], [485004147, 485004111, 483004147])   # never a split one (XAPK)
        self.assertEqual(fa.pick(l, 485004147)[0], 485004147); self.assertEqual(fa.pick([x for x in l if x[0] != 485004147] + [(490001247, "u"), (490001211, "v")], 485004147)[0], 490001247)   # a newer one of the same kind
        self.assertIsNone(fa.pick([(485004111, "u"), (470000047, "v")], 485004147))
        self.assertEqual(fa.links_in(raw.replace(b"download.pureapk.com", b"pureapk.com.evil.org"), PRIME), [])
        self.assertEqual(fa.links_in(b"", PRIME), []); self.assertEqual(fa.links_in(b"APKJ..https://", PRIME), [])

    def test_a_link_that_is_looked_for(self):
        asked, said = [], []; fa.setup(diag=said.append)
        def get(req, timeout=0): asked.append(req.full_url); return io.BytesIO(cms(("APK", 485004147, PRIME)))
        with mock.patch.object(fa.urllib.request, "urlopen", get):
            k = fa.link("prime", 1000.0); self.assertIn("pureapk.com", k["url"]); self.assertEqual(len(k["sha"]), 64)
            fa.link("prime", 1500.0); self.assertEqual(len(asked), 1); fa.link("prime", 2300.0); self.assertEqual(len(asked), 2)   # kept 20 min
        def bad(req, timeout=0): raise OSError("no road")
        with mock.patch.object(fa.urllib.request, "urlopen", bad):
            k = fa.link("prime", 9000.0); self.assertEqual(k["url"], ""); self.assertIn("no road", k["why"]); self.assertIn("prime", said[-1])
        self.assertEqual(fa.link("youtube")["url"], ""); self.assertEqual(fa.link("<x>")["why"], "no such app")

    def test_his_orders(self):
        v = fa.version(); self.assertIn("which one", fa.cmd("off")); self.assertIn("which one", fa.cmd("off whatsapp"))
        fa.cmd("off vlc prime"); self.assertEqual(json.loads(read(fa.FILE))["off"], ["vlc", "prime"]); self.assertNotEqual(fa.version(), v)
        fa.cmd("on vlc"); self.assertEqual(fa.out()["off"], ["prime"]); fa.cmd("on prime"); self.assertEqual(fa.version(), v)
        fa.cmd("again"); self.assertNotEqual(fa.version(), v)
        fa.setup(report=lambda: ("pl.on sh.gone pr.inst gc.ask vl.7%", 12), plex=lambda: "yes")
        d = json.loads(fa.cmd("")); s = {a["id"]: a["state"] for a in d["apps"]}
        self.assertEqual((s["plex"], s["shahid"], s["prime"], s["games"], s["vlc"], s["youtube"], d["plex_pass"], d["ago_s"]),
                         ("installed", "removed by hand", "installing", "Android asks on the tablet", "7%", "site", "yes", 12))
        self.assertEqual(fa.told("pl.once sh.onx <b>"), {})

    def test_his_no_survives_a_bad_moment(self):
        """a file that can't be read is not «he wants them all»: nobody is told a list till it can be read (the tablet keeps what it has)"""
        said = []; fa.setup(diag=said.append)
        for t in ("", "[]", "{", '{"of": []}'):
            with open(fa.FILE, "w") as f: f.write(t)
            fa.S.update(off=None, said=""); self.assertIsNone(fa.out()); self.assertEqual(fa.version(), "", t); fa.version()
        self.assertEqual(len(said), 4)   # said once each, not every 20 s
        with open(fa.FILE, "w") as f: json.dump({"off": ["vlc", "nope"]}, f)
        self.assertEqual(fa.out()["off"], ["vlc"]); fa.S["off"] = None
        with mock.patch("builtins.open", side_effect=PermissionError("busy")): self.assertIsNone(fa.out()); self.assertEqual(fa.version(), "")
        self.assertEqual(fa.out()["off"], ["vlc"])   # asked again the next time
        with open(fa.FILE, "w") as f: f.write("{")
        fa.S["off"] = None; fa.cmd("off prime"); self.assertEqual((fa.out()["off"], json.loads(read(fa.FILE))["off"]), (["prime"], ["prime"]))   # his order writes it new
        os.remove(fa.FILE); fa.S["off"] = None; self.assertEqual(fa.out()["off"], [])   # never written yet: all of them

    def test_his_order_doesn_t_wait_for_the_mirror(self):
        """a mirror that gives its answer drop by drop is left after 25 s, and what he says meanwhile is done at once"""
        import threading, time
        go, seen = threading.Event(), []
        class Slow:
            def __enter__(self): return self
            def __exit__(self, *a): return False
            def read1(self, n): seen.append(1); go.wait(5); return b"x"
        clock = [0.0]
        with mock.patch.object(fa.urllib.request, "urlopen", lambda r, timeout=0: Slow()), mock.patch.object(fa.time, "monotonic", lambda: clock[0]):
            out = []; t = threading.Thread(target=lambda: out.append(fa.link("prime", 5000.0))); t.start()
            while not seen: time.sleep(.01)
            self.assertIn("off", fa.cmd("off vlc")); clock[0] = 26.0; go.set(); t.join(5)
        self.assertIn("too slow", out[0]["why"])


if __name__ == "__main__": unittest.main()
