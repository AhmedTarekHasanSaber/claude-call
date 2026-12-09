# Claude Call: notes for Claude

The owner talks Egyptian Arabic. Reply in Egyptian colloquial, not فصحى.

## Shipping a new APK to the owner's phone (always do it this way)
Links to GitHub, ntfy or anywhere else do NOT download on the owner's phone.
1. Build with a higher `-PversionCode` and update `dist/claude-call.apk` and `dist/version.json` (commit + push).
2. Copy the APK to a versioned name in the repo root, e.g. `ClaudeCall-10.apk` (ignored by git).
3. Send that file **in the chat** as an attachment (SendUserFile, display "attach").
   The owner downloads it from the Claude app and taps «تحديث». Don't send download links.
4. From APK 13 the app updates itself (OTA-style): run `CLAUDE_CALL_CHANNEL=<channel> ./tools-push-update.sh`
   after pushing (waits 5 min for the GitHub cache, then pings the phone). The app also checks every hour.
   Still send the attachment as a fallback.

Prefer web UI changes (`web/` + `./release-ui.sh`): they reach the phone by themselves.
Only build an APK when the change needs native code.

## Standing rule (the owner asked for it): check every action
After any action (a fix shipped, a button, a desk move, a clip, a call), check it really happened: read the state,
the `-log` topic, and the NAS's `-diag` topic (`https://ntfy.sh/<channel>-diag/json?poll=1&since=1h`: what the NAS did
and whether it worked: clip played or not and why, TV wake answers, device/desk actions). If it did not, find why
and ship the fix yourself without waiting to be asked.

## Secrets: never commit
The ntfy channel, the Gemini key, the home secret, and the keystore password.

## Where things stand (keep this short and current)
- Phone app: APK 33 (`dist/version.json`), web UI 131 (hello is made while it rings; caller icons: Phosphor fill glyphs on round glass buttons, never letters). Features: busy on a phone call or meeting = silent missed call that calls back when tapped,
  «رنّ بعد ٥ دقايق» (snooze), volume/power/face-down silence the ring, reply-with-a-message sheet, «رسالة» button next to «اتصل» (a written request to the house).
- On a live call to the house, a NAS call that comes meanwhile is said inside the call (the `reply_house` tool answers its question) instead of a second call; the call screen shrinks its buttons while a waiting card shows; «ردّ عليه» on a waiting call ends the current one (logged as missed if unanswered). The NAS gathers reports that come within 20 s (60 s max) into one call (`_report_send`; the last offer keeps the buttons).
- «المزيد» in a call: change the voice mid-call (reconnects with resume). Mic chain: gain 1.6 + limiter (2.2 clipped), turn end after 850 ms silence. Calls with no sound: the ringback stops on Claude's sound, not its words (the words can come seconds earlier); the speaker context is resumed if paused; no audio 7 s after answering = ask again, 15 s = the phone's own voice; the `-log` entry's `audio` has chunks / firstMs / ctx to see why.
- Every finished call is reviewed from the `-log` topic; lessons go into `STYLE_NOTES` in `web/app/app.js`.
- NAS agent (`home-agent/`): updates itself from GitHub every 10 min (compiles the new .py first with the NAS Python 3.11,
  rolls back if the container does not stay up); «حدّث الـ NAS» does the same now. Keep it Python 3.11 compatible.
  Features:
  camera watchdog, face clip → TV (wakes the TV with POWER, pauses/resumes a film, several clips back to back (30 s before and after each event; the round waits for the other cameras one minute at most so the whole event plays at once; every camera plays on one split screen with one clock even when only one saw the event (the others from their recording), up to 8 cameras in a grid, each tile cut from its camera's recording for the whole span (`/data/cam_range.sh`, set up once by `range_setup`) so no tile is black, TV volume set per clip from its measured loudness (10 at -30 LUFS, 5..18, logged as «clip sound … LUFS -> TV volume …»), the paused film's position is checked after it resumes (`tv pos`, logged if it jumped); a new camera in Surveillance Center is found hourly and set up like the others),
  live split screen of every camera on the TV (HLS from the RTSP streams in `/data/cam_rtsp.json`, set up once by `live_setup`; «الأجهزة» → بث حي, or `live_tv.py on|off`; stops when the TV leaves VLC, after 30 min, or for a face clip),
  `face_test.py [N]`; person-detected clips too, set up once by `person_setup`), office desk through its own portal (`desk.py status|stop|ping|mode X|go X`; in a dial call the `desk` tool moves it and the call stays open until he says he is done, login in `/data/desk.json` on the NAS only; a height in cm sets FAVORITE to it (portal SET_TARGET) then sends FAVORITE on the AIO legacy feed, like the presets; the owner said: no safety/security changes on this project), the Claude Call MCP connector also has a `desk` tool (any Claude chat moves the desk through the NAS, no Mac needed), power-cut calls (heartbeat + `power_pending.json`, `power_test.py`), MCP connector for Claude chats.
