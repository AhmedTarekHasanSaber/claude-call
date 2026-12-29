"""Dec 29: his hold on a line swaps the active and the standby (the router's own way: wans_mode fo + restart_wan_if),
with everything back as it was when the new line brings no internet in 90 s, and the VPN client brought back."""
import os, shutil, subprocess, sys, tempfile, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
os.environ.setdefault("CC_TEST", "1")
import agent

BB = shutil.which("busybox")

FAKE = {
    # nvram get/set/commit over files; service restart_wan_if N makes N primary (and up when $DIR/up.N exists)
    "nvram": '#!/bin/sh\nD=$FAKEDIR/nv; mkdir -p $D\ncase "$1" in get) if [ "$2" = wan1_state_t ] && [ -f $FAKEDIR/slow ]; then c=$(($(cat $FAKEDIR/cnt 2>/dev/null || echo 0) + 1)); echo $c > $FAKEDIR/cnt; [ $c -gt $(cat $FAKEDIR/slow) ] && cat $D/$2 || echo 0; else cat $D/$2 2>/dev/null; fi ;; set) k=${2%%=*}; echo "${2#*=}" > $D/$k; echo "$2" >> $FAKEDIR/sets ;; commit) echo commit >> $FAKEDIR/sets ;; esac\n',
    "service": '#!/bin/sh\necho "$1" >> $FAKEDIR/svc\nD=$FAKEDIR/nv\ncase "$1" in restart_wan_if*) u=${1##* }; echo $u > $D/wan_primary; for x in 0 1; do echo 0 > $D/wan${x}_state_t; done; [ -f $FAKEDIR/up.$u ] && echo 2 > $D/wan${u}_state_t ;;\n restart_vpnclient*) n=${1#restart_vpnclient}; echo 2 > $D/vpn_client${n}_state ;; esac\n',
    # ping -I <if>: a tunnel answers while its client is up; a line's interface while that line has internet
    "ping": '#!/bin/sh\ni=""; while [ $# -gt 0 ]; do [ "$1" = -I ] && i=$2; shift; done\ncase "$i" in tun1*) p=$(cat $FAKEDIR/nv/wan_primary); [ "$(cat $FAKEDIR/nv/vpn_client${i#tun1}_state)" = 2 ] && [ -f $FAKEDIR/up.$p ] ;; vlan2) [ -f $FAKEDIR/up.0 ] && [ "$(cat $FAKEDIR/nv/wan0_state_t)" = 2 ] ;; vlan3) [ -f $FAKEDIR/up.1 ] && [ "$(cat $FAKEDIR/nv/wan1_state_t)" = 2 ] ;; *) exit 1 ;; esac\n',
    "sleep": '#!/bin/sh\nexit 0\n',
}

