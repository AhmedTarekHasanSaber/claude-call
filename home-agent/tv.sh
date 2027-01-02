#!/bin/sh
# tv: control the Android TV (Haier) over adb.  Usage: tv <command> [args]
#   on | off | status | now | keepnet | wol  power, what's on screen, keep its network up while asleep, wake packet
#   clip <url> | focus | playing | back-to <app> [play]  the app on screen, what plays, bring an app back (and resume)
#   pos <package>                           where that app's film is now, in seconds (empty = unknown)
#   vol [up|down] [N] | vol N | mute        volume (vol 12 = set to 12)
#   apps | pkgs | open <app> | app <package> | close <app>   installed apps / open by name / open a package / stop
#   recent [N] | openuri <uri> [pkg] | links <pkg>   «continue watching» rows (read-only) / open a link / an app's links
#   launcher | ui | tap X Y                 the home screen app / the screen as text with places (read-only) / a touch
#   live <base64 cams> | appver <pkg> | install <apk> | tvlog [N]   Claude TV (cameras straight over RTSP)
#   home | back | ok | up | down | left | right | play | pause | next | prev | key <KEYCODE>
#   youtube <words> | url <link> | type <text>
#   input <hdmi1|hdmi2|hdmi3|tv>            switch input (if the TV allows it)
#   timer <minutes> [off|on] | untimer      sleep timer in the background
#   dream | dreamnow | photos | nophotos | photoset <nas base> | photodiag | dreamstate | photofix   local photo screensaver (UGREEN Photos album)
# The TV's address is in /data/tv_ip and its MAC in /data/tv_mac (found once from the router's leases).
D=${TV_DATA:-/data}; IP=$(cat $D/tv_ip 2>/dev/null); MAC=$(cat $D/tv_mac 2>/dev/null)
[ -n "$IP" ] || { echo "no /data/tv_ip: find the TV in the router's dnsmasq.leases and write its IP there (and the MAC in /data/tv_mac)"; exit 2; }
T="$IP:5555"
# which of her apps is on the TV (Jan 1, 2027, farida_kinds.py): Claude TV, or the one Farida with the same screens in it
TVP=com.claudecall.tv; python3 -I -S -c "import json,sys; sys.exit(0 if (json.load(open(sys.argv[1])).get('tv') or {}).get('one') else 1)" "$D/farida_kinds.json" 2>/dev/null && TVP=com.claudecall.farida
TVC=$TVP/com.claudecall.tv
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
    if O=$(a shell am start -a android.intent.action.VIEW -d "$2" -t video/mp4 -p "$1" 2>&1 | tr -d '\r'); [ -n "$O" ]; then   # (am answers 0 with an «Error:» too: what it said goes with it)
      echo "playing in $1: $2$(echo "$O" | grep -i "^ *\(warning\|error\)" | head -2 | sed 's/^ */ · /' | tr '\n' ' ' | cut -c1-240)"; fi ;;
  top) connect || exit 1   # the activity that runs on top, which may not be the one in focus
    a shell dumpsys activity activities 2>/dev/null | tr -d '\r' | grep -m1 -i "topResumedActivity" | grep -o '[A-Za-z0-9_.]*/[A-Za-z0-9_.$]*' | head -1 ;;
  layers) connect || exit 1   # read-only: how the screen is put together now (which layer the video plane / GPU draws)
    a shell dumpsys SurfaceFlinger 2>/dev/null | tr -d '\r' | awk '
      /HWC layers/ {t = 1; n = 0} t && n < 30 {print "T " $0; n++}
      /^[*+] Layer|^ *Layer [0-9a-fx]+ \(|layer name|^  - Output Layer/ {name = $0}
      /composition type=/ && $0 !~ /INVALID/ {print "L " substr(name, 1, 140) " :: " $0}
      /sideband stream=0x[1-9a-f]/ {print "S " substr(name, 1, 140) " :: " $0}
      /dataspace|Dataspace/ && name ~ /SurfaceView|claudecall|videolan/ {print "D " substr(name, 1, 100) " :: " $0}' | head -90 ;;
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
    getv() { a shell cmd media_session volume --stream 3 --get 2>/dev/null | tr -d '\r' | grep -i -m1 'volume is'; }   # the TV also says «will get volume» first
    note=""
    case "$1" in
      up|down) n=${2:-3}; i=0; U=$(echo "$1" | tr a-z A-Z); while [ $i -lt "$n" ]; do key KEYCODE_VOLUME_$U; i=$((i+1)); done ;;
      ''|*[!0-9]*) ;;
      *) # Dec 15 he said the volume buttons only showed the number: the set is checked, and when the TV didn't take
         # it the remote's own volume keys are pressed, as many as the difference (one call, checked and corrected
         # twice); the last line says which way worked
         cur() { getv | grep -o 'volume is [0-9]*' | grep -o '[0-9]*$'; }
         was=$(cur)
         a shell cmd media_session volume --stream 3 --set "$1" >/dev/null 2>&1
         now=$(cur)
         [ -n "$now" ] && [ "$now" != "$1" ] && { a shell media volume --stream 3 --set "$1" >/dev/null 2>&1; now=$(cur); }
         if [ -n "$now" ] && [ "$now" != "$1" ]; then
           n=0
           for cap in 4 40 10; do   # a few first: when they don't move the number the rest are not pressed
             d=$(( $1 - now )); K=KEYCODE_VOLUME_UP; [ $d -lt 0 ] && { d=$(( -d )); K=KEYCODE_VOLUME_DOWN; }
             [ $d -eq 0 ] && break
             [ $d -gt $cap ] && d=$cap; n=$((n+d)); ks=""; i=0; while [ $i -lt $d ]; do ks="$ks $K"; i=$((i+1)); done
             key $ks; sleep 1; after=$(cur)
             note="set $1 not taken (was $was): $n volume keys -> $after"
             # the keys didn't move the number: the sound is another device's (HDMI / optical), no more presses
             [ "$after" = "$now" ] && { note="$note; the keys don't move the TV's number"; break; }
             now=$after
           done
         fi ;;
    esac
    getv || true
    [ -n "$note" ] && echo "$note" ;;
  mute) connect || exit 1
    # mute on / off (Dec 29 he said: the mute key is faster than bringing a high volume down, which held the video back);
    # the key is a toggle, so the TV's own state is read first; plain «mute» = the key as before
    muted() { a shell dumpsys audio 2>/dev/null | tr -d '\r' | grep -A3 -m1 -- '- STREAM_MUSIC:' | grep -q 'Muted: true'; }
    readable() { a shell dumpsys audio 2>/dev/null | tr -d '\r' | grep -A3 -m1 -- '- STREAM_MUSIC:' | grep -q 'Muted:'; }
    case "$1" in
      on|off) readable || { echo "can't read mute"; exit 0; } ;;   # a toggle we can't read is never pressed
    esac
    case "$1" in
      # (Dec 31) Android's own mute first, not a toggle: the key on a TV still waking didn't take and was pressed back
      on) if muted; then echo "muted already"
          else a shell cmd media_session volume --stream 3 --adj mute >/dev/null 2>&1; muted && echo "muted" || {
            key KEYCODE_VOLUME_MUTE; sleep 1; muted && echo "muted (key)" || echo "mute didn't take"; }; fi ;;
      off) if muted; then a shell cmd media_session volume --stream 3 --adj unmute >/dev/null 2>&1
            muted && { key KEYCODE_VOLUME_MUTE; sleep 1; }; muted && echo "still muted" || echo "unmuted"; else echo "not muted"; fi ;;
      *) key KEYCODE_VOLUME_MUTE ;;
    esac ;;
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
  pkgs) connect && a shell pm list packages | tr -d '\r' | sed 's/package://' | sort ;;   # every package (apps that came with the TV too)
  app) connect || exit 1   # tv app <package>: wake the screen and open that app (its TV launcher entry, else its plain one)
    awake || { key KEYCODE_WAKEUP; sleep 2; }
    a shell monkey -p "$1" -c android.intent.category.LEANBACK_LAUNCHER 1 >/dev/null 2>&1 \
      || a shell monkey -p "$1" -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1 || { echo "couldn't open $1"; exit 1; }
    echo "opened $1" ;;
  recent) connect || exit 1   # what the TV's home keeps as «continue watching» / the apps' rows (read-only)
    echo "== watch_next_program"
    a shell content query --uri content://android.media.tv/watch_next_program --projection package_name:title:episode_title:watch_next_type:last_engagement_time_utc_millis:poster_art_uri:intent_uri 2>&1 | tr -d '\r' | head -${1:-40}
    echo "== preview_program"
    a shell content query --uri content://android.media.tv/preview_program --projection package_name:title:episode_title:channel_id:poster_art_uri:intent_uri 2>&1 | tr -d '\r' | head -${1:-40} ;;
  openuri) connect || exit 1; awake || { key KEYCODE_WAKEUP; sleep 2; }   # tv openuri <link> [package]: open a link (in that app)
    if [ -n "$2" ]; then a shell am start -W -a android.intent.action.VIEW -d "'$1'" -p "$2" 2>&1 | tr -d '\r' | grep -E 'Status|Activity|Error|Warning' | head -4
    else a shell am start -W -a android.intent.action.VIEW -d "'$1'" 2>&1 | tr -d '\r' | grep -E 'Status|Activity|Error|Warning' | head -4; fi ;;
  links) connect || exit 1   # tv links <package>: the links that app opens (its intent filters; read-only)
    a shell dumpsys package "$1" 2>/dev/null | tr -d '\r' | sed -n '/Activity Resolver Table/,/Receiver Resolver Table/p' \
      | grep -E '^ *[0-9a-f]+ [a-z]|Action:|Scheme:|Authority:|Path|Type:' | head -${2:-80} ;;
  launcher) connect || exit 1   # the TV's home screen app (read-only)
    a shell cmd package resolve-activity --brief -c android.intent.category.HOME -a android.intent.action.MAIN 2>/dev/null | tr -d '\r' | tail -1 ;;
  ui) connect || exit 1   # what is on the screen as text: every view's text / description and where it is (read-only)
    a shell uiautomator dump /sdcard/ccui.xml >/dev/null 2>&1 && a shell cat /sdcard/ccui.xml 2>/dev/null | tr -d '\r' ;;
  tap) connect || exit 1; a shell input tap "$1" "$2" ;;   # tv tap X Y: a touch at that point of the screen
  close) connect && a shell am force-stop "$1" && echo "stopped $1"
    if [ "$1" = "$TVP" ]; then "$0" exempt >/dev/null 2>&1; fi; true ;;   # (our app: its INFO-key service back after the force-stop)
  live) connect || exit 1   # tv live <base64 of the camera list>: Claude TV shows them straight from the cameras
    awake || key KEYCODE_WAKEUP
    a shell am start -n $TVC.LiveActivity --es cams "$1" >/dev/null 2>&1 && echo "Claude TV: live" ;;
  arrive) connect || exit 1   # tv arrive LAT LON SAY_BASE64 [TILES_TEMPLATE] [PIC_URL] [AUDIO_URL]: «بابا وصل…» for 20 s, only while the TV is on (never wakes it)
    awake || { echo "TV off: not shown"; exit 0; }
    a shell am start -n $TVC.ArriveActivity --ed lat "$1" --ed lon "$2" --es say64 "$3" \
      --es tiles "'${4:-}'" --es pic "'${5:-}'" --es audio "'${6:-}'" --ei secs 20 >/dev/null 2>&1 && echo "arrive shown" ;;
  board) connect || exit 1   # tv board <url of v.json>: a new star / X on the stars board (farida_board_tv.py); the NAS wakes a TV that is off first (`tv on`) and puts it back after
    awake || { echo "TV off: not shown"; exit 0; }
    a shell am start -n $TVC.BoardActivity --es v "'$1'" >/dev/null 2>&1 && echo "board shown" ;;
  appver) connect || exit 1   # the installed versionCode of a package (empty = not installed)
    a shell dumpsys package "$1" 2>/dev/null | tr -d '\r' | grep -m1 -o 'versionCode=[0-9]*' | cut -d= -f2 ;;
  abi) connect && a shell getprop ro.product.cpu.abilist | tr -d '\r' ;;   # the TV's chips (read-only)
  one-pick) connect && a shell am start -n com.claudecall.farida/.Pick --es kind tv >/dev/null 2>&1 && echo asked ;;   # the one Farida, just installed: this is a TV
  one-state) connect && a shell cmd package query-services --brief -a android.service.dreams.DreamService 2>/dev/null | tr -d '\r' | grep 'com.claudecall.farida/' ;;   # its TV parts are open?
  one-old) connect || exit 1   # Claude TV beside the one Farida: sleeps with all it holds, or wakes (the way back)
    if [ "$1" = sleep ]; then a shell pm disable-user --user 0 com.claudecall.tv | tr -d '\r'; else a shell pm enable com.claudecall.tv | tr -d '\r'; fi ;;
  nodream) connect || exit 1   # he shut the photos on the TV: our screensaver goes, another one he chose stays
    case "$(a shell settings get secure screensaver_components | tr -d '\r')" in *claudecall*) a shell settings put secure screensaver_enabled 0 >/dev/null; echo "screensaver off" ;; esac ;;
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
  dream) connect || exit 1   # make our local photo screensaver the TV's active daydream (Google TV's menu has no local-folder option)
    a shell settings put secure screensaver_components $TVC.PhotoDream
    a shell settings put secure screensaver_enabled 1
    a shell settings put secure screensaver_activate_on_sleep 1
    a shell settings put secure screensaver_activate_on_dock 1
    a shell settings put secure screensaver_default_component $TVC.PhotoDream >/dev/null 2>&1
    # he asked Dec 18: show the screensaver after 2 min with no use, run it ~15 min, then turn the screen off.
    a shell settings put global stay_on_while_plugged_in 0 >/dev/null 2>&1   # let the screen idle (else it never dreams)
    a shell settings put system screen_off_timeout 120000 >/dev/null 2>&1    # 2 min with no use -> the daydream starts
    a shell settings put secure sleep_timeout 1020000 >/dev/null 2>&1        # screen off ~15 min after it starts (2 + 15)
    U=$("$0" exempt | sed -n "s/.*uid=//p")   # (uid and keys=on|off|none)
    echo "screensaver=$(a shell settings get secure screensaver_components | tr -d '\r') on=$(a shell settings get secure screensaver_enabled | tr -d '\r') idle=2m off=17m net-exempt uid=${U:-?}" ;;
  exempt) connect || exit 1   # our app on the TV may always use the network (also with the photos shut: the cameras and the clips need it too, and a new app has none of this yet)
    # Dec 21: the TV pinged the NAS fine while our app couldn't open a single connection to it (the screensaver said
    # «مش قادر أوصل للـ NAS», the live view after a wake showed nothing): Android cuts an app's own network on standby /
    # doze / app-standby / background-data rules, not the shell's. Exempt Claude TV from every one of them.
    P=$TVP
    U=$(a shell pm list packages -U $P 2>/dev/null | tr -d '\r' | sed -n 's/.*uid:\([0-9]*\).*/\1/p' | head -1)
    a shell dumpsys deviceidle whitelist +$P >/dev/null 2>&1
    a shell cmd appops set $P RUN_ANY_IN_BACKGROUND allow >/dev/null 2>&1
    a shell cmd appops set $P RUN_IN_BACKGROUND allow >/dev/null 2>&1
    a shell am set-standby-bucket $P active >/dev/null 2>&1
    [ -n "$U" ] && a shell cmd netpolicy add restrict-background-whitelist $U >/dev/null 2>&1
    a shell cmd power set-low-power-standby-enabled false >/dev/null 2>&1   # Google TV's standby network cut (Android 13+)
    # Jan 2, 2027 he said «لما ادوس علي زرار info يقوم مشغل النشره عالتلفزيون»: the app's INFO-key service (Keys.java, key
    # events only) is turned on, kept beside any other the TV has on
    K=$P/.Keys
    if a shell pm dump $P 2>/dev/null | grep -q "$P/.Keys\|$P/$P.Keys"; then
      L=$(a shell settings get secure enabled_accessibility_services 2>/dev/null | tr -d '\r')
      case ":$L:" in *":$K:"*) ;; *) [ -z "$L" ] || [ "$L" = null ] && L=$K || L="$L:$K"
        a shell cmd appops set $P ACCESS_RESTRICTED_SETTINGS allow >/dev/null 2>&1
        a shell settings put secure enabled_accessibility_services "$L" >/dev/null 2>&1
        a shell settings put secure accessibility_enabled 1 >/dev/null 2>&1 ;; esac
      a shell dumpsys accessibility 2>/dev/null | grep -q "$P/.Keys\|$P/$P.Keys" && KS=on || KS=off
    else KS=none; fi
    echo "net-exempt uid=${U:-?} keys=$KS" ;;
  dreamstate) connect || { echo "wake=off"; exit 0; }   # read-only: is our photo screensaver on the screen now?
    W=$(a shell dumpsys power 2>/dev/null | tr -d '\r' | sed -n 's/.*mWakefulness=\([A-Za-z]*\).*/\1/p' | head -1)
    D=$(a shell dumpsys dreams 2>/dev/null | tr -d '\r' | grep -i -c 'claudecall.tv.*PhotoDream')
    T=$(a shell dumpsys activity activities 2>/dev/null | tr -d '\r' | grep -m1 -E 'mResumedActivity|ResumedActivity:' | grep -o '[a-z.]*/[A-Za-z.]*' | head -1)
    echo "wake=${W:-?} dream=$D top=${T:-?}" ;;
  photofix) connect || exit 1   # the screensaver shows but the app can't reach the NAS: a fresh app process, the screensaver again
    a shell am force-stop $TVP >/dev/null 2>&1
    "$0" exempt >/dev/null 2>&1   # (a force-stop can take its INFO-key service off: it is put back)
    sleep 2
    a shell am start -n com.android.systemui/.Somnambulator >/dev/null 2>&1 && echo "app restarted, screensaver started again" || echo "app restarted; couldn't start the screensaver" ;;
  photodiag) connect || exit 1   # read-only: why Claude TV may not reach the NAS (its network rules + its own last lines)
    P=$TVP
    U=$(a shell pm list packages -U $P 2>/dev/null | tr -d '\r' | sed -n 's/.*uid:\([0-9]*\).*/\1/p' | head -1)
    echo "android=$(a shell getprop ro.build.version.release | tr -d '\r') uid=${U:-?} bucket=$(a shell am get-standby-bucket $P 2>/dev/null | tr -d '\r')"
    echo "idle-whitelist: $(a shell dumpsys deviceidle whitelist 2>/dev/null | tr -d '\r' | grep -c $P) idle-state: $(a shell dumpsys deviceidle get deep 2>/dev/null | tr -d '\r')/$(a shell dumpsys deviceidle get light 2>/dev/null | tr -d '\r')"
    echo "lps: $(a shell dumpsys power 2>/dev/null | tr -d '\r' | grep -i -m3 'low.power.standby' | tr -s ' ' | tr '\n' ';')"
    [ -n "$U" ] && echo "netpolicy: $(a shell dumpsys netpolicy 2>/dev/null | tr -d '\r' | grep -E "UID=$U\b|uid=$U\b" | head -3 | tr -s ' ' | tr '\n' ';')"
    echo "dreaming: $(a shell dumpsys dreams 2>/dev/null | tr -d '\r' | grep -i -m2 -E 'mCurrentDream|dreaming' | tr -s ' ' | tr '\n' ';')"
    echo "app lines:"; a shell logcat -d -t 400 -s ClaudeTV 2>/dev/null | tr -d '\r' | grep -i photos | tail -8 ;;
  photoset) connect || exit 1   # tv photoset <nas base>: tell the app where to fetch the album, then show nothing
    [ -n "$1" ] || { echo "usage: tv photoset <http://nas:port>"; exit 2; }
    a shell am start -n $TVC.PhotoActivity --es nasset "$1" --ez setup true >/dev/null 2>&1 && echo "photos base set: $1" ;;
  photos) connect || exit 1   # tv photos: show the photo screensaver now (the fallback full-screen activity)
    awake || key KEYCODE_WAKEUP
    a shell am start -n $TVC.PhotoActivity >/dev/null 2>&1 && echo "photos on" ;;
  nophotos) connect || exit 1   # tv nophotos: dismiss the fallback screensaver
    a shell am start -n $TVC.PhotoActivity --es stop 1 >/dev/null 2>&1 && echo "photos off" ;;
  dreamnow) connect || exit 1   # try to start the daydream now (preview); not every TV allows it (then use `tv photos`)
    a shell am start -n com.android.systemui/.Somnambulator >/dev/null 2>&1 && echo "dreaming" || echo "couldn't start the daydream; try: tv photos" ;;
  *) sed -n '2,9p' "$0"; exit 2 ;;
esac
