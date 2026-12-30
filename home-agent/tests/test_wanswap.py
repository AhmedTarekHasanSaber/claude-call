"""Dec 29: his hold on a line swaps the active and the standby, the way he showed on the router's own Dual WAN page:
the order of wans_dualwan flips («wan lan» ⇄ «lan wan») and the router reboots; the NAS waits for the internet and
puts the order back when it doesn't come. The days each line counted change unit with it (the router numbers its lines
by that order), on the router and on the NAS, and so do his names and plans."""
import json, os, shutil, subprocess, sys, tempfile, unittest
from unittest import mock
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
os.environ.setdefault("CC_TEST", "1")
import agent

BB = shutil.which("busybox")
FAKE = {
    "nvram": '#!/bin/sh\nD=$FAKEDIR/nv; mkdir -p $D\ncase "$1" in get) cat $D/$2 2>/dev/null ;; set) k=${2%%=*}; echo "${2#*=}" > $D/$k; echo "$2" >> $FAKEDIR/sets ;; commit) echo commit >> $FAKEDIR/sets ;; esac\n',
    "reboot": '#!/bin/sh\necho reboot >> $FAKEDIR/sets\n',
    "sleep": '#!/bin/sh\nexit 0\n',
}

@unittest.skipUnless(BB, "busybox")
class Order(unittest.TestCase):
    def run_sh(self, frm, dual="wan lan", mode="fo", lanport="1"):
        d = tempfile.mkdtemp(); self.addCleanup(shutil.rmtree, d)
        b = os.path.join(d, "bin"); os.makedirs(b)
        for n, t in FAKE.items():
            open(os.path.join(b, n), "w").write(t); os.chmod(os.path.join(b, n), 0o755)
        for n in ("cat", "mkdir", "mv", "rm", "echo", "grep", "awk", "tr"):
            os.symlink(BB, os.path.join(b, n))
        nv = os.path.join(d, "nv"); os.makedirs(nv)
        for k, v in {"wans_dualwan": dual, "wans_mode": mode, "wans_lanport": lanport, "wan_unit": "1",
                     "wan0_proto": "pppoe", "wan1_proto": "dhcp", "wan0_hwaddr_x": "aa", "wan1_mtu": "1500", "wan0_mtu": "1500"}.items():
            open(os.path.join(nv, k), "w").write(v + "\n")
        os.makedirs(os.path.join(d, "t"))
        open(os.path.join(d, "days"), "w").write("2026-12-28 0 500\n2026-12-28 1 70\n2026-12-29 0 300\n")
        open(os.path.join(d, "log"), "w").write("1798500000 1 2\n1798500100 0 0\n")
        open(os.path.join(d, "t", "day.1"), "w").write("2026-12-29 90\n")
        sh = agent.WANORDER_SH.replace("/jffs/ccwan.days", os.path.join(d, "days")).replace("/jffs/ccwan.log", os.path.join(d, "log")).replace("/tmp/ccwan", os.path.join(d, "t"))
        out = subprocess.run([BB, "sh", "-c", sh, "s", frm], env={"PATH": b, "FAKEDIR": d}, capture_output=True, text=True, timeout=30).stdout.strip()
        rd = lambda f: open(os.path.join(d, f)).read() if os.path.exists(os.path.join(d, f)) else ""
        return out, rd("nv/wans_dualwan").strip(), rd("sets"), rd("days"), rd("log")

    def test_flips_the_order_like_his_dual_wan_page_and_reboots(self):
        out, dual, sets, days, log = self.run_sh("wan lan")
        self.assertEqual(out, "rebooting now=lan_wan")
        self.assertEqual(dual, "lan wan")
        self.assertIn("wan_unit=0", sets); self.assertIn("commit", sets)
        self.assertNotIn("wans_mode", sets)
        # each line's own settings go with it to its new unit; the same ones are left alone
        self.assertIn("wan0_proto=dhcp", sets); self.assertIn("wan1_proto=pppoe", sets)
        self.assertIn("wan1_hwaddr_x=aa", sets); self.assertIn("wan0_hwaddr_x=", sets); self.assertNotIn("mtu", sets)
        self.assertLess(sets.index("wan0_proto"), sets.index("wans_dualwan"))   # failover / failback: his setting, left as it is
        # each line keeps its own days: unit 0 ⇄ 1, today's running total kept first
        self.assertEqual(sorted(days.split("\n")[:-1]), sorted(["2026-12-28 1 500", "2026-12-28 0 70", "2026-12-29 1 300", "2026-12-29 0 90"]))
        self.assertEqual(log, "1798500000 0 2\n1798500100 1 0\n")

    def test_and_back(self):
        self.assertEqual(self.run_sh("lan wan", dual="lan wan")[:2], ("rebooting now=wan_lan", "wan lan"))

    def test_nothing_when_the_order_changed_meanwhile(self):
        out, dual, sets, days, _ = self.run_sh("wan lan", dual="lan wan")
        self.assertTrue(out.startswith("failed why=changed"), out); self.assertEqual((dual, sets), ("lan wan", ""))
        self.assertIn("2026-12-28 0 500", days)

    def test_nothing_in_load_balance(self):
        out, dual, sets, _, _ = self.run_sh("wan lan", mode="lb")
        self.assertTrue(out.startswith("failed why=mode:lb"), out); self.assertEqual((dual, sets), ("wan lan", ""))


