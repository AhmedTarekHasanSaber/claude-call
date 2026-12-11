#!/bin/sh
# cc-flows: who each home device talks to, so the app can show the house's usage by clear names (YouTube, Zoom,
# Windows Update...) instead of Traffic Analyzer's «SSL/TLS», «QUIC», «General». Every minute (cru ccflows):
# the bytes each connection moved since the last minute (conntrack) are added up per «device ip, remote ip»,
# and the names dnsmasq answered (its query log) are kept per remote ip. The NAS takes both every quarter hour.
# Nothing is blocked or changed here.
A=/tmp/ccflows.acc; S=/tmp/ccflows.snap; M=/tmp/ccdns.map; Q=/tmp/ccdns.log
lan='^(192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.)'
case "$1" in
  tick)
    echo 1 > /proc/sys/net/netfilter/nf_conntrack_acct 2>/dev/null
    if [ -s $Q ]; then
      cp $Q $Q.r; : > $Q
      awk '{ s = ""
        for (i = 1; i <= NF; i++) {
          if ($i ~ /^dnsmasq/ && $(i + 1) ~ /^[0-9]+$/) s = $(i + 1)
          if ($i ~ /^query\[/) { if (s != "") q[s] = $(i + 1); break }
          if (($i == "reply" || $i == "cached") && $(i + 2) == "is") {
            ip = $(i + 3); if (ip ~ /^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$/ && ip != "0.0.0.0") print ip, ((s in q) ? q[s] : $(i + 1)); break } } }' $Q.r >> $M
      rm -f $Q.r
      if [ $(wc -l < $M) -gt 6000 ]; then awk '{ m[$1] = $2 } END { for (k in m) print k, m[k] }' $M | tail -4000 > $M.t; mv $M.t $M; fi
    fi
    touch $S
    awk -v lan="$lan" -v out=$S.new '
      FILENAME == ARGV[1] { p[$1] = $2; next }
      /^ipv4/ {
        k = $3; s = ""; d = ""; s2 = ""; n = 0; b = 0
        for (i = 4; i <= NF; i++) {
          if ($i ~ /^src=/) { if (s == "") s = substr($i, 5); else if (s2 == "") s2 = substr($i, 5) }
          if ($i ~ /^dst=/ && d == "") d = substr($i, 5)
          if ($i ~ /^(sport|dport)=/ && n < 2) { k = k ":" substr($i, 7); n++ }
          if ($i ~ /^bytes=/) b += substr($i, 7)
        }
        k = k ":" s ":" d; print k, b > out
        x = b - ((k in p) ? p[k] : 0); if (x < 0) x = b
        if (x <= 0) next
        if (s ~ lan && d !~ lan) acc[s " " d] += x
        else if (s !~ lan && s2 ~ lan) acc[s2 " " s] += x
      }
      END { for (k in acc) print k, acc[k] }' $S /proc/net/nf_conntrack >> $A
    mv $S.new $S
    awk '{ a[$1 " " $2] += $3 } END { for (k in a) print k, a[k] }' $A > $A.t && mv $A.t $A ;;
  take)   # the sums since the last take, then «==dns» and the names of their remote ips
    [ -f $A ] || exit 0
    mv $A $A.take
    awk '$3 > 100000' $A.take | sort -k3 -nr | head -400 > $A.out
    cat $A.out; echo "==dns"
    [ -s $M ] && awk 'FILENAME == ARGV[1] { w[$2] = 1; next } ($1 in w) { m[$1] = $2 } END { for (k in m) print k, m[k] }' $A.out $M
    rm -f $A.take $A.out ;;
esac
