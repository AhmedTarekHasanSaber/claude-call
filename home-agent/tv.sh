#!/bin/sh
# tv: control the Android TV (Haier) over adb.  Usage: tv <command> [args]
#   on | off | status | now | keepnet | wol  power, what's on screen, keep its network up while asleep, wake packet
#   clip <url> | focus | playing | back-to <app> [play]  the app on screen, what plays, bring an app back (and resume)
#   pos <package>                           where that app's film is now, in seconds (empty = unknown)
#   vol [up|down] [N] | vol N | mute        volume (vol 12 = set to 12)
#   apps | open <app> | close <app>         installed apps / open by name or package / stop
#   live <base64 cams> | appver <pkg> | install <apk> | tvlog [N]   Claude TV (cameras straight over RTSP)
#   home | back | ok | up | down | left | right | play | pause | next | prev | key <KEYCODE>
#   youtube <words> | url <link> | type <text>
#   input <hdmi1|hdmi2|hdmi3|tv>            switch input (if the TV allows it)
#   timer <minutes> [off|on] | untimer      sleep timer in the background
# The TV's address is in /data/tv_ip and its MAC in /data/tv_mac (found once from the router's leases).
IP=$(cat /data/tv_ip 2>/dev/null); MAC=$(cat /data/tv_mac 2>/dev/null)
[ -n "$IP" ] || { echo "no /data/tv_ip: find the TV in the router's dnsmasq.leases and write its IP there (and the MAC in /data/tv_mac)"; exit 2; }
T="$IP:5555"
a() { adb -s "$T" "$@"; }
connect() {
  for i in 1 2 3; do
    adb connect "$T" 2>&1 | grep -q "connected to" && a get-state >/dev/null 2>&1 && return 0
    sleep 1
  done
  return 1
}
wol() {
  [ -n "$MAC" ] || return 1
  python3 - "$MAC" "$IP" <<'EOF'
import socket, sys
m = bytes.fromhex(sys.argv[1].replace(":", "").replace("-", ""))
s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); s.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
# the plain broadcast can leave on another interface of the NAS: also the TV's own subnet broadcast
for to in ("255.255.255.255", sys.argv[2].rsplit(".", 1)[0] + ".255"):
    for port in (9, 7):
        for _ in range(3):
            try: s.sendto(b"\xff" * 6 + m * 16, (to, port))
            except OSError: pass
EOF
}
# On: Android awake AND the display reports ON (this TV shows «Display State=ON/OFF» in dumpsys display).
awake() {
  a shell dumpsys power 2>/dev/null | grep -q "mWakefulness=Awake" || return 1
  d=$(a shell dumpsys display 2>/dev/null | tr -d '\r' | grep -m1 "Display State=")
  [ -z "$d" ] || echo "$d" | grep -q "=ON"
}
key() { a shell input keyevent "$@"; }
focus() { a shell dumpsys window 2>/dev/null | grep -m1 mCurrentFocus | grep -o '[A-Za-z0-9_.]*/[A-Za-z0-9_.$]*' | head -1; }