class NasFollows(unittest.TestCase):
    def setUp(self):
        d = tempfile.mkdtemp(); self.addCleanup(shutil.rmtree, d)
        for k, f in (("WAN", "wan.json"), ("QUOTA", "quota.json")):
            p = mock.patch.object(agent, k, os.path.join(d, f)); p.start(); self.addCleanup(p.stop)
        for k in ("diag", "house_event"):
            p = mock.patch.object(agent, k, lambda *a, **kw: None); p.start(); self.addCleanup(p.stop)
        json.dump({"lines": {"0": {"gb": 225, "name": "خط الـ 225"}, "1": {"gb": 140, "name": "خط الـ 140"}}}, open(agent.QUOTA, "w"))

    def show(self, dual, primary="0"):
        return (f"==mode dual={dual} mode=fo primary={primary} lb=3:1\n==unit 0 if=vlan2 proto=dhcp state=2 sb=0 aux=0 ip=x gw=y today=2026-12-29 10\n"
                f"==unit 1 if=vlan3 proto=dhcp state=0 sb=0 aux=0 ip= gw= today=2026-12-29 5\n==days\n==log\n")

    def test_names_plans_and_days_follow_the_flip(self):
        agent._wan_update(self.show("wan lan"))
        w = json.load(open(agent.WAN)); self.assertEqual(w["mode"]["dual"], "wan lan")
        w["days"] = {"0": {"2026-12-28": 500}, "1": {"2026-12-28": 70}}; json.dump(w, open(agent.WAN, "w"))
        agent._wan_update(self.show("lan wan"))
        w = json.load(open(agent.WAN)); q = json.load(open(agent.QUOTA))
        self.assertEqual(q["lines"]["0"]["gb"], 140); self.assertEqual(q["lines"]["1"]["gb"], 225)
        self.assertEqual(w["days"]["1"]["2026-12-28"], 500); self.assertEqual(w["days"]["0"]["2026-12-28"], 70)
        agent._wan_update(self.show("lan wan"))   # the same order again: nothing moves
        self.assertEqual(json.load(open(agent.QUOTA))["lines"]["0"]["gb"], 140)

    def test_an_old_reading_of_one_word_moves_nothing(self):
        json.dump({"mode": {"dual": "wan"}}, open(agent.WAN, "w"))
        agent._wan_update(self.show("wan lan"))
        self.assertEqual(json.load(open(agent.QUOTA))["lines"]["0"]["gb"], 225)


