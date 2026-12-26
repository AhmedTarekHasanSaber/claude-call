"""«فريدة» in his car (Dec 26): a second device with its own key and role; what it may ask, and that nothing of the tablet's moves by it."""
import json, os, sys, threading, time, unittest, urllib.error, urllib.request
from unittest import mock
sys.path.insert(0, os.path.dirname(__file__))
import test_farida2 as f2  # noqa: E402
agent, car = f2.agent, f2.agent.farida_car
TAB, CAR, THIRD = f2.KEY, "c" * 64, "d" * 64


class FaridaCar(unittest.TestCase):
    port = 0
    setUpClass = classmethod(lambda cls: f2.Farida2.setUpClass.__func__(cls))

    def setUp(self):
        f2.Farida2.setUp(self); self.was = car.FILE; car.FILE = os.path.join(self.d, "farida_car.json")
        car.S.update(till=0.0, t=0.0, via="", v=0, ts="", dev={}, asked=0, no=0, polled=0.0); [car.S[k].clear() for k in ("lines", "rep", "hour")]
        for n, v in (("_wx_refresh", None), ("_farida_apk_sync", 0), ("_portal_cams", [{"name": "Cam2", "label": "x"}])):
            p = mock.patch.object(agent, n, return_value=v); p.start(); self.addCleanup(p.stop)

    def tearDown(self): car.FILE = self.was; car.S["till"] = 0.0; f2.Farida2.tearDown(self)

    def ask(self, path, key=CAR, obj=None):
        rq = urllib.request.Request(f"http://127.0.0.1:{self.port}{path}", data=None if obj is None else json.dumps(obj).encode(), headers={"X-Farida-Key": key} if key else {})
        try:
            with urllib.request.urlopen(rq, timeout=5) as r: return r.status, json.loads(r.read())
        except urllib.error.HTTPError as e:
            with e: return e.code, json.loads(e.read())

    def let_in(self): self.assertIn("10 min", agent.farida_cmd("pair car")); self.assertEqual(self.ask("/farida/home.json?v=121")[1].get("role"), "car")

    def test_only_after_pair_car_and_only_one(self):
        c, h = self.ask("/farida/home.json?v=5"); self.assertEqual((c, h.get("role"), h["cams"]), (200, None, []))
        self.assertEqual(self.ask("/farida/conf.json")[0], 403); self.assertFalse(os.path.exists(car.FILE))
        self.let_in(); self.assertEqual(self.ask("/farida/home.json", THIRD)[1].get("role"), None); self.assertEqual(self.ask("/farida/conf.json", THIRD)[0], 403)
        self.assertNotIn(CAR, f2.jbytes(car.FILE).decode()); self.assertEqual(os.stat(car.FILE).st_mode & 0o777, 0o600)
        self.assertEqual(self.ask("/farida/home.json", TAB)[1].get("role"), "tablet"); self.assertNotIn("role", self.ask("/farida/home.json", "")[1]); self.assertIsNone(agent._farida_gate("/farida/conf.json", "10.0.0.40", TAB))
        agent.farida_cmd("car forget"); self.assertEqual(self.ask("/farida/conf.json")[0], 403)

    def test_the_place_closes_and_never_opens_from_outside(self):
        car.arm(now=time.time() - 601); self.assertFalse(car.take(CAR, True)); car.arm(); self.assertFalse(car.take(CAR, False)); self.assertFalse(car.take("short", True)); self.assertTrue(car.take(CAR, True))
        self.assertTrue(car.is_car(CAR)); self.assertFalse(car.take(THIRD, True))
        os.remove(agent.FARIDA_FILE); self.assertIn("no tablet", agent.farida_cmd("pair car")); self.assertEqual(car.S["till"], 0.0)

    def test_the_tablet_asking_while_it_is_open_doesnt_take_it(self):
        agent.farida_cmd("pair car"); self.ask("/farida/home.json", TAB); self.assertFalse(car.is_car(TAB)); self.assertGreater(car.S["till"], time.time()); self.let_in()

    def test_what_it_may_ask(self):
        self.let_in()
        for p in ("/farida/cams.json", "/farida/people", "/farida/mind.json", "/farida/events", "/farida/stills.json", "/farida/board.json", "/farida/apps.json", "/farida/moves.json", "/farida/name", "/farida/selftest", "/farida/event/0123456789ab.jpg", "/farida/meet/x"):
            self.assertEqual(self.ask(p)[0], 403, p)
        with mock.patch.object(agent, "handle", side_effect=AssertionError("ran")), mock.patch.object(agent, "devices", side_effect=AssertionError("ran")):
            for p in ("/farida/cmd", "/farida/devices", "/farida/star", "/farida/voice", "/farida/people", "/farida/talk", "/farida/mind", "/farida/heard", "/farida/meet"):
                self.assertEqual(self.ask(p, obj={"id": "1", "text": "x"})[0], 403, p)
        self.assertEqual(self.ask("/farida/hb")[0], 200)

    def test_its_settings_and_the_houses_reports(self):
        self.let_in(); agent._farida_conf_write({"key": f2.GEMINI, "voice": "Kore", "call": "x", "v": 3, "forget": ["p1"], "enroll": 1})
        c = self.ask("/farida/conf.json")[1]; self.assertEqual((c["key"], c["role"], c["v"]), (f2.GEMINI, "car", 3)); self.assertLessEqual(set(c), set(car.CONF) | {"role", "name"})
        agent._farida_out_add("answer", "an answer of the tablet"); agent._fout["polled"] = 0.0
        with mock.patch.object(agent, "_report_flush"):
            agent.report("too early", "s"); self.assertEqual(self.ask("/farida/out?since=0")[1], [])   # (nobody in the car listened)
            agent.report("somebody is at the door", "s"); agent._rep["q"].clear()
        o = self.ask("/farida/out?since=0")[1]; self.assertEqual([(x["text"], x["kind"]) for x in o], [("somebody is at the door", "report")]); self.assertFalse(agent._farida_listens())
        self.assertEqual(self.ask(f"/farida/out?since={o[0]['t']}")[1], []); self.assertEqual([x["kind"] for x in agent._farida_out(0)], ["answer"])

    def test_pair_never_makes_the_car_the_tablet(self):
        agent._farida_paired(TAB, "10.0.0.40")
        agent.farida_cmd("pair car"); agent.farida_cmd("pair"); self.assertFalse(car.open_now())
        agent._farida_paired(TAB, "10.0.0.40"); self.let_in(); agent.farida_cmd("pair"); self.assertEqual(self.ask("/farida/people")[0], 403); self.assertFalse(os.path.exists(agent.FARIDA_FILE))
        self.assertTrue(agent._farida_paired(TAB, "10.0.0.40")); self.assertTrue(car.is_car(CAR))

    def test_twice_at_once_a_broken_file_and_many_errors(self):
        agent._farida_paired(TAB, "10.0.0.40"); car.arm(); got = []
        ts = [threading.Thread(target=lambda: got.append(car.take(CAR, True))) for _ in range(12)]; [t.start() for t in ts]; [t.join() for t in ts]; self.assertEqual(got, [True] * 12)
        self.ask("/farida/diag", obj={"errors": ["error %s" % (chr(97 + i) * 4) for i in range(26)]}); self.assertLessEqual(sum("farida car: error" in x for x in self.diag), 12)
        for bad in ('{"key": "\u0639\u0631"}', "[1]", "{", ""):
            with open(car.FILE, "w") as fh: fh.write(bad)
            self.assertFalse(car.is_car(CAR)); self.assertEqual(self.ask("/farida/hb", TAB)[0], 200)
        os.remove(car.FILE); car.FILE = "/nowhere/x.json"; car.arm(); self.assertFalse(car.take(CAR, True)); self.assertTrue(car.open_now())

    def test_the_tablets_state_never_moves(self):
        agent._farida_seen.update(t=0.0, ip="", v=0); was = (dict(agent._farida_ts), dict(agent._farida_hbt), dict(agent._fdiag["dev"]), dict(agent._fasked)); self.let_in()
        self.ask("/farida/home.json?v=121&ts=Running&fc=cam.off&tk=act.9&upd=1"); self.ask("/farida/home.json?v=9", THIRD)
        self.ask("/farida/diag", obj={"dev": {"v": "121", "net": "mobile"}, "errors": ["boom 10.1.2.3", "boom 10.1.2.3"]})
        self.assertEqual((dict(agent._farida_ts), dict(agent._farida_hbt), dict(agent._fdiag["dev"]), dict(agent._fasked)), was); self.assertEqual((agent._farida_seen["ip"], agent._farida_seen["v"]), ("", 0))
        v = json.loads(agent.farida_cmd("car")); self.assertEqual((v["paired"], v["app"], v["device"]["net"], v["errors"][0]["e"], v["errors"][0]["n"]), (True, 121, "mobile", "boom <ip>", 2)); self.assertNotIn(CAR, json.dumps(v))

    def test_its_name_heard_is_nobodys_voice(self):
        self.let_in(); got = []
        with mock.patch.object(agent, "farida_hear_in", side_effect=lambda o: (got.append(o), (200, {}))[1]): self.ask("/farida/hear", obj={"pcm": "AA==", "keep": 1, "who": "k1"}); self.ask("/farida/hear", TAB, {"pcm": "AA==", "keep": 1})
        self.assertEqual([(o["_lan"], "keep" in o, "who" in o, o["_car"]) for o in got], [(False, False, False, True), (True, True, False, False)])

    def test_silence_is_said_once_it_ends(self):
        self.let_in(); car.S["t"] = time.time() - 3600; self.diag.clear(); self.ask("/farida/home.json?v=121"); self.assertTrue(any("60 min" in x for x in self.diag)); self.assertFalse(agent._fprob["open"])


if __name__ == "__main__": unittest.main()
