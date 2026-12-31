"""Farida knows Farida (Dec 31): one of her devices answers her name, and none takes her own voice from another for a call"""
import base64, os, sys, threading, time, unittest
from unittest import mock
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import farida_one as O


class One(unittest.TestCase):
    def setUp(self): O._now.clear(); O._won.clear(); O._says.clear(); O.N.update({k: 0 for k in O.N})
    def run_all(self, l):
        """[(dev, arrives after, decode takes, name?, face, near)] → {dev: (what it was told, how long it took after its decode)}"""
        out = {}
        def one(dev, a, d, name, face, near):
            time.sleep(a); c = O.claim(dev, True); time.sleep(d); t = time.time()
            try: out[dev] = (O.settle(c, face, near, 1.5) if name else None, time.time() - t)
            finally: O.done(c)
        th = [threading.Thread(target=one, args=x) for x in l]; [t.start() for t in th]; [t.join() for t in th]; return out
    def test_alone_waits_for_nobody(self):
        o = self.run_all([("tablet", 0, .05, True, False, 20)]); self.assertEqual(o["tablet"][0], ""); self.assertLess(o["tablet"][1], .05); self.assertEqual(O.state()["alone"], 1)
    def test_the_nearest_answers(self):
        o = self.run_all([("tablet", 0, .1, True, False, 12), ("k1", .05, .3, True, False, 26)]); self.assertEqual((o["tablet"][0], o["k1"][0]), ("other", ""))
        self.setUp(); o = self.run_all([("tablet", 0, .1, True, True, 20), ("k1", .05, .3, True, False, 26), ("k2", .1, .1, True, False, 5)]); self.assertEqual([o[x][0] for x in ("tablet", "k1", "k2")], ["", "other", "other"])   # (his face in front of it first)
    def test_exactly_one_whatever_the_order(self):
        for i in range(6):
            self.setUp(); o = self.run_all([(d, a * .04, b * .05, True, False, n) for d, a, b, n in zip(("tablet", "k1", "k2", "car"), (i % 3, 1, 2, i % 2), (3, i % 4, 1, 2), (None, 10, 10, 10))]); self.assertEqual(sum(1 for v in o.values() if v[0] == ""), 1, o)
    def test_who_heard_no_name_keeps_nobody(self):
        o = self.run_all([("tablet", 0, .05, True, False, 5), ("k1", .01, .3, False, False, 30)]); self.assertEqual(o["tablet"][0], ""); self.assertLess(o["tablet"][1], .6)
        self.setUp(); a = O.claim("k1", True); t = time.time(); c = O.claim("tablet", True); self.assertEqual(O.settle(c, False, 9, 1), ""); self.assertLess(time.time() - t, O.WAIT + .3); O.done(c); O.done(a)   # (one that hangs: never longer than WAIT)
    def test_a_later_call_and_the_same_device_again(self):
        c = O.claim("tablet", True); self.assertEqual(O.settle(c, False, 9, 1), ""); O.done(c); d = O.claim("tablet", True); self.assertEqual(O.settle(d, False, 9, 1), ""); O.done(d)
        e = O.claim("k1", True); self.assertEqual(O.settle(e, False, 40, 1), "other"); O.done(e); f = O.claim("k1", True, 0, time.time() + O.SAME + 1); self.assertEqual(O.settle(f, False, 9, 1), "")
    def test_said_when_not_sent(self):
        c = O.claim("k1", True); self.assertEqual(O.settle(c, False, 9, 2), ""); O.done(c)
        d = O.claim("tablet", True, 5000, time.time() + 5); self.assertEqual(O.settle(d, False, 30, 2), "other"); O.done(d)   # (a lonely one posts it five seconds late)
        e = O.claim("tablet", True, 0, time.time() + 3.4); self.assertEqual(O.settle(e, False, 30, 5), "other"); O.done(e)   # (the same burst, its next window)
        g = O.claim("tablet", True, 0, time.time() + 9); self.assertEqual(O.settle(g, False, 30, 2), "")
    def test_heard_twice_beats_heard_once(self):
        a = O.claim("tablet", True); b = O.claim("k1", True); out = []
        th = threading.Thread(target=lambda: out.append(O.settle(a, False, 20, 1, sure=False))); th.start(); time.sleep(.05); self.assertEqual(O.settle(b, False, 12, 1, sure=True), ""); th.join(); self.assertEqual(out, ["other"])
    def test_a_real_call_while_she_talks_elsewhere(self):
        for face, near, first, want in ((True, 5, True, ""), (False, 25, True, ""), (False, 9, True, "self"), (True, 25, False, "self")):
            self.setUp(); O.says("tablet", True, 9000); self.assertEqual(O.settle(O.claim("k1", True), face, near, 1, first=first), want)
        O.says("tablet", True, 0); self.assertEqual(O.settle(O.claim("k1", True, 0, time.time() + 1), False, 9, .2), "")   # (say=0: she stopped)
    def test_out_of_the_house_is_nobodys_business(self):
        self.assertIsNone(O.claim("car", False)); self.assertEqual(O.settle(None, False, 9, 1), "")
    def test_her_own_name_from_another_device(self):
        O.says("tablet", True, 4000); c = O.claim("k1", True); self.assertEqual(O.settle(c, True, 40, 1.2, first=False), "self"); O.done(c); d = O.claim("tablet", True); self.assertEqual(O.settle(d, False, 9, 1), "")   # (her own device has its own echo's care)
        e = O.claim("k2", True, 0, time.time() + 9); self.assertEqual(O.settle(e, False, 9, 1.2), "")
        O.says("car", False, 9000); self.assertNotIn("car", O._says)
    def test_how_well_each_device_hears(self):
        O._ears.clear(); O.heard("k1", "ok", True, -.4, 22, "m0 rec6/15 <b>"); O.heard("k1", "unsure", False, -1.4, 9); O.heard("k1", "none", False, None, "x"); O.heard(None, "ok", True)
        self.assertEqual(O.ears(), {"k1": {"n": 3, "names": 1, "unsure": 1, "none": 1, "mic": "m0 rec6/15 b", "alp": -.4, "near": 22}})
    def test_through_the_hearing(self):
        import agent
        say = {"v": 2, "text": "يا فريدة", "raw": "يا فريدة", "why": "ok", "nsp": .01, "alp": -.2, "len": 1.2, "ms": 300, "q": 0, "nm": -2.0}
        o = lambda dev: {"pcm": base64.b64encode(b"\0" * 6400).decode(), "hot": "فريدة", "v": 2, "strict": False, "near": 20, "_dev": dev, "_home": True}
        with mock.patch.object(agent, "_ears_ask", side_effect=lambda *a, **k: (200, dict(say))), mock.patch.dict(agent._ears, {"ok": True, "v": 2}), mock.patch.object(agent.threading, "Timer"), mock.patch.object(agent, "farida_oncall", return_value=False):
            a = agent.farida_hear_in(o("tablet"))[1]; b = agent.farida_hear_in(o("k1"))[1]
        self.assertTrue(a["name"]); self.assertEqual((b["name"], b["why"], b["text"], b["raw"]), (False, "other", "يا فريدة", "")); self.assertNotIn("id", b); self.assertFalse(any(not x["over"] for x in O._now))


if __name__ == "__main__": unittest.main()