class Run(unittest.TestCase):
    def setUp(self):
        agent.WAN_SWAP.clear(); d = tempfile.mkdtemp(); self.addCleanup(shutil.rmtree, d)
        p = mock.patch.object(agent, "WAN_SWAP_F", os.path.join(d, "s.json")); p.start(); self.addCleanup(p.stop)
        for k in ("diag", "house_event", "problem", "problem_ok", "_wan_update"):
            p = mock.patch.object(agent, k, lambda *a, **kw: None); p.start(); self.addCleanup(p.stop)
        for k, v in (("_line_name", lambda u: f"line{u}"), ("_lines_view", lambda: []), ("_wan_vpn_ok", lambda: (True, ["1"]))):
            p = mock.patch.object(agent, k, v); p.start(); self.addCleanup(p.stop)
        p = mock.patch.object(agent.time, "sleep", lambda s: None); p.start(); self.addCleanup(p.stop)

    def test_done_when_the_internet_comes_with_the_new_order(self):
        flips = []
        with mock.patch.object(agent, "_wan_flip", lambda f: flips.append(f) or "rebooting now=lan_wan"), \
             mock.patch.object(agent, "_rt", lambda c, t=20: "0" if "wan_primary" in c else "lan wan"), mock.patch.object(agent, "_inet_ok", lambda: True):
            agent._wan_swap_run("1", "wan lan")
        self.assertEqual((agent.WAN_SWAP["state"], flips), ("done", ["wan lan"]))
        self.assertFalse(os.path.exists(agent.WAN_SWAP_F))

    def test_no_internet_puts_the_order_back(self):
        flips, now = [], {"d": "lan wan"}
        def flip(f): flips.append(f); now["d"] = " ".join(reversed(f.split())); return "rebooting"
        t = [0]
        def clock(): t[0] += 30; return t[0]
        rt = lambda c, t=20: "0" if "wan_primary" in c else now["d"]
        with mock.patch.object(agent, "_wan_flip", flip), mock.patch.object(agent, "_rt", rt), \
             mock.patch.object(agent, "_inet_ok", lambda: now["d"] == "wan lan"), mock.patch.object(agent.time, "time", clock):
            agent._wan_swap_run("1", "wan lan")
        self.assertEqual(flips, ["wan lan", "lan wan"])
        self.assertEqual(agent.WAN_SWAP["state"], "failed"); self.assertIn("رجّعت", agent.WAN_SWAP["why"])

    def test_a_line_up_whose_vpn_is_late_is_never_flipped_back(self):
        flips, pushed = [], []
        def rt(c, t=20):
            if c.startswith("service"): pushed.append(c)
            return {"nvram get wans_dualwan": "lan wan", "nvram get wan0_state_t": "2", "nvram get wan_primary": "0", "nvram get vpn_clientx_eas": "1,", "nvram get vpn_client1_state": "1"}.get(c, "")
        t = [0]
        def clock(): t[0] += 20; return t[0]
        with mock.patch.object(agent, "_wan_flip", lambda f: flips.append(f) or "rebooting"), mock.patch.object(agent, "_rt", rt), \
             mock.patch.object(agent, "_inet_ok", lambda: False), mock.patch.object(agent.time, "time", clock):
            agent._wan_swap_run("1", "wan lan")
        self.assertEqual(flips, ["wan lan"])   # no flip back
        self.assertEqual(agent.WAN_SWAP["state"], "done"); self.assertIn("الـ VPN", agent.WAN_SWAP["say"])
        self.assertEqual(pushed, ["service restart_vpnclient1"])

    def test_the_old_line_up_by_failover_is_no_success(self):
        flips, now = [], {"d": "lan wan"}
        def flip(f): flips.append(f); now["d"] = " ".join(reversed(f.split())); return "rebooting"
        rt = lambda c, t=20: {"nvram get wan_primary": "1", "nvram get wan0_state_t": "0", "nvram get wan1_state_t": "2"}.get(c, now["d"])
        t = [0]
        def clock(): t[0] += 30; return t[0]
        with mock.patch.object(agent, "_wan_flip", flip), mock.patch.object(agent, "_rt", rt), \
             mock.patch.object(agent, "_inet_ok", lambda: True), mock.patch.object(agent.time, "time", clock):
            agent._wan_swap_run("1", "wan lan")
        self.assertEqual(flips, ["wan lan", "lan wan"]); self.assertEqual(agent.WAN_SWAP["state"], "failed")

    def test_a_refused_flip_changes_nothing(self):
        with mock.patch.object(agent, "_wan_flip", lambda f: "failed why=changed now=lan_wan"):
            agent._wan_swap_run("1", "wan lan")
        self.assertEqual(agent.WAN_SWAP["state"], "failed"); self.assertIn("اتغيّر", agent.WAN_SWAP["why"])

    def test_one_swap_at_a_time_and_unit_0_is_first_already(self):
        agent.WAN_SWAP.update(state="doing", at=agent.time.time(), to="1")
        self.assertEqual(agent.wan_swap_op({"to": "1"})["state"], "doing")
        agent.WAN_SWAP.clear()
        self.assertEqual(agent.wan_swap_op({"to": "0"})["state"], "failed")