- Settings: the phone permissions are one row (orange with a count while any needs him) that opens a sheet with each; server, channel, house key and the copy buttons are one row «الاتصال ومساعد البيت» (`connSheet`, orange if something is missing).
- TV wake: every `tv on` and its answer go to `/data/tv_wake.log`; `watch_tv_net` runs `tv keepnet` (Wi-Fi never sleeps, no doze) every 6 h while the TV answers, and once (`/data/tv_wake_fix.done`) a Claude job looks for the Haier's network-standby / wake settings, tests off → 10 min → on, and reports.
- Open items: cameras 2/3 need disable/enable in Surveillance Center after a power cut (needs the NAS password);
  camera 1 needs its local stream turned on in the EZVIZ app.
- SmartThings tags: the API has no tag movement, so the phone (APK 27, notification access) forwards SmartThings
  notices on `-cmd` (kind "tag") and the NAS makes the speaker say «<tag> <what happened>» (`/data/tags.json`, `tag_test.py`).
- «الأجهزة» page (settings): signed `-cmd` kind "devices" (get/set/act), the NAS answers on `-st` with the state:
  device tiles are smart: a tap does the obvious thing for the current state (Yasmina playing → stop it, else a menu: say test, volume, tags on/off; TV off → on, on → menu: pause/resume, volume (two buttons side by side that keep the menu open and show the new volume), off; «بث الكاميرات» starts the live HLS without the TV (`live_phone`) and opens `play.html` (hls.js, served with the clips on the LAN) in the phone browser, «الكليبات» opens the list of events with their times (clips are kept a week and always collected, even with clips-on-TV off) (`clips` = `_clips_list`: newest first by day, a split screen stands for its whole event, its `.json` has start/end/cameras), a tap plays that one on the TV through `clip_round(replay=…)` (film paused/resumed, volume by loudness; a clip that doesn't play is retried as an H.264 copy that then replaces it); live view on the phone needs home Wi-Fi; TV menu holds live-on-TV and clips-on-TV; «التاجات» is a tile that opens all tags in their own sheet; «المكتب» shows its height (`desk.py json`, cached 20 s) and opens `deskView`: a drawn desk whose top follows the real height (polls `desk_peek` while moving), drag the top (a light vibration tick every 0.5 cm, like a gear) and let go: it moves there at once; the drawing animates the move from what the NAS learned: `desk.py go` reads the desk every second while it moves (each reading with the time the desk read it), keeps the speed up/down and the start delay of the last 12 moves in `/data/desk_motion.json` (`motion` in `desk.py json`, the median), prints `@posted` when the command went out (the agent sends it on `-st` as `<id>-go` and the drawing starts from it) and `@learned` (to `-diag`); a reading ahead pulls the drawing forward, it never goes back, the view shows the learned numbers; before the NAS has numbers the phone's own guesses (`deskSpeedUp`/`deskSpeedDown`/`deskDelay`) are used; the desk's own heights (ARRIVING / WORKING / AWAY from its ESP) are three buttons under the drawing, stop while moving, unfreeze when faulted), Yasmina status/stop/volume/voice command («وقفي» from her menu) through `/data/yasmina_ctl.json` (found once by `yas_setup`); router / Mac / Dynabook tiles (`/data/hosts.json`, found once by `hosts_setup`, pinged live) open a small menu that sends a written request to the house (risky ones ask twice); every sheet over a page (`Sheets` in app.js) fills the whole screen (nothing behind it to tap) with a «رجوع» button in a solid bar on top (the page scrolls under the bar): back closes it, drag down closes it, a page change closes all, redraws wait for the finger to lift, «الكهربا» tile (`_power_info`: up since, cuts from `/data/power.log` for 3 months; three buttons: this week / this month / 3 months, each with the number of cuts and their total time, the one picked lists its cuts); per-tag categories on/off, say-as name; «الكاميرات» is a tile (green when all record, else a warning) that opens each camera's status with its name («Cam2 · البوابة», editable, first set by `labels_setup`).