cmd=$1; [ $# -gt 0 ] && shift
case "$cmd" in
  on)
    if ! connect; then
      wol && echo "sent Wake-on-LAN to $MAC"
      for i in 1 2 3 4 5 6 7 8 9 10; do sleep 3; connect && break; done
    fi
    connect || { echo "TV does not answer on the network (it is fully off, or Network standby is off on the TV)"; exit 1; }
    # POWER is what the remote sends: WAKEUP can wake Android with the panel still dark on this TV
    # after a long sleep the first key press can get lost while the TV is still waking its network/adb: try again
    for round in 1 2 3; do
      awake && break
      key KEYCODE_POWER
      for i in 1 2 3 4 5 6; do sleep 2; awake && break; done
    done
    awake || { key KEYCODE_WAKEUP; for i in 1 2 3 4; do sleep 2; awake && break; done; }
    awake && echo "TV is on" || { echo "TV still asleep"; exit 1; } ;;
  off) connect || { echo "TV not reachable (already off?)"; exit 0; }
    awake && key KEYCODE_SLEEP; sleep 2; awake && key KEYCODE_POWER; sleep 1; awake && echo "still on" || echo "TV is off (sleep)" ;;
  wol) wol && echo "sent Wake-on-LAN to $MAC" ;;
  keepnet) connect || { echo "not reachable"; exit 1; }   # keep the TV on the network while it sleeps (so `on` can wake it)
    a shell settings put global wifi_sleep_policy 2          # Wi-Fi never sleeps with the screen
    a shell dumpsys deviceidle disable >/dev/null 2>&1        # no doze: it would cut the network after a while
    echo "wifi_sleep_policy=$(a shell settings get global wifi_sleep_policy | tr -d '\r') doze=off" ;;
  status) connect || { echo "off (not on the network)"; exit 0; }
    awake && echo "on" || echo "asleep" ;;
  focus) connect || exit 1; focus ;;   # the app on screen: package/activity
  playing) connect || exit 1   # the package whose media plays now (empty = nothing plays)
    p=$(a shell dumpsys media_session 2>/dev/null | tr -d '\r' \
      | awk '/package=/{n=split($0,x,"package="); split(x[n],y," "); p=y[1]} /state=PlaybackState \{state=(3,|PLAYING)/{print p; exit}')
    # apps without a media session (some players): any sound playing = the app on screen plays
    [ -z "$p" ] && a shell dumpsys audio 2>/dev/null | grep -q "state:started" && p=$(focus | cut -d/ -f1)
    echo "$p" ;;
  pos) connect || exit 1   # tv pos <package>: the playback position of that app's media session, in seconds
    up=$(a shell cat /proc/uptime 2>/dev/null | cut -d' ' -f1)
    a shell dumpsys media_session 2>/dev/null | tr -d '\r' | awk -v want="$1" -v up="$up" '
      /package=/{n=split($0,x,"package="); split(x[n],y," "); p=y[1]}
      p==want && /state=PlaybackState/ {
        if (match($0,/position=[0-9-]+/)) pos=substr($0,RSTART+9,RLENGTH-9)+0; else next
        sp=0; if (match($0,/speed=[0-9.]+/)) sp=substr($0,RSTART+6,RLENGTH-6)+0
        u=0; if (match($0,/updated=[0-9]+/)) u=substr($0,RSTART+8,RLENGTH-8)+0
        if (pos<=0 || /state=(NONE|0,|ERROR|7,)/) next
        if (/state=(PLAYING|3,)/ && sp>0 && u>0 && up>0) pos+= (up*1000-u)*sp
        printf "%d\n", pos/1000; exit }' ;;
  clip) connect || exit 1   # tv clip <url>: play a video in VLC (it goes back to the previous app when done)
    if a shell pm list packages 2>/dev/null | grep -q "org.videolan.vlc"; then
      a shell am start -a android.intent.action.VIEW -d "$1" -t video/mp4 -p org.videolan.vlc >/dev/null && echo "playing in VLC: $1"
    else a shell am start -a android.intent.action.VIEW -d "$1" -t video/mp4 >/dev/null && echo "opened $1"; fi ;;
  clipwith) connect || exit 1   # tv clipwith <package> <url>: play it in that player
    a shell am start -a android.intent.action.VIEW -d "$2" -t video/mp4 -p "$1" >/dev/null && echo "playing in $1: $2" ;;
  shot) connect || exit 1   # tv shot <file.png>: what is on the screen now
    a shell screencap -p /sdcard/ccshot.png >/dev/null 2>&1 && a pull /sdcard/ccshot.png "$1" >/dev/null 2>&1 && echo "shot $1" ;;
  back-to) connect || exit 1   # tv back-to <package/activity|package> [play]: bring that app back, resume if asked
    pkg=${1%%/*}
    case "$pkg" in
      *launcher*|*Launcher*|"") key KEYCODE_HOME ;;
      *) a shell monkey -p "$pkg" -c android.intent.category.LEANBACK_LAUNCHER 1 >/dev/null 2>&1 \
           || a shell monkey -p "$pkg" 1 >/dev/null 2>&1 || a shell am start -n "$1" >/dev/null 2>&1 ;;
    esac
    [ "$2" = play ] && { sleep 3; key KEYCODE_MEDIA_PLAY; }
    echo "back to $pkg${2:+ (resumed)}" ;;
  now) connect || exit 1
    a shell dumpsys window 2>/dev/null | grep -m1 -E "mCurrentFocus|mFocusedApp" ;;
  vol)
    connect || exit 1
    case "$1" in
      up|down) n=${2:-3}; i=0; U=$(echo "$1" | tr a-z A-Z); while [ $i -lt "$n" ]; do key KEYCODE_VOLUME_$U; i=$((i+1)); done ;;
      ''|*[!0-9]*) ;;
      *) a shell cmd media_session volume --stream 3 --set "$1" 2>/dev/null || a shell media volume --stream 3 --set "$1" ;;
    esac
    a shell cmd media_session volume --stream 3 --get 2>/dev/null | grep -i volume || true ;;
  mute) connect && key KEYCODE_VOLUME_MUTE ;;
  apps) connect && a shell pm list packages -3 | sed 's/package://' | sort ;;
  open)
    connect || exit 1
    want=$(echo "$*" | tr 'A-Z' 'a-z')
    case "$want" in
      youtube|يوتيوب) pkg=com.google.android.youtube.tv ;;
      netflix|نتفليكس) pkg=com.netflix.ninja ;;
      shahid|شاهد) pkg=$(a shell pm list packages | sed 's/package://' | grep -i shahid | head -1) ;;
      *.*) pkg=$want ;;
      *) pkg=$(a shell pm list packages | sed 's/package://' | tr -d '\r' | grep -i "$want" | head -1) ;;
    esac
    [ -n "$pkg" ] || { echo "no app matching '$*' (try: tv apps)"; exit 1; }
    awake || key KEYCODE_WAKEUP
    a shell monkey -p "$pkg" -c android.intent.category.LEANBACK_LAUNCHER 1 >/dev/null 2>&1 \
      || a shell monkey -p "$pkg" 1 >/dev/null 2>&1
    echo "opened $pkg" ;;
  close) connect && a shell am force-stop "$1" && echo "stopped $1" ;;
  live) connect || exit 1   # tv live <base64 of the camera list>: Claude TV shows them straight from the cameras
    awake || key KEYCODE_WAKEUP
    a shell am start -n com.claudecall.tv/.LiveActivity --es cams "$1" >/dev/null 2>&1 && echo "Claude TV: live" ;;
  appver) connect || exit 1   # the installed versionCode of a package (empty = not installed)
    a shell dumpsys package "$1" 2>/dev/null | tr -d '\r' | grep -m1 -o 'versionCode=[0-9]*' | cut -d= -f2 ;;
  install) connect || exit 1; a install -r "$1" 2>&1 | tr -d '\r' | tail -2 ;;
  reach) connect || exit 1   # tv reach <host> [port]: can the TV itself get to that address (ping + the port)
    a shell "ping -c 1 -W 2 $1 >/dev/null 2>&1 && echo ping-ok || echo no-ping; (echo > /dev/tcp/$1/${2:-554}) 2>/dev/null && echo port-open || { command -v nc >/dev/null && nc -z -w 2 $1 ${2:-554} && echo port-open || echo port-closed; }" 2>&1 | tr -d '\r' | tr '\n' ' ' ;;
  tvlog) connect || exit 1   # what Claude TV said (camera names only: its links carry passwords and are never logged)
    a logcat -d -v time -s ClaudeTV:I 2>/dev/null | tr -d '\r' | tail -"${1:-40}" ;;
  home) connect && key KEYCODE_HOME ;;
  back) connect && key KEYCODE_BACK ;;
  ok) connect && key KEYCODE_DPAD_CENTER ;;
  up|down|left|right) connect && key KEYCODE_DPAD_$(echo "$cmd" | tr a-z A-Z) ;;
  play|pause) connect && key KEYCODE_MEDIA_PLAY_PAUSE ;;
  next) connect && key KEYCODE_MEDIA_NEXT ;;
  prev) connect && key KEYCODE_MEDIA_PREVIOUS ;;
  key) connect && key "$@" ;;
  youtube) connect || exit 1; awake || key KEYCODE_WAKEUP
    q=$(python3 -c 'import sys,urllib.parse;print(urllib.parse.quote(" ".join(sys.argv[1:])))' "$@")
    a shell am start -a android.intent.action.VIEW -d "https://www.youtube.com/results?search_query=$q" com.google.android.youtube.tv >/dev/null && echo "youtube search: $*" ;;
  url) connect && a shell am start -a android.intent.action.VIEW -d "$1" >/dev/null && echo "opened $1" ;;
  type) connect && a shell input text "$(echo "$*" | sed 's/ /%s/g')" ;;
  input) connect || exit 1
    case "$1" in
      hdmi1) n=1 ;; hdmi2) n=2 ;; hdmi3) n=3 ;; tv) key KEYCODE_TV; exit ;; *) key KEYCODE_TV_INPUT; exit ;;
    esac
    key KEYCODE_TV_INPUT_HDMI_$n ;;
  timer)   # tv timer <minutes> [on|off]: runs in the background, the reply doesn't wait for it
    n=${1:-30}; what=${2:-off}
    pkill -f "tv-timer" 2>/dev/null
    nohup sh -c "sleep $((n*60)); /app/tv.sh $what  # tv-timer" >/data/tv_timer.log 2>&1 &
    echo "timer set: TV $what in $n minute(s), at $(date -d "+$n min" +%H:%M 2>/dev/null)" ;;
  untimer) pkill -f "tv-timer" && echo "timer cancelled" || echo "no timer" ;;
  *) sed -n '2,9p' "$0"; exit 2 ;;
esac
