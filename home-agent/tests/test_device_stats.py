"""The numbers of the devices his apps run on (Jan 2, 2027; notes/devices/stats.md)."""
import json, os, re, sys, tempfile, threading, time, unittest, urllib.error, urllib.request
from unittest import mock
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import device_stats as D, mcp_server

NOW = 1_800_000_000
def line(i, **k):
    return {"t": NOW - 9000 + i * 300, "kind": "phone", "v": 184, "sdk": 34, "cores": 8, "front": 0, "scr": 0, "ram_free_mb": 2000, "ram_mb": 8000, "low": 0, "load": "?", "heat": 0, "bat": 90, "chg": 0, "her_mb": 300, "cpu_ms": 1000 * i, "render": "?",
            "anim": 0, "a11y": 0, "mic": 0, "rx_kb": 10 * i, "tx_kb": i, "home": "wifi", **k}

class Stats(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp(); self.log, self.hdd = [], []
        for x in (D.L, D.AT, D.VERS, D._cnt): x.clear()
        D._st.update(read=False, night="")
        D.setup(dir=lambda: self.d, file=self.d + "/vers.json", stop=self.d + "/stop", carry=self.d + "/carry.gz", ssh=lambda day, b, n: (self.hdd.append((day, b, n)), (0, b""))[1], diag=self.log.append)

    def test_numbers_only_whatever_an_app_sends(self):
        x = line(1, name="مريم", app="com.whatsapp", place="النادي", ip="10.1.2.3", home="بيت مريم", her_mb="10.1.2.3", ends=[{"t": NOW, "why": "مريم قفلتها"}, {"t": NOW, "why": "crash", "text": "com.x"}])
        self.assertEqual(D.take("k1-ab", "phone", {"lines": [x, "مريم", {"v": 1}, line(1, t=5)]}, NOW), (200, {"ok": True, "n": 1, "stop": False}))
        t = open(D._ram(), encoding="utf-8").read() + json.dumps(list(D.L["k1-ab"]), ensure_ascii=False) + "\n".join(self.log) + D.cmd("k1-ab")
        for w in ("مريم", "whatsapp", "النادي", "10.1.2", "com.x"): self.assertNotIn(w, t)
        z = D.L["k1-ab"][0]; self.assertEqual((z["her_mb"], z["home"], z["load"]), ("?", "?", "?")); self.assertEqual([e["why"] for e in z["ends"]], ["other", "crash"]); self.assertIn("crash", self.log[0])

    def test_the_same_batch_twice_and_a_restart(self):
        b = {"lines": [line(i) for i in range(10)]}; D.take("tablet", "tablet", b, NOW); self.assertEqual(D.take("tablet", "tablet", b, NOW)[1]["n"], 0); self.assertEqual(len(D.L["tablet"]), 10)
        D.L.clear(); D._st["read"] = False; D._load(NOW); self.assertEqual(len(D.L["tablet"]), 10)
        self.assertEqual(D.take("tablet", "tablet", {"lines": [{}] * 301}, NOW)[0], 413); self.assertEqual(D.take("tablet", "tablet", [], NOW)[0], 400)

    def test_a_new_container_loses_nothing(self):   # Jan 2: the restart emptied the RAM's file
        D.take("tv", "tv", {"lines": [line(i) for i in range(5)]}, NOW); D.carry(NOW); os.remove(D._ram())
        D.L.clear(); D._st["read"] = False; D.take("tv", "tv", {"lines": [line(i) for i in range(4, 7)]}, NOW); self.assertEqual(len(D.L["tv"]), 7)
        self.assertFalse(os.path.exists(self.d + "/carry.gz")); self.assertEqual(len(open(D._ram()).readlines()), 7)
        open(self.d + "/carry.gz", "wb").write(b"half"); D.L.clear(); D._st["read"] = False; D._load(NOW); self.assertEqual(len(D.L["tv"]), 7)   # (a broken one harms nothing)

    def test_the_busy_threads_are_names_and_numbers(self):
        y = D.clean({"t": NOW, "call": 12, "busy": "RenderThread:900 main:400 h127.0.0.1:5 كلام:3 x y:z GC_1:7"}, "admin", NOW); self.assertEqual((y["call"], y["busy"]), (12, "RenderThread:900 main:400 GC_1:7"))
        self.assertNotIn("busy", D.clean({"t": NOW, "busy": "some words here"}, "admin", NOW))

    def test_all_is_well_and_what_isnt(self):
        D.take("a", "phone", {"lines": [line(i) for i in range(24)]}, NOW); r = D.row("a", NOW); self.assertIn(": OK", r); self.assertIn("cpu 0%", r); self.assertIn("late frames ?", r)
        D.take("b", "phone", {"lines": [line(i, cpu_ms=300_000 * i, low=i % 2, heat=3, anim=1, a11y=1, **({"ends": [{"t": NOW, "why": "anr"}]} if i == 4 else {})) for i in range(24)]}, NOW); r = D.row("b", NOW)
        for w in ("ANR x1", "her processor 12.5% while behind", "short of memory 50%", "heat 3", "draws while behind", "accessibility on"): self.assertIn(w, r)
        D.take("tv", "tv", {"lines": [line(1, opens=[{"ok": 1, "ms": 900}, {"ok": 0, "ms": "?"}])]}, NOW); self.assertIn("screens opened 1/2", D.row("tv", NOW))

    def test_two_processes_of_one_phone_are_one(self):   # Jan 2: «131.8%» was the two read as one
        l = []
        for i in range(5):
            l += [{"t": 1000 + 300 * i, "v": 184, "kind": "admin", "home": "ts", "gps": 0, "cores": 8, "cpu_ms": 2000 * i}, {"t": 1027 + 300 * i, "v": 184, "kind": "admin", "home": "wifi", "gps": 1, "cores": 8, "cpu_ms": 200000 + 24000 * i}]
        self.assertEqual((D.sums(l)["cpu"], D.sums(l)["n"]), (1.0, 5)); self.assertEqual(D.sums(l[::2])["n"], 5)   # (away from home both say «ts»: nothing is thrown)

    def test_not_read_is_never_nought(self):
        D.take("c", "phone", {"lines": [{"t": NOW - 600 + i * 60, "v": 1, "cpu_ms": "?", "low": "?", "bat": "?"} for i in range(9)]}, NOW); r = D.row("c", NOW); self.assertIn("cpu ?", r); self.assertIn("low ?", r); self.assertIn("battery ?", r); self.assertIn(": OK", r)

    def test_a_build_against_the_one_before_it(self):
        D.take("a", "phone", {"lines": [line(i, v=182, bat=90 - i // 12) for i in range(28)]}, NOW); self.assertEqual(D.night(NOW), 28)
        self.assertEqual(self.hdd[0][2], 14); self.assertEqual(len(self.hdd[0][1].splitlines()), 28); self.assertEqual(D.VERS["a"]["182"]["n"], 28); self.assertTrue(os.path.exists(self.d + "/vers.json"))
        t = NOW + 90000; D.take("a", "phone", {"lines": [dict(line(i, v=184, bat=90 - i // 3), t=t - 9000 + i * 300) for i in range(28)]}, t); self.assertRegex(D.row("a", t), r"LOOK: battery [\d.]+%/h, it was ")

    def test_its_door(self):
        import agent
        agent.FACE_PORT, agent.CLIPS = 18951, self.d
        with mock.patch.object(agent, "_stats_who", lambda p, ip, h: ("k1-ab", "phone") if h.get("X-Farida-Key") == "good" else None):
            threading.Thread(target=agent.serve_clips, daemon=True).start(); time.sleep(.5)
            def post(key, b, p="/farida/stats"):
                try: return urllib.request.urlopen(urllib.request.Request(f"http://127.0.0.1:18951{p}", b, {"X-Farida-Key": key}), timeout=5).status
                except urllib.error.HTTPError as e: return e.code
            b = json.dumps({"lines": [dict(line(1), t=int(time.time()) - 60)]}).encode()
            self.assertEqual([post("good", b), post("bad", b), post("good", b"x")], [200, 403, 400]); self.assertEqual(len(D.L["k1-ab"]), 1)
        self.assertIsNone(agent._stats_who("/farida/stats", "127.0.0.1", {"X-Farida-Key": "f" * 64}), "never a first pairing from here")

    def test_too_much_or_broken_never_stops_it(self):
        self.assertEqual(D.take("a", "phone", {"lines": [line(1, x="y" * 9000), line(2, ends=[[1], {"t": "x", "why": {}}], opens={"a": 1}, home=[1], v=1e300)]}, NOW), (200, {"ok": True, "n": 1, "stop": False}))
        with mock.patch.object(D, "clean", side_effect=ValueError): self.assertEqual(D.take("a", "phone", {"lines": [line(3)]}, NOW)[0], 400)
        for i in range(9): D.take("b", "phone", {"lines": [line(1)] * 300}, NOW)
        self.assertEqual(D.take("b", "phone", {"lines": [line(1)] * 300}, NOW)[0], 200); self.assertEqual(D.take("b", "phone", {"lines": [line(1)]}, NOW)[0], 429); self.assertEqual(D.take("b", "phone", {"lines": [line(1)]}, NOW + 86400)[0], 200)

    def test_stopped_from_home(self):
        D.cmd("stop tv"); self.assertEqual(D.take("tv", "tv", {"lines": [line(1)]}, NOW)[1], {"ok": True, "n": 0, "stop": True}); self.assertNotIn("tv", D.L)
        self.assertFalse(D.take("a", "phone", {"lines": []}, NOW)[1]["stop"]); D.cmd("go tv"); self.assertFalse(D.take("tv", "tv", {"lines": []}, NOW)[1]["stop"]); self.assertFalse(mcp_server.LOOK_FARIDA.fullmatch("stats stop tv"))

    def test_only_looking(self):
        for w in ("stats", "stats tablet", "stats k1-ab12 50"): self.assertTrue(mcp_server.LOOK_FARIDA.fullmatch(w))
        self.assertFalse(mcp_server.LOOK_FARIDA.fullmatch("stats x; rm"))

if __name__ == "__main__": unittest.main()
