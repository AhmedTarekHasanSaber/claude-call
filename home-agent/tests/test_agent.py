"""Offline checks of the NAS agent's logic (no router, no ntfy): python3.11 -m unittest discover home-agent/tests
Each test points the agent's data files at a temp folder and stubs the outside world."""
import json, os, sys, tempfile, time, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
os.environ.setdefault("CLAUDE_CALL_CHANNEL", "test"); os.environ.setdefault("CLAUDE_CALL_HOME_SECRET", "test")
import agent  # noqa: E402

class Base(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp()
        for k in ("NETCUTS", "EVENTS", "PAUSED", "SCHED", "NETDEV", "USAGE", "USAGE_NAMES", "IP_NAMES", "WU_BLOCK_LOG", "QUOTA"):
            setattr(agent, k, os.path.join(self.d, k.lower()))
        self.diag, self.pub, self.rep = [], [], []
        agent.diag = lambda *a: self.diag.append(a)
        agent.ntfy.publish = lambda *a, **k: self.pub.append(a)
        agent.report = lambda t, *a: self.rep.append(t)
    def events(self):
        try: return [json.loads(l) for l in open(agent.EVENTS)]
        except OSError: return []

class NetCuts(Base):
    def test_short_answer_changes_nothing(self):
        agent._netcut_update(""); self.assertFalse(os.path.exists(agent.NETCUTS))
    def test_old_lines_are_not_news_again(self):
        now = int(time.time())
        log = "\n".join(f"{now - 10 * 86400 + i * 60} {now - 10 * 86400 + i * 60 + 30}" for i in range(450))
        for extra in ("", f"\n{now - 600} {now - 100}", ""):
            agent._netcut_update(log + extra + "\n==ping\n1 20\n==fail\n")
        self.assertEqual(sum(e["k"] == "netdown" for e in self.events()), 1)
    def test_down_now(self):
        agent._netcut_update("==ping\n==fail\n123 3\n"); self.assertEqual(agent._netq_info()["down"], 123)

class PauseSync(Base):
    def test_newer_local_change_wins(self):
        json.dump({"x": 1}, open(agent.SCHED, "w"))
        agent._pause_sync("==sc\naa:bb:cc:dd:ee:ff 00:00 07:00\n", time.time() - 5)
        self.assertEqual(agent._sched(), {"x": 1})
        agent._pause_sync("AA:BB:CC:DD:EE:FF 0\n==sc\naa:bb:cc:dd:ee:ff 00:00 07:00\n", time.time() + 5)
        self.assertEqual(agent._sched(), {"aa:bb:cc:dd:ee:ff": ["00:00", "07:00"]}); self.assertEqual(agent._paused(), {"aa:bb:cc:dd:ee:ff": 0})

class Quota(Base):
    def test_80_then_100_once_each(self):
        hr = time.localtime().tm_hour
        if not 9 <= hr < 23: self.skipTest("plan calls wait for the day")
        tot = [0]; agent.usage_table = lambda f, t, u: {"total_gb": tot[0]}
        agent._quota_save({"gb": 100})
        for v in (50, 81, 85, 101, 120): tot[0] = v; agent.check_quota({})
        self.assertEqual(len(self.rep), 2)

class NetDevices(Base):
    def test_new_device_after_first_hour_and_static_arp(self):
        L = "1 AA:AA:AA:AA:AA:01 10.0.0.5 pc *\n"
        A = "IP a F HW M D\n10.0.0.5 0x1 0x6 aa:aa:aa:aa:aa:01 * br0\n1.2.3.1 0x1 0x2 ff:ff:ff:ff:ff:01 * eth0\n"
        agent._netdev_update(L, A)
        d = json.load(open(agent.NETDEV)); d["init"] -= 7200; json.dump(d, open(agent.NETDEV, "w"))
        agent._netdev_update(L + "1 aa:aa:aa:aa:aa:03 10.0.0.9 Tab *\n", A)
        v = {x["mac"]: x for x in agent._net_view()}
        self.assertTrue(v["aa:aa:aa:aa:aa:01"]["on"]); self.assertNotIn("ff:ff:ff:ff:ff:01", v)
        self.assertEqual([e["k"] for e in self.events()], ["newdev"])

class WindowsUpdate(Base):
    def test_pcs_go_by_mac(self):
        calls = []
        agent.subprocess.run = lambda *a, **k: (calls.append(a[0][-1]), type("P", (), {"stdout": "added 1"})())[1]
        per, ips = agent._flows_record("10.0.0.66 13.1.1.1 25000000\n==dns\n13.1.1.1 tlu.dl.delivery.mp.microsoft.com\n", {"10.0.0.66": "aa:bb:cc:dd:ee:66"})
        agent._wu_block("", ips)
        self.assertEqual(calls[0], "sh /jffs/scripts/cc-wu.sh pc aa:bb:cc:dd:ee:66")

if __name__ == "__main__":
    unittest.main()