class VpnSwitch(unittest.TestCase):
    """Dec 30: HIS switch turns the router's VPN off / on; a reboot keeps his choice; off lifts the kill switch."""
    def router(self, script, nv):
        d = tempfile.mkdtemp(); self.addCleanup(shutil.rmtree, d)
        b = os.path.join(d, "bin"); os.makedirs(b); nvd = os.path.join(d, "nv"); os.makedirs(nvd)
        for k, v in nv.items(): open(os.path.join(nvd, k), "w").write(v + "\n")
        fakes = {"nvram": '#!/bin/sh\nD=$FAKEDIR/nv\ncase "$1" in get) cat $D/$2 2>/dev/null ;; set) echo "${2#*=}" > $D/${2%%=*}; echo "set $2" >> $FAKEDIR/log ;; unset) rm -f $D/$2 ;; commit) echo commit >> $FAKEDIR/log ;; esac\n',
                 "service": '#!/bin/sh\necho "svc $1" >> $FAKEDIR/log\n', "ip": '#!/bin/sh\necho "ip $*" >> $FAKEDIR/log\n', "sleep": "#!/bin/sh\n"}
        for n, t in fakes.items(): open(os.path.join(b, n), "w").write(t); os.chmod(os.path.join(b, n), 0o755)
        for n in ("cat", "rm", "echo", "grep", "tr"): os.symlink(BB, os.path.join(b, n))
        subprocess.run([BB, "sh", "-c", script.replace("__U__", "1")], env={"PATH": b, "FAKEDIR": d}, check=True, timeout=20)
        rd = lambda f: open(os.path.join(d, f)).read().strip() if os.path.exists(os.path.join(d, f)) else None
        return {k: rd("nv/" + k) for k in ("vpn_clientx_eas", "vpn_client1_enforce", "cc_vpn_enforce")}, rd("log") or ""

    @unittest.skipUnless(BB, "busybox")
    def test_off_lifts_the_kill_switch_and_on_puts_his_settings_back(self):
        nv, log = self.router(agent.VPN_OFF_SH, {"vpn_clientx_eas": "2,1,", "vpn_client1_enforce": "1"})
        self.assertEqual(nv, {"vpn_clientx_eas": "2,", "vpn_client1_enforce": "0", "cc_vpn_enforce": "1"})
        for x in ("commit", "svc stop_vpnclient1", "ip route del prohibit default table ovpnc1", "svc restart_dnsmasq"): self.assertIn(x, log)
        nv2, log2 = self.router(agent.VPN_ON_SH, {k: v for k, v in nv.items() if v is not None})
        self.assertEqual(nv2, {"vpn_clientx_eas": "2,1,", "vpn_client1_enforce": "1", "cc_vpn_enforce": None})
        self.assertIn("svc start_vpnclient1", log2)

    @unittest.skipUnless(BB, "busybox")
    def test_odd_lists(self):
        self.assertEqual(self.router(agent.VPN_OFF_SH, {"vpn_clientx_eas": "1", "vpn_client1_enforce": "1"})[0]["vpn_clientx_eas"], "")
        self.assertEqual(self.router(agent.VPN_ON_SH, {"vpn_clientx_eas": "2"})[0]["vpn_clientx_eas"], "2,1,")
        self.assertEqual(self.router(agent.VPN_ON_SH, {"vpn_clientx_eas": ""})[0]["vpn_clientx_eas"], "1,")
        nv, log = self.router(agent.VPN_ON_SH, {"vpn_clientx_eas": "1,", "vpn_client1_enforce": "1"})
        self.assertNotIn("commit", log)   # nothing changed: no flash write

    def setUp(self):
        agent.VPN_OP.clear(); agent.WAN_SWAP.clear()
        for k in ("diag", "house_event", "problem", "problem_ok"):
            p = mock.patch.object(agent, k, lambda *a, **kw: None); p.start(); self.addCleanup(p.stop)
        p = mock.patch.object(agent.time, "sleep", lambda s: None); p.start(); self.addCleanup(p.stop)

    def test_off_with_no_internet_after_is_a_failure(self):
        st = {"eas": "1,", "st": "2"}
        def rt(c, t=20):
            if "stop_vpnclient" in c: st.update(eas="", st="0")
            return f"eas={st['eas']}\nst={st['st']}" if c.startswith("echo eas=") else ""
        with mock.patch.object(agent, "_rt", rt), mock.patch.object(agent, "_net_ok", lambda: False):
            agent._vpn_set(False)
        self.assertEqual(agent.VPN_OP["state"], "failed"); self.assertIn("النت مارجعش", agent.VPN_OP["say"])
        with mock.patch.object(agent, "_rt", rt), mock.patch.object(agent, "_net_ok", lambda: True):
            agent._vpn_set(False)
            self.assertEqual(agent.VPN_OP["state"], "done")
            look = agent.vpn_op({"look": 1})
        self.assertEqual((look["on"], look["op"]["state"]), (False, "done"))   # the phone sees how the switch ended

    def test_a_swap_never_brings_back_a_vpn_he_turned_off(self):
        with mock.patch.object(agent, "_rt", lambda c, t=20: "eas="):
            self.assertEqual(agent._wan_vpn_ok(), (True, []))
        with mock.patch.object(agent, "_rt", lambda c, t=20: ""):   # no answer is not «up»
            self.assertEqual(agent._wan_vpn_ok(), (False, []))

    def test_not_during_a_swap(self):
        agent.WAN_SWAP.update(state="doing", at=agent.time.time())
        with self.assertRaises(ValueError): agent.vpn_op({"set": False})
