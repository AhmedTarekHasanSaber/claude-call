#!/bin/sh
# Router scripts under busybox ash with fake iptables/ipset/ping and files in a temp folder: sh home-agent/tests/test_router.sh
cd "$(dirname "$0")/.." || exit 1
T=$(mktemp -d); B="busybox ash"; fail=0
python3 -c "import router_scripts as r
for n, t in r.SCRIPTS.items(): open('$T/' + n, 'w').write(t)" || exit 1
for f in "$T"/*.sh; do $B -n "$f" || { echo "FAIL syntax $f"; fail=1; }; done
mkdir -p $T/bin
printf '#!/bin/sh\nexit 0\n' > $T/bin/iptables; printf '#!/bin/sh\nexit 0\n' > $T/bin/ipset
printf '#!/bin/sh\n[ -f %s/down ] && exit 1\necho "round-trip min/avg/max = 10.1/23.4/30.0 ms"\n' $T > $T/bin/ping
chmod +x $T/bin/*; export PATH=$T/bin:$PATH
ok() { if [ "$1" = "$2" ]; then echo "ok    $3"; else echo "FAIL  $3: got [$1] want [$2]"; fail=1; fi; }
# cc-net: one failed minute is no cut, three are one
sed -e "s|/jffs/ccnet.log|$T/net.log|; s|/tmp/ccnet|$T/ccnet|g" $T/cc-net.sh > $T/net.sh
N="sh $T/net.sh"   # dash: busybox ash would run its own ping applet, not the fake one
$N; touch $T/down; $N; rm $T/down; $N
ok "$(cat $T/net.log 2>/dev/null | wc -l)" 0 "cc-net: a single failed minute is not a cut"
touch $T/down; $N; $N; $N; rm $T/down; $N
ok "$(wc -l < $T/net.log)" 1 "cc-net: three failed minutes are one cut"
# cc-pause: schedules work inside their window, keep an open pause, and a resume holds for the night
sed -e "s|/jffs/ccpause.list|$T/p.list|; s|/jffs/ccsched.list|$T/s.list|; s|/tmp/ccsched\.|$T/mk.|g; s|/tmp/ccpause|$T/ccpause|g" $T/cc-pause.sh > $T/pause.sh
a=$(date -d "-30 min" +%H:%M); b=$(date -d "+60 min" +%H:%M)
$B $T/pause.sh sched-set aa:bb:cc:dd:ee:01 $a $b >/dev/null; $B $T/pause.sh sched-set aa:bb:cc:dd:ee:02 $a $b >/dev/null; $B $T/pause.sh sched-set aa:bb:cc:dd:ee:03 $b $a >/dev/null
ok "$($B $T/pause.sh sched-set aa:bb:cc:dd:ee:04 25:99 07:00)" "bad time" "cc-pause: a bad time is refused"
$B $T/pause.sh pause aa:bb:cc:dd:ee:02 0 >/dev/null; $B $T/pause.sh sched;
ok "$(grep -c . $T/p.list)" 2 "cc-pause: inside the window pauses, outside doesn't"
ok "$(grep aa:bb:cc:dd:ee:02 $T/p.list | cut -d' ' -f2)" 0 "cc-pause: an open-ended pause is not shortened"
$B $T/pause.sh resume aa:bb:cc:dd:ee:01 >/dev/null; $B $T/pause.sh sched
ok "$(grep -c aa:bb:cc:dd:ee:01 $T/p.list)" 0 "cc-pause: a resume inside the window holds"
# cc-wan: each line's bytes add up minute by minute, a counter reset (the line reconnected) is not a minus
mkdir -p $T/sys/eth0/statistics $T/sys/usb0/statistics
printf '#!/bin/sh\ncase "$2" in wan0_proto|wan1_proto) echo dhcp;; wan0_ifname) echo eth0;; wan1_ifname) echo usb0;; wan0_state_t) echo 2;; ntp_ready) echo 1;; wan1_state_t) cat %s/st1 2>/dev/null || echo 2;; *) echo;; esac\n' $T > $T/bin/nvram; chmod +x $T/bin/nvram
sed -e "s|/jffs/|$T/|g; s|/tmp/ccwan|$T/ccwan|; s|/sys/class/net|$T/sys|g" $T/cc-wan.sh > $T/wan.sh
c() { echo $2 > $T/sys/$1/statistics/rx_bytes; echo $3 > $T/sys/$1/statistics/tx_bytes; }
c eth0 5000000000 1000000000; c usb0 10 10; $B $T/wan.sh tick
c eth0 5100000000 1010000000; c usb0 30 30; $B $T/wan.sh tick
c eth0 50 50; echo 4 > $T/st1; $B $T/wan.sh tick
ok "$(cut -d' ' -f2 $T/ccwan/day.0)" 110000100 "cc-wan: minutes add up, a counter reset counts from zero"
ok "$(cut -d' ' -f2 $T/ccwan/day.1)" 40 "cc-wan: the second line counts on its own"
ok "$(grep -c ' 1 4$' $T/ccwan.log)" 1 "cc-wan: a line going down is logged"
rm -rf $T; exit $fail
