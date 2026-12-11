#!/bin/sh
# cc-wu: Windows Update blocked by IP as well as by name (he asked, Dec 11: its IPs change a lot). The NAS runs it
# every quarter hour. ensure = the set + its drop rule (again after a firewall restart); resolve = the update hosts'
# IPs now, from outside DNS; flows <lan ip> = that device's biggest downloads now, with their names; add <ip>...;
# list. Entries live 3 days (kept in /jffs/ccwu.list across reboots).
L=/jffs/ccwu.list
HOSTS="download.windowsupdate.com au.download.windowsupdate.com 2.au.download.windowsupdate.com dl.delivery.mp.microsoft.com tlu.dl.delivery.mp.microsoft.com 7.tlu.dl.delivery.mp.microsoft.com 8.tlu.dl.delivery.mp.microsoft.com sls.update.microsoft.com fe2.update.microsoft.com fe3.delivery.mp.microsoft.com geo-prod.do.dsp.mp.microsoft.com kv601.prod.do.dsp.mp.microsoft.com cp601.prod.do.dsp.mp.microsoft.com disc601.prod.do.dsp.mp.microsoft.com array601.prod.do.dsp.mp.microsoft.com"
ensure() {
  if ! ipset -L ccwu >/dev/null 2>&1; then
    ipset create ccwu hash:ip timeout 259200 2>/dev/null || ipset -N ccwu iphash
    [ -s $L ] && while read ip; do ipset add ccwu $ip timeout 259200 -exist 2>/dev/null; done < $L
  fi
  iptables -C FORWARD -m set --match-set ccwu dst -j DROP 2>/dev/null || iptables -I FORWARD 2 -m set --match-set ccwu dst -j DROP
  echo 1 > /proc/sys/net/netfilter/nf_conntrack_acct 2>/dev/null
}
add() {
  n=0
  for ip; do
    case "$ip" in *[!0-9.]*|0.0.0.0|127.*|10.*|192.168.*|172.1[6-9].*|172.2[0-9].*|172.3[01].*|"") continue ;; esac
    ipset test ccwu $ip 2>/dev/null && continue
    ipset add ccwu $ip timeout 259200 -exist && n=$((n + 1))
    grep -qx "$ip" $L 2>/dev/null || echo $ip >> $L
  done
  [ -f $L ] && tail -800 $L > $L.t && mv $L.t $L
  echo "added $n"
}
ips() { nslookup $1 $2 2>/dev/null | awk 'NR > 2 && /^Address/ {print $NF}' | grep -E '^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$'; }
case "$1" in
  ensure) ensure; echo "set: $(ipset -L ccwu | grep -c -E '^[0-9]') ips" ;;
  resolve) ensure; all=""; for h in $HOSTS; do for s in 1.1.1.1 8.8.8.8; do all="$all $(ips $h $s)"; done; done; add $all ;;
  flows)   # <lan ip>: its downloads now over 5 MB, «ip bytes name» (the name from reverse DNS)
    awk -v me="$2" '/dport=(80|443|7680) / {
        n = 0; d = ""; s = ""; b = 0
        for (i = 1; i <= NF; i++) {
          if ($i ~ /^src=/ && s == "") s = substr($i, 5)
          if ($i ~ /^dst=/ && d == "") d = substr($i, 5)
          if ($i ~ /^bytes=/) { n++; if (n == 2) b = substr($i, 7) }
        }
        if (s == me) t[d] += b
      } END { for (k in t) if (t[k] > 5000000) print k, t[k] }' /proc/net/nf_conntrack | sort -k2 -nr | head -8 |
    while read ip b; do echo "$ip $b $(nslookup $ip 2>/dev/null | awk 'NR > 2 && /^Address/ {print $NF}' | grep -v -E '^[0-9.]+$' | head -1)"; done ;;
  add) shift; ensure; add "$@" ;;
  list) ipset -L ccwu | grep -c -E '^[0-9]' ;;
esac