@unittest.skipUnless(BB, "busybox")
class WanSwap(unittest.TestCase):
    def run_sh(self, to, up, vpn="2", mode="fb", vpn_after_swap=None, stuck=False, slow=None, ws="0"):
        d = tempfile.mkdtemp(); self.addCleanup(shutil.rmtree, d)
        b = os.path.join(d, "bin"); os.makedirs(b)
        for n, t in FAKE.items():
            open(os.path.join(b, n), "w").write(t); os.chmod(os.path.join(b, n), 0o755)
        for n in ("cat", "mkdir", "mv", "wc", "echo", "rmdir", "rm", "find", "date"):
            os.symlink(BB, os.path.join(b, n))
        nv = os.path.join(d, "nv"); os.makedirs(nv)
        for k, v in {"wans_mode": mode, "wan_primary": "0", "wan0_state_t": "2", "wan1_state_t": ws, "wans_dualwan": "wan lan",
                     "vpn_clientx_eas": "1,", "vpn_client1_state": vpn, "wan_unit": "0",
                     "wan0_ifname": "vlan2", "wan1_ifname": "vlan3"}.items():
            open(os.path.join(nv, k), "w").write(v + "\n")
        for u in up: open(os.path.join(d, "up." + u), "w").close()
        if slow: open(os.path.join(d, "slow"), "w").write(str(slow))   # the 225 line, a cold standby: no internet for its first pings
        if stuck:   # a router whose restart_wan_if doesn't move the primary (Fable's doubt): nothing may be cut
            open(os.path.join(b, "service"), "w").write('#!/bin/sh\necho "$1" >> $FAKEDIR/svc\n')
        if vpn_after_swap is not None:   # the VPN drops when the line changes
            svc = open(os.path.join(b, "service")).read().replace("restart_wan_if*) u=", f"restart_wan_if*) echo {vpn_after_swap} > $D/vpn_client1_state; u=")
            open(os.path.join(b, "service"), "w").write(svc)
        sh = os.path.join(d, "s.sh"); open(sh, "w").write(agent.WANSWAP_SH.replace("/tmp/ccwanswap.res", os.path.join(d, "res")).replace("/tmp/ccwanswap.lock", os.path.join(d, "lock")).replace("sleep 5", "sleep 0"))   # (busybox sleeps in-process)
        subprocess.run([BB, "sh", sh, to], env={"PATH": b, "FAKEDIR": d}, timeout=60, check=True)
        rd = lambda f: open(os.path.join(d, f)).read() if os.path.exists(os.path.join(d, f)) else ""
        return rd("res").strip(), rd("nv/wans_mode").strip(), rd("nv/wan_primary").strip(), rd("svc")

    def test_swaps_the_routers_own_way_and_keeps_his_choice(self):
        res, mode, prim, svc = self.run_sh("1", up=["0", "1"])
        self.assertTrue(res.startswith("done primary=1 vpn=1 took="), res)
        self.assertEqual((mode, prim), ("fo", "1"))   # failover without failback: the line he chose stays
        self.assertIn("restart_wan_if 1", svc)

    def test_no_internet_on_the_new_line_puts_everything_back(self):
        res, mode, prim, svc = self.run_sh("1", up=["0"])
        self.assertTrue(res.startswith("failed why=noinet back=1"), res)
        self.assertEqual((mode, prim), ("fb", "0"))
        self.assertEqual(svc.split(), ["restart_wan_if", "1", "restart_wan_if", "0"])

    def test_a_dead_new_line_never_cuts_the_old_one_when_the_router_stayed_on_it(self):
        res, mode, prim, svc = self.run_sh("1", up=["0"], stuck=True)
        self.assertTrue(res.startswith("failed why=noswitch back=1 vpn=1 it="), res)
        self.assertEqual((mode, prim, svc.split()), ("fb", "0", ["restart_wan_if", "1"]))   # the old line was never restarted

    def test_the_vpn_comes_back(self):
        res, *_, svc = self.run_sh("1", up=["0", "1"], vpn_after_swap="0")
        self.assertTrue(res.startswith("done primary=1 vpn=1"), res)
        self.assertIn("restart_vpnclient1", svc)

    def test_a_cold_line_gets_three_minutes(self):   # Dec 29: his first swap went back at 90 s while the 225 line was still coming up
        res, mode, prim, svc = self.run_sh("1", up=["0", "1"], slow=40)   # connected only after ~24 turns: past the old 18
        self.assertTrue(res.startswith("done primary=1 vpn=1"), res)
        self.assertEqual((mode, prim), ("fo", "1"))

    def test_a_line_that_never_comes_says_its_timeline(self):
        res, *_ = self.run_sh("1", up=["0"])
        self.assertRegex(res, r"tl=(\d+s:p1s0v2,)+$")   # primary moved, the line never connected

    def test_the_vpn_comes_back_after_a_rollback_too(self):   # Dec 29: «back=1 vpn=0» after his first swap
        res, mode, prim, svc = self.run_sh("1", up=["0"], vpn_after_swap="0")
        self.assertTrue(res.startswith("failed why=noinet back=1 vpn=1"), res)
        self.assertIn("restart_vpnclient1", svc)

    def test_3_min_for_every_line(self):   # (r30-swaplog: the VPN comes back over the new line ~60 s after it; 90 s was too short)
        res, *_ = self.run_sh("1", up=["0"], ws="2")
        self.assertIn(" it=36 ", res)
        res, *_ = self.run_sh("1", up=["0"])
        self.assertIn(" it=36 ", res)

    def test_the_vpn_back_over_the_new_line_counts_as_internet(self):   # Dec 29: the kill switch takes the router's own pings too
        d_ping = FAKE["ping"]
        try:   # the line's own interface never answers; the tunnel does once the VPN is up over it
            FAKE["ping"] = d_ping.replace('vlan3) [ -f $FAKEDIR/up.1 ]', 'vlan3) false && [ -f $FAKEDIR/up.1 ]')
            res, mode, prim, svc = self.run_sh("1", up=["0", "1"])
        finally: FAKE["ping"] = d_ping
        self.assertTrue(res.startswith("done primary=1 vpn=1"), res)
        self.assertEqual((mode, prim), ("fo", "1"))

    def test_the_vpn_is_tried_again_a_minute_later(self):
        res, *_, svc = self.run_sh("1", up=["0", "1"], vpn_after_swap="0")
        self.assertEqual(svc.count("restart_vpnclient1"), 1)   # it came back at the first restart: not again

    def test_one_swap_at_a_time(self):
        d = tempfile.mkdtemp(); self.addCleanup(shutil.rmtree, d)
        self.assertIn("mkdir $K 2>/dev/null ||", agent.WANSWAP_SH)
        self.assertIn('say "failed why=busy"', agent.WANSWAP_SH)

    def test_load_balance_and_same_line_change_nothing(self):
        res, mode, prim, svc = self.run_sh("1", up=["0", "1"], mode="lb")
        self.assertEqual((res, mode, svc), ("failed why=mode:lb", "lb", ""))
        res, mode, prim, svc = self.run_sh("0", up=["0", "1"])
        self.assertTrue(res.startswith("done primary=0") and "same=1" in res and svc == "", res)

class Op(unittest.TestCase):
    def test_only_a_known_line_and_one_at_a_time(self):
        agent.WAN_SWAP.clear()
        with self.assertRaises(ValueError): agent.wan_swap_op({"to": "7"})
        started = []
        orig = agent.threading.Thread
        agent.threading.Thread = lambda target, args, daemon: type("T", (), {"start": lambda s: started.append(args)})()
        try:
            self.assertEqual(agent.wan_swap_op({"to": "1"})["state"], "doing")
            self.assertEqual(agent.wan_swap_op({"to": "0"})["to"], "1")   # a second hold while it swaps changes nothing
            self.assertEqual(started, [("1",)])
            self.assertEqual(agent.wan_swap_op({"look": 1})["state"], "doing")
        finally: agent.threading.Thread = orig; agent.WAN_SWAP.clear()

if __name__ == "__main__": unittest.main()
