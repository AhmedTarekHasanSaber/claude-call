# What we agreed (read before any change)

The owner said, Dec 13: «بعد ما سيبتك لوحدك تطور ال app… اكتشفت ان حجات كتير كنا متفقين عليها رجعت لنقطه الصفر…
اعمل .md file فيه ال break through اللي بنوصله فاي تطوير عشان مش كل مره نبدا م الصفر».

Rules for whoever changes this project (a person or Claude):
1. Read the index below, then every section your change touches, before touching code (Dec 20, to save tokens: not the whole file). Every line here is something he asked for and agreed. Changing or removing
   one is only allowed when he asks for it in his own words; then update the line here in the same commit.
2. A new agreement goes here at once, with where it lives in the code and the test that keeps it.
3. Each agreement has a test. A change that breaks a test here is a bug, not a cleanup: fix the change.
4. One name, one thing: a function or class defined twice in one file silently replaces the first
   (`home-agent/tests/test_no_shadow.py`). That is how the split screens were lost on Dec 12.
5. Before finishing a batch of work: run the NAS tests and the UI tests, and read this list once more against what
   changed.


## Index (grep the heading)
- Cameras and clips on the TV
- Usage names he can read and block
- Internet lines and plans
- The app
- Calls
- TarekAIBrain leaves the NAS
- No swap on the small system NVMe
- The phone's own problems clear like the house's
- The split screen's sound follows the motion
- The «الكاميرات» tab and Claude TV's clips
- «الشبكة» tab; «الأجهزة» keeps only the house's devices
- A device's name is one name everywhere
- The ping over the period picked
- A dated chart over the power buttons
- On-prem first: the house doesn't hang on anyone's service
- The app in English
- Callers' colours
- The TV's menu
- Tailscale on the NAS stays on
- Tailscale lives inside the app
- Repair, not reports
- The old LG TV, made useful without new hardware
- «فريدة» on the tablet
- فريدة's stars board
- فريدة on Layan's phone
- فريدة on Koky's phone
- فريدة in the car
- Breakthroughs
- Saving tokens
- Projects and threads

## Cameras and clips on the TV
- **The Husky camera is a house camera like the others** (Dec 27, he said himself: «لا خلاص اشتغل عالهاسكي … انا كنت قايل لك
  سيبها في حالها عشان كانت عطلانه، دلوقتي هي اتصلحت وشغاله فتقدر تشتغل عليها عادي»): the old «leave the Husky alone» is
  over. It is in cameras.json, its code on the NAS (he gave it, «احفظه»); `husky_join_loop` links it once its RTSP opens.
- **The live view on the TV is never opened by Claude** (Dec 27, after a live_tv «test» popped the cameras on his TV at
  17:44 and no thread owned it; his rule «never live_tv as a test»): the house tool refuses `live_tv` («ممنوع: البث على
  التلفزيون مش للتجربة…»); he opens it from his app or the TV. Test: `LiveTvNeverFromClaude`.
- **The cameras' order on a board like the TV's screen** (Dec 28, again Dec 29 «مربعات … سامبل صوره في كل مربع»): «الكاميرات» →
  «ترتيب الكاميرات وأساميها» (the board above the list, one page; he said Dec 29): the TV's columns (1 / 2 / 3), a still in each box (`cam_stills`, home Wi-Fi / Tailscale
  only), empty «كاميرا جديدة» boxes fill the last row; long press + drag = `camorder` (TV, tablet, clips). Test: `camboard_ui.js`.
- **One camera's sound at a time** (Dec 30: «الصوت بيتكلم مرتين او 3 مرات … زي ايكو»): cameras can't be synced closer than an
  echo, so the screens play the camera somebody speaks at, named by the NAS from each camera's level above its own background
  (`speaker_pick`, `/live/speaker` for Farida TV 37+, `/farida/speaker` for the tablet), read from the relay only while a screen
  asks; the remote's arrows give him the choice for 20 s; an enlarged camera plays its own. Test: `OneCameraSpeaksAtATime`.
- **The live view takes the relay straight** (Dec 30 «بطيئة جدا وبتفضل تفصل»): never the levelled lvl_ copies (`LIVE_LEVELLED`
  off); the loudness evened by each tile's volume. Test: `LiveViewStraightFromTheRelay`.
- **«متزعجنيش» = the TV's MUTE key BEFORE the picture** (Dec 29: «استعمل زرار mute … اسرع من انك تخفض الصوت … هياخر عرض
  الفيديو»): an event's live view or clip under it presses mute first (`_dnd_mute_first`, `tv.sh mute on|off`, read
  before pressing: a toggle), never the slow volume walk; the mute we pressed is lifted when the TV goes back, his own
  stays; a TV that can't say its mute state gets the volume way. Test: `DoNotDisturbSilencesFirst`.
- **A switch per camera, on / off** (he asked by voice, Dec 22): «الكاميرات» → «الكاميرات وأساميها», «الكاميرا شغالة /
  مقفولة», saved as `off` in cameras.json (op `set`; only what the request carries changes). Off = the NAS doesn't use it:
  no check / fix / call, no memory copy, no new clips or TV, not in the live view (one already on: the next time), the
  portal or Farida; the face script and the event mark are filtered in the agent (`_off_cams`, `_drop_off_clips`). Older
  clips stay, and Surveillance Center keeps recording (the sheet says so). Any new reader of cameras.json honours `off`.
  Tests `CameraSwitch`, `camswitch_ui.js`.
- **«شخص مش معروف» is named from his phone with a tap** (he asked Dec 26, through the cameras thread): an event's faces that
  match nobody in Farida's one people list are kept in RAM only (128 bytes + a 96 px picture, 3 days, 40 at most;
  `cam_strangers.py`, `cam_eyes.who_faces`, `_frame_crop`); «الكليبات» shows them as a purple «+ شخص مش معروف»
  (`sids` in the clip list, `strangerView`); his tap shows the face (devices ops `cam_stranger`, `cam_stranger_name`
  {sid, id | name}, `cam_stranger_forget`, the home Wi-Fi only) and never sends the event to the TV. A name he gives lends
  that face to the person for the cameras (`/data/cam_named.json`, mode 600, written only on his tap; `with_named`); a new
  name is made as a person with no face yet, like the album's; her list is never changed otherwise. Names and pictures never
  in git, logs or ntfy. UGREEN Photos' «People» can't be read without the NAS password, so the album faces stand in for it
  (the album page shows the named + the 40 biggest groups first, «اعرض الباقي»). Tests `AStrangerIsNamedWithATap`, `stranger_ui.js`.
- **The event almost live, with its sound** (Dec 15 «الاحداث… بتتاخر… ٤ دقايق… خلي الحدث almost live… الصوت لسه
  واطي جدا»): the memory's ffmpeg studies the stream 6 s (`-analyzeduration 6000000`; at 1 s it missed the cameras'
  late audio, so every split screen made from memory was silent: «split screen sound» never showed), the round waits
  8 s of quiet (15 at most, was 60), the TV wakes while the split screen is made; `event_start_loop` reads
  `/data/event_start.sh` (written by the NAS's Claude, `event_start_setup`) every 2 s and opens the cameras live on the TV
  the moment an event starts (the first job ran past 15 min and was stopped: tried again hourly, 3 times; `event_live`, only with clips on the TV and nothing else on it); the clip then plays only
  if he didn't see it live, and the TV goes back as it was. Dec 22 («الكاميرات مش بترجع تقفل عالتلفزيون… حتي لو مفيش حدث»): an event with no clip
  closes 150 s after the last start (was 6 min; its split screen from memory still at 6 min if no clip came), after its
  clip 30 s after the last start and 2 min at most, and a NAS restart closes it too (`TV_ORIGIN` `ev`, `tv_origin_resume`);
  test `test_the_live_view_closes_without_a_clip_and_after_a_restart`. Test `TvOnceAndBack`.
  A camera microphone under -70 LUFS read as «silent» (ebur128's floor) and was never raised: `_loudness` tells a
  very quiet one from none by its average level (volumedetect), the split screen raises it first (up to +40 dB, then
  loudnorm) and leaves out only real silence; «tile sound: …» in the camera log says each camera's level.
- **The split screen's clock = the time the cameras print** (Dec 15 «التايمر اللي تحت غير المطبوع عالكاميرا», 35 s
  apart): the memory's pieces were named when they arrived, and the relay (cam-live) reads the recording being
  written, ~30-45 s behind. `ring_lag_loop` measures each camera's lag (5 min after start, after its copy restarts,
  every 3 h): three seconds of its recording, a while apart, are each found in the memory by the printed date and
  time (white text, each second differs) and must agree within a second (`ring_lag_measure`; the bottom band, else
  the top; why it couldn't goes to -diag), and `_ring_segs` takes it off (`raw=True` = arrival, for the RAM housekeeping);
  `/data/ring_lag.json`, -diag «camera memory lag». Test `MemoryClockIsTheCameras`. A camera it can't measure is
  tried again in 10, 20, 40 … min up to 3 h, not every 10 min (Dec 22 Cam2 read its recording off the HDDs all night):
  test `LagRetriesBackOff`. The real cure is the direct relay
  from the cameras (under a second), which needs the cameras' codes kept on the NAS (see «Recordings» below).
- **The live view open and an event comes: the event plays first, then the cameras live again** (he said Dec 15);
  the «before» kept is the one from before the live view, for when he closes it (`TV_ORIGIN["live"]`, `_tv_back`).
  Test `test_back_to_the_live_view`.
- **He hears what happened, not only sees it** (Dec 15 «الصوت برضو واطي… اسمع اللي حصل مش اشوف بس»): the cameras'
  sound is raised in every split screen and copy to -18 LUFS (`CAM_SOUND`, loudnorm; tried: -68 and -48 both came
  out -17), the clips' TV volume is 18..32 around 25 for such a clip (`CLIP_REF_LUFS` -12), the live view at 26
  (`LIVE_VOL`); Claude TV 4 raises and levels it (gain + compressor, plain gain if its libVLC has none), sets each
  camera's volume again once its sound starts (libVLC ignores it before), and the remote's volume keys work in it
  («زرار الصوت… مش بيشتغل»); the NAS's backup live view carries the cameras' own sound (it carried silence).
- **An event goes on the TV once, right after it, then the TV is exactly as it was; the events he picks the same: the
  line plays, then the TV as before his first tap** (he said Dec 15 «صلح ال logic»). `_not_shown`: a later camera's
  clip of an event already shown (ends with it) is not shown again; a new event right after (goes on past it) is.
  The split screen is made once per event (`clips` in its json, `_existing_mix` finds it by them; the backfill tries a
  clip once). The TV's «before» and the waiting line are kept in `/data/tv_origin.json`: a NAS restart mid-round goes
  on from it (`tv_origin_resume`), and the update waits while clips play. He turns the TV off / on or opens the
  cameras from the app mid-round = the round and its line stop, nothing is put back over what he set
  (`clips_his_tv`; Dec 15 00:57 the line woke the TV he had just turned off). Test `TvOnceAndBack`.
- **Clips on the TV stay on unless he turns them off himself** (Dec 15 «الشاشه ليه مش بتشغل ولا حدث من نفسها»: found off
  at 06:53 with no tap of his, after the 00:58 fix jobs for «clips don't play»). Only the app's switch turns them off
  (`/data/face_tv.off_by_him`, -diag «clips on TV turned on/off from the app», logbook); `face_on_guard` puts the file
  back when anything else removed it; the fix prompt says never to delete it. Test `ClipsOnTvStayOn`.
- **An event plays as one split screen of every camera, with one clock**, even when only one camera saw it (the
  others come from their recording), up to 8 tiles. Agreed Dec 9; he liked the Wed 12/9 5:09 one.
  Code: `_plan(batch)` → `build_mosaic` in `home-agent/agent.py`; made for every event even with clips-on-TV off
  (`mix_only_round`), old single clips get theirs (`mix_backfill`), a tapped single clip plays its event's split
  screen (`_clip_round` replay). The app lists the split screen, not its cameras' clips (`_in_mix`).
  Lost Dec 10-12: the plan top-up added a second `_plan` that hid this one. Tests: `SplitScreenAgreed`,
  `test_no_shadow.py`. A clip's sound that ffmpeg can't mix (Dec 13 07:29: no channel layout) never costs the split
  screen: it is made again over the silent base only (`build_mosaic` `run(False)`); a failed event is marked
  `nomix2:` and tried again by the backfill only after a code fix renames that mark.
- **«الكليبات» shows 24-hour times and a sun / moon per clip** (he asked Dec 13): the time as «١٣:٥٦» (`hm` with
  `hourCycle: "h23"` in `clipsView`, the logbook too); the icon is what the camera saw, not the clock: the NAS looks at
  one frame of each clip once (`clip_night_tick` from `clip_prep_loop`, `_clip_daynight`: SATAVG < 4 = the IR
  black-and-white picture, or YAVG < 30 = very dark → night), kept in `/data/clip_night.json` (written only when new
  clips were looked at), sent as `night` in `_clips_list`; none yet = no icon. Tests: `ClipsDayNight`, `clips_ui.js`.
  Measured on his clips (Dec 13, «day/night: …» in the camera log): every night clip has no colour at all (0.0), day
  ones 2-28. Rule: 90th percentile of colour < 1.5 = night, or < 6 with one half of the picture colourless (dusk:
  the outdoor camera in IR, the indoor one lit). Before that it was SATHIGH < 6 or YAVG < 22 on a frame from the middle (the
  average called 13:56 «night»: black bars and a dim indoor tile in the split screen); the file keeps the numbers
  [sat_avg, sat_high, y] and each look is logged («day/night: …») so the rule can be checked. The icons are drawn like
  the picture he sent: a sun with clouds on blue, a crescent with clouds and stars on dark grey, in the place of the
  orange play disc of each row (he chose it Dec 13; the play order is a small badge on it; no icon yet = the orange disc). The open page
  takes the NAS's fresh list when it comes (it kept the saved copy: no newest event, no icons; `clipsView.redraw`,
  test `clips_fresh_ui.js`), and two split screens of one event show once (`OneEventOneSplitScreen`).
- **Clips are made in the format the TV shows**: H.264 baseline, no B-frames, 90 kHz (like the cameras' own files).
  The TV showed black (sound only) for High-profile copies and many camera originals; every baseline copy showed
  the picture (Dec 12: brightness 113 / 140 / 59 against 16 for black). `_h264`, `clip_prep_loop`, mosaic args.
- **The TV screenshot is true** (`tv shot` → `_tv_luma`): about 16 = black, a picture is > 25. Black is fixed in steps
  (pause/play, fresh player, other player, baseline copy, then a problem for the NAS's Claude).
- 30 s before and after each event; **the TV at volume 20 for clips** (he asked Dec 13; 16..26 when a clip's loudness is
  measured; back to his volume after: `CLIP_VOL`, `vol_back`); a film on the TV is paused and resumed.
- «الكليبات»: picked clips show their play order (1 = playing now), a finished one loses its mark, a playing one is
  never queued twice; a long press takes a waiting one out of the line or stops the playing one (next plays).
  Tests: `clips_ui.js`, `ClipsOnTv`, `ClipsNoTwice`.

- **Showing something on the TV leaves it as it was** (he said Dec 13, for the live view and the clips): volume 20
  while showing (clips 16..26 by their loudness), his own number back after; on before = stays on with what was open
  and playing again; off before = off again; he opened something himself = left to him (only his volume back). One
  «before» for a chain (picked clips back to back, live then a clip): `TV_ORIGIN`, `_tv_take`, `_tv_restore`,
  `_tv_release`, `LIVE_VOL`. Test: `TvBackAsItWas`.

- **The cameras live on the TV: straight from the cameras, split screen, least delay** (he asked Dec 13 «باقل letency
  و فشاشات مقسومه… لو الموضوع مستدعي تبني apk عالتلفزيون اعمل كده»): «Claude TV» (`tv/`, package com.claudecall.tv,
  `dist/claude-tv.apk` + `dist/tv-version.json`) opens every camera's RTSP itself with libVLC (300 ms cache) in a grid (2 = side by
  side, 3-4 = 2×2, up to 3×3), no ffmpeg/HLS (VLC on the NAS's HLS was ~8 s behind); arrows pick a camera (its sound),
  OK = it alone in the main stream, back = grid / out. The NAS installs it over adb (`_tv_app_ready`, from GitHub's
  copy, also every 6 h from `watch_tv_alive`), opens it (`tv live <base64>`), checks its log for a picture per camera
  (`tv tvlog`, names only, never a link), else falls back to VLC. The links in `/data/cam_rtsp.json` are the NAS's own relay (`rtsp://127.0.0.1:8554/camN`): the TV gets them through `_relay` (the NAS's home-network address, port 8555 → 127.0.0.1:8554), found Dec 13 after Media3 and libVLC both «failed». Volume 20 and the TV back as it was, like before.
  Tests: `LiveOnClaudeTv`, `TvBackAsItWas`.
  Dec 15 «لما شغلت البرنامج من التلفزيون فمكانش مطلع فيديوهات»: opened from the TV's home it uses the cameras the house
  sent last (through port 8555), but the relay opened only with a live view the NAS started, and every NAS update
  closed it: both tiles said «الكاميرا مش بترد». Now `relays_keep` opens it at the agent's start and checks it every
  5 min. Test `RelayOpenAtStart`.

  The clock shows the cameras' time (Dec 15 «ال timer اللي تحت مش synced مع الكاميرات»: 19:53:56 under cameras printing
  19:53:21): the NAS sends each camera's measured delay (`lag` = `RING_LAG`, the same relay the TV reads) and Claude TV 6
  runs the clock (and its dot) that much late. With the direct relay the delay is ~0 and the clock is the wall clock.
  The live button is one tap on / one tap off, no menu (he said Dec 15): act `live_toggle`, the NAS decides from what
  is on. Tests `LiveOnClaudeTv`, `tvtile_ui.js`.
  Under the cameras: a red dot, «LIVE» and the clock (he asked Dec 15); the dot lights at each new second and goes out
  at its half, with the clock (Claude TV 3: `blink` in LiveActivity; the NAS's backup HLS view draws the same with
  drawtext, no-break spaces keep the dot in its place).
  Each camera's name like on the clips (he said Dec 15: it was on the right and only its label): «Cam2 · Indoor», top
  left, white DejaVu Sans Bold (in Claude TV's assets) on half-black, 24 px / 7 px box / 12 px from the corner of a
  640×360 tile scaled to each tile (Claude TV 5, `tagFit`).
- **Every camera's last minutes are kept in memory for the split screen** (he asked Dec 13, so the NAS can record on
  motion only and its disk rests, «الحل التاني اذكي»): `ring_loop` copies each camera's stream (the links in
  `/data/cam_rtsp.json`, no re-encoding) into 10 s pieces in `/ring`, a RAM disk (tmpfs 700 MB in docker-compose.yml,
  never the disks), the last 10 min (`RING_MINUTES`, at most `RING_MAX_MB` 600); a run's first piece is dropped (named
  seconds late). `full_span` takes a tile from memory first (`ring_span`: the unbroken pieces covering the time, cut
  exactly, «tile CamN from memory» in the log), else the NAS's recording as before. Tests: `CamerasInMemory`.
- Tdarr and Plex work once a day, 19:00-22:00 (he asked Dec 13, «مره واحده بس فاليوم الساعه ٧ بالليل للساعه ١٠»: the
  HDDs never rested): Tdarr's library processes only 19-22 (its own schedule) and its folder watching (a poll of the whole
  TV folder every 30 s) is off; `tdarr_scan_once` asks it for new files once at 19:00 (`/data/tdarr_scan.json`). Plex:
  its scheduled tasks 19-22 (ButlerStartHour/EndHour), no full library scan every 15 min (ScheduledLibraryUpdatesEnabled=0),
  thumbnails / chapter pictures / loudness as scheduled tasks; it still notices a new file by itself (FSEvents). Plex
  itself stays up for watching. Backups: Tdarr configs `library-before-*.json`, Plex config `Preferences-before-*.xml`.
  Test: `TdarrOnceADay`.
- The NAS's NVMe drives are the top priority (he said Dec 13): nothing new writes on them without need; ours writes
  under 1 GB a day idle (checked Dec 13, /proc io in claude-home). The RAID 1 stays. Open: TarekAIBrain / ollama (his)
  loads a big model every 5 min: RAM full, ~4 GB swap on the system SSD, ollama ~350 GB a day; waiting for his choice.
- whasync, Tdarr, Themerr run once a day 19:00-22:00 (he asked Dec 13: «خليهم كلهم يشتغلوا مره واحده اتوماتيك من ٧ ل ١٠ الا
  لو انا دخلت عملت حاجه on demand»; whasync wrote 70-200 GB a day on the NVMe with its live WhatsApp session):
  `quiet_tick` (every minute, `/data/quiet.json`) starts them at 19:00 (out of the portal's manual-off + docker start;
  whasync syncs when it starts, Tdarr finds new files), stops them at 22:00 (docker stop + into manual-off, which the
  NAS watchdog leaves alone); one he starts from the portal outside the hours runs 3 h, then stops. Test: `QuietHours`.
- Dec 14 he widened it («كل ال docker اللي بتعمل tasks تشتغل مع بعض فنفس ال ٣ سعات … سيب بس whasync شغاله علي طول لكن ال
  task اللي جواها تشتغل مره واحده فاليوم و ugreen link»): `QUIET` = Tdarr, Themerr, Posterizarr, Kopia, Kometa, ImageMaid,
  Plex Auto Languages, together 19-22; a changed list acts at once (`quiet.json` `set`). whasync is out of it and up all
  day (`whasync_once`, `/data/whasync_up_1214`); its own job once a day is the next step (house action `whasync` reads
  what sets it). UGREEN Link is UGOS's own app: never touched. Plex, Tautulli, the portal, cam-live, Tailscale, Yasmina,
  claude-home stay up. Kopia only 19-22 means the Mac / Dynabook backups must run in those hours.
- whasync broken = not retrying all day (Dec 16, he asked why the NAS pulls from Google): its sync failed every 4 min
  from Dec 15 13:04 (WhatsApp Web's getContacts timed out in its Chromium) and its code retries every minute until a
  run of the day goes through, listing all the Google contacts each time (~88 MB a day on www.googleapis.com).
  `whasync_guard` (every 10 min): 3+ «Sync failed» in 30 min and no «Run done» = `docker restart` (≤ 2 a day, an hour
  apart); still failing = stopped (manual-off) till 03:20, its daily run (01:30 UTC), and problem `whasync`; a run
  done closes it. Test `WhasyncGuard`.
- Recordings: All-day on Volume 1 (`/volume1/Surveillance1`, he set it Dec 13 ~13:00, «الحل الأول»): the HDDs stay at 0.
  Motion-only broke the live view and the camera memory: cam-live (mediamtx, `/volume1/docker/cam-live`) feeds RTSP
  from the recording being written (`feed.py`, ~30-45 s behind), not from the cameras; its `/rec` mount now points
  at `/volume1/Surveillance1` (compose backup `docker-compose.yml.bak-20261213`). Never switch to events-only while the
  relay reads the recording. He asked to keep the camera codes on the NAS (for a direct relay, under a second behind):
  Dec 15 the live view showed Cam2 37 s and Cam3 28 s behind (9 s apart; he wants «مع بعض بالثانيه»):
  `direct_relay_setup` (once, `/data/cam_direct.done`) has the NAS's Claude point cam-live's cam2/cam3 straight at the
  cameras (logins only in cam-live's config on the NAS, never printed), with sound, feed.py kept as camNrec.
  Its first run (19:23) found Surveillance Center hides the codes. So «الكاميرات» has a «كود التحقق» field per camera
  (password box, never kept on the phone): `camCode` sends it signed only over the home Wi-Fi / Tailscale
  (`/cc/in/cmd`, the NAS marks those `_lan`; by ntfy it is refused), the NAS keeps it in `/data/cam_codes.json`
  (0600, never logged), the state's `code` says it is there, and a new code runs `direct_relay_setup` again.
  Dec 15 he sent the two codes to Claude in the chat instead: the connector's `house` action `cam_code`
  (`mac` = «name or serial:code», HTTPS over the Tailscale funnel to the NAS, never ntfy, never logged) saves them; the
  job tries each code on each camera. Never write a code in a file, a commit or a reply.
  Tests `CameraCodeOnlyInside`, `camcode_ui.js`. (Earlier entry, kept for the history:)
- Recording on motion only (he agreed Dec 13, «ايوه غيّره لعند الحركة وخلّي الكليب ياخد من الذاكرة»: the HDDs ticked all day
  from the all-day recording on `/volume2/Surveillance`): `motion_setup` (once, `/data/rec_motion.done`, only while the
  memory holds every camera) has the NAS's Claude switch Surveillance to motion/events only and the face script write
  `event` / `event_end` in each clip's json; `memory_clip` remakes each new event clip from memory, 30 s before the event
  to 30 s after, full size and TV-ready («clip CamN from memory»). Test: `test_event_clip_from_memory`.

- **Person or not, decided at home** (Dec 22 «ابدأ في تطوير كشف الأشخاص بإنذارات غلط أقل»): `cam_eyes.py`, a YOLOv4-tiny on
  OpenCV in its own container `cam-eyes` (like Farida's ears: 127.0.0.1:8978, 600 MB, never swaps, cpu-shares 256; the
  model fetched once and checked by sha256; ~100 MB once on volume1, nothing per event). Each new event clip: 12 frames (960 wide) over the event itself (its json's event..event_end, not the 30 s before / after) in
  RAM → «person check …: a person / no person / couldn't tell · today: N with, M without» in the camera log. Step 1 only
  WATCHES (nothing held back) so the false alerts are measured first; holding back a no-person event (still in «الكليبات»)
  comes only with his OK. Eyes down = everything as before (fail open). Test `PersonCheck`.

- **Faces from his album** (Dec 22, he chose «ابدأ بصور الألبوم» after the probe found UGREEN Photos' people in its
  own Postgres, open only with the NAS's password, which is never asked): `album_faces.py`. At night (01:00–06:00; a
  first 400 photos at once the very first time) each album photo is read once over `ssh nas` into RAM at 1280 px, the
  cameras' eyes find its faces (Farida's YuNet + SFace, `/faces` gives boxes now), each good face (≥ 48 px, sure ≥ 0.8)
  kept as 128 int8 bytes in `/data/album_faces.json` (mode 600, written once a batch and on his taps); the eyes group
  them (`/cluster`, cosine 0.45); a group with < 4 faces or < 3 photos is not shown. His phone, «الكاميرات» →
  «وشوش من الألبوم» (home Wi-Fi only): each group's picture (a 96 px crop of its best face), «مين ده؟» or the NAS's guess
  («فلان؟», a group like someone Farida knows ≥ 0.45: one tap «أيوه»), a typed name (a name she knows, else a new
  person `ph` as her «ضيف شخص»), «اخفيه», and an on / off switch. A named group lends the cameras its 24 newest faces
  (`with_album`, a copy: her list is never changed). Photos is only read: never written, renamed or merged. Counts only
  in logs. Tests: `test_album_faces.py`, `web/tests/album_ui.js`. Still to come: the tablet using the album's faces
  (asked of the farida-tablet thread).
- **An event seen live never plays again** ✓ (Dec 23 «اخر حدث اتكرر مرتين لوحده»: the 22:48 event showed live, the live
  view closed at 22:51:39, Cam2's clip of 22:49:34 came at 22:52 and woke the TV for its split screen). HOW: the last
  live view's span is kept (`EVSEEN`: a minute before its mark → when it closed); a clip whose event began inside it is
  not played (logged «its event was seen live … not again»); an event after it closed still plays. PREVENT: test
  `test_a_late_clip_of_an_event_seen_live_is_not_played`.
- **Her event still shows the person** (Dec 22 «حطلي اللحظه اللي فيها الشخص مش الصوره فاضيه», a photo of her
  «الكاميرا شافت حد» on the empty door): the still is the frame of the event where the cameras' eyes see the person best
  (`person_moment`, 20 frames over its from..till); eyes down or nobody sure (< 0.3) = the old moment (a second in).
  Test `test_her_still_is_the_moment_with_the_person`.
- **The cameras know Farida's people** (Dec 22 «فريده phone لما تشوف حد فالكاميرا تتعرف علي شخصيته… تشارك فريده تابلت
  فقائمه الاشخاص»): the event's frames go through Farida's OWN YuNet + SFace (taken out of `/data/farida.apk`,
  `cam_eyes.face_models_from_apk`, written only when they change), matched to HER list `/data/farida_people.json` with
  her threshold (cosine ≥ 0.363, best over each person's looks: `cam_eyes.who`): one list, a name learned on either
  side is known on both. Only the ids go into the clip's own json (`who`, `strangers` = unknown faces, the same one
  once); the name is looked up when shown (a rename follows): «الكليبات» rows and the logbook («سلمى على Outdoor»,
  «شخص مش معروف»). Logs say counts only («faces in …: N seen, K known, M not known»), never a name. Tests
  `CameraFacesAreFaridasPeople`, `clips_ui.js`. Still to come: the name in the phone's فريدة call context (voice-core,
  farida-mobile) and «add this face» with one tap from the phone.

## Usage names he can read and block (he asked Dec 15: unclear or missing names; blocking what pulls is very useful to him)
- The NAS is one device: it has two network cards (…:13 / …:14); the router's totals landed on one, our names on the
  other. `_siblings` / `_boxes` merge cards with the same maker block and a number within 3 (never random phone
  addresses) into the card with the most bytes (`macs` in the view, `d14` summed); a block on it goes on both cards
  (cc-block `mac+mac`). Test `OneMachineTwoCards`.
- Unclear names (`_unclear`: Cloudflare / Microsoft / Google «other», Akamai, AWS, Fastly, «مش معروف», «مش واضح»): their
  addresses are kept per day and device (`usage_names.json` `gip`, 3 days) so a better name can be put on them.
  `unames_probe_once` (`/data/unames_probe_1215`, -diag probe «unames») reads who asks DNS elsewhere than the router,
  DoH, Traffic Analyzer's own app names today, the NAS cards, and the evidence behind unclear names.
- What it found (Dec 15): «Netutils (مش واضح)» 725 MB on the Dynabook = what the router itself calls «Web File Transfer»
  (a file site on a rented server); «Microsoft (other)» 413 MB on the NAS = GitHub (20.26.156.x, Microsoft's address);
  Koki Phone asks 8.8.8.8:853 and T-Air 1.1.1.1:853 (Private DNS / DoT): dnsmasq never sees their names, and a block by
  name misses them. So:
  - `usage_snapshot` keeps Traffic Analyzer's specific app names per day and device (`usage.json` `apps`; «SSL/TLS»,
    «General», «QUIC»… skipped, `TA_VAGUE`); `_usage_view` puts them on our unclear names per day (`_ta_relabel`: only
    what the router counted beyond our clear name, taken from the unclear name nearest in size, never adding bytes;
    `_ta_label`, Arabic names in `TA_NAMES` / `TA_CAT_AR`). Such a name has no site to block (`TA_ONLY`): «اوقفه» says so.
  - GitHub's own addresses (`api.github.com/meta`, daily, `/data/github_nets.json`) are «GitHub» whatever owns them.
  - Netskope (a work laptop's security proxy) has its name.
  - Devices that ask DNS elsewhere are noted every 3 min (`_own_dns_note`, `/data/own_dns.json`); the usage page says it
    under the device with the fix (Private DNS «تلقائي»), and «اوقفه» warns the block will miss it.
  Tests `ClearerUsageNames`, `colors_ui.js`.
- What each item took is a box at the start of its line, in its kind's colour, sized to the words (he asked Dec 15
  «استهلاك كل نوع فاول السطر فمربع»: `.usamt`). Test `colors_ui.js`.

## Internet lines and plans
- **The GB left, not only the %** (Dec 15 «مش بس اشوف ال %… عدد ال GB اللي باقيه زي ابلكيشن اتصالات»): each line's bar
  (home and the usage page) says «باقي 222.17 جيجا» and under it «من 225 · 98٪» (`leftHtml`, two decimals rounded
  down like the %). Tests `lines_ui.js`, `roll_ui.js`.
- Two lines: 140 GB (wan0) and 225 GB (wan1); the router fails over when one runs out. Each line shows a bar of what
  is left and «باقي N٪» only, no long text (he said «عك»). Left = what he typed from the line's app, counted down
  by what the router saw since; **no guess** from a month the router didn't count whole (Dec 13 the guessed bars
  were wrong). `_lines_view`, `lineLeft` / `lineBar` / `homeLines`. Test: `lines_ui.js`.
- Usage is charged to the line that carried it (he said Dec 15: «لو لاي سبب الراوتر غير الخطوط يبقي تخصم الاستهلاك من
  الخط اللي بيتم استعماله»). `cc-wan.sh` on the router counts each line's own interface (in + out) every minute, so a
  switch moves the charging with it by itself. Dec 15 check against the operator's app: 225 line 224.13 there, 224.01
  ours; 140 line 140 both. Test `Lines.test_lines` (the standby line's bytes go to it alone).
- The % left never rounds up (`pcLeft`): Dec 15 0.99 GB used of 225 showed «باقي 100٪» and he asked why the line in
  use wasn't charged. It was charged; the rounding hid it. Near the top it shows one decimal («باقي 99.5٪»).
- The house plan and top-up use `_plan_gb` (it was `_plan`, see rule 4).
- **The bill day renews everything by itself (he said Dec 15: «المفروض دي يحصلها reset automatic مع كل bill cycle يوم
  ١٥»).** On the 15th each line is its whole plan again and the month starts at 0 from 15/12, with nothing typed. NAS:
  `_cycle` / `_cycle_from` / `_bill_start` start on the 15th, and an anchor from the month before is dropped (test
  `test_the_15th_renews_by_itself`). App: numbers kept on the phone from before the new day / week / month are shown as 0
  and the lines as full (`rollUsage` / `rollHB` in `UsageCache.get` / `House.get`), even with no internet and the NAS
  silent; the page says «اتصفّرت لوحدها مع الشهر الجديد». Test: `roll_ui.js`. (Dec 15 the house had no internet at
  midnight and the app kept the 14th's «خلص» and 42 GB.) The router's Traffic Analyzer page ends on the 14th, the
  month's last day (round `r21-ta-14th`): «the next 15th» showed 16/12-15/1 on the 15th, all 0.
  The week starts again on the bill day too (he said Dec 15: «لما الباقه تتجدد يبقي برضو فالاستهلاك تصفر الاسبوع و
  الشهر»): the week runs from Sunday or the 15th, whichever is later (NAS `_usage_view` `wk0 = max(wk0, m0)`, app
  `rollUsage` `w0`), and its tile says «من تجديد الباقة 15/12» instead of «من الحد». Test: `roll_ui.js`.

- **The router counts more than the company** (Dec 16, the 225 line's app 210.38 GB left while ours said 208.95:
  «في فروقات… مع الوقت هتعمل deviation عالي»): the router counts every byte on the line's cable (frame headers, the
  VPN's packets, its pings), the company 14.62 GB where the router counted 16.05 (0.911). Each reading he types from a
  line's app teaches the ratio (`factor` per line in quota.json, the mean of the last and the new one, 0.7-1.15, not
  from a recharge, needs 1.5 GB counted), and what is left counts down with it (`_lines_view`, `_line_counted`).
  `lines_seed_1216` set his Dec 16 reading. Test `LineFactor`.
- When the plans run out (he asked Dec 21: «سطر يوضح ان بنفس معدل الاستهلاك ده مجموع الباقات هيكفي لحد يوم كام»):
  under the lines in «الشبكة» (not on the home card), `linesPace`: all the lines' «باقي» together ÷ the pace since the
  bill day = the day they run out; before the next renewal = amber «بالمعدل ده الباقات هتخلص يوم …، قبل التجديد بـ … يوم»,
  else green «هتكفّي لحد التجديد يوم … ويفضل حوالي … جيجا». The pace is what the lines lost (plan − left; his numbers
  from the operator's app are the truest, he sends them to make it exact), the router's house count only when a plan
  is unknown. Test: `web/tests/lpace_ui.js`. Dec 22: the same line under the lines in the usage page (`planBar`), test `uschart_ui.js`.
- The daily report says per line when it runs out (he asked Dec 21 by voice: «لو فضلت بنفس المعدل الباقة هتخلص يوم كام»):
  `_line_runout` in `watch_usage` (19:00 «استهلاك النت»): left, pace (last up to 7 complete days of the cycle × factor, 2 days
  at least), the day it runs out or «هتكفّي لحد التجديد»; a standby line under 0.5 GB/day is skipped. Test `LineRunout`.
- The usage chart (he said Dec 21: «شيل كلمه Nas … اشد الرسمه يمين و شمال عشان اجيب ال history … علم علامه عند كل بداية شهر»):
  no device name over it; it drags left/right through every day the NAS keeps (62, `_usage_view` `daysall` /
  `houseall` / `dall`), opens on today and keeps where he dragged across refreshes; a dashed line + «باقة جديدة» and the date
  on each bill day (Dec 22 he asked: the 15th, not the 1st; the day comes from the month's `from`); under each bar the day of
  the month, not the weekday letter (Dec 22), and the bars leave room on top so the bill-day label never covers the max label. Tests: `web/tests/uschart_ui.js`, `OneMachineTwoCards.test_chart_reaches_back_two_months`.
- Each device in the usage page shows its IP next to its name (he said Dec 22 «عايز كل جهاز يظهر جنبه ال ip بتاعه»):
  `_usage_view` adds `ip` from the NAS's `net_devices.json` (the router's leases / ARP, read only, no new writes).
  Tests: `uschart_ui.js`, `OneMachineTwoCards.test_each_device_has_its_ip`.
- A switch «الأجهزة / البرامج» in the usage page (he said Dec 23 «عايز زرار يخليني اعمل سويتش بين استهلاك الاجهزه و ال apps»):
  «البرامج» sums every device's items by name for the chosen period (biggest first, «لسه مش متصنف» last); a tap shows
  which devices used it, each with «اوقفه». The choice is kept (`localStorage useView`). Test: `uschart_ui.js`.
- Her mic in «تحكم سريع» (Dec 23, tablet build 79: her mic was shut from 16:40 by a tap on her minutes chip and nobody knew):
  «المايك» lit while open (`now.mic`), a tap `mic_off` / `mic_on` (lit at once, held 4 s), and «افتحه» next to the `shut`
  problem in «المشاكل». «اسكتي» now has the mute icon. Lit buttons are blue (on), not amber (amber = above the usual).
  Test: `farida_ins_ui.js`.
- ONE FARIDA ICON IN EVERY APP, FROM ic_farida (Dec 26, «غير صوره فريده اللي عالموبايل بنفس الايكون اللي عالتابلت. عايز اوحد ال icon ده فكل ال apps»):
  the drawing is the tablet's `farida/app/src/main/res/drawable/ic_farida.xml` (dark screen, two cyan eyes); the phone's
  launcher `android/.../drawable/ic_launcher.xml` is a copy of it (APK 45), the page icon `web/app/img/icon.svg` the same drawing,
  and her picture inside the app (`FARIDA_ICON`: the nav tab, her hero card) the same shape in one colour (eyes cut out) so the state
  colours still read. A new app or a new place for her picture takes it from ic_farida.
  GLOSSY (Dec 26, «عايز ايكون فريده يبقي glocy زي ايكون الاتصال و الرسايل»; he saw it beside them and said «نزّلها»): the master is now
  `web/app/img/icon.svg` and its vector twin `android/.../drawable/ic_launcher.xml` (APK 46): the same drawing lit like the `.pro`
  buttons (a light top deepening down, a white shine on the top, a thin light rim, lit eyes with a gleam, a cyan glow); her hero
  card shows it; the tablet, Claude TV and Heba's stars app copy ic_launcher.xml as their ic_farida.
- His voice from his phone's calls for Farida (Dec 25, «اتدرب على صوتي كتير لما بكلم فريدة … على التليفون انا الوحيد اللي بكلمك»):
  the phone keeps his own turns of a call (never while the voice talks), 1.5-5 s, 8 at most, in RAM only (`VoiceGift` in app.js);
  after the call, on the home Wi-Fi only, one signed `farida_voice_phone` {ulaw, talk, turn} after the other; the house makes them
  numbers for a «phone» print beside the tablet's (24.84) and throws the sound away. Away from home they are dropped. An ok:false
  isn't counted; «home only» / «not now» / «no owner» ends the rest. Test `voicegift_ui.js`.
- A call he couldn't take, again from «السجل» (Dec 25, «من السجل لما اضغط على اي مكالمه ما تردش عليها او فائتها او كنسلتها … اعرف
  اتواصل تاني بخصوص نفس القصه»): a tap on any call in the log → «كلّمني تاني: كانت عن إيه؟» → a call (`#call-back`, the question
  kept in the log entry's `cb`) where the voice starts «أيوه، كنت بكلمك عشان…» with the topic and what it needs from him, and goes
  on as if it called (`FV.callbackLogNote`, how long ago said). It never touches the phone's queue (no endCall, nothing rings over
  it); his late answer goes to the house as a request with the question, and to Claude too if it still waits. Test `callback_ui.js`.
- The stars board from his phone (Dec 24, 21:31 «عايز اعرف امسح نجوم او اكس بعينها … اضيف نجوم او اكسات من فريده موبايل»):
  in a call, the tool `stars_board` (add / remove / count, `FV.boardPlan` / `boardResult`): «اتضافت» only after the NAS
  answered, counts from the board itself, «عشان إيه؟» once (same kind, a minute), remove the last / of a kind / by its
  reason (a tie = ask which); a call that used it sends no words to -log (name and reasons stay home). The board page: a
  clear «امسح» on each, «رجّعها» after a delete, the count under «لوحة النجوم» follows any change (`FaridaTab.boardSeen`).
  Tests `board_voice_ui.js`, `board_ui.js`.
- Dec 24 (tablet build 93): meeting mode is a two-finger hold now (he said «يبقي hold بصباعين»), the empty meetings page says
  so; her settings have «أصوات الحركات: مقفولة / هادية / عادية / عالية» (`tune.sounds`). Test `farida_ins_ui.js`.
- Her people on a page of their own (Dec 24, he said «الناس اللي فريده تعرفهم متخليهاش تتفتح فنفس الشاشه لكن كاني بدخل
  علي شاشه جديده من الزرار»): the tab has one row «الناس اللي فريدة تعرفهم» (`#fpplopen`, «فريدة تعرف N»); a tap opens
  `.fpplsheet` with the list, add, pictures, forget; «رجوع» back to the tab. Tests `farida_tab_ui.js`, `farida_pics_ui.js`.
- Her meetings, apps and games on his phone (Dec 24, tablet builds 83-85, API from the tablet thread): «اجتماع» in
  «تحكم سريع» (`meet_on` / `meet_off`, lit from `now.show` "meet" or `meet.on`) and «البرامج» (her apps' screen); a
  «الاجتماعات» card (today's count, the last one, parts still waiting) opens the list (`farida_meets`) → one meeting
  (`farida_meet`: gist, points, decisions, tasks, dates, questions, the whole talk folded, delete with a confirm). Home
  Wi-Fi / Tailscale only, never ntfy (what was said stays home). «العبي معاهم» has all 12 games and her apps (only those
  in `apps`, the open one lit, a tap on it brings her face back). Test: `farida_ins_ui.js`.
- Clearer usage names (he said Dec 23 «ال TOP 4 اصلا مش واضحين … ابذل مجهود اكبر فتصنيف الاستهلاك»): measured first
  (`usage_why_probe_once`, `house diag usage_why`): of 11 GB unclear in 2 days, 4.5 GB were Google addresses, mostly its
  video caches (reverse names «lclhra-…/pnlhra-…-in-fN.1e100.net») = YouTube (`GVIDEO_PTR`); 0.9 GB a day of
  «Microsoft» on the work laptop = Teams' relays 52.112/14, 52.122/15 (`TEAMS_NETS`); registry.npmjs.org was named by its
  network («Cloudflare») — a real DNS name now beats a big network's owner. The last 3 days moved once
  (`usage_relabel_1223_once`); older days keep their names. Still unclear: a rented server at Limestone Networks (1.4 GB on
  the Macbook, the router calls it «Web File Transfer»), Netutils (0.7 GB on the Dynabook). Tests `ClearerUsageNames`.
  Dec 24 he asked again (the month view): the old days' big ones (Heba Dec 18: «Legend Next» 7 GB; Macbook: NovaCloudHosting
  4 GB, Limestone) are rented servers no device reached by any site name (no DNS, no reverse name, no router guess) = a VPN /
  proxy app on that device; named «X (سيرفر مأجر، غالباً VPN)» (`HOSTED_VPN`, `usage_vpn_names_1224_once`). The addresses
  of days before Dec 22 weren't kept, so their «Google (حاجات تانية)» can't be split any more.
  Same day he corrected: no VPN on the phone or the Macbook, the VPN is the router's only (ProtonVPN UK, OpenVPN
  client 1, every device through it; the router's conntrack still shows the real destinations). So they read «X (سيرفر
  مأجر)». And «مهم جدا توصل لاسم كل حاجه بتروح فين… خصوصا ال top10»: an address with no site name is named by its own TLS
  certificate (`_cert_name`: one handshake from the NAS, the certificate's names read, placeholders like default.domain
  dropped; `cert_names_loop` every 2 h, the top unclear addresses of the kept days + those of the month's unclear owners;
  bytes move on the kept days, an owner whose addresses all say one thing is named that in old days too, «(من شهادته)»).
  Test `CertificateNames`.
- Dec 29 ACTIVE / STANDBY, SWAPPED BY HIS HOLD (he said «ضيف لي feature في فريدة موبايل إن الخطين … واحد فيهم شغال active والتاني
  stand by، ولو عملت hold على أي واحد فيهم … يقلبوا مكان بعض … لازم تكون بتsync مع الراوتر»): each line shows «شغال» / «احتياطي» from the
  router's own state (home card, usage page, the lines page). A LONG PRESS ON A LINE'S OWN ROW (`[data-hold="line"]`, Arrange skips it; the
  rest of a card stays Arrange's) asks «تبدّل الخطين؟», then «بيبدّل…» until the router confirms; a failure says why in words with the
  router's real roles. The house (`wan_swap`, his phone only, home Wi-Fi / Tailscale) does it the router's own way (its Network Map,
  probe r28-wanline): `wans_mode=fo` (failover WITHOUT failback, so his choice stays) + `restart_wan_if <unit>`; FAILOVER STAYS ON
  (the new line dies → the router moves to the other). The script runs on the router by itself (`/tmp/ccwanswap.sh`, a lock, one at a
  time): no internet through the new line's own interface in 90 s → everything back (the old line is never restarted while it still
  works); the router not moving at all → «مارضيش يقلب» with nothing cut. The VPN client must answer through its tunnel; if not in a
  minute it is restarted (the VPN is never dropped). Logbook «بدّلت الخطين: … بقى الشغال». Only his hold swaps: nothing flips by
  itself. After a router reboot line 0 (the 140) is the active one again, with fo kept. Fable read it (14 points, all done). Tests
  `web/tests/lnswap_ui.js`, `home-agent/tests/test_wanswap.py` (busybox, fake router).
  HIS SWAPS (Dec 29 15:34, 15:47, 16:29, to the 140 line = unit 1: his names are by unit, `quota.json`) WENT BACK («جربت … وما اشتغلتش»); the third cut the
  whole house 3 min (so the line carried nothing for anyone, not only the check's ping). The 140 line is a COLD standby (`wans_standby=0`,
  not connected until needed: state 0), it connected only after the 90 s, and the VPN wasn't checked on the way back (`vpn=0`).
  Fixed (Fable read it, 7 points done): a line that was down gets 3 minutes BY THE CLOCK (one that was up keeps 90 s; its state is
  read before anything restarts); the VPN is checked on EVERY way out (done, back, noswitch) and restarted, then once more a minute
  later (`vfix2`); still down = «الـ VPN مارجعش بعد تبديل الخطين» in «المشاكل» (`wan_swap_vpn`); the answer carries a timeline
  (`tl=`: seconds, primary, the line's state) so a failure says why; the way back commits the old settings; the lock is stale only
  after 20 min; the NAS waits 16 min, the phone 17.
  THE REAL CAUSE (probe r30-swaplog, the router's own log of 16:27): the 140 line got its address in 8 s, but the router sends ALL
  traffic through the VPN with a kill switch (`vpn_client1_rgw=1`, `enforce=1`, rule `from all lookup ovpnc1`), its own check
  pings too: nothing passes until the VPN is back over the new line (~60 s, more on a new line), and the 90 s gave up first. So:
  a line counts as carrying the house when its own interface answers OR the VPN answers through its tunnel; every swap gets 3
  minutes; the timeline says the VPN's state too (`v2` = up). Test `test_the_vpn_back_over_the_new_line_counts_as_internet`. Probe `r29-swapwhy` (read-only, addresses cut) reads what the router did. Tests
  `test_a_cold_line_gets_three_minutes`, `test_the_vpn_comes_back_after_a_rollback_too`.
  HIS WAY (Dec 29 ~20:00, a picture of the router's own Dual WAN page: «المفروض ان اللي يتقلب ال Wan مكان eth1»; told it
  reboots the router, ~3 min without internet, he answered «أيوه اعمله كده»): a swap is the router's OWN setting, the order of
  `wans_dualwan` («wan lan» ⇄ «lan wan»: Primary WAN = the line he held), then a reboot, as the page's Apply does
  (`WANORDER_SH`, `_wan_swap_run`). The mode (fo / fb) is his and left alone. The router numbers its lines by that order
  (unit 0 = the primary), so everything kept by unit moves with the line: each line's own settings (wan0_/wan1_ proto, DNS,
  MAC clone, PPPoE login …, swapped on the router, never printed), the days cc-wan.sh counted (/jffs/ccwan.days, .log), and
  on the NAS its days and his names / plans (`_wan_order_follow`). After the reboot the VPN waits for the router's clock
  (r30: line up in 20 s, VPN 10 min later) and its kill switch holds the internet: a line up as primary is never flipped
  back for that (the VPN is pushed at 4 min, told as a problem at 15); a line not up in 6 min = the order flipped back
  (another reboot). One swap at a time, a NAS restart finishes it (`wan_swap_resume`), the health loop rests meanwhile;
  no day is counted before the router's clock syncs (cc-wan tick waits for ntp_ready). Fable read it first (12 points, done).
  Tests: `test_wanswap.py`. A hold on the line that is already first in the order (unit 0, left only by a failover) says so.
  HIS VPN SWITCH (Dec 30 morning, to the mobile thread: «ضيفي لي اوبشن في الصفحه بتاعه الشبكه على الموبايل … ان انا اقدر انيبل
  او ديسيبل الفي بي ان»; on the phone to this thread: «نظبط يا فريد … فاهمه صح»; then with a picture of the router's VPN Client page:
  «الزرار اللي اسمه سيرفيس ستيت … نفس الزرار»): the old «the VPN is never dropped» became «only HE turns it off or on». The
  phone's switch IS that page's «Service state» of client 1: `{op:"vpn", set:bool}` = service start / stop_vpnclient1 only;
  «Automatic start at boot» and the kill switch stay his settings, untouched (so a reboot, a swap's too, starts it again).
  After a stop the house must have internet: if the kill switch's route (prohibit default, table ovpnc1) still holds it, only
  that route is lifted till the next start. `look` = {on (state 1/2), state, say, why?, op}. His phone only, never Farida;
  the house never switches it by itself. Tests: `VpnSwitch` in `test_wanswap.py`.
  IT WORKED ON THE REAL ROUTER (Dec 30 08:51, his hold): order «wan lan» → «lan wan», reboot, internet back on the 140 line at
  08:54:54 (under 4 min), the VPN up, his names / plans / days moved with their units (diag «wan order … moved»).

## The app
- **He arranges the app his way, and it stays** (Dec 15 «لما ادوس عالايكونات دي hold تتهز زي iphone و اعرف اعدل اماكنهم
  … فكل ال app… الاوردر الجديد يتحفظ عالموبايل و ال nas»): a long press (550 ms) on a «الأجهزة» tile, a home shortcut,
  a home tile, a home card or a settings section starts the arranging (`Arrange` in app.js): they shake (CSS `rotate`),
  the one under the finger lifts and follows it, the others slide aside (FLIP), a bar above the menu has «تم» and
  «الأصلي»; nothing opens meanwhile and redraws of that page wait for «تم» (`Arrange.hold`). Each place's order
  (`devices`, `quick`, `htiles`, `home`, `settings`) is kept on the phone (`uiOrder`) and on the NAS (devices set
  `order` → `/data/ui_order.json`, back as state `ui_order` and heartbeat `ord`); the newer wins. A new tile / card
  not in a saved order goes after the saved ones. Any new tile row or card list gets `Arrange.on(box, key, idOf)`.
  Tests `arrange_ui.js`, `UiOrderKept`.
- **The app is «فريدة» (Farida), his personal assistant** (he said Dec 13): the home title, the phone's app name
  (APK 39), notifications; a female voice (Kore, Aoede…: `FEMALE_VOICES`) is فريدة and speaks of herself as a girl, a
  male voice is فريد (`aiName`, `meLine` in every call prompt); the voice sample says «أهلاً، أنا فريدة/فريد. لما أحتاج
  قرار منك هكلمك بالصوت ده، وإنت ترد عليّا عادي كده.» (`sampleText` / `sampleTextMale` in config.json).
- One app: no separate copy, no address field; inside the house nothing goes out to the internet.
- **«الـ NAS مش بيرد» only when the NAS really answers nothing** (he said Dec 19 «الرساله دي بتطلع كتير اوي … و مش
  بتبقي حقيقيه», a screenshot: «آخر إشارة من 16 ساعة», «0 ميجا النت النهارده», with the NAS fine all night). Why: the
  NAS keeps its heartbeat off ntfy while the phone's listener reads `/cc/out/q` (inside the house nothing goes out), so
  the page's only heartbeat is its own `/cc/out/hb` read; when that read failed the card judged a copy from the night
  before and ignored every other answer the NAS gave. Now any answer from the NAS counts (`House.saw()`: every `/cc/`
  answer on the Wi-Fi or Tailscale, every `-st` answer; the listener's own read too once the APK sends `lanAt`),
  `House.quiet(h)` = how long since the last sign of life (the banner, the dot, the night card and the voice's
  house_status all use it), red only after a look at the NAS came back empty (`House.checked()`; meanwhile the dot
  pulses «…»), the copy is refreshed on every tab (it was only on home), and «النت النهارده» takes today from the newer
  usage copy when the heartbeat copy is old (it showed 0). Keep the heartbeat off ntfy while he is home. Test:
  `nasalive_ui.js` (the NAS answers all but `/cc/out/hb`: no banner, no red dot; a NAS that answers nothing: both).
- «رجوع» lands where the page was opened from. Test: `back_ui.js`.
- The home dot beside «Claude Call» (no words) says the mode by colour; calls not received = a red ring round it, a
  tap turns receiving back on (`.rxoff`).
- Home only what matters: no Gemini explaining text («شيل الكلام ده عشان نوفر مساحه», Dec 13), no «آخر مكالمة».
- Moves like phone apps: a page pushes in from the left and leaves to the left, a menu rises from the bottom, tabs
  fade, one move per page (a redraw never restarts it: that was the shaking). Colours stay ours; white + big red
  was «مش لايق». Icons: Phosphor fill only. Dec 13 he said the menus were «حادة وعشوائية»: **closing goes back the
  exact way it came** (page in .42 s / out .32 s on `--ease-out` / `--ease-in`, a menu up / down), the back bar slides
  with its page, behind it the screen dims (no black flash); a page is dragged toward the left to close it, a menu
  down; let go early and it settles back (`Sheets`).
- Colours mean something (green fine, amber above usual, red needs him), always with words.
- **A device tile only shows its state; a tap opens its options** (he said Dec 13 «مش عايز مجرد ماضغط علي زرار التلفزيون
  يشتغل و يطفي، عايز لما ادخل اختار الاوبشنز من جوا»): the TV tile opens its menu on or off (on / cameras on it / last
  event / clips on it). **The cameras live go on the TV, never a link on the phone** («الفرجه عالتلفزيون عشان اوفر
  استهلاك النت»): «بث الكاميرات» and the home shortcut send `live_on`; on = a menu to close it. The TV menu has a
  volume bar (he asked Dec 13): drag or −/+ sets the TV (op `tv_vol` {set}), the number is what the TV says it is now
  (read on open and every 8 s while open; `_tv_vol_read`). Test: `tvtile_ui.js`.
- **The hello is ready, whole and sound, before the phone rings** (he said Dec 13 «الصوت رجع بايظ تاني… قبل المكالمه
  ماتبتدي تتاكد ان الصوت سليم و تكون عامل buffer لل greeting»): `GeminiLive` holds the whole hello (its turnComplete, or
  4 s of it), checks it is real sound (≥ 0.6 s, rms > 0.004; a silent one is asked again once), only then `onPrimed` →
  `Native.helloReady` rings; on answer it plays as ONE buffer (`_playPcm`), no joins. The call log's `audio` has
  helloSec / helloRms / helloBad / reprimes; the house tool `calls` shows the last 6 calls. The calls log showed why
  the voice was missing: while ringing it called submit_answer instead of speaking (nothing held, seconds of silence
  after he answered); a tool before he answers is now refused at once and the hello asked in words
  (`toolsWhilePrimed`). Test: `hello_ui.js`.
- **One event = one split screen in «الكليبات»**: split screens with the same cameras whose times overlap show once,
  the longest (Dec 13 17:01 a 3 s broken one stood beside the 60 s one). Test: `OneEventOneSplitScreen`.
  And it is made once (Dec 14 07:17 the TV round and the no-TV round made two at the same minute): `_plan` makes one
  at a time (`_mix_lock`) and uses one already made for the event (`_existing_mix`). Test: `SplitScreenMadeOnce`.
  A clip with no measured loudness says why in the log («no sound track» / «silent») and plays at his 20.
  A film already playing in VLC (Dec 14 08:06): the clip opens in the next installed player (`_tv_next_player`), so
  VLC keeps his film and the clip is seen coming up; with no other player, its start is seen by VLC's position.
- **One tile per camera on a split screen** (Dec 13 he saw Cam2 twice: the event had two Cam2 clips): `_one_per_camera`
  keeps its longest clip and cuts its recording for all its clips' time. Test: `OneTilePerCamera`.
- **«الكليبات»: a tap picks, a tap on a picked one takes it back** («كل كليك select & unselect», Dec 13): waiting = out
  of the line, playing = it stops (act `clip_skip`); a long press does the same. Test: `clips_ui.js`.
  **The real cause, found Dec 15 evening** («كلمتك كذا مره عالموضوع ده»): the take-back began with
  `native.vibrate([20, 40, 20])`; the phone's `vibrate(int)` gets 0 from an array and throws, so the tap did nothing and
  no `clip_skip` ever reached the NAS (its log of 17:59: four picks, no take-back). The tests passed: they clicked
  with `element.click()` and their fake vibrate took anything. Now `vibrate(40)`; the app's bridge gives the phone one
  positive number whatever it is handed and drops its error; the tests' fake vibrate throws like the phone; redraws after
  an answer wait for the finger. `clips_taps_ui.js` does his words with real finger taps: 1, 2, 3; a tap on 2 = out, 3
  becomes 2; a tap on the one playing = it stops and the next plays. Never pass the bridge a type it doesn't take.
  The same mistake sat in «الحاجات الممنوعة»: closing an open lock again buzzed with an array and did nothing on the
  phone; fixed with it (the strict fake vibrate found it in `blocks_ui.js`).
  Dec 15 «لسه مش بعرف اعمل unselect… الرقم يختفي»: a quick take-back reached the NAS before the pick was in line, and the
  number stayed till the NAS answered. Now the NAS remembers a take-back of a clip not in line yet (`TVQ["cancel"]`, 60 s)
  and drops that pick (logged «took it back before it started: not played»), and the app hides the number at once
  (`dropped`, 30 s). Tests `TakeBackBeforeTheLine`, `clips_ui.js`.
- «المشاكل»: every problem (open and solved) shows its date and time beside it (`.ptime`: day, date, hour · how long
  ago); an open one's mark is a red glossy disc with × (`.ic.pro`, #f2443a), the same shape as the solved green ✓
  (he asked Dec 13, replacing the bare ×). Test: `solved_ui.js`.
- Settings (he asked Dec 13): «الحاجات الممنوعة» red; «المشاكل» coloured by what is inside (all fine green ✓, a house
  problem not being fixed red ×, else amber); «فحص شامل» gold with a bar beside it showing how far it is (the NAS's
  `check_view`: 9 fact steps to 50 %, Claude's part to 97 % timed by the last one; devices op `check`, polled every
  4 s; `CheckBar`); the tests are one row «اختبارات» that opens a menu of them. Tests: `solved_ui.js`, `FullCheckBar`.

- **«وانت نايم» comes when the airplane-mode sleep hours end** (he liked the card, Dec 13) and counts those same hours
  on the NAS (`Sleep.push` → `/data/sleep.json`). Tests: `night_ui.js`, `NightIsHisSleep`.

## Calls
- ONE CALLER PER CONVERSATION, ONLY FARIDA RINGS (he said Dec 27 «بيجيلي مكالمات كتيره اوي من نفس ال chat conversation. المفروض اللي
  يكلمني فريده فقط مش اي محادثه تانيه علي كلود. و حتي لو هتكلمني يبقي كل محادثه ليها متصل واحد فقط مش كل قرار بحد منفصل. بحيث اعملها
  بلوك لو عايز»): `call_phone` takes `chat` = the conversation's fixed name (the same on every call; every Farida thread passes its own
  title, the main chat «Farida - فريده») and `title` = this call's topic. `mcp_server.call`: source `claude-chat:c:<chat>`, else the MCP
  session (`Mcp-Session-Id` given at initialize, `s:<sid>`), never the topic; caller = the chat. A chat whose name doesn't START with «فريدة…/Farida…»
  carries `ask_first`: the phone (APK 48, `CallRules.allow`) keeps it OFF until he switches it on in «مين يكلمني» (it answers «blocked»,
  the request stays on the computer, the log says «مارنّتش»). The rows read «فريدة · <chat>», one switch blocks the whole chat; the old
  per-topic rows are one row «مكالمات قديمة من محادثات Claude». Tests: `test_mcp_callers.py`, `chat_callers_ui.js`.
- **The call's top says «فريدة»** (Dec 15 «لما حد يتصل بيا يبقي اسم فريد او فريده ظاهر و تحته ايكون اللي بيتصل و اسمه
- One call once (Dec 16 «المكالمات بتيجي متكررة»: the power call rang with «+1» of itself): `power_flow` keeps one id
  for all its tries (right after a cut the internet is down and each try was kept for the phone on the Wi-Fi with a
  new id), `ntfy.keep` keeps one copy per call id (q only; st repeats ids on purpose), and the phone answers a waiting
  call with the very words of the call on screen as the same call (`showWaiting`, «dup»). Test `OneCallPerId`.
  بخط اصغر»): `aiName()` big (فريد with a male voice, changes with the voice mid-call), under it the caller's icon
  (small `call-av sm`) and name, then the topic. Test `callhead_ui.js`.
  When he dials, no «قول عايز تعمل إيه» under it (he said Dec 15 «لما بتصل شيل كلمه قول عايز تعمل إيه»): empty.
- A call rings only once Claude's greeting is ready (APK 37 `pendingRing` + `Native.helloReady`).
- **The answers on a call are one look and fit the call** (Dec 15, on a usage call's «رد برسالة»: «الزراير دي مش
  متناسقه و كمان الردود المفروض تختلف علي حسب الرسايل»): every answer (the call's own options, the replies, the
  input, «رنّ تاني بعد ٥ دقايق») is one `.qr` box (same height, corners, width; options filled, replies lighter with
  a message mark), Phosphor clock instead of ⏰ (`replyHTML`). The replies come from `quickFor(q)`: the NAS's own
  `replies` ([text, decision]) first, else by the call: usage (`h-hog-`) «ده أنا، بحمّل حاجة» / «اوقف أكتر حاجة بتسحب
  عليه» / «شوف بيعمل إيه وقولّي», waste, service / camera down, reports, Claude's question; the general four only for
  Claude's decisions; never one that repeats an option. A usage call has no «ومتسألنيش تاني» (`noAlways`: any
  answer already quiets it 6 h); a reply there that asks for something goes to Claude on the NAS with the device and
  what it pulled (block that item only, never the whole MAC). Tests `replies_ui.js`, `HogReplies`.
- Reply in Egyptian colloquial Arabic; the voice never says «سلام» alone or «وصلت».

- **He can show the voice something in a call** (Dec 13): «الكاميرا» and «الشاشة» buttons on the call screen send a
  picture about once a second (`GeminiLive.sendImage`); the two buttons sit with the captions one in one centred row of three equal icons, no words under them (Dec 13); the screen share is native (`ScreenShare`, APK 38) and keeps
  the mic so he is heard from another app. Test: `show_ui.js`.
- **His words on the screen are written from his own sound** (Dec 17, «ال live transcript اللي بيتكتب بصوتي عالشاشه…
  معظم الوقت بيكون غلط»): the live voice model's transcript is weak on Egyptian Arabic, so `GeminiLive._keep` keeps his
  sound from the end of Claude's talk (not while Claude's own voice plays) and hands it over when Claude starts answering
  or calls a tool (`onUtterance`); `betterWords` sends it as WAV to `Words.MODELS` (Dec 23: the 2.5 text models
  answer 404; now gemini-flash-latest → flash-lite-latest → 3.5-flash-lite, thinkingLevel "minimal", a 400 retries with no
  thinking setting; temperature 0) with the last two lines for names, and replaces his line (`dataset.fixed`: the live words stop adding to
  it). A failure leaves the live words; 3 failures stop it for the call. Logged: tl «words from his sound: N ms» / «words
  failed: …», the -log `words` {n, fail, last}. Test: `words_ui.js`.
- **Said twice** (Dec 17, «لسه في كلام بيتعاد فالمكالمه»): a submit_answer refused because he hadn't spoken yet answered
  «say what you have first» even when the held hello had already said it all, so it said the whole message again. Now:
  already said = «don't repeat it, wait for his reply». The NAS's `house calls` shows each call's lines (last 24) to find
  any other repeat. The calls' lines showed a second one: an English report call said «Alright, shutting it down.
  Have a good day!» before submit_answer and the same again after the tool's «ودّعه»: once it has answered him after his
  words (≥ 15 characters, or a goodbye; `BYE` knows English goodbyes now) the submit ends the call when its words have
  played and tells it to say nothing.
- **Said twice, again** (Dec 21, call mcp-d2a5568e00cc4eed, 139 s): the model called submit_answer at 18.5 s before he said a
  word; the refusal text «don't repeat» was not enough, Gemini repeated the whole message. Now `app.js` (the `!onlyBye()`
  refusal): once what is queued has played, `live.silenced` + `echoMute` hold the model's further sound and words until he
  speaks (his transcription unmutes; 25 s at most). `live.js`, a tool call while the hello is held: real speech already
  held → «you said it, wait for him», and what the model says after it (a repeat) is dropped, never joins the held hello
  (`repeatsDropped` in `diag()`); nothing said yet keeps «say it from the start». Test `twice_ui.js`.
  Known, not changed: the call logs show «words failed: 404» (a gemini-2.5 model used for his words is gone; fixed Dec 23, UI 311).
- **The goodbye 9 times** (Dec 23, «استهلاك النت» 18:04): «تسلم يا معلم، مع السلامة» then submit_answer before he spoke, again
  after each refusal; the mute waited for what was queued, and each repeat pushed it further (muted at 17 s). Now
  (`refusedN`): once it already said goodbye, or from the 2nd refusal, the mute starts at once (what is queued still
  plays; tl «repeat muted at once»); his words reset it. Test `bye_repeat_ui.js` (fails on the old code: 9 goodbyes).
- **Words he never heard were not said** (Dec 27 17:17, «البيت»: he ended it with «الصوت زفت»): the first session sent words with no
  sound and was cut 1.1 s after them; the fresh one was then muted as «already said it» because of those words, and the call
  fell to the phone's voice. Now: words coming = 3 s more for their sound (once); a silent session's words, refusals and
  mute are cleared; only sound that arrived (`live.audioIn`) counts as said. The log's `gemErr` is this call's own only (one
  error was blamed on the three calls after it), and says what was sent last before a drop (`after`). Test `silent_ui.js`.
  Open: Google's 1007 «CONTENT_TYPE_AUDIO» mid-call (twice Dec 27, came back in 9-12 s), cause not known yet: read `after`.
  Dec 28: the 1007 came from the opening sent as `clientContent` after the mic was on; it goes as realtime text now (`live_opts_ui.js`).
- **A call with messages but no sound (Dec 28 19:07, «استهلاك النت», ended in the phone's voice)**: two sessions, the first with 22 messages and
  no sound. Likely cause (not proven: that log didn't say what the messages held): the 2.5 voices think before they speak; the tablet
  tells them `thinkingBudget: 0`, the phone didn't. Now it does, for every session (`setupExtra` in `makeLive`), and `noSound` says `txt` = letters
  that came as text with no sound. Silent again with a big `txt` = still thinking; with `txt 0` = look elsewhere. Test: `silent_ui.js` (its silent session is really silent again: it had been talking since the opening became realtime text).

## TarekAIBrain leaves the NAS (he said Dec 13)
- «وقف ال olama اللي عال nas و خلي المشروع بتاع tarek brain يتنقل تاني لل dynabook لوحده من غير ال mac»: the ollama
  container on the NAS is stopped for good (no restart policy, `ollama` in the portal's manual-off list so the
  watchdog leaves it), every `tarek-*` unit on the NAS stopped and disabled (list kept in
  `~/TarekAIBrain/nas-units-before-move.txt`). The project runs on the Dynabook alone (its own ollama, small model,
  starts by itself at boot), neither the Mac nor the NAS in its loop.
- Then «بعد ماتتاكد ان المشروع شغال بامتياز علي dynabook امسح كل اثاره من ال nas»: only once it is verified working
  well on the Dynabook, remove everything of it from the NAS (~/TarekAIBrain, the brainhub container and its folder,
  the ollama container and volume, its systemd units). Not before. How long: two hours after it starts running on the
  Dynabook (he said Dec 13 «يوم كامل كتير اوي، معاك ساعتين»), not a day.
- Status (Dec 13): stopped on the NAS (he ran the command himself in Terminal; checked: ollama Exited, restart=no,
  in manual-off, no tarek-* timers). The move itself stopped: the Mac's auto mode refused the work from this cloud
  session once he added an allow rule for it ("Auto-Mode Bypass"). The plan is a hand-off for a Claude Code session
  on the Dynabook itself.
- The check (Dec 13, «اتاكد ان كل حاجه اتنقلت… و بعدين ابدا امسح»): house tool action `brain` (`brain_probe`,
  read-only): per folder of ~/TarekAIBrain and its store, files + bytes on the NAS vs D:\TarekAIBrain (`_brain_compare`:
  OK / DIFFERENT / MISSING / ONLY ON DYNABOOK), the Dynabook's Tarek/Brain tasks, processes and ports, and the NAS's
  tarek units, ollama / brainhub containers and load. Deleting from the NAS waits for: every folder OK, it runs on the
  Dynabook two hours, and his go. Test: `BrainMoveCompare`.

## No swap on the small system NVMe (he said Dec 14)
- «اقفل الـ swap اللي على الـ NVMe الداخلي»: the 128 GB system NVMe (nvme2, 2 % of its life gone in its first month,
  145 GB a day) keeps no swap: only zram (in RAM). `swap_guard` (at start + every 30 min, house action `swap` = now)
  runs `swapoff` on every non-zram swap (`nvme2n1p5`, `/overlay/.swapfile`) from a throwaway root container of our image
  (`nsenter` into the host: this user has no sudo), only while the RAM keeps 1 GB free after taking back what it holds
  (else KEPT and said). UGOS turns them back on at boot: the guard turns them off again. -diag `swap-guard`.

## The phone's own problems clear like the house's (he said Dec 15)
- «لا بيتمسحوا و لا بيتحولوا لاخضر ولا بيعملوا اي حاجه» about «Gemini 1011» and «المايك مكانش بيوصل صوت» in
  «المشاكل»: `PhoneIssues` in app.js. A later call that got Claude's voice (`lastGeminiOk`) or heard him turns one green
  «اتحلت لوحدها» for a day, then it goes; each has «سيبها»; an unsolved Gemini one goes after 3 days. A session whose mic
  never opened (a hello held while it rang and nobody answered, a report answered by a button) no longer writes
  `lastCallDiag` (live.js `stop`): that was the stuck «المايك مكانش بيوصل صوت». The mic counts as a problem only when it
  was open and silent ≥ 5 s, or he talked ≥ 20 s and nothing was understood (`micBad`). Test: `phone_issues_ui.js`.
- Dec 30 (calls review): a Gemini drop AFTER he answered (only the goodbye cut) is no problem, in «المشاكل» or the call's log;
  before his answer it still is. After noon the call's prompt says no «صباح…» (`vibe`). Test: `goodbye_drop_ui.js`.
- Dec 31 (calls review): once he has ANSWERED a question / report call, muting no longer cancels its hang-up (9 s at most): he tapped
  «تمام», muted, and the call hung on till Google's line broke. Before his answer a mute still keeps it open. Test: `mute_after_answer_ui.js`.

## The split screen's sound follows the motion (he said Dec 15)
- «الصوت مش واضح خالص… المفروض الصوت يشتغل من الكاميرا اللي فيها motion و كل ما الـ motion يروح لكاميرا تانيه ينقل صوت
  الكاميرا الجديده». Every camera's sound was mixed together. Now `build_mosaic` measures each tile's motion twice a second
  (`_motion_series`, ffmpeg tblend + signalstats), and `_pick_audio` gives the sound to the camera that moves most,
  held 2 s at least and taken over only by one moving 1.5x more. When nothing moves, the last one keeps playing. The
  others are silent then (`volume` gated by time). Logged as «split screen sound: Cam2 0-6, Cam3 6-12». Test:
  `SplitScreenSound`.
- Dec 15 later «تقريبا مفيش صوت» and «desync فالوقت بين الكاميرتين بيوصل احيانا ل ٣٠ ث»: the tiles and the event clip
  came from the camera memory, which is video only (the relay's `feed.py` maps `0:v:0`) and runs a changing 29-93 s behind
  (the lag is measured and guessed). Now `full_span` and `memory_clip` cut from the recording first (`rec_span` =
  `cam_range.sh`: sound and the true time, waits ~1 min for an end still being written); memory only when the
  recording doesn't hold the whole span. Logged «tile Cam2 from its recording …» / «clip Cam2 from its recording …»,
  the json's `from` = recording. Test `CamerasInMemory.test_the_recording_comes_first`.

- Dec 15 20:52 the relay went straight to the cameras. He sent the two cameras' codes; they are saved on the NAS only,
  through `house` `cam_code` and never written anywhere else. The job `direct_relay_setup` made the change. The delay is
  now 1-3 s, the two cameras are 1-2 s apart, and the feed has sound. `ring_lag_measure` reads about 0 s. While a
  camera's measured delay is under 5 s, `_memory_first` makes the tiles and the event clip come from memory first:
  it is on time and has the sound, and the recording has no sound. Otherwise the recording comes first. Test:
  `test_memory_first_when_the_cameras_feed_straight`.

- Dec 15 the volume comes after the picture. He said «ظبط الصوت بعد ماتعرض الفيديو لان تظبيط الصوت قبلها بياخر العرض»
  and «فاخر ثواني قبل ماترجع للتلفزيون تظبط الصوت». Each clip's player is opened first. `_vol_after` then notes his
  volume, measures the clip's loudness and sets it in the background; the live view does the same once Claude TV / VLC
  is in front. In the last clip of a round, his volume goes back 6 s before its end (`TV_ORIGIN["vol_back"]`), and
  `_tv_restore` doesn't set it again. Tests: `test_the_volume_is_set_after_the_picture` and
  `test_his_volume_comes_back_in_the_last_clips_last_seconds`.
- He said the live view's sound is very good and follows the camera on screen. The clips had no sound because they
  came from the recording; from this version they come from memory with the sound (see above). That is still to be
  checked on the first real event.

- Dec 16 «مفيش صوت تماما من اي كاميرا» (and «فيديو منهم كان من غير صوت»): the cameras do send sound (AAC 16 kHz mono,
  relay -55 / -43 dB mean, kept in memory), but the NAS's ffmpeg is 5.1 (Debian 12) and refused
  `ebur128=framelog=quiet` (a newer option), so every loudness read failed, read as «the cameras sent no sound», and
  the split screens left the sound out (their AAC was 2 kbit/s of silence). Now `framelog=verbose`. Only options
  ffmpeg 5.1 knows (test `Ffmpeg51`). Found with `sound_probe_once` (`house` diag mac «sound»).
- Dec 16 «الفيديوهين اشتغلوا مرتين مره عالبرنامج و مره علي vlc»: the live view opened 17 s after the start mark and the
  seen-live test (clip's event start ≥ picture − 15 s) missed by 6 s, so the clip played again in VLC. Now an event
  that began up to a minute before the start mark counts as seen; the live view stays while the motion goes on and
  closes 30 s after the last camera started once its clips came (`_evlive_tick`, `EVLIVE_TAIL`). «الحركه كملت من
  كاميرا ل كاميرا» and played as two videos: without a live view the round waits (≤ 150 s) for the clip of every
  camera the motion moved to (`_motion_pending`). Tests `test_seen_live_is_not_played_again`,
  `test_the_motion_moving_on_is_one_video`.
- Dec 16 «الالوان ف vlc احلي بكتير من البرنامج»: the relay is H.264 Main 1280×720 15 fps yuv420p (range not
  signalled), the same stream in both. The screen is now measured against its source in both players (read-only
  screenshot: «Claude TV colours: …» hourly at most, «org.videolan.vlc colours: …» per clip) to find where it is lost.
  Found (SurfaceFlinger, `tv layers`): the screenshots are the same; the path is not. VLC's video is a 1280×720
  BT.709 buffer on the TV's video plane (the TV's picture engine works on it); Claude TV's tiles were 957×538 sRGB
  buffers drawn by OpenGL and scaled up. Claude TV 7: `--vout=android_display,any` and the decoder's direct output
  (`setHWDecoderEnabled(true, fails < 2)`), so each tile is the camera's own 1280×720 BT.709 like VLC. Logged as
  «Claude TV draws: …» (`_layers_note`, test `TvLayers`).

- Dec 16 evening (he said): each camera keeps its place on a split screen and the live grid (`_cam_key`: Cam2
  before Cam3, never who moved first; «مره الاقي cam٢ يمين و مره شمال»). An event that opened the live view and made no
  clip (16:27, «اخر كليب مش ظاهر علي ال app») gets its split screen cut from memory when the live view closes
  (`_mix_no_clip`). The split screens made before the ffmpeg 5.1 fix with no sound (06:53, 07:04) are made again once
  from the recordings, which have the sound (`remix_silent_once`; the old one stays if the new isn't better).

## The «الكاميرات» tab and Claude TV's clips (he asked Dec 16)
- The phone app has its own tab «الكاميرات» (between «السجل» and «المتصلين»; `camsTab` / `bindCams` in app.js): quick rows
  (cameras live on the TV = act `live_toggle`, the last event = `clip_tv`, «الكليبات» = `devicesSheet("clips")`, the cameras
  and their names = `devicesSheet("camlist")`; «رجوع» lands back on the tab) and «التحكم», arrangeable (`Arrange` key `cams`).
- The control panel's choices live on the NAS in `/data/cam_settings.json` (`cam_set`, devices act `camset` {key, value},
  the state's `camset`): `clip_vol` (0 = by each clip's loudness, else that TV volume for every clip), `live_vol` (the live
  view's volume), `live_player` (claude = Claude TV, vlc = the NAS's stream in VLC), `clip_player` (vlc / claude: Claude TV
  from v8, else VLC), `event_live` (an event opens the live view at once), plus «كليبات الحركة على التلفزيون» (`cams_tv`).
  A bad value changes nothing. Tests: `cams_tab_ui.js`, `CamSettings`.
- Claude TV 8 (`tv/…/ClipsActivity.java`, launcher «كليبات الكاميرات», MENU / INFO in the live view): the clips like the
  phone's (days, 24-hour times, sun / moon, OK = pick / take back / stop, numbers in the play order), a panel on the right
  that hides while a clip plays; it reads only `/clips.json` from the NAS (`serve_clips`, a few KB, no thumbnails) and
  streams the clip it plays (nothing kept on the TV). It learns the NAS's address from the `nas` field of the live view's
  camera list. A clip the NAS sends: `tv clipwith com.claudecall.tv <url>` (VIEW, video/mp4), MediaSession PLAYING.
- Claude TV 9 (Dec 17, «مش بعرف بالريموت اجيب الشاشه اللي فيها list الكليبات»: his remote has no MENU / INFO key): the live
  view has a «الكليبات ▸» button bottom right; ⬇ from the lowest row of cameras reaches it (`lowestRow`), OK opens the
  clips, ⬆ / ⬅ goes back to the camera; a long OK on a camera opens them too. Every way in is logged «clips opened…».
- The live view's icon (the «الكاميرات» tab's row and the home shortcut) is grey and dimmed while the cameras are off on
  the TV, lit red with a glow while they show (he said Dec 17; the state's `live`). Test: `cams_tab_ui.js`.
- Claude TV 10 — the local photo screensaver on the Haier TV (he asked Dec 18: «عايز التلفزيون يشغل ال screen saver من
  الصور اللي ف البوم الصور عال NAS عشوائي و مفيش صوره تتكرر غير لما الصور كلها تكون اتعرضت … مش عايز استعمل google photos …
  كله local»). Google TV's own screensaver menu lists only Google Photos / Art Gallery / Custom AI art, so it is our own
  `DreamService` in the Claude TV app, fed by the NAS over the LAN: `PhotoShow` (the slideshow FrameLayout, two
  cross-fading ImageViews on a dark frame), `PhotoDream` (the daydream), `PhotoActivity` (the full-screen fallback the
  NAS launches). Album = «Personal Folder/Photos» = `/volume1/@home/Tarek/Photos` (he gave the folder, Dec 18: «ده فولدر
  الصور اللي تقرا منه من غير ما تغير فيه حاجه»): it is on volume1 NVMe, so reading it never wakes the HDDs, and it is
  **read-only** — the agent reads with `ssh nas find` / `ssh nas cat`, never writes into it. The NAS serves it on
  FACE_PORT, LAN face only, never the outside door: `/photos/list.json` = `{v, interval:30, clock, weather, photos:[{id, f}]}`
  (`_photos_scan`, id = sha1 of the path under the album so no path leaks, `f` = the folder caption, `#recycle` /
  `@eaDir` excluded) and `/photos/img/<id>` = the photo downscaled once by ffmpeg in-container (`ssh nas cat | ffmpeg`,
  ≤ 1920×1080, q3) into `/data/photos_cache` on NVMe and served from there; the id is validated against path traversal.
  Under each photo its album **folder name** only (he asked Dec 18: «تحت كل صوره اكتب اسم ال parent folder … ممسوح منه
  Personal Folder/Photos و اسم الصوره») = `os.path.dirname(rel)`, bottom-left; clock + date bottom-right (pinned by
  absolute gravity so RTL can't flip them). The TV shuffles with **no repeat until the whole album showed**, the queue
  kept in SharedPreferences so the cycle survives wake / restart. The NAS sets our screensaver as the TV's daydream over
  adb (`tv dream`, wake-safe) and pushes the base URL (`tv photoset`); `photos_tv_loop` (every 30 min) re-asserts it (a
  TV restart clears it) and installs the APK first if the TV is behind (`_tv_app_ready`), gated on Claude TV versionCode
  ≥ 10 (`PHOTOS_TV_MIN`, the build carrying PhotoDream). Fallback if a set ignores a third-party daydream: `tv photos`
  launches PhotoActivity (`tv nophotos` dismisses it, safe whether running or not). `photos_loop` refreshes the list
  hourly and, once per album version, warms the first photo through the full `ssh + ffmpeg` path and logs the result
  («photos: sample downscale ok N KB · M photos») so the pipeline is self-verified from the cloud without touching the
  TV. Build: `android/gradlew -p tv assembleRelease -PversionCode=N`, then bump `dist/tv-version.json` + `dist/claude-tv.apk`.
  Tests: `PhotosScreensaver` (`home-agent/tests/test_agent.py`). Installed and confirmed on the real TV Dec 18: the NAS
  installed Claude TV 10, set the daydream (`screensaver=com.claudecall.tv/.PhotoDream on=1`), and he saw it running.
  Remote browsing (he asked Dec 18, «لو دوست بالريموت يمين او شمال المفروض يرجع للصور او يتقدم»): while the screensaver is
  up ➡ shows the next photo and ⬅ the previous, in the same shuffled no-repeat order (`PhotoShow.next()/prev()`; `prev`
  steps `idx` back past the photo on screen and clamps at the start of the current shuffle; a `loading` guard drops quick
  presses so overlapping fetches can't race and recycle a visible bitmap). To receive the keys the Dream is now
  `setInteractive(true)` and overrides `dispatchKeyEvent`: it consumes ⬅/➡ (so they don't dismiss), lets volume through,
  and `finish()`es on any other key — same handling in `PhotoActivity`. ➡ = next, ⬅ = previous (the usual media
  convention; flip the two `KEYCODE_DPAD_*` branches if he wants it reversed). APK 11. If a photo ever shows sideways it's
  EXIF rotation — fix it on the NAS downscale or in `PhotoShow` (HEIC is still excluded from the scan).
- Screensaver refinements (he asked Dec 18, APK 12 + the NAS list / `tv dream`):
  · each photo stays 30 s (`interval` in `_photos_list_json`; the TV reads it, nothing to rebuild for the timing).
  · the folder caption is two lines, date then name (`_photos_folder` splits a leading «YYYY-MM-DD …» into "date\nname";
    «2013-08-08 My Wedding Ceremonies» → «2013-08-08» / «My Wedding Ceremonies»). He said «اسم الفولدر … تاريخ و اسم …
    خليهم سطرين مش جنب بعض».
  · the clock is 12-hour and the date is in English («خلي التوقيت ١٢ h» / «التاريخ بالانجليزي»): `PhotoShow` `hm="h:mm a"`,
    `dmy="EEEE, d MMMM"`, both `Locale.US`.
  · weather beside the clock — an icon + the temperature («خلي ال weather info تظهر جنب الساعه، ايكون … و درجه الحراره»).
    Weather can't be on-prem, so the NAS fetches current temp + code from **open-meteo** (free, keyless, not a paid API —
    `_weather_refresh` every ~20 min, cached, dropped after 6 h offline), maps the WMO code to a kind
    (clear/clearnight/partly/partlynight/cloudy/fog/rain/snow/storm) with `is_day`, and sends `weather:{t,icon}` in
    list.json; the TV never calls out and hides the weather when there's none. `PhotoShow.WeatherIcon` draws the glyph
    (filled shapes, no assets: sun/crescent via `Path.op`, cloud, drops, flakes, bolt, fog). Location defaults to **Cairo**
    (`WEATHER_LAT/LON`); `/data/weather_loc.json` {lat,lon} overrides — ask him his city and set it if Cairo is wrong.
  · timing («screen saver تظهر بعد … دقيقتين، لمده ربع ساعه … و بعدها الشاشه بتقفل»): `tv dream` now also sets
    `stay_on_while_plugged_in 0` (so the screen is allowed to idle — otherwise it never dreams), `screen_off_timeout
    120000` (2 min with no use → the daydream starts), and `sleep_timeout 1020000` (screen off ~15 min after it starts =
    2 + 15). keepnet only touches Wi-Fi/doze, so screen-off here still leaves the TV reachable (WoL + watch_tv_alive).
  Needs his eyes on the TV to confirm: the 2-min / 15-min timing (sleep_timeout semantics vary by OEM — if the off-time
  is wrong, tune the number) and the look of the weather icon (send a photo to refine).
  · undecodable photos (found Dec 18 in the live `-diag`: «photos ffmpeg: pipe:0: Invalid data found when processing
    input» repeating on his 8000-photo album): some files are corrupt, or carry a `.jpg` name but HEIC bytes (the
    in-container ffmpeg has no libheif). `_photos_img` now marks such an id bad in `/data/photos_bad.json`
    (`_photos_mark_bad`), drops it from `_photos["items"]` and bumps `v` so the TV reshuffles without it; `_photos_scan`
    keeps bad ids out of the list; a request for a bad id returns None with no ssh/ffmpeg. The TV already skips a missing
    photo in 400 ms (`PhotoShow.showNext`), so the one-time miss is invisible and never repeats. Only a genuine decode
    failure marks bad — an ssh read error / timeout does not (it's transient). It self-heals: new bad files are learned
    as they're first shown. Tests: `test_a_photo_ffmpeg_cant_decode_is_dropped`. (A future option if he wants those
    photos shown: add libheif/HEIC support to the downscale path.)
  · it went silent (Dec 20 21:35, «كان شغال و زي الفل وقف . مبقاش يعرض صور»: the TV showed only our clock + date on a
    flat screen, no weather, no photo, no caption) ✓. Why: the TV never read the list (no weather) and `PhotoShow` gave
    up quietly: a failed list read with a saved queue waited 30 min, each photo that didn't load skipped on (5 s timeouts
    through 7988 photos = hours) before anything showed, and the NAS pushed the album base only once ever (two NAS
    restarts that evening; during the ~30 s after a start the list was empty, read as «no photos»). How (Claude TV 14 +
    the NAS): the TV retries the list every 20 s (re-reading the saved NAS address) whatever is queued, 3 photos in a
    row that don't load = the NAS is away: hold that photo, show «مش قادر أوصل للـ NAS… هحاول تاني لوحدي» top-centre,
    pick up again the moment the list comes; an empty list retries; the NAS answers 503 to the list until its first scan,
    re-pushes the base after every start once the TV is awake (`_photos_tv["need_base"]`, 5-min checks until done), and
    keeps when the TV last read the list (`?tv=<build>&fail=N`, -diag «photos: the TV last read the album …», «reached
    the album again after N»). PREVENT: never let the screensaver stop retrying while it shows nothing; read -diag's «TV
    last read» line first. Tests: `test_album_base_pushed_again_after_each_nas_start`, `test_the_tv_reading_the_list_is_kept`,
    `test_tv_screensaver_never_gives_up_when_the_nas_is_away`.
    Checked live 22:59: «photos: the TV last read the album 6 min ago (build 14)». Same evening the -diag showed good
    photos dropped as «Cannot write more than one file with the same name» (a JPEG with a second frame inside, motion /
    burst): ✓ the downscale writes one frame (`-frames:v 1`), the bad list moved to `/data/photos_bad2.json` so those
    come back (truly bad ones are relearned with one quick skip). Test `test_downscale_writes_one_frame`.
  · Dec 21 17:39 (his photo): the line «مش قادر أوصل للـ NAS» showed (the Dec 20 fix doing its job), so it was a
    real cut. -diag: the TV pinged the NAS («ping-ok», adb's shell) yet Claude TV read nothing since the NAS's 17:15
    start, and the live view right after the TV woke at 17:34 showed no picture either: Android cut the APP's own
    network (doze / app standby / background data / Google TV's low-power standby act per app; the shell isn't cut).
    ✓ How: `tv dream` (run after every NAS start and on the 30-min checks) also exempts com.claudecall.tv from all of
    them (deviceidle whitelist, appops RUN_ANY_IN_BACKGROUND, standby bucket active, netpolicy background whitelist,
    low-power standby off); `_photos_tv_check`: an awake TV that hasn't read the album for 45 min gets `tv dream` again
    and `tv photodiag` (its rules for our app, dreaming, the app's last «photos» lines) in -diag, hourly at most.
    PREVENT: when it says «مش قادر أوصل», read -diag «the TV hasn't read the album … TV says:» first. Test
    `test_tv_that_stopped_reading_is_exempted_and_asked_why`.
    Checked: at 18:37 that day «photos: the TV last read the album 0 min ago (build 14)».
  · OK twice hides a photo for good (he asked Dec 21: «لما ادوس علي الصوره ب ok مرتين متظهرش تاني كانها block list»),
    Claude TV 15: OK / Enter once still leaves the screensaver (0.6 s later, waiting for a second press); twice within
    0.6 s = the photo on screen is hidden: «تمام، الصورة دي مش هتظهر تاني» for 3.5 s, the next photo comes, and the TV
    sends `/photos/hide/<id>` (LAN door only) and keeps the id until the NAS answers ok (`ss_hide_wait`). The NAS keeps
    the ids in `/data/photos_hidden.json` (written only on a hide) and leaves them out of every scan; the original files
    are never touched. A change in the album no longer reshuffles all 8000: the TV keeps its no-repeat cycle, drops what
    is gone and mixes new photos into the part not shown yet (`PhotoShow.merge`). No undo button yet: to bring one back,
    remove its id from that file. Test `test_key_0_hides_a_photo_for_good`.
    Changed the same day, Claude TV 16 (he said «بدل زرار Ok خليه رقم 0 … من مره يعمل بلوك و طبعا ميوقفش ال screen
    saver»): the key is 0 (`KEYCODE_0` / `NUMPAD_0`), ONE press hides the photo, and the screensaver stays (both down and
    up consumed, `PhotoShow.blockKey`); OK is back to leaving at once, like every other key. Checked live on TV 15 first:
    «photos: he hid a photo on the TV (2 hidden)» 19:27-19:28.
  · «كل يوم تبوظ … مش عايز حلول مؤقته» (Dec 23 21:23, the «مش قادر أوصل للـ NAS» line again). What the facts say: the
    TV pings the NAS, VLC on the same TV plays the NAS's clips, only Claude TV's own connections fail, and a fresh app
    process (an install, `am start`) always brought it back. The earlier fixes waited for things that never came: the
    TV's status reads «asleep» while it dreams (so `_photos_tv_check` never ran) and the NAS restarts every hour or so
    (so «45 min since start» never came). The lasting fix is a watch that looks at the TV, not at timers:
    `photos_watch_tick` every 2 min (`tv dreamstate`: wakefulness Dreaming + our PhotoDream, or PhotoActivity on top);
    while ours shows it must ask for a photo every 30 s (`_photos_tv["seen_at"]` on every /photos/img and list read);
    2.5 min with nothing = broken NOW: step 1 the TV's reasons into the log (`tv photodiag`) + exempt again, step 2 a
    fresh app process and the screensaver again (`tv photofix`: force-stop + Somnambulator), step 3 problem `photos-tv`
    and step 2 every 30 min; healed = «healed by step N» + `problem_ok`. Claude TV 17: every failure keeps its real
    reason (EPERM / ETIMEDOUT / ECONNREFUSED…) and sends it with the next list read (`why=`, logged «why it couldn't»);
    after 2 failures it opens connections on the Wi-Fi Network object itself (`Network.openConnection`, `net=1`).
    PREVENT: read the camera log's «photos watch» / «why it couldn't» lines; when a step-1 reason repeats, fix that
    cause at its root and write it here. Tests: `test_screensaver_watch_heals_in_steps_and_says_why`,
    `test_the_tv_says_why_it_couldnt`.
    ROOT CAUSE found the same night (22:15, from the TV's own log through that watch): the app asked
    «Failed to connect to /<NAS>:8979» — the right NAS, the WRONG PORT. The screensaver read the shared "nas"
    key, which the clips / live screens (ClipsActivity / LiveActivity, the tvs project) rewrite with the address each
    clip or live view was opened from; one came with :8979, so after a camera clip or live view the photos went silent
    until something pushed :8973 again — «every couple of days» with no update from him. ✓ How (Claude TV 18): the
    screensaver has its OWN key `photo_nas` (only `tv photoset` writes it; "nas" only if empty); when it doesn't answer
    it tries the other addresses it knows, always also on the photos port 8973 (`PhotoShow.candidates`), and keeps the
    one that answers; the watch's step 1 pushes the album address again (`tv photoset` + `tv dreamnow`).
    PREVENT: nothing outside the screensaver may write `photo_nas`; the album stays on FACE_PORT 8973. Test
    `test_screensaver_has_its_own_album_address`.
  - Every folder comes (he said Dec 25 «في فولدرات مجيبتش منها ولا صوره … اتأكد انك بتعرض صور من كل الملفات»): the NAS's
    list was cut at the first 8000 files the find met (the album read 7888 = 8000 minus the bad / hidden), so the
    folders after the cut never came. ✓ How: no cut (a safety bound of 200 000), HEIC / GIF / TIFF counted per folder
    and named in the log when a folder has nothing the TV can show; the NAS counts which folders the TV took a photo
    from and logs hourly «shown from N of M folders · not yet: …», a full round starts a new one. PREVENT: never a
    `head` cut on the album list; test `test_every_folder_comes_and_none_is_cut`.
    The same night the log named 24 folders of iPhone HEIC only (1923 pictures, this ffmpeg can't read them): ✓ pillow-heif
    (free) put once in /data/heif by a throw-away python container, each HEIC turned into an upright JPEG by a child
    python; GIF / BMP / TIFF go straight to ffmpeg. Test `test_heic_photos_come_once_the_reader_is_there`.
    Dec 26 he moved every photo to the shared folder /volume2/Memories: the album follows it (`_photos_root`: Memories
    by name first, its volume root can't be listed by our user, the old Photos after); an empty scan never wipes the
    album (`/data/photos_list.json`). ✓ 01:18: 17615 photos from 160 folders, none left out, HEIC included.
    Tests `test_the_album_follows_him_to_memories`, `test_an_empty_scan_never_wipes_the_album`.
  - The TV app is «Farida TV» (he said Dec 26 «سميه Farida TV و اديله نفس الايكون بتاع فريده»): its label, icon and
    TV-home tile are Farida's own face (her two cyan eyes on the dark screen, `ic_farida` copied from the tablet's,
    `banner_farida` the 16:9 tile); the package stays com.claudecall.tv so the NAS, the screensaver and the updates don't
    change. Claude TV 19.
  - ONE ICON FOR EVERY APP (he said Dec 26 «عايز كل ال apps تبقي بنفس الايكون … فريده تطبيق واحد علي كل الاجهزه ولكن بوظائف
    مختلفه … يبقي ليهم identity واحده»): the master is the phone's glossy `android/app/src/main/res/drawable/ic_launcher.xml`
    (= web/app/img/icon.svg); the tablet's and «فريدة كار»'s `ic_farida` and Farida TV's `ic_farida` are exact copies, the
    TV's tiles (the app and «كليبات الكاميرات») put it on her dark 16:9. A new app or a new launcher entry takes a copy of
    the master, never its own drawing. Test `home-agent/tests/test_icons.py` (fails if any copy differs). Claude TV 20;
    the tablet and the car get it with their next build.
  - Dec 26 23:18 the line again, on a blank screen: the NAS restarted twice in 6 min (other threads' pushes) and each
    start had ~1 min with no album (503 / 404), and its first scan left the HEIC out so the album's version flipped.
    ✓ How: the kept list (`/data/photos_list.json`) is served from the agent's first second; the HEIC reader counts as
    ready at start when it is on the disk; the TV (Claude TV 21) shows «مش قادر أوصل» only after 90 s of failing in a
    row (`QUIET_FAIL_MS`), keeping the photo / clock meanwhile. PREVENT: a NAS restart must never empty the album;
    test `test_a_nas_restart_doesnt_blank_the_album`.
  - (Asked by the cameras thread for him, Dec 26: no tvs thread exists.) The TV's live view showed 2 of 4 cameras, a
    different 2 each time: the Haier TV has two hardware video decoders. ✓ How (Claude TV 22, `LiveActivity`): at most
    `HW_MAX` = 2 tiles take the hardware decoder, the others and any tile that failed twice decode in software.
    Test `home-agent/tests/test_tv_live.py`.
  - «بابا وصل» on the TV (he asked Dec 26 through the car thread: «لما اوصل لاي مكان يتفتح خريطه علي ال TV … Pin بصورتي و
    فريده تتكلم»; the look of farida-car/arrive-mock.png): Claude TV 23 `ArriveActivity`, started by
    `tv arrive LAT LON SAY_BASE64 [TILES {z}/{x}/{y}] [PIC_URL] [AUDIO_URL]`: only while the TV is on (never wakes it),
    20 s, then finishes and the TV is back on what it showed; any key ends it at once. The light map is the NAS's own
    OSM tiles (none yet: the ground alone), his photo in a red pin, a white card with Farida's eyes and the sentence.
    The NAS side that calls it on a new arrival is the car thread's (`tv_note` / `farida_car.arrive()`). Claude TV 24:
    a tiles value ending in map.json is the house's own vector map (the tablet's arrive.js draw / words ported), with
    «© OpenStreetMap» on it.
- Clip copies whose sound changes format midway (Dec 17, «h264 copy failed … Error reinitializing filters» on the NAS's
  ffmpeg 5.1): `_h264` tries the sound chain, then the sound re-encoded with no filters, then no sound (the picture is
  what matters); a failure that isn't the sound stops at once. Not `-reinit_filter 0`: it fails on such a clip. ✓ How:
  the retries; logged «h264 copy of X: made on try N». Test: `ClipCopyRetries`.
- A memory tile with a black stretch (Dec 16 16:00: «cam3 الكاميرا بتفصل فيه و بترجع تاني فوسط المشهد»; the probe found
  16 s black in the memory tile, the relay lost the camera for a moment): `full_span` measures it (`_black_secs`, ≥ 3 s)
  and takes the camera's recording when it holds the span and is less black («tile X: memory had N s black…»);
  `remix_black_once` (`/data/remix_black_1216`) made the last 4 days' split screens with a black stretch again with every
  camera's tile cut fresh. Test `BlackTileTakesRecording`.

- The clip / live sound is a bar with − and + like the TV menu's (he asked Dec 17, «زي اللي فالتلفزيون»): 1..60,
  clips also «تلقائي» (0 = by each clip's loudness); a tap or a drag sends camset after 0.7 s. Test: `cams_tab_ui.js`.
- «متزعجنيش» (he asked Dec 17: by hours or by hand, block the sound or the sound and the picture): `/data/cam_dnd.json`
  (`cam_dnd`, `dnd_now`; devices act `camdnd` {manual, sched, from, to, hold: sound|all}; state `camdnd`). Only what the
  cameras put on the TV by themselves: «sound» = the event's live view (`_live_vol`) and the round's clips (`TVQ.auto`)
  at volume 0; «all» = no event live view, the clips are made for «الكليبات» but not played. What he opens from the app
  plays as usual. Tests: `CamDoNotDisturb`, `cams_tab_ui.js`.

## «الشبكة» tab; «الأجهزة» keeps only the house's devices (he said Dec 16)
- «شيل بقه من اجهزه البيت الكاميرات، واعملي tab برضو بحجات الشبكه كلها و شيلها برضو من الاجهزه، زي الراوتر، الشبكة،
  الاستهلاك»: the tabs are الرئيسية · السجل · الكاميرات · الشبكة · المتصلين · الإعدادات (narrower buttons so six fit).
- «الشبكة» (`netTab` / `bindNet`): the internet lines' bars (`homeLines`), خط النت (`devicesSheet("netq")`), على الشبكة
  (`netView`), استهلاك النت (`devicesSheet("usage")`), الراوتر (`hostMenu("router")`), الحاجات الممنوعة (`blocksSheet`,
  moved here from the settings); arrangeable (key `netrows`).
- Each row moves on its own (Dec 18 «عايز اعرف ارتب كل واحده من دول فالشاشه لوحدها بدل ماهما 2 category ولازم احركه
  كله علي بعضه bulk»، then «لا شيل ال titles خالص و خليهم كلهم 1 layer»): no titles on this tab; the lines card and
  each row (`.nrow`, ids line / net / usage / router / blocks) are items of `#netarr`, and the rows show as one card
  (CSS `:has(+.nrow)` squares the joined corners). While arranging, the box gets room at the bottom so the «تم» bar
  never covers the last row. Test `nettab_ui.js`.
- «الأجهزة» has no camera tiles (live, clips, cameras) and no network tiles (usage, on the network, the line, the router):
  TV, Yasmina, power, desk, tags, the computers. Their pages still open through `devicesSheet(then)` from the tabs and
  home; a page that needs the state and has none saved opens when it comes (`waitThen`). Tests: `tvtile_ui.js`
  (none of them in «الأجهزة»), `net_ui.js`, `netq_ui.js`, `blocks_ui.js`, `cams_tab_ui.js`.

## A device's name is one name everywhere (he said Dec 17)
- «لما ادوس دوسه طويله علي اسم اي جهاز اقدر اعمله rename و الاسم ده يسمع برضو عالراوتر … و يسمع ف شيت الاكسيل … fully
  sync … ميعملهاش كانها جهاز جديد». A long press on any device row («على الشبكة», «استهلاك النت»: `Rename.on`, `[data-mac]` /
  `[data-dev]`, 550 ms, the finger still) opens `renameSheet`; a plain tap still opens the row's menu. Devices act `rename`.
- The NAS keeps his names by MAC in `/data/dev_names.json` (`rename_device`, `dev_names()`, `_names_over`): every view's
  names (usage, network, hog calls, blocks, the 19:00 call) take his name over the router's. Everything else is kept by MAC,
  so a device's history (usage days, first seen, blocks, pauses) stays its own: a rename never makes a new device.
- Router: `_router_name_cmd` sets the device's name in `custom_clientlist` (the router's own client list; added when it
  isn't there) and, when it has an address reservation, its host name in `dhcp_staticlist` (letters, digits, -; dnsmasq
  restarted), `nvram commit`. A name he changes on the router's page comes back (`_router_names_check`, every 15 min from
  `watch_names` and hourly from `_usage_names`; `_router` = what was last seen there, a device the router newly lists is
  only remembered); a name the router missed is sent again. Names with < > " ' ` $ \ | ; & are refused (nvram / shell).
- His sheet «Home Network Devices» (a Claude Sheet: claude.ai/artifact/WUv9GgEDKFvRGF3wLL3vzF, column B = Device, C = MAC):
  the NAS can't reach it, so a Claude session syncs it with the `house` tool: `names` (every device, his names, and
  `sheet_last_sync` = what the sheet had last time), `rename` (by = sheet: a name he typed in the sheet), `sheet_seen` (the
  sheet's names after the sync). Rule: a sheet cell that differs from `sheet_last_sync` was changed in the sheet → it goes to
  the NAS (and so the router); otherwise the NAS's name is written into the sheet. A scheduled task does it (see «Where
  things stand» in CLAUDE.md). Tests: `DeviceNames`, `rename_ui.js`.
- The sheet's other columns show in the same sheet (he said Dec 18: «لما اعمل rename الاقي باقية ال fields اللي فال شيت
  ظاهره زي drop down menu for status»): «الحالة» (MAC type, D) and «القرار» (Decision, F) as dropdowns with the sheet's own
  options and colours, «الـ IP المحجوز» (A), «ملاحظات» (Issue, H), and live whether it is on now + its IP now (E / G).
  Kept by MAC on the NAS (`dev_fields`, `set_dev_fields`, `dev_info`; devices op `devinfo`, act `devfields`; a rename keeps
  them); synced with the sheet by the same rule as the name (`house` `names` gives `f` per device and `sheet_last_sync` per
  column, `fields` sets them from the sheet, `sheet_seen` takes {MAC: {name, ip, type, decision, issue}} + `_opts`). A
  decision is only written down: it does nothing on the router by itself. Tests: `test_sheet_columns_kept_by_mac`, `rename_ui.js`.
- The phone keeps a copy of every device's columns (he said Dec 18: «اعمل cach لبيانات الشيت و كل شويه sync»): `DevInfo`
  in app.js (localStorage `devInfo`, devices op `devinfos` = `dev_infos()`), refreshed 8 s after the app opens and every
  15 min; the rename sheet fills from it at once and then takes the NAS's fresh answer for what he hasn't touched.
## The ping over the period picked (he said Dec 18: «رسم ال ping فوق خليه يتحرك مع ال شهور»)
- «خط النت»: the chart follows the week / month / 3 months buttons: each step's usual ping (2 h / 6 h / a day) as the line,
  its highest as the faint area, the cuts as red bands; «بيتسجل من …» while the history is shorter than the period. The NAS
  sums each hour (`_ping_keep` → `/data/ping_hist.json`, written once an hour, 93 days; the hour in progress stays in
  memory) and sends `netq.hist` (`_ping_view`). Until there are two steps the last 20 minutes show as before.
  Tests: `test_ping_kept_by_hour_for_the_months`, `netq_ui.js`.
- A light timeline under it (he said Dec 18: «عايز timeline خفيف كده يظهرلي البينج كده امتي»): faint lines and marks by
  the span (every 5 min on the last minutes, day names on the week, Saturdays' dates on the month, month names on 3
  months), and a finger on the chart shows a thin line and «when · ms · highest» there (`pingSvg`, `scrub`; the sheet
  doesn't take that drag). Both charts (last minutes and the periods) share it.
## A dated chart over the power buttons (he said Dec 18: «اعملي رسم بياني فوق زراير الكهربا بالتواريخ زي اللي في الـ ping»)
- «الكهربا» now draws, above its week / month / 3 months buttons, a bar chart of the outages on a dated day timeline, so
  he sees at a glance how long each cut took (`cutsChart` in `powerView`): one bar per cut, its height = how long the cut
  lasted, placed on the same day axis as the ping chart; tap a bar and it tells him when that cut was and how long it
  lasted (`scrub`'s `at(e)` snaps to the nearest outage: «<date/time> · <duration>»). A caption says «دوس على أي عمود
  يقولك الانقطاع ده كان إمتى وأخد وقت قد إيه». It reuses the ping chart's timeline and scrub so both pages feel the same.
- He also said: «خلّي الانقطاعات في أي رسم بياني باللون الأحمر». Outages are red everywhere now — the ping chart's cut
  bands (`.pingchart.per rect.cut`, a clearer `rgba(242,68,58,.42)`) and this chart's bars (`.pingchart.cuts rect.cutbar`,
  solid `--red #f2443a`). `--red` is the one red used; traffic-kind hues never clash with it.
## On-prem first: the house doesn't hang on anyone's service (he said Dec 16)
His words: «الهدف بتاعي اني اخلي كل حاجه قدر المستطاع on prem بحيث لو حصل اي ظروف و مثلا اشتراك كلود اتقفل او اتسرق او حتي
الانترنت قطع . يبقي معظم الخدمات شغاله عادي on prem … مش عايز مثلا github يبقي عائق لانه cicd فوظيفته التطوير فقط».
- Accepted: reaching the house from outside needs the internet and Tailscale. GitHub is for development (pushes, CI)
  only, never something the house waits on to run. Every new feature works from the NAS first; an outside service
  is a fallback, not the way.
- Done (Dec 16):
  - Call logs go from the phone straight to the NAS (`LogOutbox.post` → signed `POST /cc/in/log`, `lan_post` "log"),
    ntfy only when the NAS can't be reached; both ways go through `_take_call_log` (kept once by call id + ts,
    `_LOG_SEEN`, loaded from the month files at start). Test `CallLogOnPrem`.
  - The router / PC menu (`HOST_MENU`'s 4th field): router «حالته» (uptime, line, VPN, memory, devices: `ssh router`),
    «مين متوصل؟» (the «على الشبكة» page), «ريستارت» (`ssh router reboot`, logbook), PC «حالته» (ping), «صحّيه»
    (Wake-on-LAN from the NAS and `ether-wake` on the router, `_wol`) are done by the NAS itself: devices act `host`
    {host, do} → `host_do`. What it can't do (speed test, PC lock / sleep / restart / shutdown) stays a written request
    to Claude. Tests `HostMenuOnPrem`, `nettab_ui.js`.
- Already on-prem before: the phone's UI (from the NAS's copy, `WebSync`), commands / answers / the house's calls on
  the Wi-Fi and Tailscale (`/cc/in`, `/cc/out`), cameras, clips, Claude TV, the live view, usage, blocks, pauses.
- What still needs someone (the plan, in order):
  1. ntfy: the -diag topic (for the cloud Claude) and calls when he is away without Tailscale.
  2. GitHub at run time: the NAS's own update and `webapp_mirror` (pull from GitHub), the TV's APK, the phone's APK
     check (`app.js` OTA). Next: the NAS keeps the repo / dist files and serves them; GitHub only pushes to it.
  3. Claude (the subscription): fix_problem, full_check, naming, written requests, broken-call follow-ups. Next: known
     fixes from `prob_solved` re-run without Claude; common written requests matched locally; a local model (ollama on
     the Dynabook, if he keeps it on) for text jobs and naming.
  4. Gemini (the call's voice, Google): the fallback today is the buttons and the phone's own voice. A local voice is
     a later step (quality is the question; ask him).
  5. Outside our hands: the desk's Adafruit feed / portal (his desk project: no changes), SmartThings tags, Yasmina's
     cloud, Tailscale's control plane (accepted).

## The app in English (he asked Dec 16: «يخلي ال app كله انجليزي بكل تفاصيله»)
- Settings → «اللغة» → العربي / English. English = every word on screen, numbers and dates (en-GB, Latin digits),
  left-to-right layout, the call voice speaks English (Farida / Farid), the voice sample, the NAS's Claude writes its
  summaries, questions and HOW: / PREVENT: in English. The choice is on the phone (`localStorage.lang`) and on the NAS
  (`/data/lang.json`, devices set `lang`, `owner_lang()`, `LANG_EN_RULE` added in `_run_claude`).
- How: `web/app/i18n.js` translates the page as it is drawn (MutationObserver on text, placeholder, aria-label, title,
  alt; `[data-noi18n]` is left alone): exact map, numbers as `#`, templates with `{}`, split on separators, symbols around
  the core kept; what it doesn't know goes to Gemini once (batched, cached in `localStorage.i18nAI`). The dictionary is
  `web/app/en.js` (generated). The app code stays Arabic; never write English-only branches for text.
- Adding text: `python3 tools/i18n_extract.py` lists new Arabic units → translate them into a JSON file {arabic: english}
  → `python3 tools/i18n_build.py that.json` (merges into en.js, which is the store; `tools/i18n_manual.json` holds the
  number / unit patterns and names).
  Check: `sh web/tests/run.sh` (`lang_ui.js`: every tab, settings and «الأجهزة» with no Arabic left) and the audit:
  `for t in web/tests/*_ui.js; do I18N_AUDIT=/tmp/miss.jsonl node $t; done` (no file = nothing missed; tests that look
  for Arabic words fail in audit mode, that is expected).
- The NAS's copy of the app follows the manifest (`_webapp_files`): a new file in web/app reaches the phone at home
  without an agent change. Native text (notifications, the phone's own voice / listening) follows `Native.setLang`
  (APK 41).
- The logbook and the callers in English too (he said Dec 17): the NAS's house_event lines are matched by templates in
  `tools/i18n_manual.json` (device «سحب # ميجا في ربع ساعة», lines, desk, «اتعرف إيه هي», motion…), checked against
  real lines by `web/tests/i18n_lines_ui.js`; free text (what a call said, a caller's own name) goes to Gemini: the light
  model first (gemini-flash-lite-latest since Dec 23, the 2.5 ones answer 404; so the calls' quota is safe), what was missed while it couldn't answer is kept and
  asked again, a batch that comes back wrong is asked one by one.
- Still Arabic on his phone in English (Dec 17, 6 screenshots: a log row's reason, callers' names, «آخر فحص», the hog
  call's text, «3 حاجات في النت», «أيوه اعملها»). Fixed: a log row's reason is translated before it is cut to 140
  characters (`shortReason`; cut first, no template matched it); templates for the hog / day-hog calls, lines, top-up,
  containers, «# حاجات في النت», «مراقبة {}», «مراجعة الـ {}», «فحص الـ {}», «آخر فحص {}». Why Gemini left the rest
  Arabic is reported: `i18n.js` `report()` → `I18N.onReport` → devices set `app_diag` → `-diag` «app: i18n: …» (no key,
  http status + Google's message per model, a wrong-shaped answer, once «ok: Gemini translated N»), each at most once in
  20 min. Read it before guessing.

## Callers' colours (he said Dec 17)
- Each caller's icon has its own colour (`CallerHue`: the least-used of 12 hues, not red / green, kept in
  localStorage callerHue); the topic chips under a caller (قرارات / أعطال / تقارير / تنبيهات) are quiet outlined pills
  with a light tint when on, so they don't drown the caller's colour.

## The TV's menu (he said Dec 15)
- «زرار الصوت مش بيعلي و يوطي، بيعرض بس الحاله»: `tv vol N` checks the set. When the TV didn't take it, `tv vol N`
  presses the remote's volume keys for the difference, a few first, so a TV that ignores them isn't flooded.
  `tv_vol_set` answers with what the TV really is after. A set that landed by the keys or didn't land goes to the
  cameras log as «tv volume: asked N, now V (…)». Tests: `test_tv_sh.py` (a pretend TV) and `TvFromTheApp`.
- «شيل الحجات اللي ليها علاقه بالكاميرا»: the TV's menus (on, off and the home shortcut) have no camera items.
  «كليبات الحركة على التلفزيون» moved to «الكاميرات» (`#cmclips`).
- His apps are glossy discs in the TV's menu: Plex, Prime Video, شاهد and YouTube (`TV_APP_ICONS`; the row
  `tvapps` is arrangeable). A tap sends act `tv_app`. `tv_app_open` turns the TV on first when it is off, opens the
  app by its package (`tv_apps`, from `tv pkgs`, kept a day in `/data/tv_pkgs.json`), checks it came to the front, and
  logs «tv app X (pkg): up». A live camera view on the TV stops first. The state's `tv_apps` lists only the apps the TV
  has.
- While the NAS hasn't answered yet, a tap on the TV opens its menu at once: on, pause, apps, off. Before this he was
  stuck on «بجيب حالته» with no menu.
- «كمّل اللي كنت بتتفرج عليه» (he asked Dec 15: the last things he watched, as on the TV's home screen; a tap turns
  the TV on and goes on from where he stopped). The TV doesn't give its «continue watching» to adb: probe «tv-recent»
  got no rows for watch_next or preview. So it comes from his Plex server on the NAS. `plex_recent` reads its
  Continue Watching (small posters as data: URIs) for devices op `tv_recent`. Act `tv_resume` calls `plex_resume`:
  it turns the TV on, opens Plex, makes a play queue and sends playMedia at his offset to the TV's Plex app (the
  companion port 32500). It checks that the server's sessions show the item. When no player answers, it opens the
  item's page (`tv openuri plex://server://…`) and says to press play. Logged as «plex resume N: playing (by remote
  …)». The token is read once from Plex's Preferences.xml over `ssh nas` into `/data/plex.json` (0600) and never
  logged. Probe «plex» (`house diag` + mac `plex`). Prime Video, Shahid and YouTube keep their history inside their
  apps with no way in from outside, so they only have the app icons. UI: posters with a progress bar under the apps
  in every TV menu (`tvrecent`, arrangeable). Tests: `PlexGoesOn` and `tvtile_ui.js`.
  Dec 15 22:43 his taps didn't play: the TV's Plex app doesn't answer as a player on port 32500. Now `plex_resume`
  opens the item with the app's own link (`tv openuri <link> <pkg>`: plex://server://…, then app.plex.tv), presses
  play (then OK for a «resume?» question), and checks the server's sessions. Each step is logged with what came to the
  front; when it stops, the words on the screen are logged too (`tv ui`).
- Prime Video («ناقص prime»): its «continue watching» is only on the TV's home screen. `tv_home_probe_once` reads
  the home screen app, Plex's and Prime's links, and the home screen's cards as words with their places
  (`tv ui`, read-only, the first time the TV is on its home screen anyway). Probe «tv-home».
- The NAS's own lines can be read from the connector with `house` `diag` (or `log` + mac `diag`); `diag` + mac
  `<name>` gives a one-time probe's whole answer from `/data/<name>_probe.txt` (e.g. `tv-recent`, `lag`). They are kept in
  memory, so this works even when -diag on ntfy stops because the day's posts ran out. A refused home-network tap is
  logged with why.

## Tailscale on the NAS stays on (Dec 15)
- The Claude Call and Yasmina connectors and the app away from home come to the NAS through Tailscale (funnel). Dec 15
  00:30 the house's internet was back but «nas» was grey in his tailnet, and both connectors timed out.
  `tailscale_guard` (1 min after start, then every 5 min; house action `tailscale`) asks it: a stopped container gets
  started, and if it is offline twice running it gets restarted (≤ 1 per 30 min). Each step goes to cam_log and -diag with
  what it said after. The first check writes the whole picture (funnel, log) to `/data/ts_probe.txt`. Test:
  `TailscaleGuard`.

## Tailscale lives inside the app (he chose it Dec 15, «option 2»)
- He said the Tailscale app kept closing on the phone. APK 40 carries Tailscale itself (tsnet, `android/tsn`, built
  into `android/app/libs/tsn.aar` by gomobile; see `android/tsn/README.md`). The phone joins his tailnet as its own
  node «farida-phone», with no VPN and no system permission; `ListenService` starts it, `Ts.base()` gives `Lan.fetch`
  a 127.0.0.1 port that goes to the NAS through it, and when it is not running the old way (the Tailscale app's
  address, then ntfy) is used as before.
- APK 40 closed itself a second after opening, every time (he said Dec 15): the Go library crashed inside the app's own
  process. APK 41 runs it in its own process (`TsService`, `android:process=":ts"`): the app only talks to it on
  127.0.0.1:47219 (`/state`, `/forward`, `/logout`) and never loads the library. A Go crash goes to
  `files/tsnet/crash.txt` (`debug.SetCrashOutput`); after two early deaths it is not started again, and the settings
  row shows the error with «دوس تجرّب تاني». Never load tsn in the app's main process again.
- APK 41 on his phone showed why: «panic: no safe place found to store log state» (logpolicy.LogsDir: an Android app
  has no HOME, /tmp or /var/lib). APK 42: `Start` sets TS_LOGS_DIR, HOME, TMPDIR, XDG_* to folders under files/tsnet
  and chdirs there; reproduced and fixed on Linux as an unprivileged user with no HOME / TMPDIR. A new APK version
  clears the old crash and tries again by itself.
- One login only: «الإعدادات ← الاتصال ومساعد البيت ← Tailscale جوه البرنامج», tap, sign in with his Tailscale
  account. The login stays in the app's files. To stop it expiring, «Disable key expiry» on farida-phone in the
  Tailscale admin (his choice, not done by me).
- Away from home the page waits for the slow route (Dec 21: at work on mobile data, 3 hours of «الـ NAS مش بيرد» and
  «مش لاقي الـ NAS» while the NAS was fine): the APK's `Lan.fetch` tries the Wi-Fi address, then its own Tailscale over
  a relay, ~10 s; the page's `Lan.req` gave up at 4–8 s, and since the APK's listener kept reading the NAS, the NAS
  kept its heartbeat off ntfy. `Lan.req` now waits max(ms + 12 s, 20 s) unless the NAS answered on the home Wi-Fi in
  the last 3 min. Test: `web/tests/away_slow_ui.js`.
- That wasn't all (Dec 21, he turned the Tailscale app on and it worked at once): the app's own Tailscale (tsnet in
  ":ts") was stuck since the phone left the home Wi-Fi; an app's tsnet gets no word of a network change. APK 44:
  `ListenService.watchNet` (default-network callback, ACCESS_NETWORK_STATE) starts it afresh 4 s after the network
  changes (`Ts.restart`: ends the ":ts" process, forgives `early_deaths`, at most every 30 s) and tries the home Wi-Fi
  again at once; `Lan.fetch` → `Ts.note`: no answer through it for a minute (and logged in) = start it afresh (at most
  every 5 min); a stuck «Running» falls back to the Tailscale app's address. `tsState` has `restarted` (when, why).
  Test: `android/tests/test_ts_recover.py`.

## Repair, not reports
- Fix it yourself and check it worked (-diag / log / state). A problem fixed shows ✓ with how it was fixed, and the
  way is kept (`/data/prob_solved.json`).
- **Looking has its own tool** (Dec 28, he said of the «Allow once» cards «بتعطلني و بتضيع وقتي … شوف حل نهائي»): `house_look` (`mcp_server.house_look`, `agent.house_look`) gives the answers that change
  nothing and carries `readOnlyHint`; `house` stays as it was. The hint is a promise: an action goes on `LOOKS` / `LOOK_FARIDA` only after every path through it was read (no file written, nothing
  sent or started, no device asked), and what isn't there is refused in the code. No permission was loosened for it. Test: `test_house_look.py` (watches every write, process, connection and thread).

## The old LG TV, made useful without new hardware (he asked Dec 18)
He sent his LG 47LA7400 (NetCast, 2013, SW 04.28.18) and said: make it modern, software only, no android stick; then
build it a portal «زي الـ native appz» that shows up first thing, and run the cameras and more from it.
- The verdict (a verified research pass + a live probe, Dec 18): NetCast **cannot** become webOS or Android — different
  silicon, no official or community path, and 04.28.18 is already the last firmware (LG ended NetCast ~2016). Rooting
  tools (RootMyTV, DejaVuln, the Homebrew Channel) are webOS-only and say so; OpenLGTV was for 2009-11 Broadcom sets.
  So "modernize" can only mean working **with** NetCast. It gives us three real handles, all on-prem: its 2012 WebKit
  browser, a DLNA MediaRenderer (NetCast 4.0 DMRplus), and the legacy UDAP remote API on :8080. The whole plan uses
  those. It is on the LAN by its **Wi-Fi** MAC `10:08:c1:50:31:29` (the CC:2D:… on its screen is the wired one), so
  `_lgtv_ip` matches both MACs + the router name `LG-TV`, newest-online first, else the last IP (`/data/lgtv_ip`).
- The portal = a plain-HTTP page the NAS serves on the LAN at `http://<NAS>:FACE_PORT/tv` (`home-agent/tv_portal.py`,
  `PORTAL_HTML`). Plain HTTP because the TV's TLS is frozen at 2012 (modern HTTPS fails); written to 2012 web standards
  (ES5 only — var/function, XMLHttpRequest not fetch, CSS 2.1 table layout, 1280×720, driven by the remote's arrows +
  OK). The cameras show as JPEGs refreshed ~1.3 s (the browser can't play HLS): each is made on demand by the NAS from
  the last seconds it keeps in RAM (`_cam_jpeg`, `/cam/<name>.jpg`), written to tmpfs, never the NVMe, and only while
  someone is actually looking. `/cams.json` lists them. These three routes answer on the LAN face only — the outside
  door (OUT_PORT) never serves them (test `LgTvPortal`). A camera name is stripped to letters/digits (no path escape).
- "Native, first-thing" (NetCast can't deep-link the browser to a URL — `AppExecute` only opens it on its home page):
  so set the browser's **home page** to the portal URL once, pair the NAS with the TV once, then the NAS opens the
  browser by itself the moment the TV comes on (`watch_lgtv`: off→on edge, 8-23 only like the other TV, once per
  power-on). Off until he has done the setup and turned it on (`house lgtv autolaunch on`); state kept in
  `/data/lgtv_power.json`, written only on an on/off edge so the NVMe stays quiet.
- Pairing (one time, survives reboots, never a key typed in chat): `house lgtv pair` → a 6-digit key shows on the TV →
  he reads it to me → `house lgtv pair <code>`. Kept on the NAS only (`/data/lgtv_key`). Then `house lgtv`: `key <n>`
  (any remote key), `apps`, `browser` (open the portal), `url` (the address to type + set as home page),
  `autolaunch on|off`. Reading a stored key before each burst (`_udap_ready`, cached 90 s).
- Casting still works too (`house lgtv play <url>` / `clip`): it is a DLNA renderer. Dec 18 it set the URI but dropped
  to STOPPED — fixed by sending the DLNA contentFeatures on the protocolInfo and giving Play a longer timeout (NetCast
  delays the Play response while it buffers).
- DLNA port discovery (Dec 18): NetCast serves its UPnP device description on a port that **changes between boots**
  (seen :1521, then :1717 / :1807), so the old hardcoded `:1521` made casting and volume fail the moment the TV
  rebooted onto another port. Now `_lgtv_dlna_urls(ip)` reads the description URL from the SSDP `LOCATION` header,
  fetches it (reading enough bytes, `n=20000`, to reach the service list — `_http_peek` gained an `n` budget),
  and `_dlna_services_from` pulls the AVTransport / RenderingControl `controlURL`s out of it (made absolute against the
  description's host:port); `:1521` is only a last-resort fallback when no SSDP answer comes. Cached 10 min. Tests:
  `LgTvDlnaDiscovery`.
- The «LG TV» tile (Dec 18, in «الأجهزة»): its own tile next to «Haier TV», with everything he can do to the set —
  افتح الشكل الجديد (`lgtv browser`, opens `/tv2`), ابعت آخر كليب (`clip`), صوت أوطى / أعلى (relative: the NAS reads the
  volume over DLNA then nudges ±4, since NetCast has no step verb), خلّيه يفتح لوحده / بطّل الفتح التلقائي
  (`autolaunch on|off`), وقّف العرض (`stop`). Each button sends `devices act what=lgtv v=<verb> [arg=…]`, routed through
  `lgtv_cmd` on the NAS (relative volume handled in the act branch). Test: `LgTvAct`.
- The old Haier Android TV tile is renamed «Haier TV» everywhere (the tile, both its on/off menus, and the home
  «Haier TV» shortcut) now that there are two TVs — a device's name is one name everywhere. Tests: `LgTvProbe`,
  `LgTvDlna`, `LgTvPortal`, `LgTvUdap`.
- He wasn't happy with the plain portal and asked (Dec 18): can't we format it and put a better system? No — the set is
  locked (signed firmware, locked bootloader, no OS exists for its chip; a factory reset only restores the same NetCast).
  I laid out the real trilemma (pick two of software-only / modern-looking / snappy) and **he chose: the NAS renders a
  modern interface and streams it to the TV as video.** So the brain moves to the NAS; the TV is just a screen + remote.
- The live dashboard (`home-agent/tv_stream.py` + `_TvHub` in `agent.py`, route `/tv2`, served Dec 18): ONE ffmpeg
  composites the cameras (real, smooth video) into a modern dark frame and keeps the latest JPEG in RAM. The frame's
  modern look (rounded camera windows, soft shadows, header/footer bars) is a **pre-rendered PNG with transparent camera
  holes**, overlaid on the video by ffmpeg — so the NAS needs no browser and no SVG/Arabic fonts. Those PNGs are baked
  base64 in `tv_assets.py` (the container image ships only *.py; the Dockerfile `COPY *.py` and the self-update both skip
  binaries), regenerated offline by `tools/tv_chrome_gen.py` (which rasterises SVG→PNG with a librsvg ffmpeg the NAS
  doesn't have). The TV's ES5 page shows the stream full-screen (polls `/tv2/frame.jpg`, guaranteed; or multipart
  `/tv2/stream.mjpg` with `?s=1`, smoother if the 2012 WebKit supports `x-mixed-replace`) and draws the clock, labels,
  hints and **selection highlight** on top as HTML — so Arabic renders in the browser and the highlight moves instantly
  with no round-trip. Arrows move the highlight (browser-side), OK → one camera full / Back → grid (`POST /tv2/view`
  switches the ffmpeg layout). ffmpeg runs **only while the TV is fetching** (stops 12 s after, spares the CPU) and
  restarts itself if it dies. Everything is in RAM (frames) or the ring tmpfs (chrome); nothing is written to the NVMe.
  LAN face only (the outside door serves none). The old portal (`/tv`) stays as a fallback; pressing **٢** on it jumps to
  `/tv2`. Layout maths and the chrome are shared so the PNG windows always line up with the ffmpeg overlay. Test `LgTvStream`.
- Why not headless Chromium on the NAS (the obvious "render a web app and stream it")? The container is `node:22-bookworm-slim`
  + apt ffmpeg — no browser, no Pillow, and the .py-only update path can't add system binaries. ffmpeg-composites-a-PNG
  gives a modern look with what's already there, and true smooth video for the cameras (a browser screenshot loop wouldn't).

## «فريدة» on the tablet (he asked Dec 19)

- **«فريدة كار» is built with every tablet build** (Dec 26; asked on the phone, he said «ادمج كله زي ما هو»): `-Pcar` = the same Farida as `com.claudecall.faridacar`, `farida/ship-car.sh` makes it (it checks the number and that the
  signature is the box's), `Updater.java` takes it from `dist/farida-car*` only. In it `CarDebug.java` turns USB and wireless debugging on again at every start and whenever something turns them off; two switches in `CarSettings.java` stop
  that («افتحي إعداداتك»). He was told that this leaves a door open on the box. It never runs on the tablet (`Car.on`).
- **She dresses for the moment, and a tie is for work only** (he said Dec 26 «فريده بتلبس جرافته بالغلط واحنا فالبيت او حتي بره البيت لكن مش فالشغل / المفروض تلبس اكسسوارات و تغير شكلها حسب الموقف و المكان و اللي بتكلمه و تبقي
  متجدده علي طول مع الحفاظ علي شخصيتها الرئيسيه»; build 128, 25.7, `wardrobe.js`). Why it was wrong: «not surely home» (`Office.away()`, which keeps the house's things safe) was taken for «at work». Now `Office.kind()`:
  WORK = a network he said it on («إحنا في الشغل») or one she was on for 90 minutes on three working days (Sunday-Thursday, 8-18; one long visit is not work, a phone's hotspot is never a place); on mobile data only when he says so, for 4 hours and till the connection changes; HOME also when the house answers from outside on his own
  Wi-Fi; else OUT. A tie, a bow tie, a badge: never at home or outside (`wardrobe_test.js` counts them). The rest by who is in front (a girl, a boy, him, family, a guest), the weather (outside and in the morning), night, a birthday, new year's
  night, the reading game; 40 minutes each, the one worn longest ago next, in its next colours. Her eyes, their colour and place are never touched; alone for 5 minutes = her own face; nothing on in a meeting, when ill, under a move or a game's face.
  By voice: «غيري لبسك»، «البسي طاقية»، «اقلعي اللي لابساه» (off for 2 hours), «إحنا مش في الشغل» (never work there again). She changes nothing in the middle of a talk, nor on half a sentence. The network's mark is ten letters made on the tablet, and never leaves it. This replaces «a tie at work» of build 10.
- **Every new face gets a profile** (he said Dec 26 «فريده تابلت مش بتعمل بروفايل للناس الجديده اللي بتشوفهم»; build 127, 25.6). Why it stopped: «new» meant no look of anybody she knows came near (< .30), and with
  300 / 166 / 75 looks (the ceiling he set on Dec 22) one of them is always near by chance: measured on the house's own looks, each person taken out in turn, 0 of 100 were kept, and one that was kept was joined to
  somebody of the house at once. Now each person's MIDDLE (the mean of their looks) decides, beside the best look: guests kept 100 of 100, the house's own people taken for new 0-4 of 100 looks. A name needs the middle too,
  joining two people needs both middles, and who stands where somebody stood loses that one's name after three far looks. NEVER go back to «the best of all looks» alone while people keep hundreds. A relative
  who looks much like a child of the house may still be taken for them. `house farida faces` = the measurement (numbers only); heartbeat `nwf` = who stayed and wasn't kept, by why. Tests `faces_test.js`, `faces_ui.js` 127.
- **Birthdays and ages** (he said Dec 26: «سجل عيد ميلاد كل شخص عشان تعرف لما عيد ميلاده يقرب و تعرف سنه كام سنه فتكلمه باسلوب مناسب»; build 124, 25.3): each person's date is kept at home
  (`home-agent/farida_bday.py`, /data/farida_bday.json, mode 600; the year may be missing). Said to the tablet («افتكري عيد ميلاد … يوم … سنة …») or to his phone's Farida, or by op `farida_bday`
  {id, d} from his people page (the field itself belongs to the mobile thread, not made yet). He sets anybody's (his face there now, or his phone); somebody else only their own, once: a child never moves
  a date. She gets the age with whoever is in front and how to talk at that age (`MindCore.style`: up to 3, 4-6, 7-9, 10-12, 13-17; his own «تتعامل معاه ازاي» stands beside it); up to 13 = a child
  everywhere. The day itself: «كل سنة وإنت طيب» in her hello. He is reminded in her hello a week, three days, a day before and on the day, once a day (`nearDays`). Counts only in logs; forgetting a
  person forgets the date. Tests `test_farida_bday.py`, `mind_test.js`.
He formatted his Huawei MatePad for her alone: «زي اليكسا بس اسمه فريده … عين وودان و لسان و شاشه عرض … عيون تعمل
expressions شبه Emo … خد full access علي الجهاز», «المشروع ده مهم جدا بالنسبالي و عايزه يطلع روعه»; then «ال interface
بتاعها يتغير لساعه المكتب و … ال weather condetions او حتي تعرضلي الكاميرات», with a photo of his flip clock.
- The app is `farida/` (package com.claudecall.farida, minSdk 24, the phone app's keystore; build from the repo root
  `android/gradlew -p farida assembleRelease -PversionCode=N`). A WebView whose page is the APK's own assets at a fake
  origin `https://farida.app/` (`MainActivity.shouldInterceptRequest`: never `null` for that origin, or the request
  would go to the real internet); `https://farida.app/nas/<path>` is fetched in Java from the NAS (`Nas.java`: finds it
  by asking `/cc/ping` across the Wi-Fi /24, no address to type). The tablet itself never calls the internet: the
  weather and her updates come from the NAS.
- The screen (`assets/index.html`, `style.css`, `app.js`), three places:
  the clock = a flip clock like his (Oswald digits, the hour without a leading zero, AM/PM top-left of the hour card,
  seconds bottom-right of the minute card, the top half falls and the new bottom half lands with a small bounce), the
  date in English («Saturday, 19 December»), the weather now (icon, temperature, condition, H / L), now + the next 5
  hours, a «Cameras» button, and her eyes small above the clock;
  the weather page (a tap on the weather or a swipe left; × or a swipe right back, by itself after a minute): now big,
  humidity, wind with its direction, UV, air / dust (AQI), sunrise, sunset, the next 24 hours as a curve, the week with
  a range bar coloured by temperature; the weather icons move a little (rays turn, clouds drift, rain falls);
  her face full screen (a tap on her small eyes; back by the time chip or after 45 s). She starts in her face (wakes
  up), then the clock.
- Her eyes (`face.js`): one shape per eye drawn by us (a superellipse outline sampled across the eye, the lids and the
  happy ∩ morph on it; EMO's look, never Vector's code (DDL) or RoboEyes (GPL)), a soft glow (a blurred quarter-size
  copy), springs on every number, a blink every 3–10 s, quick darts, eye contact with short look-aways when the
  camera sees someone (`senses.js`, 1€ filter), sleepy then asleep when nobody is there (30 min by day, 2 min at
  night), dark + still = asleep; 24 expressions (happy / joy = ∩ arcs, a wink = one thin arc, sad blue, angry red,
  love = hearts, dizzy = spirals, …). `?face=<name>` holds one, `?demo` cycles them. Sounds only in her full face. Asleep in any way, any touch wakes her (24.72).
- Light: 23:00–06:00 the page dims and the brightness is .15; asleep .08 by day, .02 at night; otherwise the
  tablet's own setting (`FaridaNative.brightness(-1)` = `BRIGHTNESS_OVERRIDE_NONE`). Never the screen fully off.
- The NAS (`agent.py` «Farida» section, LAN face only, never the outside door): `/farida/home.json?v=<build>` =
  `{t, weather, wx_at, app, cams:[{n,l}]}` (`_wx_refresh`: open-meteo now + 24 h + 7 days + air quality, ≥ 15 min apart,
  dropped after 6 h without internet; the TV screensaver's weather follows it); `/farida/cams.json` = the camera links
  (relay; they carry passwords) only for the paired tablet: the first tablet that asks with an `X-Farida-Key` header
  pairs (TOFU, its sha256 in `/data/farida.json`), any other gets 403 and a -diag line; `/farida/app.apk` = her newest
  build (`dist/farida.apk` + `dist/farida-version.json`, taken from GitHub every 30 min into `/data/farida.apk`).
  `house farida` = state; `house farida pair` = forget the tablet so the next one that asks pairs. The page's JS never
  sees a camera link; the Java logs camera names only.
- Cameras: «Cameras» opens `CamsActivity` (libVLC like Claude TV: every camera over RTSP from the NAS relay, the same
  grid; a tap = that one full screen with its sound, a swipe = the next one, × closes; closes itself after 10 min).
- Updates: the page hands `home.app` to `FaridaNative.update(v)`; a newer build streams from the NAS into
  PackageInstaller (silent once she is device owner, else Android asks once). To ship: build with a higher
  `-PversionCode`, copy to `dist/farida.apk`, bump `dist/farida-version.json`, push; also send `Farida-N.apk` in the
  chat for the first install.
- Full access = device owner: `adb shell dpm set-device-owner com.claudecall.farida/.Admin` (needs no accounts on the
  tablet, no Huawei ID, and USB debugging on); then `Owner.apply` grants the camera / mic, turns the lock screen off,
  makes her the home app for good and keeps the screen on while charging. Until then: pick her as the Home app and
  allow the camera / mic once. HarmonyOS NEXT can't run an APK at all (HarmonyOS 2–4 can).
- **One place for settings: his phone** (he said Dec 19 «اي مفاتيح او حاجه تحتاجها ليه تاخدها من برنامج فريده بحيث يبقي
  ال settings كلها واحده و مركزيه عندي»). The tablet has no settings screen of its own and nothing to type: whatever she
  needs comes from his phone app («فريدة», Claude Call) through the NAS, which hands it only to the paired tablet on the
  home Wi-Fi (like the camera links). Today she needs no key at all (weather, cameras, updates come from the NAS); her
  voice later takes the Gemini key the phone app already holds, the same way, never a second copy he has to set.
- **Talking to the tablet = talking to Farida, with no call** (he said Dec 19, on his phone's hotspot during a power cut:
  «ادخل عالواي فاي بتاع التابلت و سطبه. انا فضيلك التابلت بالكامل و عايزك عندك كامل التحكم عليه و عندك نفس القوه اللي عند
  فريده. المفروض لما اكلم التابلت كاني بكلم فريده بالظبط بس مش غير اتصال و بتفاعل اكتر و هيبقي عندها ودان شغاله طول م ال app
  مفتوح عالتابلت»). So: the tablet's voice is the call's فريدة exactly (the same persona, voice, Egyptian rules and
  lessons, the same tools and power over the house), but face to face: no ringing, no call screen, her ears on the
  whole time her app is open, more interactive (her eyes and face react, she can show things and look through the
  camera). The tablet is emptied for her: cloud Claude has full control of it (commands, updates, her screen), also
  while the NAS is off. Her persona and tools come from the same code as the call's, never a copy that drifts.
  He sharpened it the same day (photo of build 1 on the tablet): «عايزها تسمعني و تتفاعل معايا و لما اكلمها تتكلم زي
  فالمكالمات ب gemini api. اما الاصوات الحاليه فدي تعملها منها لنفسها او عند الحركات زي اللمس و الرج و الحجات دي». So
  her talk is Gemini Live (the call's API, model and voice); the little sounds she makes now are not speech: she keeps
  them only for her own moods and for touch, shake and the like, never in place of an answer.
- **Farida is a living someone, her home is her face, her screens come when asked** (he said Dec 19, answering how to
  build Farida 2): «الزراير و الضغط علي حجات فالبرنامج بتاع فريده مش افضل اسلوب فبفكر اخليها زي نظام ال gadget فالساعه يعني
  كانها شاشات كتير كل شاشه لوظيفه و انا ممكن ابقي ارتبهم بعدين شاشه مثلا للكاميرات و شاشه للساعه و التاريخ و هكذا بس ال
  Home screen تفضل لفريده و حركاتها و لما اطلب منها حاجه تعمل animation لذيذ كانها بتجيب مثلا الشاشات دي عندها و بعدها
  اشوفها كامله. انا عايز احس انها شخص كامل عايش معايا و بيتفاعل يعني مثلا اول ماتشوفني تعرف اني انا … ال owner بتاعها و
  تناديني بالاسم اللي احبه مثلا و تفتكر الكلام و تسمعه و لو شافت حد جديد تساله انت مين و تعمل حركات تفاعليه بقه تتناسب مع
  المواقف يعني لو حد غريب تعمل نفسها بوليس و في سارينه و كده لحد ماتعرف اسمه و بعد كده لما تشوفه تسلم عليه هوا كمان. حد
  قالها هاتي بوسه تتكسف. قالها بحبك او اي حاجه كده مثلا تعمل عنيها قلوب و هكذا». So: (1) no buttons to drive her:
  her home screen is her face and her moves; every function is its own screen (a «gadget»: the clock and date, the
  weather, the cameras, …) that she brings in with a playful animation when he asks for it (by voice), shown full,
  in an order he can arrange later; (2) she knows people: she recognizes the owner on sight and calls him by the name
  he likes, remembers what was said; a new face gets «انت مين؟» with a playful police act (siren, flashing) until she
  learns the name, then greets that person by name next time; (3) her face answers the moment: «هاتي بوسة» → shy
  (blushing), «بحبك» → heart eyes, and so on. Tracked files never hold the real names she learns (they stay on the
  tablet / NAS).
  What she remembers goes under the person IN FRONT only (build 9, Dec 20; he takes her to work): a face she doesn't
  know is never taken for the owner, so «افتكري …» from a colleague files nothing under his name (`faces.js` `front()`:
  a known face, else nobody; with nobody in front the owner only if she saw him in the last 10 min). Test: `faces_ui.js`.
- **Her updates reach the tablet directly** (a basic rule, he said Dec 19: «عايزك تبعت التحديثات direct بنفس اسلوب فريده
  اللي عالموبايل لان التعامل مع التابلت ده فال share صعب جدا فدي قاعده اساسيه»). No APK in the chat for the tablet: the
  new build goes to GitHub's dist/ and Farida takes it herself, like the phone app's OTA: from the NAS on the home
  Wi-Fi (build 1 already does this), and from build 2 also straight from GitHub raw when the NAS can't be reached
  (hourly, and at once on a ping from cloud Claude), installed silently once she is device owner.
- **Her updates install fully by themselves, whatever the update** (a basic rule, he said Dec 19: «انا عايز التثبيت يبقي
  اتوماتيكي بالكامل دي قاعده اساسيه من غير اي تدخل مني مهما كان نوع التحديث»). Android lets an app install with no tap
  only as device owner (Owner.java: `dpm set-device-owner`, once, over adb, no accounts on the tablet) or, on Android 12+,
  when it is already the installer of record of itself (`USER_ACTION_NOT_REQUIRED`, Updater) — both are in the APK; the
  NAS also installs over adb whenever the tablet's adb answers. So the one remaining step is the one-time adb (USB
  debugging + one cable to the NAS, `farida_tablet_loop`), after which no update ever asks him; web parts never ask.
  Any new update path must keep this: never a prompt on the tablet once she is device owner.
  Huawei REFUSED the device owner (Dec 19, `HwDevicePolicyManagerService` with a hidden reason), so from build 9 (Dec 20)
  the no-tap path is **AutoTap**, her own accessibility service (`AutoTap.java`, `res/xml/autotap.xml`): it hears ONLY
  Android's installer and Huawei's install checks (`packageNames`, never her own page, so her WebView never builds an
  accessibility tree; never another app), and taps ONLY the install / update / continue button (its id, else its exact
  words, never «إلغاء») on a dialog that names her, while an update of HERS waits (`ask_v` / `ask_t` set by Updater just
  before the installer asks, 15 min, newer than the running build). The NAS turns it on over adb with the rest of her
  set-up (`_farida_take_over`: `source` = REQUEST_INSTALL_PACKAGES allow (no «unknown sources» screen), `overlay` =
  SYSTEM_ALERT_WINDOW allow (she comes back to the front by herself: Android 10's background-start rule), `secure` =
  WRITE_SECURE_SETTINGS (she keeps AutoTap on herself, `AutoTap.keepOn` at every start), `autotap` = the accessibility
  list, every other service kept); her report says `tap` on | listed | turned on | off | err. So: ONE adb session (the
  tablet on the NAS's USB once, or its 5555 open) and every later update, at home or away, needs no tap. Without it
  (`tap: off`) Android still asks «تثبيت». When it gives up on a dialog (24 looks) her report (-diag, `page_errors`)
  says once per update «AutoTap pressed nothing (why; the dialog's view ids, each + install words / ! cancel words / ?
  other / · none)», never the dialog's words (`AutoTap.shape`): that is how its match gets fixed from afar on the real
  EMUI dialog. Test: `test_farida_owner.py` (NoTapUpdates). Never widen AutoTap's packages or words; anything it would
  tap must be her own update.
- **She goes on the tablet by herself** (he asked Dec 19 «نزله انت اتوماتيك عالتابلت اول النور مايرجع»). Android
  installs nothing over the Wi-Fi unless debugging is open on the tablet, and Huawei's EMUI / HarmonyOS 2-4 has no
  «Wireless debugging» (no pairing code; Huawei says use a cable). The way in is adb on the tablet's 5555, opened by
  `adb tcpip 5555` over USB: it lasts until the tablet restarts (a power cut of the house doesn't restart a tablet on
  its battery). `farida_tablet_loop` (every 2 min for 45 min after the NAS starts, then 5-10 min while she isn't on it,
  30 min once she runs there current):
  the tablet on the NAS's own USB (vendor 12d1 Huawei / 339b HONOR in /sys) = `ssh nas` runs a throwaway privileged
  container of our image with /dev/bus/usb and the NAS's adb key (`/data/android`), waits 3 min for «السماح», installs
  her when older, opens 5555 (`_farida_usb_sh`); over the Wi-Fi it knocks on 5555 of the candidates (his pin, the
  address read over USB, where she asks the NAS from, where adb found her before, devices the router or HE calls
  Huawei / MatePad / HONOR / فريدة; a device he named for someone else, like «Layan_Tablet», never) on its own adb
  server (port 5038: the TV's watcher restarts 5037), checks it is the tablet (its serial once known, else his pin /
  the USB / her own address / maker HUAWEI or HONOR; anything else is left alone for a day), installs (`-r -g`) when
  older and starts her. Only after she has asked the NAS from that address with that build (she really runs) it
  gives her the tablet: camera / mic, home screen, out of doze and Huawei's background limits, and the device owner
  (`dpm set-device-owner`, needs no account such as a Huawei ID on the tablet; for good, a factory reset undoes it);
  once per build. A call only when it is stuck on him (allow on the tablet, Huawei's Pure mode / «Monitor apps
  installed by ADB»), 9-23, once per reason in 6 h. `/data/farida_tablet.json` = what it knows (ip, mac, serial, model,
  os, v, setup_v, owner, steps, need, err). `house farida state|install|tablet <ip|mac|->`. Logbook: «فريدة اتنزّلت على
  التابلت (نسخة N)», «… اتحدّثت … لنسخة N», «فريدة بقت صاحبة التابلت». A browser on the tablet takes her from the NAS
  too: `http://<NAS>:8973/f` (the home Wi-Fi only). His side, once: Settings → About tablet → tap «HarmonyOS version»
  7 times → Developer options: «USB debugging» on, «Allow ADB debugging in charge only mode» on, «Monitor apps
  installed by ADB» off → plug the tablet into the NAS → «السماح دايمًا». Test: `FaridaInstallsItself`.
  Hardened after review (Dec 19): never another device. The USB container acts only on her serial once known, before
  that only on a Huawei / HONOR **tablet** (ro.build.characteristics), and is not started at all when the kernel reads
  another serial on the USB, nor when the Wi-Fi reached her (a tablet left on the NAS's USB as its charger). His own
  name for a device counts only when it says فريدة / Farida («Layan MatePad» never); a device found only by name must
  be a Huawei / HONOR tablet. An adb error or timeout is never an answer (`_farida_props` / `_farida_on` → None). Calls
  only for what is really his: «allow» only for a device surely hers (pin, USB, her own address, her MAC, called hers;
  never a bare old address), «usb» only when adb lists the USB device asking to be allowed (debugging off may be a
  Huawei phone charging there; the NAS's own ssh / docker failures go to -diag); the 6 h are kept in the file (`told`),
  so a restart doesn't call again. `house farida tablet …` forgets serial / addresses (learned again; a look running
  meanwhile can't write them back: `pin_at`). A fresh install (a reset tablet) forgets set-up and owner; the owner is
  asked again with each build (Android says «already ours»). An install that says Success but leaves an older build
  marks that build bad (`bad_v`, never retried; a newer one is).
- What comes next (research, `reports/أفضل الأفكار لتصميم فريدة.md`): her voice with the wake word «فريدة»
  (microWakeWord trained on her name, a second check on the NAS), Gemini Live (free tier ≈ 20 requests a day per project,
  shared with the phone app), faces known on the NAS (YuNet + SFace), MediaPipe in the page only with its telemetry
  host blocked. Charging limit 70 % and Huawei's keep-alive settings on the tablet.
- **She stays his out of the house too** (he asked Dec 19: «حط فيها keys بتاعه tailscale عشان تشتغل و التابلت معايا بره
  البيت»). Tailscale lives inside her exactly like the phone app («Tailscale lives inside the app»): the same `tsn.aar`
  (referenced from android/app/libs by Gradle, never a second copy), her own node «farida-tablet», `TsService` in its own
  `:ts` process (control port 47229, not the phone's 47219; never loaded in her main process; two early deaths = not
  again until a new build; Android 8+ only), started by MainActivity and BootReceiver. Order: the home Wi-Fi NAS first
  (`Nas.find`), else the NAS's Tailscale address (what `/cc/ping` says in `ts`, else config.json `nasTailscale`) through
  `/forward` (`Nas.tsBase`); out of the house she goes to Tailscale at once and looks for the Wi-Fi again in the
  background. Her page, `nasPost`, the updates from the NAS and her heartbeat all follow it. One login and nothing typed
  on the tablet, no secret in a chat: while her Tailscale says NeedsLogin a small QR of its login page sits in her
  corner with «امسح الكود ده من موبايلك عشان أفضل معاك برا البيت» (`tslogin.js`, drawn on the tablet by
  `vendor/qrcode.js`, MIT); he scans it with his phone and signs in there; once Running it never shows again
  (localStorage `tsOk`). The NAS (`_farida_gate`): the paired key is enough over Tailscale too (100.64/10), but nobody
  pairs first from there; a home.json over Tailscale never becomes «where she is» for adb (`_farida_ts`, not
  `_farida_seen`); her Tailscale state comes with home.json (`ts=`), goes to -diag when it changes and shows in
  `house farida`. The cameras' live view stays home Wi-Fi only (their relay listens on the LAN address; out of the house
  she says «الكاميرات بتتفتح على واي فاي البيت بس»); from build 22 a person event's STILL comes over Tailscale too (he
  asked Dec 20), its video stays home-only (see «Build 22»). «Disable key expiry» on farida-tablet in the Tailscale admin is his choice.
  Tests: `Farida2` (test_farida2.py: the gate over Tailscale, home.json over Tailscale), page_ui 6b (the QR on
  NeedsLogin, gone on Running and never back).
- **She speaks only when called by her name** (he said Dec 19: «متتكلمش غير لما حد يرد عليها باسمها فريده»; his two exceptions:
  greeting people she knows aloud, build 23, and calling the children who pass, Dec 23, 24.53). Her ears
  listen all the time but nothing reaches Gemini Live until «فريدة» is heard (فريده / فاريدة / فريد with the male voice /
  Farida, `Talk.nameIn`). Kept by `talk.js`: each burst of speech (its first 3.5 s, then each next 3.5 s, at most 4) is
  written down by one short generateContent call on the same key (gemini-2.5-flash-lite, then flash-lite-latest,
  2.5-flash, flash-latest (build 9: the «latest» names keep her hearing when Google retires a model); a model that
  refuses a thinking budget of 0 is asked once more without it and remembered (`CHECK.plain`); ≤ 600 a day,
  1 a second, 1 per 6 s when nobody is in front of her; never a Live session); only her name opens a Live session, fed
  from that burst so it hears the name and the question. Why not a keyword model on the tablet: none exists for her name
  in Egyptian Arabic and there are no recordings of it to train one; this costs no Live session per voice in the room.
  When the check can't run (refused, no such model, 429, no internet to it) she falls back to a GATED Live session: her
  answers are held (never played), no tool runs, and what wasn't for her is dropped unless the live transcript holds
  her name; the last 10 sessions of the day are kept for her name. Once called, the talk goes on without the name.
  What she used to say on sight (a greeting by name, «انت مين؟», «خلاص عرفتك يا …», the house's late answers) shows on
  her screen and eyes and is SAID in her next talk (`Talk.social`, 10 min). Test: `wake_ui.js`.
- **Goodbye = her eyes close, her name = they open** (he said Dec 19: «لما تخلص كلام و تقول مع السلامه المفروض تغمض
  عنيها او تنام ولما تصحي تفتح»). A talk ends when HE says goodbye and she answered it (24.39: never on her own «مع السلامة»,
  end_call is no tool of hers any more), or ~9 s after her last word with nothing from him (he said «لما اسكت تقفل الكلام عشان توفر وقت دقايق الكلام»); the session closes and she sleeps
  (lids come down, slow breathing, z z z) and stays asleep — a face or a sound doesn't open them — until her name or a
  tap (any touch on her face since build 94, two quick taps too: 24.72). The next talk resumes the session's handle, so she keeps the context. Test: `wake_ui.js`.
- **Her eyes always say her state** (he said Dec 19: «عايز تعابير العيون تفهمني الحاله بتاعتها»), `Face.mode`: asleep;
  idle (her own life); attentive = she heard her name (wide, a strong glow); thinking = waiting for Gemini (looking up
  and aside, drifting); speaking (the eyes lift with her voice); offline = something she needs is missing (no internet,
  no Gemini key, no NAS, no mic): GREY and tired, with one short line under them; quota = sad blue; silent stays ORANGE
  over all of them. When someone LOOKS at her (he said «ولما ابصلها المفروض تعبيراتها تختلف») her eyes find the face's
  box and follow it (mirrored), she perks up; his own face recognized = joy. Test: `wake_ui.js`.
- **A double tap = silent, another double tap = back** (he said Dec 19: «لما المس الشاشه لمستين تدخل silent mode لحد
  مالمسها مرتين تاني … ممكن اكون فاجتماع او مكالمه»). The same silence as «شششش» (orange, no sound, the session closed at
  once, her name ignored, kept over a restart). A single tap never ends it, and waits 330 ms so a double tap never opens
  a talk (`Shush.doubleSoon`). Two and no more since 24.49 (a child drumming on her isn't it). Tests: `shush_ui.js`, `wake_ui.js`.
- **Her talk minutes, counted** (he asked Dec 19: «اعملها عداد بعدد دقايق الكلام عشان اعرف ممكن اكلمها كام دقيقه كل
  يوم»): the minutes Live sessions were open today (from local midnight), small by her build number «النهارده: ١٢ من ٩٠
  دقيقة» (`#mins`, hidden with her full face), in her heartbeat and `house farida state`. 90 min / 40 sessions a day is
  our own cap: Google publishes no free-tier Live minutes per key. Tests: `wake_ui.js`, `Farida2`.
- **Her voice doesn't cut** (he said Dec 19 «الكلام اللي بيقطع»): her own voice in the mic made Gemini's barge-in cut
  her. While she speaks a burst goes to Gemini only if 18 dB over the room and held ≥ 0.7 s; her chunks start after a
  0.35 s cushion and play back to back on the AudioContext clock; the face checks slow down while she speaks; each cut
  is counted (`cut` in the heartbeat). Test: `wake_ui.js` (gap-free scheduling).
- **Recognition is fixed for the real tablet and watched** (he said Dec 19: «لسه موضوع انها تتعرف عالاشخاص مش شغال»):
  onnxruntime-web 1.22 needs WebAssembly SIMD; a WebView without it now runs `vendor/ort-plain/` (1.18, no SIMD), one
  thread always; the camera video sits in the page so the WebView keeps decoding it; «عرّفها عليّا» takes 2.5 s and
  3 clear looks; the owner keeps up to 12 looks of his face, learned when she's sure (≥ .45). Her heartbeat (`fc` on
  home.json every 5 min: camera ok/denied, models ok/err + which build, last face seen, people known, owner set, the
  owner's looks and score, the median / max match scores, the WebView version; no names, no pictures) shows in `house
  farida state` so cloud Claude tunes it from the real camera. While she works out who someone is, the front camera
  shows mirrored in a small rounded window (top-left, gone 3 s after). Tests: `faces_ui.js`, `Farida2`.
- **«صوريني»** (he asked Dec 19: «اقولها صوريني … تقوم واخده صوره و حطاها فال galary»): the tool `take_photo`
  (`photo.js`): a 3-2-1 on her screen with her eyes, the front camera at its full size a moment, a flash, saved to the
  tablet's Gallery (Pictures/Farida, `FaridaNative.savePhoto`); the photo never leaves the tablet. More camera tricks
  go in `window.Photo`. Test: `wake_ui.js`.
- **She comes back by herself as the tablet's main app** (he said Dec 19: «المفروض لما التابلت يفتح او يتحمل update ترجع
  تشتغل تاني automatic لانها التطبيق الرئيسي التابلت»): she is the persistent HOME (device owner,
  `addPersistentPreferredActivity`, asserted again at every boot / update by `Owner.home`), and `BootReceiver`
  (BOOT_COMPLETED, QUICKBOOT_POWERON, MY_PACKAGE_REPLACED) starts her: a device owner is exempt from Android 10's
  background-start rule; no lock task.
- Tests: `FaridaTablet` (test_agent.py: the weather's shape, home.json, the pairing, cameras through the relay, LAN-only
  routes, the apk); `node farida/tests/page_ui.js` (the screen: wake → clock, the flip clock's 12 hours / AM-PM /
  seconds / English date, weather now + hours, the weather page and back, her face and back, Cameras → native, the
  updater offered a newer build, the NAS down, every expression draws).

- **«شششش»: a finger on his lips = total silence, orange eyes** (he said Dec 19: «لما اعمل الحركة دي ... صباع علي بقي ...
  تسكتي تماما عشان ممكن اكون في اجتماع ... ولا تتكلمي نهائيا مهما كنتي بتقولي، وتعملي حركة زي شششش، زي سحاب بقك»; later the
  same day: «لما تسكتي ... لون عينك يتغير ... برتقالي ... عشان اعرف انك فهمتي»). Kept by `shush.js` (`window.Shush`),
  seen by `faces.js` (`shushTick`), judged by `hands-core.js`, drawn by `face.js` (`Face.silent`, the `shush` look, `zipper`).
  - Seen ON the tablet, no frame leaves it or is kept: MediaPipe's two hand models as OpenCV Zoo packs them (`vendor/hand-palm.onnx`
    3.9 MB + `vendor/hand-landmark.onnx` 4.1 MB, Apache-2.0, in `vendor/LICENSES`), run by the same onnxruntime-web worker as
    her faces (`faces-worker.js` op `shush`, loaded the first time it's needed, not at start-up). BlazePalm finds a hand in the
    frame, a palm near a face's mouth gets its 21 landmarks; `HandsCore.shush` judges them on the FACE'S axes (mouth width = 1,
    up = from the mouth to the eyes, so a tilted head or tablet doesn't matter): index straight and long, ≤ 40° off up,
    ≥ 2 of the other three folded, the tip between a little under the lips and half a mouth above the nose, the finger
    crossing the lip line within half a mouth width of the middle, a hand the size of a hand at that face. A hand on a chin or
    cheek, a phone at the ear, a spoon, an open palm, a fist, a finger pointing elsewhere: no. It must be HELD (`Holder`: ≥ 4 of
    the last 6 looks over ≥ 0.8 s, the fingertip within one mouth width): a flick doesn't count.
  - Cost: only while a face is in front of her and she isn't silent already, never in the dark / hidden / with nobody there;
    one look a second, 3.5 a second while a hand is near a face's mouth (day AND night), one per 1.5 s at night otherwise
    (node: palm 47 ms + landmarks 32 ms; the MatePad is slower, not measured). `?noshush` turns it off. Five failed looks in
    a row turn it off for the session. Fixed in build 9: at night (23:00-06:00) the 1.5 s cadence also applied with a hand
    near the mouth, and the Holder keeps only the last 3 s, so 4 looks never fit: the gesture could NOT work at night (found
    because `shush_ui.js` failed when run after 23:00; it now forces `?day` / `?night` per case and has night cases).
  - Checked on 60 real «mute» photos (HaGRID, CC BY-SA, tests/hands/SOURCES.txt): 82 % of single looks say yes (so a held
    gesture is certain within a second or two), and 0 of 170 photos of other hand poses (one, call, palm, fist, ok, like, peace,
    stop, dislike) say yes. Hard negatives with the hand AT the face (chin, eating) are held off by the geometry, not by photos.
  - Silent = her voice stops mid-word: the Gemini session is closed (`Talk.hush`: its socket and both audio contexts, so nothing
    queued plays and nothing pending is said), nothing she was about to say survives (the house's news, a greeting), no new
    session (`Talk.open` refuses; a voice, even a loud one, never wakes her), no greeting / «انت مين؟» / police act, no chirp,
    siren or reaction sound (`Face.muted`), and the native cameras' sound is off (`FaridaNative.silent`, `MainActivity.silent`).
    No «shh» sound at all, only the zipper sliding shut under her eyes (about 1 s, then it fades) and the eyes drawing in.
  - Eyes: `ORANGE` [255,138,0], used by nothing else (cyan normal, coral red = angry, red/blue = police, blue = sad, pink = love).
    `st.lock` overrides the colour every frame, so it survives blinks, every expression (hearts are drawn orange, police is
    orange), asleep, the small eyes over the clock, and a restart: it's kept in localStorage (`shushSince`) and orange from the first
    frame after the app starts. Test: `shush_ui.js`.
  - Resume = a DOUBLE TAP only (Dec 19, he changed it: a single tap no longer resumes her; a double tap also turns it on). Not his voice (he allowed
    a safer rule): a meeting is full of voices and her ears can't tell his from the room's; waking her on speech would defeat it.
    The tap doesn't open a talk («أيوه؟»): the orange goes, she smiles, a soft chirp, and she listens as before. Cloud Claude can
    end it by clearing `shushSince` and restarting her. No timeout: she stays silent until touched, as he asked.
  - Tests: `hands_test.js` (the anchors, the letterbox, the decoding, the upright crop and the way back, the pose on synthetic
    hands incl. a tilted head, the holding rule, the models' shapes + timing), `shush_ui.js` (A: the silence in the page; B: the
    chain on real photos). Both run from `page_ui.js`. Update to the hand models = change `vendor/*.onnx` and run both.

- **Build 8 (Dec 20, the night he said «فريده بكلمها مش بترد», «فريدة مفتوحة ومش مكتوب version» and asked for the rest
  below).** What broke build 7, as far as could be seen without the tablet (adb closed): her build number was hidden by
  CSS on her full face (`body.face #ver {opacity:0}`, and her face is her home: certain); `heartbeat: null` = her first
  home.json went before her parts were up and the NAS keeps the heartbeat in RAM only (likely); the silence itself was
  not proven: an old WebView's mic path (a 16 kHz AudioContext refusing the mic, no AudioWorklet) or the name check's
  fallback are the likely ones; both are covered now and, above all, any failure is reported (next item).
- **Her errors always reach the NAS** (nobody could see why she was silent): the page's FIRST script (plain ES5 in
  `index.html`) writes her build number and sets `FaridaDiag`: every error, unhandled promise, file that didn't load and
  part missing at the end goes masked (keys, `key=` / `token=` / `secret`…, addresses, MACs) to `FaridaNative.pageError`
  → `Diag.java` (a ring ≤ 4 KB with Android, the WebView package + version, net type, via lan / ts, battery, charging,
  mobile MB today, lux, Tailscale, owner / home app) → POST `/farida/diag` every 2 min and at once on a new error → the
  NAS keeps ~30 lines in RAM, one -diag per new distinct error, and `house farida state` shows `page_errors`, `webview`,
  `owner_app`, `home_app`, `device`, `report_ago_s`. `house farida logs|reload|restart`: the NAS hands the command in
  her next /farida/diag answer (adb as the fallback). A 60 s watchdog: no `FaridaNative.ready` from the page → one reload,
  then a report. Each part is its own `<script>`, so one that fails stops nothing else (`FaridaDiag.need` leaves a
  stand-in; her ears and voice never wait on her eyes). A crashed renderer → the page comes back by itself.
- **Old WebViews start her too**: `polyfills.js` (ES5) adds what Chrome < 90 lacks (`at`, `flat`, `replaceAll`,
  `Object.fromEntries`, `Promise.allSettled/any`, `structuredClone`, `AbortSignal.timeout`, `randomUUID`…); her ears: a
  refused 16 kHz context → the default rate + resampling, no AudioWorklet → the old ScriptProcessor, a mic that gives no
  frames for ~10 s is reported and a silent worklet is swapped for the old processor (`Ears.why`, `Ears.tap`). Her heartbeat says the name check's health (`gst`, `gok`, `gno`, `gnil`, `gms`) and
  `ears`. Test `build8_ui.js` A deletes the modern APIs before the page runs (a real old Chromium isn't run here).
- **Her build number shows on her face**, small and faint at the bottom left, with today's talk minutes.
- **The screen is ALWAYS at full brightness, even asleep** (he said Dec 19 «عايز الشاشه منوره علي اخرها علي طول حتي لو
  هيا نايمه»): `FaridaNative.brightness(1)` at start, on resume, every 10 min; the window at 1.0 and, as device owner,
  the system brightness 255 in manual mode; her window keeps the screen on. Nothing of hers dims it; sleep is DRAWN.
- **The lamp: she sleeps and wakes by its pull cord** (he said Dec 19 «ممكن تعمل انيميشن كده كان في لمبه بتشد منها خيط
  تنور و تطفي و بعد كده تتسحب فوق تاني و تختفي و يفضل وشها»): `lamp.js`. Sleep: a lit bulb comes down on its cord, her
  eyes look up at it, she tugs its string (a click), it flickers and goes out, the room turns night blue with a few stars
  (`#night`, `body.lightsout`), the bulb is pulled back up and gone, her sleeping face stays. Wake: the dark bulb comes
  down, a tug, it lights, the light spreads, her eyes open, the bulb goes back up. ~3 s each (`Lamp.last.steps`); woken
  while the bulb is still coming down = no dark at all. Every sleep / wake of hers goes through it (goodbye, her name, a
  tap, the room). `?nolamp` turns it off. Test `build8_ui.js` D.
- **The room's light puts her to sleep and wakes her** (he said Dec 19 «لما مستشعر النور يطفي المفروض تعمل انيميشن
  انها هتنام و تشد فتله اللمبه و تنام و لما النور يشتغل تعمل العكس من مستشعر الاضاءه»): the tablet's light sensor
  (`MainActivity`, `FaridaNative.lux()`, pushed each second to `onLux`) → `room.js`: dark = under 5 lux for 20 s → she
  sleeps with the lamp (never in a talk: after it; never while silent); light = over 25 lux for 5 s after the room was
  dark → she wakes with the lamp (from a goodbye's sleep too: the light coming on is the reverse of it going off; a light
  room that stays light never wakes her, her name does); 5-25 lux changes nothing; no reading for 2 min changes nothing.
  `lux` / `room` in her heartbeat. Offline is a colour over her sleep, not instead of it: asleep with no internet / key /
  NAS = shut and grey, the lamp still goes out. Test `build8_ui.js` E.
- **Skydive-like: she draws and plays with him** (he said Dec 19 «عايزها تبقي فيها من امكانيات sky dive زي انها ممكن
  ترسملي حجات عاشاشه و تتفاعل معايا»), `draw.js`, tools in `voice-tablet.js`: `draw` (she writes an SVG;
  `Draw.sanitize` keeps only shapes, paths, text and gradients: no script, events, links, images, styles, `url(`,
  foreignObject; ≤ 300 elements; drawn stroke by stroke beside her face, gone after 45 s or `clear_drawing`);
  `draw_with_me` (a pad for his finger; what he drew goes to her as ONE JPEG, at most every 4 s, through
  `GeminiLive.sendImage`, and she guesses / comments); `tictactoe` (X-O: he taps, she plays by the tool, by herself when
  the talk is over); `point_camera` («أنا فين؟»: the front camera big on HER screen with a ring on his face and a label;
  the picture never leaves the tablet, no camera frames to Gemini). Taps on the board / pad are never her double-tap
  silence (`[data-nodbl]`). Test `build8_ui.js` F.
- **Many animations** (he said Dec 19 «خليها تتعلم انيميشن متير عالشاشه»): `fx.js`, 21 on one canvas (yawn, stretch,
  look_around, wink, giggle, sneeze, dizzy, surprised, love, confetti, music, rain, sun, snow, stars, bubble, peek, bounce,
  shiver, sweat, sparkle), an animation loop only while one plays; tool `animate` (with what she says), «بحبك» = hearts;
  idle she does one by herself every 45-150 s (rain when it rains, music when the room is loud), never in a talk, silent
  or asleep. `?nofx` turns the idle ones off. Test `build8_ui.js` G.
- **Her eyes stay in place, never race** (he said Dec 19 «فريده عينها بتقعد تجري فالشاشه بسرعه كانها قطار بيعدي … صلح
  حركه العيون و حدودها», mostly after updates). The cause: her gaze springs (stiffness 520 / 380) were stepped once per
  frame with up to 50 ms; with frames ≥ ~37 ms apart (the tablet busy after an update: models loading, the WebView
  compiling) that step is unstable and the eyes swung wider every frame, across the screen. Now: ≤ 8 ms sub-steps, a frame
  counts 50 ms at most, every target clamped (gaze ≤ 1.15), NaN / Infinity ignored (a bad face box can't throw them), a
  speed limit, ONE animation loop (`window.__faridaEyesLoop`). Test `build8_ui.js` H (slow frames, a 2.5 s pause, NaN
  boxes, far targets: on the screen, a bounded move per frame, one loop).
- **She works away from home on mobile data** (he said Dec 19 «هاخد التابلت معايا بكره الشغل و هيشتغل بره البيت عال data
  عشان نكمل تطوير هناك»): her settings (the Gemini key) are kept on the tablet (`localStorage faridaConf`), so she talks
  with the NAS out of reach; the weather's last copy (≤ 36 h); home vs away = where the NAS last answered (`Nas.via` lan /
  ts), never "on some Wi-Fi": the saved LAN address is tried only on a network whose /24 is the NAS's and with no LAN
  failure there in 10 min, else Tailscale; no LAN scan on a foreign Wi-Fi while the Tailscale address is known (the NAS
  tells her its LAN address in the /farida/diag answer); the cameras' live view stays home-only (a person event's still,
  ~100 KB a picture, is the one camera thing that comes out, build 22; never its video); updates resume where they stopped
  (Range) and are checked (sha256), never downloaded twice; nothing streams except a Live talk. `FaridaNative.diag()` is a
  cached JSON feed for the page ({bat {level, charging, plugged, temp}, net {type wifi|cell|none, via lan|ts|none}, mob =
  mobile MB today, lux}); bridge methods return cached values only, never a network call (it would block the page).

- **Build 9 (Dec 20, the night he said «راجع كل عيوب فريدة … وضيف من عندك … لما اصحى عايزك تبهرني»; he takes her to
  work that day).** New parts, each its own `<script>` after `room.js` (one that fails stops nothing; `FaridaDiag.need`):
  - **`plug.js`, her plug-in core**: every new part registers through `FaridaPlug` only: voice tools (`tool`, guarded:
    a part can't take her own tools' names), gadget screens (`screen` / `showScreen`, fetched by her eyes through app.js),
    facts for her prompt (`context`), things to say at his NEXT «فريدة» (`later`, R1: she never speaks first), events
    (open / close / speaking / seen / gone / minute / native / update / place / prayer / morning …) and policies
    (`policy("namecheck" | "police" | "sounds" | "greet")`: any part's explicit false says no). It sees an update itself
    (localStorage `plugVer` vs `FaridaNative.version()` → event "update" {from, to}). The native feed is normalised and
    an identical reading within ~1 min is dropped. Talk / voice-tablet / app / faces / face changed by a few lines each
    (hooks). New parts plug in here; never wire a part straight into talk.js again.
  - **`office.js`, away from home = the office** (place from the native feed: home = the NAS answers on the house's
    Wi-Fi; away = mobile data / the NAS only over Tailscale; 2 agreeing readings ≥ 5 s apart, so within ~1 min). Away:
    the house's tools (send_command, desk, device_internet, house_status, the cameras) only with HIS face in front in
    the last 60 s, else one polite sentence that they're his (a person event's still, build 22: at once with his face,
    else a card with no picture that a tap opens); a new face gets NO police act and no siren but a wave and
    «أهلاً، أنا فريدة» (once per person per day); a colleague never takes his facts away (`forget`); the name check
    only with a face in front, ≤ 40 an hour, the gated-Live fallback only with his face (office chatter never opens a
    talk); no loud mood sounds; today's mobile MB small by her minutes. At home nothing changes.
  - **`prayer.js`**: prayer times computed on the tablet (EGAS: Fajr 19.5°, Isha 17.5°, Shafi'i Asr; checked to the
    minute against EGAS's Cairo table), the Hijri date (Umm al-Qura when the WebView has it, else tabular; `hijriAdjust`),
    tool `prayer_times`, screen "prayer", a line under the clock's date, and at each prayer time 3 calm minutes (none of
    her sounds, no police act, no greeting, a soft crescent). Never an adhan, never a word on her own.
  - **`body.js` + `moments.js`**: her battery is her tummy (under 20 % off the charger: hungry eyes and the battery under
    them; plugged in: she eats a bolt; full: «شبعت!»), the battery's heat (sweat / steam over 42 °C), the weather on her
    skin (cold shiver, hot sweat, an umbrella before rain, a sneeze in dust; ≤ 1 per 2 h, someone in front, never at
    night), tool `how_are_you` («عاملة إيه؟»). Props are Phosphor fill icons beside her eyes; NOTHING dims (R12).
  - **`morning.js`**: the first time HIS face is seen after 05:00: a yawn, a stretch, a sun behind her eyes and a card
    «صباح الفل يا <his name>» (date + Hijri, the weather + one word of advice, the next prayer, the minutes left, a warm
    line; «مساء الفل» from 13:00); what she says waits for his «فريدة». Strangers never start it.
  - **`whatsnew.js`**: after every update, the first face she sees gets a gift box beside her eyes that opens into
    «اتعلمت حاجات جديدة!» with that build's lines (`WHATS_NEW[versionCode]`: **edit it with every build**, ≤ 6 short
    Egyptian lines in her voice, the most striking first); tool `whats_new`; it waits for night, silence, a talk, another
    screen, the 3 prayer-calm minutes and the morning card.
  - Not in build 9 (written, not shipped): `timers.js` (alarms / timers / reminders: its new alarm tune is a NEW sound,
    R23 needs his OK, and its page test failed 6 checks), lists, memory, messages, seasons, rock-paper-scissors.
  - Tests: `build9_ui.js` (A: an old WebView loads every part, update 8 → 9 and «v9»; B: the parts' tools declared once
    and answering; C: away within a minute, no police, house_status refused; D: the gift opens with build 9's lines; it
    sets a fixed day clock, because the real one can fall in a prayer's calm minutes) and each part's own node test
    (`plug_test.js`, `office_test.js`, `prayer_test.js`, `morning_test.js`, `body_test.js`, Cairo time; `ACORN=` /
    `PHOSPHOR=` add the syntax and icon checks); all run from `page_ui.js`.

- **Build 10 (Dec 20): a tie at work** (since build 128 `tie.js` is gone and «away» is not «work»: see «She dresses for the moment» below; he said «تعرف اللوكيشن بتاعها و لو انا فالشغل تعلق جرافته و لما نروح البيت تقلع
  الجرافته»): `tie.js`. office.js's "place" → "away" = a tie drops in under her eyes, she tightens the knot and bounces;
  "home" = she loosens it, it swings and falls, she looks relieved. Visual only, no sound; kept across a restart
  (`tieOn`); hidden while a screen covers her face. Home needs a FRESH LAN answer from the NAS (office.js), so the tie
  comes off a minute or so after the NAS answers on the house's Wi-Fi. Test `build9_ui.js` E.
- **Face models never crash her page twice** (Dec 20, first morning on build 9: `house farida state` showed «webview
  renderer gone (crash)» at 07:16 and 07:28, the models stuck at «loading»): faces.js marks a load in localStorage
  `ortTry` {m, at}; a start that finds the mark (the load never finished) takes the plain no-SIMD runtime, and if
  that one didn't finish either, no face models for 6 h (voice, eyes, everything else go on; `mdl` says «off (crashed
  while loading)»). A finished or failed load clears the mark. Also seen then: the tablet became device owner
  (setup v9) and AutoTap was on, so updates now install with no tap at all.
- **His ideas for her come one by one** (he said Dec 20 «هفضل كل فتره كل مايجي فدماغي حركات ل فريده تعملها هقولك
  عليها»): each one is built as its own small part through `FaridaPlug` (never into talk.js), gets a line in
  `WHATS_NEW[versionCode]` so she shows it to him after the update, a check in a test, and an entry here. Ideas he gives
  that wait go to the list below.
  - Waiting (he said Dec 20, all at once): «باي باي» back when he waves bye (a wave with the hand); she must know when
    someone is in front or not; recognizing him keeps failing (she knew him once, then never again); she must feel
    ALIVE: left alone she gets bored and every ~10 min does something on her own (puffs her cheeks / blows, knocks
    twice on the screen from inside, …).
- **His asks of Dec 20 evening (at home; build 22 answers the first group, build 23/24 the rest)** («انا فالبيت و فريده
  تابلت كمان و لسه في مشاكل / فريده مش بترد . مره اه و ١٠ لا و مش مظبوطه / … حاسسها ادراكها بيتاخر»):
  - She must answer her name EVERY time and fast (build 22: the wake pipeline is never deaf, single flight, the first
    window after ~2 s, a fuzzy name match, the office rule fixed; the NAS ears return raw words + their own name test).
  - «عايزها لما تكون سمعتني تعابير عينها تبقي مختلفه عشان اعرف انها تمام»: a distinct «I heard you» look the moment her
    name is confirmed (`Face.heard`), a softer «I hear a voice» while a check runs (`Face.perk`) (build 22).
  - «لو ال connection واقع مثلا يبقي شكلها تعبانه او sick»: offline = a clearly SICK look, not just grey (build 22).
  - «لما ادوس دوسه طويله عال version number يقفل ال app ك hidden kill switch»: holding her build number closes her app;
    she is no longer the home until he opens her icon, the tablet restarts or an update installs (build 22).
  - «وانا فالبيت المفروض الاتصال يكون افضل من كده زي farida mobile app»: at home every request takes the Wi-Fi first.
  - «عايز كل شخص تتعرف عليه تحط صورته جنبه فال farida mobile app بحيث اقولها اسمه و تتعامل معاه ازاي» and (same night)
    «لما تتعرف علي وش حد جديد تقفل و تفتح عنيها و تضرب فلاش كانها بتصوره و تاخد صورته فعلا و تخليها ايكون علي برنامج farida
    mobile و تكتب جنبه الاسم لو عرفته او غير معروف لحد ماتعرف هوا مين او تتعرف عليه او انا اغيره م ال app و تبدا تبني له
    بروفايل للتعامل»: a NEW face = her eyes shut and open and a camera flash (visual only, no new sound), a small face
    photo really taken and kept as that person's icon in the phone's «فريدة» tab, with the name or «غير معروف» until she
    learns it (meet) or he renames it there; she builds the person's profile (mind) from then on. This CHANGES the old
    «no face picture leaves the tablet»: a small face icon per person now goes to the NAS (paired, LAN / Tailscale) and to
    his phone app only (build 23).
  - «لما اجي اختار ليهم اسم لو مش معروف ممكن اختار اسم جديد او اسم حد موجود اصلا فيدمج الملفين بتوع الصور عشان يتعرف
    عليه احسن» (Dec 21): an «غير معروف» row opened in the phone shows chips of everyone she knows (him too, arrangeable,
    key `fpmerge`) and «اسم جديد» last; a known name, tapped or typed (أ/ا, ى/ي, ة/ه and spaces alike, like the tablet), shows «الاتنين هيبقوا شخص
    واحد…»; save sends that name (`FaridaTab.about`), the tablet merges the photos (`takeInfo` → `mergeInto`, faces.js)
    and the unk leaves the list. Test: `web/tests/farida_tab_ui.js` (p4).
  - «عايز تحكمات اكتر اقدر اعملها من farida mobile … insights اكتر علي farida tablet» (Dec 21): her tab has «فريدة دلوقتي»;
    a tap loads `farida_insights` (home Wi-Fi only) into five cards he arranges (`Arrange` key `farida`): her state + quick
    commands (silent, sleep / wake, say, photo, show clock / weather / cameras / face → `farida_act {cmd, arg}`, then
    «مستنية التابلت» → «عملتها ✓» from `acts`), today (talks, minutes of the day with a bar, what woke her, name heard,
    missed, written, cuts), learning (her name spot, ears, moves, people, offline voice), her settings (`farida_tune`, only
    what changed, batched 0.7 s) and her problems (last errors, reload / restart, restart asks first). Any null field just
    doesn't show. NAS / tablet side: the farida-tablet thread. Test: `web/tests/farida_ins_ui.js`.
    Dec 22 (24.28, build 55): a «تسمع الكلام اللي حواليها وتتعلم منه» switch (tune `listen`), and «بتسمع اللي حواليها» in
    learning from `lsn` (model.queued_s.done.dropped.failed.ms_per_s.sent: ready / none / dl… / err…).
    Dec 23 («طلع الحاجات اللي جوا زرار حالتها والتحكم فيها بره عالوش … و ضيفلي اوبشنز اكتر», Fable advised): nothing to
    tap to see her. On top a hero (`#fins`, `faridaHero`): one sentence of her state, its colour the worst one (offline /
    battery < 20 % not charging red; asleep, silent, old signal, battery < 40 % amber; else green), the rest in a line,
    pills (minutes of talk with a bar, talks, missed, problems → scrolls to «مشاكلها»), a refresh button. Under it a
    4×2 quick grid (`#fquick`, `Arrange` key `fquick`): silent / sleep toggles, photo, face, clock, weather, cameras, new
    move. «قولي حاجة» always open with his sentences (`localStorage faridaSays`, tap says, × removes, typed ones kept on
    top, `Arrange` key `fsays`). Cards: play (games), today, learning, settings (ready modes «هادية / عادية / لعّيبة» =
    `FI.MODES`, lit when they match; switches in «صوتها وكلامها» / «شكلها ولعبها»), problems. It loads by itself, the last
    answer kept in `FaridaTab.last` (a redraw never blanks it), again every minute on the home Wi-Fi while shown, never
    under his finger; a command while a load runs waits for it. Her people load by themselves at home; setup («تجهيزها»)
    moved to the bottom.
    Later Dec 23 («المشاكل اللي تحت دخلها كلها جوا زرار المشاكل … و في زراير المفروض تنور او تطفي»): the problems card is
    gone; the «مشاكل» pill opens «مشاكل فريدة» (`faridaProbs`, a sheet): the NAS's `problems` [{k, ic, t, s, ok, need, at,
    ok_at}], open first (red when `need`, amber when fixing itself), then «اتحلت» with ✓ green, each a coloured icon
    (`FPIC`); reload / restart live there. The pill counts open ones only; no `problems` field = «—», never a false red.
    Her `errors` (her own diagnostic lines) are never shown as problems. The quick buttons follow `now` {silent, asleep,
    show} (else silent / asleep): lit while on; a lit clock / weather / cameras sends `show face` (closes it).
    Dec 23 evening («كل الحجات اللي تحت النهارده دي احصائيات. خليها تحت زرار واحد»): «النهارده» is one tile «إحصائيات
    النهارده» (minutes · talks · missed) opening its own page (`.ftodays`). Talks = `real_talks` (not `talks`, the times
    her ear woke); «سمعت اسمها» reads `names` {sure, not_hers, unsure} (hidden without it; the old name_ok / name_no are
    gone); «سرعة ردها» takes `reply_ms` first.
    After a command the app asks `farida_insights` every 1.5 s for ~10 s (her build 78 takes it in ~2.5 s) so the
    button lights at once; a setting still on its way is kept across a refresh; a refused command clears «بعتّلها…».
    «تحكم سريع» on / off (he said «الزراير دي تنور و تطفي اون و اوف»): one screen button always lit from `now.show`
    (face / clock / weather / cameras; «صوّري» while `photo`, «حركة جديدة» while `move`); a tap lights at once
    (`FaridaTab.optNow`, 4 s) and her next state corrects it; `now.off` = her screen off by its power button: the grid is
    disabled with «شاشتها مقفولة من زرارها».
  - «لما ادوس علي صوره حد يفتحلي الصور اللي اخدها للشخص ده اقلب فيهم و يسمحلي امسح منهم عشان لو في صور مش مناسبه» (Dec 21):
    a tap on a face in her people list opens their pictures (`farida_pics {id}` → {id, pics:[{k, img, at}]}) as a grid; a
    tap opens them big, swiped sideways (scroll-snap, the swipe never closes the page); «امسح الصورة دي» asks first and sends
    `farida_pic_del {id, k}`; an old look (k null) shows with its delete off; the last one is kept (delete the person). «رجوع»: big → grid → her tab. NAS / tablet
    side: the farida-tablet thread. Test: `web/tests/farida_pics_ui.js`.
  - «عايز اقدر اضيف اشخاص او امسحهم من الموبايل app و احطلهم شخصيات فالتعامل و يبقي في زرار عند الشخصيه ادوس عليه عشان
    فريده تتعرف علي وش الشخص» (Dec 21): under her people «ضيف حد» (name required, who, family / guest, how →
    `farida_learn {name, who, how, role}`), and in a person's panel «اتعرفي على وشه» (`farida_learn {id}`, not his own: that is
    «عرّفها عليّا»); «ضيف حد» adds them at once with no face (he said «شيل الوجه من شروط الاضافه», NAS 24.20): their face comes later from
    «اتعرفي على وشه», a picture moved to them, or saying their name in front of her. Delete = the trash on the row, their way of
    dealing = the panel. Test: `web/tests/farida_pics_ui.js`.
  - «فريده سعات بتتعرف عالناس غلط فخلي في option اعمل move لصوره من شخص لشخص تاني صح» (Dec 21): the big picture view has
    «انقلها لـ…» next to «امسحها»: the people she knows (not this one) as chips, a pick sends `farida_pic_move {id, k, to}` and
    the picture leaves here; the last one is kept (move the rest, then delete the person). Test: `farida_pics_ui.js`.
  - «لما تشوف اي حد تعرفه تسلم عليه باسمه ولو اكتر من حد تسلم عليهم مع بعض»: she greets people she knows ALOUD by name,
    several together; his explicit exception to «she speaks only when called by her name» (build 23).
  - «لما ادوس عالكاميرات من بره البيت يجيبلي مكان الفيديوهات صوره بدل فيديو و تكون لحظيه عشان نوفر ال bandwidth»: away,
    the cameras come as live stills (refreshed pictures) instead of video; changes «the cameras' live view stays home
    Wi-Fi only» for stills only (build 23).
  - «عايزها تتعلم من نفس كلام farida mobile عشان تطور بسرعه»: her mind also learns from his calls with the phone app
    (the NAS's call logs) (build 23).
  - «عايزها تعتمد اكتر علي ال processing الداخلي عشان تبقي اسرع فالعمليات المتعلقه بالتفاعل زي التعرف عالوشوش و الكلام»
    and «انا مفضي التابلت ده تماما للمشروع ده فممكن تنزل عليه اي ai model يبقي local و يساعدك عالتابلت تبقي اسرع . و فحاله
    انقطاع الاتصال برضو هيبقي مفيد جدا»: the tablet is HERS; any local AI model may be installed on it (faces already run
    natively). Next: an on-device spotter for her name (no NAS / internet in the loop, learns his voice from the calls the
    NAS ears confirm), then local speech for short commands when the connection is down (build 24).
  - «اتاكد انها عندها كامل قدرات farida mobile يعني ينفع تتحكم فكل الاجهزه و تقرا كل الارقام و القياسات من كل الاجهزه
    بجانب قدراتها الجديده»: the tablet keeps EVERY tool of the phone's فريدة (DIAL_TOOLS through voice-core.js, the same
    file, checked by voice_ui / page_ui) plus her own; the only limit is the office rule (house tools only with his face in
    front in the last 60 s). After build 22 each tool is tried read-only against the real NAS (usage, net, power, cameras,
    desk, TVs, Yasmina) and any empty / wrong answer is fixed.
  - «يفضل برضو تعمل caching لكل قرايات الاجهزه و البيت بحيث لما تتسال تبقي الاجابه جاهزه عندها local علي طول»: she keeps
    the house's readings (heartbeat, usage, lines, devices on the network, power, cameras, desk, TVs) on the tablet,
    refreshed in the background (on the home Wi-Fi often, away more sparingly), so a question is answered at once from
    what she holds (with how old it is when it is not fresh), then refreshed (build 23).
  - «عايزها تبقي اذكي و تتعلم حركات جديده لوحدها … تتعرف عالشخصيات و تسلم عليهم و ترحب بيهم باللي يناسب بروفايلهم … و لو
    شافتني بعمل حركه الكاميرا بايدي او بقولها صوريني تاخدلي صوره بحركه الفلاش … عايز كل يوم تتعلم من نفسها حركات جديده
    كده»: (a) her greeting of a known person fits that person's profile (role, how to treat them, what she knows and wants
    to ask), several together in one greeting; (b) a «camera» hand gesture (his fingers framing a picture) or «صوريني» =
    she takes his photo with her flash look (the existing take_photo path: 3-2-1, flash, Gallery only); (c) every day
    she learns new moves by herself: a daily step (on the NAS, with the day's digest) composes new expressions /
    animations from her own building blocks (eyes, fx, draw), checked against limits (no new sound without his OK, never
    racing eyes, brightness rules) and kept as data she can use, with the new ones listed in the phone's «فريدة» tab.
  Dec 28 (he said «زرارين المسح و النقل بياخدوا وقت طويل جدا»): delete / move act on the phone at once and ask the house with `lite`
  (its answer carries no pictures); a refusal brings the list back. Same day («حطلي تحت كل صوره نسبه تعرف فريده منها عالشخصيه كام
  فالميه و رتبهم من النسب الاقل للاعلي»): each picture shows the house's `pct` (amber < 40, green ≥ 70) or «شبه <like>» when it looks
  more like another, in the house's order (lowest first, never re-sorted on the phone); the big view's line says it in words; no pct
  (an older house) = nothing shown. Tests: `farida_pics_ui.js`, `pics_pct_ui.js`.
- **Build 12 (Dec 20, at his office):** she never reached the house after he left (07:39, nothing over Tailscale though
  her node said Running), and she never heard her name: every name check failed with status 0, at home too (the
  WebView's `fetch` to generativelanguage.googleapis.com; Google's CORS answer for https://farida.app is fine). Now the
  check's POST goes through Java (`FaridaNative.gemPost` → `window.__gemCb`, only that host, its real error in her
  report), her Tailscale (`:ts`) is started fresh on a new network or after 3 misses over it (`Ts.restart`, ≤ 1 per
  5 min, logged «tailscale: started again»), and the camera preview (`#campeek`) lets go of its video when hidden: the
  Huawei WebView drew it as a black box over her left eye (his photo).
- **Build 13 (Dec 20): alive** (his ideas above, now built): `alive.js` (`FaridaAlive`, `window.Wave`): a wave of his
  hand (the palms faces-worker now returns with each hand look; ≥ 2 side-to-side turns of ≥ 4 % of the frame in 3 s) →
  Fx `byebye`; nobody talks to / touches her for 10 min → a bored act (Fx `puff` blows, `knock` taps the glass twice from
  inside, yawn, stretch, peek…, again every 8-12 min); nobody in front for 3 min then someone → Fx `welcome` (+ sparkle
  when it's him). «عرّفها عليّا» is kept across a crash (localStorage `facesEnrollPending`, ≤ 30 min) and its 3 minutes
  start when the face models are ready. Test: `build9_ui.js` F. Seen at 08:47 on 11: she reached the NAS over
  Tailscale from the office, but BOTH face runtimes crashed her WebView renderer while loading (models off for 6 h), and
  the name check now gets 429 from Google (its reason is in her report from 13).
- **Build 14 (Dec 20): her face models run natively.** On the MatePad both onnxruntime-web builds (SIMD 1.22 and plain
  1.18) crashed the Huawei WebView's renderer while loading, again and again (08:27-08:33 at the office, models off for
  6 h), so she never knew anyone. Now `Onnx.java` (com.microsoft.onnxruntime:onnxruntime-android 1.20.0, MIT, +6.6 MB)
  runs YuNet / SFace / the hand models; faces-worker.js keeps every step and only `session.run` goes over the bridge
  (`FaridaNative.onnxLoad` / `onnxRun`, float32 as base64 JSON), in the page (ORT "native"). A native load that never
  finished = off for 6 h (guard m "native"). `?ortweb` forces the old wasm path. Test: `faces_ui.js` A4 (the same
  photos through a stand-in bridge: 1,1,4 faces, same person ≥ .363).
  The bottom-left row (he said «حلو كمعلومات بس محتاج يتظبط كشكل», photo): `#strip` holds the build number, the talk
  minutes («١١ من ٩٠ دقيقة كلام» with a mic, «النهارده» no longer twice) and at work the data («٠ ميجا داتا» with the
  briefcase) as equal quiet chips on one line. Test: `build9_ui.js` E.
- **Build 15 (Dec 20): he sees himself in her eyes.** He said «بدل ماتفتح الكاميرا ف window ممكن تخلي صورتي تنعكس
  فعنيها فابقي عارف انها شيفاني». The small camera window (`#campeek`, a `<video>` in the page) is gone: while she works
  out who someone is (an unknown face trying, or «عرّفها عليّا»), face.js paints the front camera, mirrored, INSIDE each
  eye's own shape (`mirror.js` `EyeMirror.paint`, clipped to the eye path so it follows lids, blinks and moods), tinted
  with her colour and a light on top; while she learns his face each eye has a gold ring. It fades in / out (~0.3 s),
  gone 3 s after the last unknown face. No `<video>` element is added, nothing leaves the tablet. Tests: `build9_ui.js`
  G (drawn, gold, gone, no window, no video), `wake_ui.js` 11.
  Her report of Dec 20 09:50 (build 14 running, `own:1` his face known at .66, models native): every name check failed
  with «429 gemini-flash-latest … exceeded your current quota» (`gok:0`): a 429 stopped at the model that said it and
  the reason named only the last model. Now a 429 tries the next model, and the reason lists each model's answer
  («2.5-flash-lite:429 … | flash-lite-latest:404 | …») so the next report says which quota is spent.
- **Build 16 (Dec 20)**, his notes on v14 at work:
  - The wave back (`fx.js` `byebye`): the gold cartoon hand was «مش احسن حاجه … مش متناسق معاها». Now a soft rounded hand
    in HER eye colour (`Face.color`), lit centre and halo like her eyes, rising beside her right eye and waving from the wrist.
  - The reflection also shows the first 4 s of ANY face (he is known in a moment, so before it barely showed).
  - Bottom left: build / minutes / data one over the other (a column); her clock chip in the bottom right corner
    («رتب الحجات اللي تحت عالشمال فوق بعض … الساعه تحت يمين خالص»). Test: `build9_ui.js` E.
  - The police act at work too («فين انها تعمل سارينه بوليس بهزار لما تشوف حد غريب و تتعرف علي اسمه و تسجله»): a new face
    at the office gets the playful act + «انت مين؟» once per person a day (the hello's gate), the siren 1.8 s; then `meet`.
    The «أهلاً، أنا فريدة» card no longer comes from the police policy. Test: `office_test.js` 4, `build9_ui.js` C.
  - His words about each person («الاسماء تبقي ظاهره علي farida mobile و كل اسم اعرفها مين ده و دوره ايه و تتصرف معاه
    ازاي»): «الناس اللي فريدة تعرفهم» on the phone: a tap on a name opens «مين ده» / «دوره» (من البيت / ضيف; the owner's
    stays) / «تتعامل معاه إزاي لما تشوفه», saved by devices op `farida_person` into `/data/farida_people.json` (`who`,
    `how`, `info_at`; never in diag); the NAS keeps them over an older tablet backup; the tablet takes them at its sync
    (`takeInfo`) and says them in her greeting and in «who is in front» (`infoLine`). Tests: `test_farida2.py`
    `test_people_his_words_from_the_phone`, `farida_tab_ui.js`.
  - Her people backup went to the NAS every ~10 s (a new look learned each check = a write to the NVMe each time): one new
    look per person per 2 min, backed up with the 30-min seen-times push.
- **Build 17 (Dec 20): she smiles back** («المفروض لما اضحكلها تضحكلي»): `smile.js` (`SmileCore` + `Smile`). faces.js
  hands every tracked face to it (`Faces.on("face")` / `"gone"`) with YuNet's 5 points; a smile = the mouth wider against
  the eyes and its corners lifted, on the face's own axes, against THAT face's resting look (30th percentile of its
  recent resting looks; remembered per person while she knows him, so a smile counts at once on a new track), held 3 of
  4 looks within 1.6 s, face turned to her. Answer: joy + a bounce for him, happy for others; no sound; not while asleep
  or silent; once per smile, 20 s at least between two. Heartbeat `fc.sm` = how many today since start. Tests:
  `smile_test.js` (core), `build9_ui.js` H. Not measured yet on the MatePad's camera: the 0.085 threshold may need tuning
  from `sm` and what he says.
- **Build 18 (Dec 20): her data chip counts everything she used today** («مطلعالي ٠ ميجا داتا … مش بتحسب سحبت انترنت
  النهارده قد ايه»): it counted mobile data only, so at home on the Wi-Fi it said ٠. Now `Diag.allToday` = her app's own
  bytes (TrafficStats by her uid: page, cameras, updates, her Tailscale; Wi-Fi + mobile) per local day (`Diag.today`,
  restart-safe), in the feed as `all` and in her report as `device.all` (MB); `plug.js` passes `data.all`, `office.js`
  shows it (mobile `rxtx` only on an older APK); `body.js` still says the MOBILE data. Tests: `office_test.js`, `plug_test.js`.
- **Build 19 (Dec 20): the phone shows what she really learned** (he saw «5 صور» and an old «آخر مرة شافته» and thought
  she takes no new pictures / doesn't use the camera; the tablet had 12 looks of him): the backup cut every person to 5
  looks (`clean` used `MAX_EMB`), now the owner's 12 go (`OWNER_MAX`; NAS `FARIDA_EMB_N` 12); new looks / seen times are
  pushed every 10 min (was 30) and the NAS keeps such soft changes in memory (`_FARIDA_MEM`, `_farida_people_save(soft)`),
  writing them to the NVMe at most every 30 min (and at exit); any other change is written at once. Test:
  `test_people_new_looks_kept_in_memory`.
- **Build 20 (Dec 20): she hears her name on the NAS** («فريده بنادي عليها مش بتسمع اسمها»): Google's free name check
  was used up (generateContent 429 / 404 on every model, `gok 0`), so the gated Live fallback burned 39 of her 40
  sessions and she stopped answering. Now her EARS are on the NAS: `farida-ears`, a Docker container the agent starts by
  itself (`ears_ensure` / `ears_loop`, `EARS_RUN`: python:3.11-slim + faster-whisper 1.1.1 (MIT), model `small` int8 on
  the CPU, `--memory 1400m --cpus 3`, host network on 127.0.0.1:8977 only, everything under
  `/volume1/docker/claude-home/data/ears` (NVMe; the model downloads once), logs nothing). The tablet posts each speech
  burst (16 kHz PCM, base64) to `farida/hear` (`FaridaNative.nasPost` whitelist `hear`; LAN or Tailscale, the same gate);
  the NAS answers `{text, ms}` (~1.5-1.8 s for 3-5 s of speech, hot word «فريدة»); `Talk.nameIn` decides. No tokens, no
  Google quota, no daily cap on these; Gemini's check is only the fallback while the NAS's ears don't answer (2 min, or
  30 s on no answer) and only it counts to `CHECK.perDay`. An answer without `text` (an older NAS) = Gemini's check.
  `house farida` name "ears" / "ears start"; `state` → `ears` (up, model, heard, fails, ms_median); heartbeat `tk.hear` =
  ok/fail[off]. Tests: `test_hear_on_the_nas`, `wake_ui.js` 12 (`?nohear` keeps a page test on Google's check).
  Build 21 (same day; he saw on her screen «خلّصنا دقايق الكلام بتاعة النهارده، صوتي هيرجع بكرة» while her minutes were
  29 of 90): her real talks and the gated fallback have their own counts (`talkBudget` v2: `sessions` = talks opened by
  her name / a tap / the house, cap 120 a day; `gated` = the fallback's, cap 40, 10 kept for her name), so a day of
  refused checks can never again use up her talks (Dec 20 the fallback had all 40 by 13:00, `why: budget`). The minutes
  (90) stay the real limit. Her screen says which one is over: minutes = `budget` (that line), talks = `talks`
  («اتكلمنا كتير أوي النهارده، هرجع أرد عليك بكرة»). An older record is moved to `gated` once; heartbeat `gses`.
  The NAS takes a build only when its versionCode is higher (`_farida_apk_sync`): a rebuild with the same number never
  reaches her, so a fix after a push is a new build. `house farida` "ears log" = docker's view of her ears + its last
  lines. Test: `wake_ui.js` 12 (migration, which limit says what, a talk by her name counts as a real talk).
- **Build 20 (Dec 20): she remembers and grows** («ليه فريده مش بتفتكر حاجه عني ولا بتسمعني عشان تغذي البروفايل بتاعي
  بمعلومات اكتر عني ولا بتستغل كلامي معاها انها تطور شخصيتها بالاشخاص و بكل فرد بتكلمه ؟ طور الجزء ده كويس»; his
  screen said «فاكرة 0 حاجة عنه»: her memory was only her `remember` tool, which the voice almost never called). Her mind:
  - The tablet (`mind.js`, `MindCore` + `Mind`): every talk she was awake for (his words and hers from the Live
    transcripts, who was in front, home or work, minutes) → `farida/talk` when it ends (queued on the tablet when the NAS
    can't take it, ≤ 6 / 200 KB); at home by day (not at work, not 0-7, not while silent) what her ears write down is kept
    too (`keep` + `who` on `farida/hear`). Her remember / forget tools also reach the NAS (`farida/mind`).
  - The NAS (`farida_talk_in`, `_mind_heard`, `mind_digest`): talks and overheard words (24 h, ≤ 1500 lines) wait in
    memory; only across a restart of the agent they wait in `/data/farida_mind_pending.json` (600, written at exit, read
    back and deleted at start); never in a log. A digest (Gemini
    text with HER key, JSON schema, `MIND_MODELS` tried in turn; ≤ 12 a day; after a talk 150 s of quiet, else every 20
    min, overheard material every 3 h, and 23:30) turns them into `/data/farida_mind.json` (600): per person facts (≤ 40),
    bond (how she is with him, ≤ 8), things to ask next time (≤ 3, with an end date), talks / minutes / first / last;
    house facts (≤ 30); her own personality (`self`, ≤ 15). Never kept: passwords, codes, addresses, TV / songs / ads,
    strangers, guesses (`MIND_ASK`). A failed digest keeps the material (+1 h on quota, else +30 min) and isn't counted in
    the 12 (build 21); a 429 whose quota is per DAY on every model (`quota day (limit N)`) waits for Google's reset
    (midnight in California = 08:00 UTC, `_gem_day_reset`): Dec 20 her key's free text quota was used up by the name checks.
  - Back on the tablet: `nas/farida/mind.json` every 5 min (kept in localStorage for away): faces.js puts what she knows
    about whoever is in front into her talk (`Mind.about`: facts, bond, asks, how long they know each other); talk.js puts
    her personality and the house into her prompt (`Mind.note`; at work only her personality). voice-tablet.js tells her
    to use it naturally, ask follow-ups, match the closeness, never say she records.
  - The phone (tab «فريدة», home Wi-Fi only): a tap on a person also lists what she remembers (facts / «إزاي هي معاه» /
    «هتسأله عن», talks), each line with a trash (`farida_facts`, `farida_fact_del` {id, fact, kind}); «شخصية فريدة
    وذاكرتها» shows her learning, personality and the house's facts, each removable (`farida_mind`, `farida_mind_del`).
    A removed line goes to `gone` and never comes back (not from a digest, not from an old tablet backup:
    `_mind_strip_gone`); the tablet drops it from her own notes (`Faces.dropNote`).
  - `house farida` name "mind" (counts only) / "digest" (now). Heartbeat `tk.mind` = facts/house/self[-qN][-e].
  - Tests: `test_farida2.py` (talk → digest → memory, failure keeps the talk, due, deletes, restart, models),
    `mind_test.js`, `wake_ui.js` 12, `farida_tab_ui.js`.
- **Build 22 (Dec 20 evening, at home): her name every time, her looks, a better line at home** (his asks above, first
  group): the wake pipeline is never deaf, one `farida/hear` in flight, the first window after ~2 s, sent as mu-law (`hf`
  u|p in her heartbeat; `vf` = her VAD floor in dB). She wakes ONLY on the NAS ears' verdict `name: true` when the answer
  has `v >= 2` (the body says `v: 2`); the raw words are for the log and the near-miss count `nm` only (a babble clip came
  back raw «فريدة» with name false and woke her before). An answer with no `v` (an older NAS) or Google's check keeps
  `Talk.nameIn(text)` (`talk.js` `heard`). Looks: `Face.heard` the moment her name is confirmed, `Face.perk` while a check
  runs, a SICK look when the connection is down. Hidden kill switch: a long press on her build number closes her app
  (`Quit.java`) until he opens her icon, the tablet restarts or an update installs. Person events from the cameras: a
  still away, the clip at home (`ClipActivity`). At home (`Nas.java`): a read timeout (-1) never counts as a Wi-Fi miss;
  after a real miss, while she is on the house's /24, `/cc/ping` to the Wi-Fi address every 60 s (one thread) clears the
  miss when it answers, so she is back on the Wi-Fi within a minute instead of 10 min on Tailscale. NAS: `_FARIDA_TK`
  keeps `hf`. Tests: `wake_ui.js` (raw «فريدة» + name false wakes nothing), `wake2_test.js`, `eyes_ui.js`, `quit_ui.js`,
  `seen_ui.js`, `test_heartbeat_build23_keys`.
- **Build 22.1 (versionCode 23, Dec 20 23:15, at home: «لسه مش بتسمع اسمها … لما بتشوف حد غريب مش بتميزه … حركه الايد
  اللي بتعمل باي باي القديمه الوحشه رجعت … اتاخرت تاني فالفهم و التفاعل»)**:
  - Out of minutes is never deaf: today's 90 min / 120 talks over, her ears on the NAS keep checking (Google's check
    does not); her name = `Face.heard` + the line «خلّصنا دقايق الكلام…», no talk (a tap is refused too: the minutes
    stay the limit), counted `oq` in her heartbeat (`talk.js` `useChecks` / `wakeByName`; test `wake_ui.js`).
  - The waste: Dec 20 she used 92 min in 72 talks (64 by her name, many from babble before build 22): talk in the room
    kept each one open up to 10 min. A talk where she said nothing for 40 s (`ROOM_MS`) while people talk ends.
  - She took the house for the office: her requests went over Tailscale all evening (build 21's 10-min Wi-Fi miss, again
    and again), and 12 min of «Wi-Fi + Tailscale» = away: strangers got the office's waving-hand card (office.js
    `hello`, the «old hand» he saw) instead of the police act, name checks were rationed. Now Java's feed has `net.at`
    (the last time the house's Wi-Fi address answered, the comeback ping too, `Nas.lanAt`): fresh = home
    (`office.js` step; test `office_test.js`). The agreed wave back (fx.js `byebye`, build 16, her colour) is pinned by
    `office_test.js`.
  - A stranger near the line was named twice running at .363 and learned into the owner at .40: naming twice running
    needs ≥ .40 (`TWICE_MIN`), the owner learns only at ≥ .45 (`faces.js`; test `faces_test.js`). By design: by day the
    police act, 23-06 a look only, with him in front she asks him who; the new-face blink + flash is build 23.
  - Drawing: the chain works (`build8_ui.js`); she drew nothing because no talk could open (the minutes).
  - 22.2 (versionCode 24, Dec 21 00:30, read on 23: the NAS ears said «unsure» in 97 of 173 checks, `nm` 25 against 4
    wakes): her name in the raw words of an «unsure» answer wakes her only with a voice right at her (`near`) or a face
    in front; the TV's babble has neither (`talk.js` `heard`, counted `nu`; test `wake_ui.js`).
  - 22.3 (versionCode 25, Dec 21 night): the minutes count ONLY real talk (his voice or hers, `talk.js` `countOpen`; the
    open time in all stays as `oall`), his ask «الدقايق تتحسب علي الكلام الحقيقي بس»; why each talk opened is in her
    heartbeat (`sw` n name / t tap / g gated / o other) to find the rest of the waste. The kill switch fired by accident
    4 times in 4 min: now a 3 s hold arms it (white ring, her eyes ask), only lifting the finger then quits; sliding away
    or resting 5 s more = nothing (`app.js`; test `quit_ui.js`).
  - 22.4 (versionCode 26, Dec 21 morning, «انا كنت نايم، ازاي اتكلمت و انا نايم ٧٨ دقيقه»): overnight in a dark room
    the NAS ears wrote «فريدة» into the room's hum 475 times (the hot word prompts whisper), 38 talks opened. Now:
    (1) nobody seen in front for 10 min = `strict`: the NAS hears a name hit AGAIN without the hot word, and only a
    name heard both times wakes her (`agent.py` `farida_hear_in`, `strict_no` in `house farida ears`; a tablet that
    doesn't say is strict); the «unsure» rescue needs a face (or a near voice with someone seen in 2 min).
    (2) a talk nobody answers ends 7 s after her last word (`no reply`, heartbeat `nr`) and costs 0: the minutes count
    only a REAL talk: his first words hold more than her name, he answered her, or a tool ran (`S.real`).
    (3) 3 talks her name opened with no answer within the hour, nobody in front: her name opens nothing (`wc`) until a
    face or a touch. Tests: `wake_ui.js` (strict, no reply = 0 min, the cap, a real reply counts), NAS
    `test_hear_strict_night_noise` (a night of hum → no name).
  - 22.5 (versionCode 27, Dec 21): (1) his power press = she sleeps for real (`MainActivity.offNow` on SCREEN_OFF /
    SCREEN_ON / USER_PRESENT): the music stream muted, cameras / clips closed, no FLAG_TURN_SCREEN_ON, no update
    install (`Updater.offer` waits), and the page's `FaridaAsleep` stops her ears (`ears.js feed`), eyes (`senses.js`,
    `faces.js`), talk and moments; heartbeat `off` / `offn`. (2) her voice can't (minutes / talks used, Google's daily
    voice quota, Live backing off): she answers in WRITING (`talk.js` `writeTalk`): his words from her NAS ears go to the
    name check's text model with her prompt and tools, her lines show under her eyes (`#note.say`) and go; he goes on
    without her name for 45 s; the voice-limit line flashes 6 s and never stays (`flashNote`); heartbeat `wr` / `wrl` /
    `wre`. Tests: `wake_ui.js` (screen off → nothing heard, sent, seen or opened; on → back; minutes used → a written
    talk, a tool, nothing stuck).
    (3) she spoke with nobody calling her (he said at work: «بتتكلم من غير مايطلب منها ولا حد ينادي عليها … تسمع ٢٤ ساعه
    عادي … بس متتكلمش غير لما حد ينادي عليها»): 3 talks came from 22.2's «unsure name + a face in front» rescue (office
    chatter, him at his desk). Now the NAS ALWAYS hears an «unsure» name again without the hot word and alone decides
    `name` (`unsure_yes` when it was really said); the tablet's rescue is gone for a v2 NAS. Tests: wake_ui (unsure + a
    face = no talk), NAS `test_hear_strict_night_noise`.
  - 22.6 (versionCode 28, Dec 21, his ask again with a screenshot of the generic glyphs): each person's REAL face in his
    phone's «الناس اللي فريدة تعرفهم»: the tablet cuts a 96 px JPEG (≤ 8 KB) from a sure, clear look (score ≥ .5; a new
    one after 6 h or a clearly better look; `faces.js` `iconCheck`, heartbeat `ic` / `pic`), sends it as `icon` in its
    people backup; the NAS checks it is a JPEG and keeps it like a seen time (memory first, off the NVMe), the phone
    row draws it (`app.js` `pplDraw`, the glyph when none). The picture goes ONLY to the NAS and his phone on the
    Wi-Fi: never git, logs, or ntfy (`ntfy._post` drops `icon`). Tests: NAS `test_people_icons`, `faces_ui.js` 23,
    `web/tests/farida_tab_ui.js`.
  - 22.7 (versionCode 29, Dec 21, «كمّل على الحاجات اللي بعدها»): a NEW face (clear, held ≥ 2 s, not one seen in the
    last 10 min) is KEPT as a person with no name (`unk`, name «غير معروف», its icon cut then; `faces.js` `newFace`):
    her eyes shut and open and a white flash (`snapLook`, a look only, no sound; none at night / silent / asleep /
    dozing); then, as before, she asks the owner who his guest is or does the police act. Seen again later (≥ 30 min):
    she asks again, no new entry, no new flash. meet(name) names that same person (merged into one already called so);
    his phone names them too: «اسمه» in the person's edit (not the owner's) → `farida_person` `name` → `name_at`; the
    newer `name_at` wins both ways (NAS `_farida_people_put`, tablet `takeInfo`). An unnamed face is still nobody's for
    «افتكري» (`front()`), and plugs see it as a stranger. ≤ 12 unnamed (the one unseen longest goes). Heartbeat `snp` /
    `unk`. Tests: NAS `test_people_unnamed`, `faces_ui.js` 23 (new face), `web/tests/farida_tab_ui.js` (p3).
  - 22.8 (versionCode 30, Dec 21, «كمل بقيه الحجات اللي كنت طالبها كلها»), the face part of the lists above:
    · a known face back after ≥ 30 min is greeted ALOUD now (his exception): `Talk.hello` = inside an open talk, else a
      short talk of her own (why "greet", `sw` h; nobody answers = closed 7 s after her words, 0 minutes); everyone who
      shows up within 1.2 s is greeted together in one line by name, the line fitting each (his «مين ده / تتعامل معاه
      ازاي» + up to 3 lines of her memory, `profileOf`); at night / silent / asleep it waits for her name as before.
      Heartbeat `gra`. · he was with her ≥ 20 s and walks away → a sad look 4 s later (no sound, ≤ 1 per 10 min, `sad`).
    · touch by place (`face.js` REACT head / tickle / knock, `tch` h/t/k): a stroke on the top third = petting her head
      (love / pleased / shy, eyes up), on the bottom third = tickles (giggle + a wiggle), a tap on the top quarter = a knock
      (shut, squint, then dizzy / wink); no new sounds. · the weather now (icon + temperature) above her clock chip,
      the same chip (`#faceWx`, a tap = the weather page). · the top-right dot = the phone's Conn dot (`#conn`, office.js
      `conn`): green = the NAS on the home Wi-Fi, blue = over Tailscale, red = no NAS; her talk dot moved left of it.
    · her place in her prompt: at work polite and SHORT (the tie on), at home playful, joking with him and the kids,
      always kid-safe (office.js `HOME_NOTE` / `AWAY_NOTE`). · the «camera» hand gesture: two «L» hands framing a
      picture at the face (`hands-core.js` `frameL` / `cameraFrame`, read in the worker only when two palms are at the
      face), held (Holder) → `Photo.take(3)` with the flash (≤ 1 per 20 s, `camg`). Tests: `faces_ui.js` 3 / 4 / 9,
      `build9_ui.js` I, `hands_test.js` 0, `office_test.js`.
    · the house part, same build: away, «Cameras» = each camera as a still refreshed every 4 s (`app.js` `stills()`,
      NAS `/farida/stills.json` + `/farida/still/<cam>.jpg` through the gate, Wi-Fi + Tailscale, `_cam_jpeg` from RAM;
      cams.json stays home only); her mind learns from his phone calls too (`_mind_from_call` in `_take_call_log`, filed
      under the owner); after each talk the digest also reviews HER like a call review: ≤ 2 lessons «درس: …» in her self
      (they reach her prompt); the house's readings kept on the tablet (`talk.js` houseCache: the heartbeat every 3 min at
      home / 12 away, the devices every 5 / 30, never asleep; `house_status` answers at once when ≤ 90 s old, `hc`/`hcn`);
      one new move a night after 22:00 (`moves_learn`: Gemini composes 2-8 steps of her own expressions / looks / bounce /
      shake / blink, checked by `_move_check`, ≤ 8 s, no sound, ≤ 30 kept in /data/farida_moves.json, one small write a
      night; `/farida/moves.json`; fx.js `Fx.learn` plays them as `l_<name>` in her idle life; listed on his phone under
      her memory). The wallpaper (her eyes on black) is set once as home + lock (`MainActivity.wallpaperOnce`,
      SET_WALLPAPER, prefs `wallpaperV`). Tests: NAS `test_cams_stills_away`, `test_mind_learns_from_calls`,
      `test_moves_learned_nightly`; `build9_ui.js` I2 / I3; `web/tests/farida_tab_ui.js` (moves, calls).
  - 22.9 (versionCode 31, Dec 21, «لما بعمل بايدي صوره كاميرا قدام عيني مش بتفهم انها المفروض تاخد صوره»): the camera
    gesture as he does it, IN FRONT OF HIS EYE (`HandsCore.camera`): two «L» hands near each other or apart, his face
    seen or hidden behind them, or one «L» hand with its corner at an eye; palms anywhere are read (≤ 2), the hand check
    keeps going while palms are up even with no face (up to 10 s on his last face). Held 0.8 s → `Photo.take(3)`.
    Heartbeat `camn` (ok/looks), `camw` (why not). Test `hands_test.js` 0 (23.1 cases).
  - Build 24 part 1 (versionCode 31, Dec 21, «عايزك تنزل local model عالتابلت … تتجاوب فجزء من الثانيه اول مايسمعوا
    اسمهم»; he chose on the phone «ابدأ بالاتنين»: her own name spotter + her «نعم؟»): faces were already on the tablet.
    · `spot.js` + `spot-core.js`: openWakeWord's mel + speech-embedding models (vendor/oww-*.onnx, Apache-2.0, ~2.4 MB)
      on her faces' runtime (faces-worker.js `spotFeed`, native ORT on the MatePad), only while someone speaks and no
      talk is open: one 96-number embedding every 80 ms. It LEARNS «فريدة» from every burst her NAS judged (her name /
      not her): templates = what her name bursts share and the others don't; the line sits over every «not her» burst;
      armed only with ≥ 6 names, ≥ 20 others and ≥ half of hers caught (leave-one-out). Kept: only these numbers, 1 byte
      each (localStorage "spotModel"); never sound or words. Learning runs in a Worker (the page in the fallback).
    · armed + two looks in a row over the line → `spotWake` opens the talk at once from the burst's start (~1 s after
      the word, not 3+); her NAS still checks that burst: «not her» = learnt at once (`spw`), «her name» = learnt.
    · «نعم؟» in her own voice: made once by Gemini's TTS in her call voice (localStorage "spotYes", needs no internet
      after), played only when he stops after her name; the talk is told she said it (a bare name → she waits).
    · heartbeat `sp` (names.others.templates.armed.yes), `spl` (line/catch share/ms a step), `spn` (hits.wakes.wrong.
      نعم said). Tests: `spot_test.js` (learning, arming, no false wakes, save/load, the real models), build9_ui I4.
  - Build 24 part 3 (versionCode 32, Dec 21, «كمّل الجزء التالت: تفهم وترد من غير نت»): with no internet (Gemini
    unreachable, `S.netDown`) and her NAS's ears on (home Wi-Fi), her name → a 2.5 s look whether Google answers again
    (`netProbe`); if not, her NAS's ears write his words and `houseAsk` → POST /farida/think: the NAS answers what it
    knows itself (`_farida_rule`: the time, the date, the weather it last read, the internet line, «سامعاني؟»), else the
    Dynabook's ollama (hosts.json «dynabook», qwen2.5 first, 25 s, `keep_alive` 10 m; never the NAS's ollama), else an
    honest line. Her answer: her written lines AND aloud by the tablet's own offline voice (`Speak.java`, Android
    TextToSpeech, Arabic when it has it; `tts` in her heartbeat says which). Nothing kept; no paid service; nothing
    leaves the house. Heartbeat `ofl` (woken.answered.said), `oby` (nas | dynabook | none); `house farida state`
    `think` {model, ok, fail, rule, none, ms}. Tests: test_farida2 `test_think_without_internet`, build9_ui I5.
  - 24.1 (versionCode 32, his screenshot Dec 21 «اتعرفت عليا ك ٣ اشخاص مختلفين»): his face at an angle was kept as two
    «غير معروف». Now: a track that was him once (`everOwner`), or looks like him on average (`ownSc` ≥ .26; ≥ .19 when it
    starts within 6 s of his face going), never becomes a stranger / a new face; a new face only after ≥ 4 s and 4
    unsure looks with nobody known near (`newOk`); unnamed people that match a named one (any look ≥ SAME) are joined
    to them (`mergeUnknowns`: at start, after a new face, every 10 min; `mrg` in the heartbeat); his phone naming an
    unnamed face with a name she knows (his own too) joins them. Tests: faces_ui 24.1.
  - 24.2 (versionCode 33, Dec 21, «لما بتصورني المفروض تعمل count down من ٣ ارقام بشكل حلو و بعدها تضرب فلاش الشاشه كلها
    ابيض علي 100% brightness عشان تنور وشي وهيا بتصور»): `Photo.take`: a ring that empties each second around a big
    white number popping in (٣ ٢ ١, in the middle), the camera switched to its full size during the count; then the
    WHOLE screen pure white (`#flash.full`, opacity 1, over everything; the screen is always at 100 %) for 0.35 s BEFORE
    the picture and during it, so it lights his face; then the white fades. Every photo (his «صوريني», the camera hand
    gesture). Found on the way: a stray CSS block left from the removed `#campeek` (build 15) had swallowed the
    countdown's rule since Dec 20 (it sat in the corner); removed, and wake_ui checks the countdown is centred.
  - 24.3 (versionCode 33, Dec 21, he CHANGED the silence: «عايز لما بعمل double click عالشاشه يبقي معناه ان فريده تسكت لكن
    مش تبطل تسمع او حتي تكتب عالشاشه … كل الموضوع بس تبقي silent عشان لو انا فاجتماع»): silent (double tap, «shh») =
    NO SOUND only. Her NAS's ears still check her name while silent; her name → `wakeByName` answers in WRITING under her
    eyes (`writeTalk`, its note says she is silent for his meeting: no sound, no tool with sound unless he asks), never
    a Live session, never aloud (not the offline voice either). Orange eyes, a double tap to end it, kept over a restart:
    all as before. Heartbeat `silw` (names answered in writing while silent). Test build9_ui I6.
  - 24.4 (versionCode 34, Dec 21: «خلي farida تبقي متاثره بحراره الجو و يبقي الخلفيه عندها فيها effects خفيفه اوي بتدل عالجو
    / ليل نهار شمس قمر هلال سحب رياح تلج مطره رعد برق / و تتاثر بيهم و تغير شكل عيونها لحظه كده و ترجع تاني و التاثيرات
    تفضل فالخلفيه»): `sky.js` (`FaridaSky`), one canvas UNDER her eyes (z 1), only on her face, very faint (alpha ≤ ~.4),
    from the NAS weather (`FaridaUI.weather`, nothing to the internet): night = twinkling stars + the moon in today's
    real phase (crescent / half / full, from a known new moon); day = a warm sun glow along its arc (sunrise → sunset);
    clouds by cover (darker in a storm), fog bands, rain slanted by the wind, snow, wind streaks (≥ 20 km/h), a storm's
    faint lightning; hot (≥ 32°) a warm haze from below, cold (≤ 12°) a frosty blue edge. Her eyes react a moment and
    come back (Face.set with a time, NO sound): a weather change, a lightning flash (≤ 1 in 90 s), and every 30-45 min;
    never in a talk / drawing / lamp / fx / asleep. Stops drawing while she sleeps or the page is hidden; ~12 fps only
    when something falls, else ~6. Heartbeat `sky` = kind.reacts.flashes. Test `sky_ui.js` (in page_ui).
  - 24.5 (versionCode 35, Dec 21: «ال animation لسه مفيهوش حركات كتير زي ماتوقعت انها تتعلمه لوحدها» and «لسه في مشاكل
    فالتواصل» → «كله مع بعض»: cut off mid-sentence, not answering her name, late / not understanding):
    (1) her learned moves never reached her since build 23: the page asked /farida/moves.json without her key (the NAS
    refused, «refused /farida/moves.json … not the paired tablet» in -diag); MainActivity now adds it. The NAS makes up
    to 3 a night (`MOVES_NIGHT`, 20 min apart) until 30; her idle picks a learned one 35% of the time (was 20%).
    (2) her name spotter (spot-core.js) CENTRES every embedding on the house's own sound (`mu`): raw speech embeddings
    all look alike, so on the tablet the line sat at 1 and recall 0 (never armed). A «not her» waits 10 s: a tap right
    after a voice at her (`near`) = a missed call, learnt as her name (`Spot.missed`, heartbeat spn 5th = miss). She keeps
    learning while silent (waking on it stays off while silent). (3) each cut of her voice says why (`cutw` = his turn
    still going . he talked over her . nothing of his sent), to fix the right one next. (4) his phone: an unnamed face
    gets a picker of known names (+ «اسم جديد»); picking one joins them (asked of the farida-mobile thread; the tablet's
    `takeInfo` join is from 24.1). (5) the NAS's memory digest tries the next model when one is too slow.
  - 24.6 (versionCode 37, Dec 21, from his main chat: «فريدة التابلت أضعف بكتير في كل حاجة من فريدة الموبايل … قارن نقطة نقطة
    وطوّرها لحد ما تبقى على الأقل في مستوى الموبايل»). The same Live engine, persona, prompt and models (live.js,
    voice-core.js, config.json are copied into the APK); what made her weaker was around them, in talk.js:
    (1) the mic went to Gemini only in local bursts, ended by a 1.2 s local tail + audioStreamEnd (a pause cut his turn,
    the answer waited for it): now, in a real talk, the mic streams ALL the time like the call, Gemini's VAD ends his
    turn (`pumpAll`); her own voice is still never sent (echo) unless he talks over her; the gated fallback is as before.
    (2) barge-in needed +18 dB held 0.7 s: now +12 dB, 0.45 s (`BARGE_DB`, `BARGE_MS`), his words from the start of it.
    (3) a dropped talk (1011 …) or a failed connect backed off 1-10 min: now it comes back once at once (1.5 s, the
    same context by her resume handle, «كمّل من مكان ما كنا»), a second within a minute backs off (`rty`).
    (4) IDLE 9 → 15 s; «no reply» counts from when she was ready, not from the start of a slow connect.
    (5) BUG since build 9: `S.ownerSaid = ""; S.sentCmds = []` sat inside a comment, so a request repeated in a later
    talk got «اتبعت قبل كده»: now reset each talk (not on a reconnect).
    (6) the phone's vibe() hello / goodbye for the call («ادخل بترحيب…») contradicted «answer at once» face to face:
    voice-tablet.js rewrites that line. Not done yet (next): the phone's betterWords re-transcription of his words,
    echo-mute after send_command, a warm connection while her name is checked. Tests: voice_ui (streams in the quiet),
    build9_ui I8 (reconnect, the reset), wake_ui (her echo still not sent).
    24.7 (versionCode 38, Dec 21, «عايز تحكمات اكتر اقدر اعملها من farida mobile … امكانيات و تحكم و insights اكتر علي
    farida tablet»): three phone ops on the NAS (the home Wi-Fi only, like farida_conf): `farida_insights` (numbers only:
    her state, today's talks / minutes / name heard / missed / cuts / reconnects, the spotter, moves, sky, people counts,
    ears, last 8 errors, the tune, his last commands), `farida_tune` (idle_s 8-60, barge soft|normal|hard = 8/12/18 dB,
    minutes 30-240, sky, anims few|normal|many, spot, greet; kept in farida_conf.json as `tune`, written only on a
    change, kept when his key / voice change) and `farida_act` (silent_on/off, sleep/wake with the lamp, say ≤ 200
    chars, show clock|weather|cameras|face, photo; reload/restart through her ctl; moves_now on the NAS). Commands sit in
    RAM ≤ 10 min (≤ 20) and ride conf.json `acts`; she polls her conf every 20 s, runs each id once (kept in
    localStorage) and acks it in her heartbeat `act`. The words of «say» are never logged. The screens are the
    farida-mobile thread's (tab «فريدة»). Tests: test_farida2 (Wi-Fi only, tune clamp / no rewrite, acts once + ack,
    insights), build9_ui I9.
    24.8 (versionCode 39, Dec 21, «فريده تابلت بترد ببطئ شديد و مش بتتعرف عالناس الجديده بسرعه»): (1) a warm Live
    session: when a voice right at her (or a face in front) goes to her NAS's name check, the Live session connects at
    the same time (her prompt for «her name»), so her name opens a talk already connected, like the phone's call that
    connects while it rings (`warmUp` / `dropWarm`: unused = closed after 12 s, ≤ 1 per 15 s, ≤ 80 a day, never while
    silent / asleep / at night / out of minutes, never when something waits to be said in her first answer). Heartbeat
    `wrm` made.used.dropped and `lat` = medians: connect ms . her first sound after her name ms (insights warm / lat_ms).
    (2) faces: a new face is kept after 3 clear looks / 2.5 s (was 4 / 4 s); a face she doesn't know is looked at every
    0.55 s (was 0.9); someone with < 8 looks learns a sure look (≥ .44, was .5) every 30 s (was 2 min). The owner's
    rules are unchanged. Tests: build9_ui I10, test_farida2 (insights).
    24.9 (versionCode 39, same day: «كل ماحد يقولها اعملي حاجه او اتفاعلي معايا تقول (بعته) … عرضت تلعب اكس او و مظهرش
    حاجه عالشاشه … بتنام كتير … مش عارفه تتفاعل و تعمل اشكال بوشها مع الاطفال»): she sent anything asked of her to the
    house (send_command → «اتبعت»). Now her tablet tools are declared FIRST, send_command's description says «للبيت بس»,
    the footer says her face / screen / games / drawings / photo are hers to do, and a send_command whose text is about
    them (`tabletAsk`: إكس أو → tictactoe, ارسم → draw, صوريني → take_photo, وش / اتفاعل / اطفال → make_faces, الساعة / الجو
    → show_screen; anything with التلفزيون stays the house's) is NOT posted: she is told the tool to call (`nsc`). A new
    tool `make_faces` (funny / cute / surprised / scary / crazy / copy: ~5 s of eye moods + animations, `mfc`) and a
    footer rule to play with children. After a talk her eyes close only when nobody was seen in the last 2 min, and open
    again when someone comes in front. Tests: build9_ui I11, faces_test (guests learn ≥ .44 below 8 looks).
    24.10 (versionCode 40, Dec 21, asked of the farida-mobile thread: «لما ادوس علي صوره حد يفتحلي الصور اللي اخدها للشخص
    ده اقلب فيهم و يسمحلي امسح منهم عشان لو في صور مش مناسبه»): each look she keeps has a key (`FacesCore.lookKey`, a
    hash of its stored numbers) sent with the backup as `lk` (aligned with emb); its picture (192 px JPEG ≤ 30 KB) goes
    once to POST /farida/pic (Java allows the path) and is filed as /data/farida_pics/<k>.jpg (mode 600, written once,
    never rewritten; a person's go with «انساه»). Phone ops (Wi-Fi only): `farida_pics` {id} → pics [{k, img, at}] (img
    null = no picture), `farida_pic_del` {id, k}: the look (numbers + picture) leaves the list, its key goes into the
    person's `drop` (≤ 40) so a later backup never brings it back and the tablet drops it too (`applyDrops`, heartbeat
    `lp` sent.dropped.waiting); the last look is refused («امسح الشخص نفسه»). Tests: test_farida2 (pictures), build9_ui I12.
    24.15 (versionCode 42, Dec 21, he said: «عايز اقدر اضيف اشخاص او امسحهم من الموبايل app و احطلهم شخصيات فالتعامل و
    يبقي في زرار عند الشخصيه ادوس عليه عشان فريده تتعرف علي وش الشخص … ولما تيجي تتعرف علي وش حد لازم تطلع عدسه كده
    كانها محقق و بتبص علي وش اللي بتتعرف عليه»): NAS op `farida_learn` (Wi-Fi only) {id} for someone she knows or
    {name, who, how, role} for someone new → conf.meet {at, id, name, who, how, role} (kept by a settings save; never
    the owner: his face is «عرّفها عليّا»). The tablet (faces.js `startEnroll(at, meet)`, `enrollMeet`): within 3 min
    the next clear single face held 2.5 s that is NOT his (≥ .45 to his looks = «ده إنت، خلّي … يقف قدامي») becomes
    that person (new: made with his words; known: looks added; an unnamed face of theirs joined), pictures sent, «خلاص
    عرفتك يا …». Remove = the existing «انساه» (`farida_forget`); the way to treat them = `farida_person` who/how. The
    lens (mirror.js): while she works out a face, her right eye is a magnifying glass (rim + handle, the face zoomed
    and searched, a light sweeping), flashing gold when she knows them. Heartbeat fc `lrn`. Tests: test_farida2
    (learn), build9_ui I16. The phone's screens for it are the farida-mobile thread's.
    24.24 (versionCode 46, night of Dec 21, the night thread; he asked 22:40 «ركز علي التفاعل علي الشاشه … و سرعه الرد»):
    (1) a «hang» told apart (talk.js `hangKind`): his words' transcript that came within 1.5 s of her turn's end (or while
    her voice still played) is LATE, not a hang; a REAL hang (he spoke after she was done, ≥ 2 words, 8 s and nothing)
    gets ONE text nudge «ردي عليه دلوقتي … بالمصري وباختصار» (never silent / asleep). Heartbeat tk `hgk` =
    real.late.nudged.saved. Test build9_ui I15. (2) more touches on her full face, looks only, no new sound (face.js):
    a poke in one eye shuts that eye (`ouchL/ouchR`; 3 pokes in 10 s = cross a moment, then a wink); his palm (3+
    fingers or one touch wider than ~70 px) = peekaboo: eyes held shut while it stays, «بخ!» surprised → joy when it
    goes; two fingers spread = awe, pinched = squint; a finger circling her 1½ turns = dizzy. A palm / two fingers are
    never her «silent» double tap (shush.js). Heartbeat fc `tch` = head/tickle/knock/eye/peek/pinch/spin. Test touch_ui.js.
    (3) the house answers more by itself with no internet (agent.py `_farida_rule_more`): good morning / evening, «السلام
    عليكم», thanks, how she is, who she is, good night, a sum for the kids (digits, Arabic digits or number words), a
    clean joke; her written answer waits for Google 15 s (8 s after a voice failure in the last 5 min) before the house.
    Test test_farida2 `test_think_more_rules`. (4) his phone's «فريدة» tab, card «النهارده»: «سرعة ردها» (after his
    words, first sound after her name, the hangs and the ones she came back from) and «لعبتوا معاها» (touches by kind,
    only those above 0); `farida_insights` gives `lat_ms.after_him`, `hangs`, `touch`, and `of_talks` null (no cap
    since 24.22: the phone said «(الحد 120)»). Test farida_ins_ui.js, test_farida2 `test_insights_numbers_only`.
    (5) two unnamed people who are one guest are joined (faces.js `sameGuest`, in `mergeUnknowns`): two looks ≥ SAME
    or one ≥ .45, the older kept (stricter than joining a known name). Test faces_ui.js «one guest kept twice».
    24.25 (versionCode 47, night of Dec 21, his ask of Dec 20 «اللي برسمه بصباعي تفهمه»): one big clear stroke of his
    finger on her full face is known ON the tablet, no internet (shapes.js: the $1 Unistroke Recognizer, Wobbrock et al.
    2007, written from the paper; templates by maths, both ways round): heart = love eyes + the love show, star = awe +
    sparkle, tick = happy, circle = surprised + bubble, smile = giggle. Pats / tickles stay (a drawing must be ≥ 260 px
    long, ≥ 120 × 45 px; round shapes not flat); a spin now needs the finger at about one distance from her middle
    (rMax/rMin < 1.8). Heartbeat fc `tch` gets an 8th number (drawings); his phone shows «رسمة فهمتها». Tests:
    shapes_test.js, touch_ui.js 11, farida_ins_ui.js.
    Also (alive.js `welcomeKind`): her welcome when he is back in front grows with his time away: < 30 min the
    welcome, 30 min – 3 h the welcome then love eyes, ≥ 3 h balloons (looks only). Test build9_ui I16.
    His phone's switches for the night's new things (tune `nudge`, `touch`, both on by default): «تفوق لوحدها لو سكتت»
    (the hang nudge) and «ألعاب اللمس على وشها» (off = only the old tap / stroke / hold / knock). Tests farida_ins_ui,
    touch_ui 12, build9_ui I15, test_farida2 tune.
    Her greeting aloud by name fits the time of day and the first time today (faces.js `greetWhen`: morning /
    afternoon / night; first today = صباح الخير / مساء الخير, again = «نورت»). Test faces_ui.js.
    In an open talk a drawing is also told to her in words (face.js → `sayWhenFree(…, "drawn")`, one short word
    about it); she never opens a talk for it (touch_ui 13). Review fixes (night 1, cycle 11): his words never carry
    into the next talk (`close()` clears meAt / meWords, no stale nudge); a palm, two fingers or a drawing never open
    a talk (`Face.gestureAt`, touch_ui 14); a lost pointerup never sticks (the first finger resets the counts, face.js
    and shush.js); a stroke that travelled is never half of the «silent» double tap; smile / tick must be the right
    way up (shapes.js `upright`, so a pat over her head is not a smile); two unnamed guests merge only on two
    different looks each side and never while both are in front of her (faces_ui); the offline sum rounds (0.57 × 100
    = 57), «نكتب» is not «نكتة», a compound number word («خمسه وعشرين») is left alone; `spl` splits on «/» only and
    the insights show the spotter's line / top «not her» / middle «her name» (`spot.line/neg_top/pos_mid`).
    His phone's «اسمها» row (faridaCards, learn) says, while her own spotter is not armed, why: her name clearer than
    any other sound (pos_mid > neg_top: «ممكن تصحى عليه لو الحد نزل (محتاج موافقتك)») or still mixed up. Lowering the
    line is HIS call (a false wake = her talking at night). Test farida_ins_ui.
    BUILD 163, SHE REALLY DANCES (Dec 30, he said «فريدة لما بتسمع أغنية مش بترقص عليها»). Measured on real recordings at a room's
    level: the detector below never danced (it wanted −38 dB AFTER the noise filter, which removes music) and never found the beat
    of an Arabic or a children's song. Now (`beat.js`): the raw microphone in four bands per 20 ms (`ears.js` `bander`, event
    `bands`), the rises go into an autocorrelation that fades over 14 s; a song = a lag whose 1-4 times agree and stand .2 over the
    usual one for five looks (.35 = at once, from 8 s), under 31 % of holes (talk), 8 dB over the quiet room. NEVER TO THE QURAN OR
    THE CALL TO PRAYER: 55 recordings gave none; it is why the line isn't lower, and a song with no clear beat gets no dance (13 of
    26 songs did). Touch the line only with such recordings measured again (never in git). The dance: four figures of eight steps on the beat
    (side to side, a step here and there, hops, a swing), her eyes in their place, as long as the song (4 min at most, 40 s rest).
    The last 8 s alone must hold the beat too (`judge`, `fresh` .3): a recitation right after a song stops her within 8 s, she never starts on it. Never in the prayer's calm minutes. Heartbeat `bt` = dances . bpm . best score ×100 . why. Test beat_test.js, touch_ui 15.
    24.26 (versionCode 48, night of Dec 21): a song in the room = she dances: her eyes bob on its beat for up to 45 s,
    then 5 min rest (beat.js, looks only, NO sound, on the tablet only). The mic's 20 ms level (ears.js) → log envelope
    → onsets → each second the autocorrelation of the last 8 s over 60–176 BPM (Scheirer 1998 / Ellis 2007); the lag
    must agree at twice itself too (score ≥ .3 for 4 s running). Speech / TV talk score under .1. Never while she
    talks, sleeps / dozes, or her drawing pad is up; the old «music» notes (fx.js, loud room 25 s) skip while she
    dances. Heartbeat tk `bt` = dances . last bpm → insights `dance` → his phone «رقصت على أغنية N مرة»; his switch
    «ترقص لما تسمع أغنية» (tune `dance`, on). Tests beat_test.js, touch_ui 15, farida_ins_ui, test_farida2.
    Also in 48 (gaze.js, joint attention, Breazeal & Scassellati 2000): when the face in front of her turns to one
    side and holds it (yaw from YuNet's 5 points on the eyes' own axis ≥ .22, 3 looks in 1.6 s), she glances the same
    way (his right = the screen's right as he sees it; the face frames are the raw camera image) with a curious look,
    and looks back when he faces her again (< .1). 15 s at least between two; never asleep / dozing / drawing /
    dancing. Looks only. Heartbeat fc `gz` → insights `gaze` → his phone «بصّت معاك ناحية ما بصيت N مرة». Tests
    gaze_test.js, touch_ui 16. The side is from the maths, not seen on the tablet yet: if she looks the wrong way,
    flip the return in GazeCore.feed.
    Review fixes (cycle 15): a song must be loud (mean ≥ .012 rms) and full between its beats (30th percentile ≥
    2.5 × the quiet room), so a clock's tick or a beeping device never makes her dance (beat_test); no new mic frames
    (mic closed, asleep) or a moment she may not dance = the window starts again; she is put back on the beat every
    second; the 15 s between two glances are for everyone (a face lost and found is a new track).
    Also in 48 (hands-core `thumbUp`, the same hand models as «shh» / the camera gesture, on the tablet): a thumbs-up
    held (3 of 5 looks over 0.5 s) = her eyes say «تمام» back (happy + sparkle); in an open talk a short word too;
    20 s between two; never while asleep or silent. A thumb straight and up (≤ 40°), standing out past a fist of all
    four fingers. Heartbeat fc `thb` → insights `thumbs` → his phone «ردّت على «تمام» بإيدك N مرة». Test thumb_test.js.
    Also in 48: «حجرة ورقة مقص» (rps.js, Gemini tool `rps` play / end in voice-tablet.js; «حجرة ورقة» in a
    send_command stays on the tablet): the three words count down big on her screen (no sound), then ~1.6 s of hand
    looks (faces.js `handsOnce` → hands-core `rpsOf`: 4 fingers folded = rock, 4 straight = paper, index + middle =
    scissors; the most seen wins); her pick random; her eyes win / lose / tie; the tool's answer gives both picks, who
    won and the score so she says it. No hand seen = she says so. Heartbeat tk `rp` → insights `rps` → his phone
    «حجرة ورقة مقص N دور». Tests thumb_test.js (rpsOf), touch_ui 17.
    And «أنا رافع كام صباع؟» (Gemini tool `count_fingers`, rps.js `count`; «كام صباع» in a send_command stays on the
    tablet): ~1.4 s of hand looks, hands-core `fingersUp` per hand (the four fingers straight + the thumb straight and
    away from the index's root), both hands added, the most seen count shown big in Arabic digits and returned to her.
    Tests thumb_test.js (fingersUp), touch_ui 18.
    And her eyes while she talks (face.js, Andrist et al. HRI 2014 «Conversational Gaze Aversion»; Kendon 1967): her
    turn starts with a short look away (planning), then back at him; while she speaks she looks away every ~3.5–6 s
    (0.7–1.2 s), while she listens every ~5.5–9.5 s, as before. `Face.aversions` counts the turn starts. touch_ui 19.
    24.27 (versionCode 49, night of Dec 21): her hand games with NO internet. /farida/think answers «حجرة ورقة مقص» /
    «كام صباع» with {text: "", tool: rps | count_fingers}; the tablet (talk.js `LOCAL_TOOLS`) plays it on its own and
    shows + says (the tablet's voice, never while silent) the game's own short line (`say` in rps.js results). Only
    these local tools ever run from the house's answer. Tests test_farida2 think_games_offline, build9_ui I5b.
    And «استغماية» (Gemini tool `hide_seek`, rps.js `hide`, also with no internet): her eyes shut while she counts to
    ten big on her screen, «جاهز ولا لأ؟ جاية!», then she looks side to side up to 90 s; a face in front of her
    (Faces.here) = «لقيتك!» (joy + confetti; told to her if the talk is still open), else «استخبيت حلو أوي!». Looks and
    words on the screen only. Tests touch_ui 20, voice_ui (her tools), test_farida2.
    Review fixes (cycle 23): an offline game leaves a plain model line in the written history (never a call with no
    answer: Gemini refused the next ask); hide and seek stops quietly when she sleeps / the screen goes off / rps end,
    finds him only after he was out of her sight («لسه شايفاك! استخبى بجد» if he never hid), and «لقيتك» goes only
    into the same talk that asked for the game, never a gated one. Tests touch_ui 20, build9_ui I5b.
    Cycle 25: she leans her head with his (gaze.js `roll` / `tfeed`, `Face.lean`): his head held leaning over 15° (3 of
    4 looks in 1.6 s) = her whole face leans the mirror way (×0.8, at most .3 rad, eased), straight again when he
    straightens or after 6 s; 10 s between two; looks only. `fc gz` = glances.leans, insights `lean`. touch_ui also
    checks that every heartbeat key the NAS takes (_FARIDA_TK / _FARIDA_FC) is really sent: a «//» comment put in the
    middle of a heartbeat line once hid all the keys after it. Tests gaze_test, touch_ui 16b.
    Cycle 26 (the NAS, no internet and no Dynabook): «احكيلي حدوتة» = one of five short stories of hers (Egyptian,
    «توتة توتة خلصت الحدوتة»); «فزورة» = a riddle; his next words: right = «برافو», «معرفش» = the answer, another
    question = that question, wrong = «لأ، قربت» + the answer; «اه / يلا» after «عايز فزورة تانية؟» = the next one,
    never the same twice. «احكيلي عن …» still goes to the model. test_farida2 think_stories_riddles.
    Cycle 27 (build 50): his phone's switch «تقلّدك» (tune `mirror`, default on) stops her glances where he looks and
    her head leans (Gaze.on). Tests touch_ui 16c, farida_ins_ui, test_farida2.
    Cycle 28: «العبي معاهم» on his phone (farida_act `game`, arg hide | count): hide and seek or counting fingers starts
    on her screen (looks and words, no talk opened); refused while she is asleep or a game is on. touch_ui 21.
    Review fixes (cycle 29): after a riddle «لا / مش عايز / خلاص» = «ماشي»; his question («… كام؟») is that question,
    never judged as an answer; «آه / أيوه» with their hamza work (`_farida_norm`); hide and seek also stops when she is
    put to sleep (Talk.S.asleep), and a newer game ends the older one cleanly (`hideRun`).
    Cycle 30: with no internet she answers by herself on the tablet (talk.js `localAnswer`): prayer times (prayer.js,
    never sent to the house, it doesn't know them), and when the house doesn't answer either, the time and the date
    (`oby` = tablet). Anything else still goes to the house. build9_ui I5c.
    Cycle 31: one open palm held up in front of her (3 looks within 1.2 s each): her eyes follow it (Gaze.palms, from
    the shush tick's palms; the image's left = the screen's right); two palms (a wave / peekaboo) or none: nothing.
    Under «تقلّدك». `fc gz` = glances.leans.follows; insights `follow`. touch_ui 16d.
    Cycle 32: «اعملي وشوش» with no internet = the house names make_faces and she does it (a LOCAL_TOOL). build9_ui I5b.
    Cycle 33: «العبي معاهم» also has «حجرة ورقة مقص» (game rps: one round on her screen). touch_ui 21.
    Cycle 34: the tablet held tilted (~20°, 0.6 s; devicemotion, mapped to the screen by its angle): her eyes slide to
    the lower side, as if they had weight; upright on her stand nothing. Looks only. touch_ui 16e.
    Cycle 35: his phone shows «ردّت من غير نت» (asked · answered · from the tablet itself · aloud): `tk ofl` =
    asked.ok.said.mine, insights `offline`. farida_ins_ui, test_farida2.
    Review fixes (cycle 36): a prayer word answers prayer times only alone or with a time cue (امتى / الساعة / فاضل /
    أذان / صلاة / مواعيد; «للمغرب», «عالمغرب» read too), never «عاصمة المغرب» or «عملت العشا»; «كل» only as a word;
    `ofl` «asked» counts in houseAsk; the tablet's tilt never moves her eyes while dozing, drawing or dancing.
    Cycle 37 (build 52): her name spotter measures a DTW way in the SHADOW (spot-core.js `dtwShadow`, in the learning
    worker only): each «her name» burst against the others and each «not her» against them, subsequence DTW; numbers
    only (`tk spd` = pos_mid/neg_top/neg90, insights spot.dtw), it never wakes her. On Dec 22 03:59 the cosine way had
    pos_mid .369 under neg_top .519 (lowering the line cannot help); if DTW separates them, it replaces the score with
    his OK. spot_test, test_farida2. Dec 22 04:40: DTW had pos_mid .423 under neg90 .485 / neg_top .524, and the cosine way
    kept 0 templates: the embedding itself doesn't tell her name apart; next is a real wake-word model on his recordings.
    Cycle 38: his phone's «اسمها» row says what the DTW shadow found: «بتفرّق اسمك أحسن: ممكن نشغّلها (محتاج موافقتك)»
    when its «her name» median is above the 90th «not her», else «لسه مش بتفرّق اسمك كفاية». farida_ins_ui.
    Safety review (cycle 39, build 53): asleep (screen off, her drawn sleep, dozing) = a game shows no words and makes no
    face or confetti (rps.js `asleep()` guards show / face / fx; a round or count that ends asleep returns no `say`); the
    offline game path writes / says nothing if she fell asleep meanwhile; no thumbs-up while dozing; a dance stopped by
    sleep doesn't move her eyes. touch_ui 22.
    (What she adds to a drawing is no svg of her voice's any more: her pen draws it in his own lines, 24.72.)
    24.32 (versionCode 59, Dec 22, he said: «لو القلم عايزه rainbow gollow with flying glator with a magical touch / كمان فريده
    لازم تتفاعل مع الرسمه يعني يا اما تعلق عليها بالكلام و تتعرف ايه الرسمه دي يا اما ترسملي حاجه ردا علي رسمتي يا اما تكمل
    علي رسمتي و تطورها وبعد مانخلص تختفي»):
    · the pen: a rainbow (hue runs along the line, .55°/px, the next line goes on from it), a soft wide glow (butt ends:
      no beads), the colour, a thin white core; glitter (four-point stars, added light) flies off the fingertip, bursts
      where a line starts, twinkles on the lines while they stay and on hers; a last sparkle in the smoke. No sound.
    · her answer, ONE of three (she is told to vary them): words (what it is), `ink_answer` mode reply (her SVG beside
      his drawing, on the emptier side, never over it), `ink_answer` mode extend (her SVG in the picture's own
      coordinates, viewBox 0 0 cw ch, laid exactly over his drawing: she continues it). Drawn line by line
      (Draw.animate, pulled out of Draw.show). The smoke waits for her lines + 3.5 s to look, then takes both.
    · heartbeat `ink` adds .extended.replied. Test: touch_ui 24.32 (screenshots cc-farida-ink*.png).
    24.33 (Dec 22, he said with a screenshot of his phone: «مع اني قاعد قدام التابلت طول النهار لكن ملقطش ليا غير صوره واحده
    ازاي و انا عايزه يفضل يتعرف عالناس و صورهم !!»): she DID learn a new look of him (with its picture) every 2 min, but
    the backup carried only his 12 most USED looks, so the new ones (use 0) and their pictures never reached the NAS / his
    phone. Now the NAS takes 24 looks a person (FARIDA_EMB_N), the backup prefers looks whose picture is on the NAS, and
    pictures of looks she let go are swept once every 6 h (older than 1 h; NVMe kept clean). faces_ui 8, test_farida2.
    24.40 (versionCode 65, the same night, Dec 23; he said «عايز حل نهائي لمشكله التواصل دي / ركز عليها واسهر عليها طول الليل و
    طورها … كل ما دوره تطوير تخلص افتح دوره جديده وحسن فالصوت و سرعه الرد و جوده المحادثات»):
    · HER INSTRUCTIONS are written to the model in English and every word she says stays Cairo Egyptian (`voice-tablet.js`
      `prompt`, `TABLET_TOOLS`, `SAY`; `missing()` tells when the phone's file changes a line they were written from). Why: the
      phone's voice followed the same rules in Arabic only half the time (offers, promised reminders, «بعته» with no tool).
      Measured with that voice on whole made-up talks, every line graded: build 64's Arabic 67 of 89 right, 4 left
      silent, first sound 1.7 s (worst tenth 2.5); this one 85 of 96 and 70 of 77 on a second set (two runs each), no silence that
      wasn't asked again, not one goodbye, first sound 1.2-1.5 s (2.0-2.6).
    · HER FACE IS DONE BY THE TABLET ITSELF (`looks.js`; test `looks_test.js`): «اضحكي»، «اغمزي»، «هاتي بوسة»، «اعملي وش حزين»،
      «العبي معايا أشكال بوشك»، «تاني» right after … her eyes move the moment his words are in, and Google's voice is only told
      so in brackets. It has NO tool for her face, never give it one back: wanting that tool broke Google's whole session
      («1011 Internal error»), 20 of 24 such sentences, the same words every time (renamed, shorter, no lists, one tool instead of
      two, thinking on: 2 to 20 of 24 still broke). That was his daughter's «العبي معايا اشكال بوشك» with no answer. With no tool:
      1 of 47. Never write a call the way code looks («show_screen(name=…)») in her instructions or tools: she reads it aloud.
    · WHAT THE TABLET KNOWS FOR CERTAIN GOES BESIDE HIS QUESTION (`sure.js`; test `sure_test.js`): the time as it is said
      («تسعة ونص وخمسة بالليل»), the days left to Ramadan and the feasts (she said 307 for 48), and one line of what to do for the
      few asks that went wrong again and again (a game with no name gets one; a reminder, a message, a phone call: she can't, and
      says so; a name said, «افتكري …»، «انسي …» = the tool now; sing = sing; a film with no name = the house picks). The same 24
      asks: 11 right without the line, 17 with it by Google's own written copy, which drops the numbers (by ear: 13 of the first 16). A new ask that keeps going wrong gets its line here, not another rule in her instructions.
      Also from the tablet: the day and the date, the prayers to the minute, the weather now / tomorrow / a weekday (it says when it
      has none), and «متأكد؟» first for what cuts the whole house off (the router, the NAS, the internet; «ده بيأثر على البيت كله»).
      The weather and the prayers are also in her context line every talk (they weren't: she guessed them).
    · HER WORDS ARE READ BEFORE THEY ARE HEARD (`tail.js`; test `tail_test.js`, `engine_test.js`, `engine_soak.js`): Google sends the text
      of a sentence 0.4 to 1 s before its sound. «مع السلامة» that nobody said to her, and an offer at the end («تحب أعملك حاجة؟»،
      «قوليلي لو احتجت حاجة»), are cut in the quiet place before them and never heard; when that is all she had to say, not a sound
      comes out and she is asked again at once with his own words (`reads`, `cutTail`, `BACK`; twice at most, an offer once). Left alone: after
      HIS goodbye or when he is leaving (`LEAVES`), what somebody says in a story or a joke (`SAYS`, `TALE`), a game (`PLAY`), a tool's
      list. He said «بتقول مع السلامه كتير و متردش علي كلامنا»: this is the lock on it, whatever the voice does. Log `not heard:` /
      `its end not heard:`, timeline `tail-bye` / `tail-offer`.
    · SILENT IS ONLY WITHOUT A SOUND: her face still does what is asked of it.
    · THE RULES ONCE MORE AT THE VERY END, after all she knows about the people (`LAST`): behind a full memory she offered and
      asked back again.
    · NOTHING STAYS UNANSWERED: an EMPTY turn of Google's (no word, no tool, over in 0.5 s; mostly after answers of one word, so
      she never answers with one bare word) is asked again in two other forms (`blank`, `AGAIN`: the same words again came back
      empty too); words that break Google's line break it EVERY time for a while, so they are asked again in another form, with
      the same voice, at once (`S.brokeOn`); said-but-not-done («بعته» / «حاضر» and no tool called) is told to call it
      (`emptyPromise`, `DOIT`); what a tool answered with not a word from her is told (`owed`). Heartbeat `prm` =
      owed.empty.blank.falseCuts.quieter.blankOk.looks.sures.
    · HER VOICE on the tablet's speakers (`speakerChain`): evened out, clearer letters (3 kHz), no rattle, 4-5 dB louder with a
      ceiling (Google's sound comes at -18 to -21 LUFS with peaks at the top: it couldn't just be turned up). It turns itself down
      by 1.5 dB when it stops her for nothing twice in a talk (her own voice in her mic). Her report says the tablet's volume (`vol`).
    · A new build never installs in the middle of a talk (90 s after one, 20 min at most) and never lights a dark screen; her
      report comes 0.4 s after the screen goes on / off (`on`), and 2.5 s after a crash.
    · The NAS's orders to her go on from the clock after a NAS restart (they were taken for old ones); `house farida ping` =
      is the tablet awake and when did she last ask.
    · Tools for the next time: `node farida/tests/engine_soak.js [seed] [evenings] [minutes]` = made-up evenings (calls, others
      talking, coughs, net drops, broken lines, empty turns) with the rules checked on each line: «he waited 5.5 s for nothing» was
      43 of 1118 with build 64 and 3 of 1151 now; `farida/tests/bench/` + `house farida bench <branch>/<job>` = whole talks graded
      line by line (`ok`, `no`, `words`), a listener that writes down what was really said (`hear`: Google's own copy drops the
      numbers), one that compares two recordings (`judge`). Google answers the same words the same way for a while: one sentence is
      ONE sample however often it is run; use many sentences.
    24.65 (versionCode 87, the night of Dec 23-24): A ROOM WITH CHILDREN IN IT DOESN'T STOP HER VOICE. His words of these days: «عايز حل نهائي لمشكله التواصل دي», «ولما نناديها متردش او تتاخر فالرد».
      Read in the marks of Dec 23's 49 talks: THIRTY TIMES she stood still in the middle of a word for a noise nobody had said a word in, ten of them for 4 to 10.6 s (each burst of a noise made a piece of
      its own and each was waited for in its turn), and six asks waited up to 7.6 s for a last piece with nothing in it.
      a) HIS WORDS DECIDE, not how loud the room is: she stops for a sound at once as always, and with not a letter of it written in 1.6 s (2.2 s for a voice across the room) she goes on by herself. Never longer.
         What comes of it later is still his turn (`setAside`, `standsStill`).
      b) His words are here and the noise goes on behind them: she is asked with them, and doesn't wait for the noise to end (`wordsOver`, `dry` / `dryEnd`: as long as that voice's own words take to be written).
         What the house is to do waits longer (2.6 s, 3.3 s for a far voice), «شغلي المروحة … بس بعد ساعة» is one order.
      c) A noise that stopped her for nothing doesn't stop her again for 30 s unless it is clearly louder (4 dB, and 2 more each time); a voice whose words came late counts for none (`falseStop`, `wasHim`).
      d) A word said INTO a noise is heard: it was lost before (`setAside` opens its piece again); the same words written once more, or their beginning or end only, aren't asked twice (`sameAsk`).
      Measured on made-up rooms with children in them (`engine_soak.js`, `KIDS=1`: every voice at its own distance and with its own delay): 42 evenings; longest stand-still 15.9 s before, 2.3 s now; an answer with a
      loud noise right behind the question 8.2 s before, 3.6 s now; seventeen of ninety such questions got no answer before, none now. NOT solved: a voice only as loud as the noise itself (0 to 4 dB over it) isn't heard over
      her story, she hears it when she stops; and two people talking to each other near her while she tells one still make her stop.
      Fable read it before it went out (8 points; the worst: a far voice whose words are written slowly was answered on half of its question). Tests: `engine_test.js` (rows «build 87»), `scribe_test.js`, `engine_soak.js`.
    24.66 (versionCode 88, the morning of Dec 24): WHAT SHE USED OF THE INTERNET TODAY IS ALWAYS ON HER SCREEN. He said «عداد استهلاك فريده تابلت للنت اختفي من تحت شمال». The chip (`office.js`
      `showData`, `#officeData` under the minutes) was made in build 9 to show only while she is out of the house; since build 22.1 she really knows when she is home, so there it was gone. Now it shows
      wherever she is, once there is a count: all her app pulled and sent since midnight, Wi-Fi and SIM (build 18's `Diag.allToday`), arrows at home, the briefcase at work, hidden only in a meeting. Found with it:
      a tablet whose date was ahead for a while would have shown ٠ till that day came: a day that hasn't come yet is dropped. Tests: `office_test.js` 7, `build9_ui.js` E.
    24.67 (versionCode 89, the same morning): THAT COUNTER IS INTERNET ONLY. He said «السحب ده المفروض استهلاك انترنت مش wifi traffic / العداد ده عشان اعرف لو التابلت بيسحب نت كتير». Build 18's count was all
      her app's traffic: 928 MB that morning, with her updates, the cameras and her pages in it, all from the NAS. Now at home it is the router's own number for the tablet, the one «استهلاك النت» shows on his
      phone (`_farida_net` in home.json `net`: {mb, day, usual}); out of the house the SIM's bytes (Android's count) and what she used on somebody else's Wi-Fi go on top (`office.js` `netReading`,
      `usedToday`). At home with no number from the NAS it says «— نت», never the Wi-Fi traffic in its place. Above its usual day (the middle one of the last 7: half as much again and 200 MB more) it is amber
      with «أكتر من العادي». Tests: `office_test.js` 7, `build9_ui.js` E, `test_farida2.py` «the routers number».
    24.68 (versionCode 90, Dec 24): WHAT IS DRAWN ON HER SCREEN COMES ALIVE. He said (05:33): «لما حد يرسملها حاجه عالشاشه تخدها تحركها كانها حيه / مش مجرد تحركها يمين و شمال لا الرسمه نفسها تبقي
      كان اتطبق عليها قوانين الفيزيرا و بقت حيه مش مجرد block / يعني مثلا ارسم نخله .. تفوم تهز جزعها وورقها / رسمت عربيه / يبقي تخليها تدور و تترجرج و تطلع دخان و تمشي / رسمت حيوان يبقي يتحرك بحركات
      تناسبه و تبقي قدر الامكان ال physics بتاعتها حقيقيه». THE RULE: his own lines bend, turn and carry one another; a drawing is never slid or shaken as one stiff picture (`living_test.js` measures it: what is left
      of a move once the turning and the sliding of the whole are taken away must be > 2 % of its size, for each of the 88 kinds).
      · WHEN: 3 s after the finger has left it stretches and wakes; a finger that draws on in that second has the lines back as he drew them, one that only taps it or rests on it pokes / holds it (no dot is added, she is told
        once); at 4 s it goes to her talk as before (24.31), and she is told that it woke. It lives 34 s, longer when it is touched or something is drawn beside it (at most 170 s), then it drives / walks / flies away, what stands goes in smoke. Several things in one drawing (a house, a sun, a tree) each live
        their own life, five at a time.
      · WHAT IT IS: `what.js`, a recogniser on the tablet itself (92 kinds in 34 ways of life; nothing goes out for it): 84.6 % right on 79,463 drawings it had never seen, the way of life 89.8 %; `farida/tools/draws/`
        makes it (trained on Google's Quick, Draw! dataset, CC BY 4.0). When it wasn't sure and she names it («دي عصفورة!»), it goes on as what she said (`X.heard`); her everyday words name nothing
        («يا قمر», «بقت حية», «شكله تعبان», «دي مش قطة، ده كلب» = a dog): `X.named`. She gets the tablet's guess as a guess (her own eyes have the picture), never «شخبطة» for a child's drawing. What is not known lives as jelly.
      · THE LAWS (`living.js`: gravity 1900 px/s², 120 steps a second, wind in gusts that cross the screen): stems and tails are jointed rods with springs, a body is matter that keeps its volume, wheels roll without slipping on
        their suspension, a standing foot stays where it stands, a hanging thing swings with the pendulum's own time, what is thrown flies with the finger's speed, falls and bounces. Ways: `living-ways.js`, `living-more.js`.
      · A FINGER ON IT is the thing's alone (`X.finger`, asked before everybody else who listens to the glass): a poke, a hold (it hangs from there), a throw. Never her «silent» double tap, never the meeting's long press. Beside
        it everything is as before.
      · Her lines on his drawing hang on it (`X.add`), her own drawing beside it wakes too (not one with words in it). A heart, a star, a ring in one line: her eyes answer as always, then they live, with no talk about them.
      · TWO CHILDREN DRAW AT THE SAME TIME, or one draws while the other holds what lives: every finger has its own line (`others` in ink.js; before, the second finger wiped the first one's line). The hand that draws and rests on
        the glass near its own line draws nothing and breaks nothing (`deaf`). Two or three pats on her head are no drawing (`pats`): the taps after them are taps, and two of them her «silent».
      · Whatever needs the screen takes it at once: a game, a photo, the clock, the cameras, a meeting, an app, a song, her posters, the lamp, her own shows, her sleep, the screen off (`busy`); her own little shows wait while a
        drawing lives (`FaridaLiving.busy`). Nothing runs when nothing is drawn, and its sheet is given back. One that breaks goes alone (`lost`), the others live on. No sound of its own (a new one needs his OK).
      · Found with it, wrong since 24.31: two dots drawn as eyes were taken for her «silent» double tap and left no mark (`Ink.mine`: beside lines being drawn a tap is a dot); a small quick ring opened a talk as a tap (`tapHook`);
        two pats within 4 s opened a talk about a drawing; a line drawn while the last drawing was still going in smoke was lost; a touch beside his drawing while she answered made hers stay for ever.
      · Two fingers put down in the same moment are one hand's (spread = «واو», pinched = her squint), never two children; the second one of another child comes a quarter of a second later at least.
      · Found while testing: since 88 (the net counter always in the corner) the button «المايك مقفول» lay over the top of her build number on the clock and the weather: it now sits right over the column of
        chips, however many there are, and it is the small one while a drawing is on the glass (`mic_ui.js`).
      · Fable read it before it went out (14 points, all mended; the worst: a drawing over half the screen that flies or swims stopped her whole page).
      Heartbeat `liv` = woken . touches . lines given back . renamed . frames a second . a frame's work in tenths of a ms . slow. Tests: `living_test.js`, `living_ui.js` (her real page), `what_test.js`, `touch_ui.js`.
    24.69 (versionCode 91, Dec 24): SHE SINGS, AND HER NAME ALONE IS ANSWERED AT ONCE.
      1. THE SONGS. He said (Dec 23): «عايز فريده تابلت تتفاعل اكتر يعني تتعلم تغني مقاطع من اغاني زي if you haby and you know it و حجات كده للاطفال». Thirteen songs, 23 verses, seven in Egyptian and six in English:
         «لو مبسوطة وفرحانة», «نجمة نجمة إنتي إيه», «عمو سالم عنده غيط», «قومي يلا يا قمر», «بابا جه من الشغل جه», «سنة حلوة يا جميل», «التعلب فات فات»; If you're happy, Twinkle, Old MacDonald, Row your boat, A B C, The itsy bitsy
         spider. Only traditional / public-domain tunes with their old words, or words of our own («بابا جه», «عمو سالم» …): never a song that somebody owns.
      · IT IS HER VOICE (the phone's voice he chose, «Farida 1 phone / افضل»), and it really sings: each line sung by it on the bench, then put exactly on its notes at home, with a small band, claps and a second voice under it
        (`farida/tools/songs/`: `book.py` the songs, `make.py --takes … --out …`; a take that isn't sung, or whose words aren't heard, is refused and named). The sounds are in the app: a song needs no internet, no minutes of Google.
      · ASKED by anybody in her own words: «غنيلي», a song's name, «واحدة تانية», «تاني», «بتعرفي أغاني إيه», English too; `songs.js` `asked()` decides it on the tablet, before Google is asked (215 sentences that ask, 223 that don't:
        «بابا غني» is rich, «ماما هتغنيلي» isn't to her, a song «على التلفزيون» is the house's). Google's voice can start one too (`play` / song), and she may call a child to sing with her: only after a yes. She never sings by herself.
        One she has not sung for the longest comes first. A song she doesn't know («شخبط شخابيط»), a prayer's calm minutes, no sound of it = she sings two lines herself, as before.
      · SHE SAYS «يلا نغني سوا!» at once, the song follows (its sound is unpacked meanwhile). Her words light up one by one under her eyes, two hands clap / stamp on the beat, each verse has its picture; the screen follows the sound's own clock.
        Her eyes and her build number stay in sight. Nothing is asked of Google while she sings.
      · IT STOPS at a finger, at her name (she listens then), at «كفاية» / «بس خلاص» with no name; at once for the silent mode, a meeting, the screen off, an app, the cameras. After a whole one she asks once «نغني واحدة تانية؟» and listens a moment.
      2. HER NAME ALONE, OR A TOUCH: «أيوه؟ أنا هنا.» AT ONCE. He said: «لما نناديها متردش او تتاخر فالرد». Measured on the tablet that morning: 8.7 s and 10.6 s from her name to «أيوه» with a noise in the room, 5.2 s the middle of Dec 23: Google was
         asked to say it, after a wait for his words. Now nine little sentences of her own voice live on the tablet (`kept.js`, `kept/`, made by `farida/tools/songs/kept.py`): 0.9 s after the last of her name, when what goes on after it is 5 dB
         softer than he was (a room that never gets quiet: 1.6 s, a far voice 2.4 s, if it is as it was before he called and nobody has written a word of it), one of them is said and nobody is asked for it. Made-up rooms, the end of her name →
         her voice: 1.8-3.7 s before, 0.9-1.3 s now.
      · ONLY A BARE NAME: a word beside it («فريدة غني», «فريدة شكرا», «فريدة اسكتي») is a wish, and never while he goes on speaking: her ears at home AND her pen must have her name and no more (`bareName`, `onlyCalled`).
      · WHAT HE SAYS UNDER IT ISN'T LOST: her pen hears on through it, however softly he speaks (`hearOn`); her own sentence coming back through the room is taken out of what it writes (`scribe.js` `echo`). His words then go to her with
        «ناداكي باسمك ورديتي عليه خلاص», so she doesn't greet twice. 81 made-up calls in nine rooms: no word lost.
      · Found with it, older than today: a turn closed at Google and let go of before its words were here made the NEXT one unwritten (Google writes none that begins too early): `Scribe.leave` keeps its place in the line now.
      3. THE FIRST SENTENCE AFTER A START WAITS FOR NOTHING. Found in the marks of the real talks: her page stood still for 1.2-1.5 s at the very moment she was asked, and half a second more at the next sentence, 9 times since build 78, always the
         first ones after her page had started: every rule about his words is a pattern the browser makes at its first use, and the 81 moves have four long ones each. Now they are made one by one in the first quiet seconds after a start (`ready.js`).
         At a processor held back 7 times: 220-460 ms -> 20-36. Her log says «ready: N word rules in … ms»; rules that still hold her page for more than 0.12 s leave the mark `rules-<ms>` in the talk. A new list of long patterns belongs in ready.js.
      Fable read 1 and 2 before they went out (8 points, all mended; the worst: «فريدة غني» would have got «أيوه؟» and no song). Heartbeat `sng` = sung to the end . begun . asked by voice; in `house farida talks`: `sing`, `kept`, `end-name`, `no-sing`, and
      tools with their names (`tool-play.song`). Tests: `songs_test.js`, `sing_test.js`, `songs_ui.js`, `singtalk_ui.js`, `scribe_test.js`, `ready_test.js`, `farida/tools/songs/test_songs.py`.
    24.70 (versionCode 92, Dec 24): A MODELS' LINE THAT GOES SILENT IS MADE ANEW, NEVER RUN IN THE PAGE. His own words for what it does: «فريده تابلت بترد ببطئ», «للرد لسه بطئ». Found in the real talks' marks of that morning: at 10:04:03
      her worker (`faces-worker.js`: faces, hands, the sound of her name) went silent on 90, and the page, by a rule of build 76, asked the models itself from then on: it stood still 0.4 to 1.1 s about twice a second (`stall-` marks) for 53 minutes, till
      he tapped her build number and closed her (10:56:49). After the start: not one stop.
      · A line that has worked once and breaks = a new worker on a new line, by itself: after 0.3 s, then 3 s, 30 s, 2 min, 5 min (breaks in a row; one that worked for ten minutes starts over); from the second one on the camera's frames go as bytes, not as pictures (they may be what
        silences it). The page never does its work: while there is no line she only doesn't know who is there, and after 12 s nobody is taken for being in front of her.
      · A question with no answer in 15 s: `ping`; no word in 2.5 s = silent, a new line now (three silences in a row took 45 s and more). A page that was asleep a while finds its worker well.
      · A line that never came at a start is still replaced by the page itself, but seldom (a look every 1.5 s, 8 s in a talk, no sound of her name) and a line is asked for again every ten minutes that nobody talks.
      · Java (`Onnx.line`): a thread that hangs in one question for 8 s is left behind, what an older line still had to ask is dropped.
      · Fable read it before it went out (5 points, all mended: the rests fell back by themselves, a load that hangs held every new line, one break counted twice with several questions waiting, a worker with no watchdog, the guard of a crash written for models that run already).
      · To see it: `house farida logs` («models line 1: … (pictures yes, N looks)») and the faces' line («models ok line.1» = made anew once in this run). Test: `line_ui.js` `anew`.
    24.71 (versionCode 93, Dec 24): HER MOVES AND THE DRAWINGS THAT LIVE HAVE THEIR SOUNDS. He said (09:53): «عايز sound effects كتير مع حركات الوشوش / يعني مثلا اخدت بالي ان في وش طلع رسم ضربات قلب و كان جميل بس من غير صوت /
      عايزك تحمل مكتبه sound effecrs كامله و ضخمه تساعدك لما تيجي تعمل وشوش او تحرك رسومات / زي صوت ريح مثلا و عربيات و دوشه و خبط اباب و حجات كتير كده و عصافير و صرصور الحقل / حجات كتير تخلي التجربه احلي». That is his OK for
      sounds of this sort («a new sound needs his OK» stays for the others: words of hers said at once, chimes, alarms).
      · THE LIBRARY: the branch `farida-sounds` (never on main, it is heavy): 2,792 ready sounds in 177 kinds with their list `BOX.tsv`; and in `farida/tools/sfx/` the index of the 19,873 free recordings they were chosen from. Only CC0 (this project is public):
        nothing with another licence goes in. In the app: 350 sounds in 240 kinds (`assets/sfx`, 4.8 MB), every one listed in `sounds.tsv` with where it came from. A new one: `find.py <words>`, `find.py --take ID --as NAME --what "…"`; `sfx/book.js` is
        made by the tools, never by hand; `check.py` hears them all again.
      · EVERY MOVE HAS A SOUND: `snd: "740 alarm .8, …"` in `FaridaMoves.add`, or its line in `sfx-cues.js` (`sfx_test.js` fails for a move with none). The number is the moment on the drawing, and the BLOW of the sound falls on it. The shapes of the day
        get theirs from what they are made of. A drawing that lives sounds by itself (`sfx-things.js`): a car's engine while it drives and its horn at a touch, a cat, birds, rain, the wind in a palm.
      · THEY GIVE WAY TO A VOICE: silent within a tenth of a second when somebody speaks to her, a third while somebody may be speaking, half under her own words. None in silence, a meeting, «ما تعمليش صوت», the prayer's calm, her sleep, under a song or an app; at night (23-6)
        only in a talk; what she does by herself sounds only with somebody near, never at work; at work half as loud.
      · THEY DON'T FOOL HER EARS: she knows what she plays to a fiftieth of a second, finds out how much of it comes back into her microphone, and while it sounds a voice has to be that much clearer, 8 dB at most; a speaker so loud that this isn't enough plays them softer,
        but only when it is surely her (what she hears falls or rises with what she plays): never because of a television or a child who shouts.
        Measured in made-up rooms: 90 s of an engine and bangs taken for somebody 0-1 times (17-22 before), a soft voice over them heard 10 times of 10.
      · How loud: his phone's setting `sounds` = off / soft / normal / loud (`conf.tune`; the NAS takes it since this build, the row in the app is the mobile thread's). Heartbeat `sfx` = sounds . moves heard . moves kept quiet and why . too late . how much comes
        back (−dB, empty = not known yet) . softer by . the speaker's delay in ms.
      Fable read it twice before it went out. Tests: `sfx_test.js`, `sfx_ui.js` (the real page and the real sounds), six rows «build 93» in `engine_test.js`, `farida/tools/sfx/test_sfx.py`; pictures at the moments of the sounds: `sfx_shots.js`.
      THE MEETING IS A HOLD OF TWO FINGERS (12:16, his «وضع الاجتماع يبقي hold بصباعين مش صباع واحد»; three had begun by themselves that morning from a finger that rested on her): two that come down together (within 0.6 s) and rest on her face start it (1.2 s when she sees a grown-up she knows and no
      child, 1.8 s when she can't tell who it is, 4 s with a child seen in the last 20 s, a grown-up beside them or not, or in a game), two anywhere on its screen end it (1.5 s). ONE finger never does either: its hold is her hearts again, whoever it is; in a meeting it only makes the line «دوسة طويلة بصباعين تقفله» stand out. Three fingers, a palm, a pinch, a stroke,
      a finger that comes beside one that has been resting there = nothing.
      `meet.js`; tests `meet_test.js`, `meet_ui.js` A, C, D.
      HIS FIRST SENTENCE AFTER A START (12:28: he opened her and spoke at once, and his first sentence waited 1.6 s): the rules about his words are made ready while she says hello too, in steps of a few hundredths of a second; before, they waited for the end of the talk (`ready.js`).
    24.86 (versionCode 107, Dec 26, the same night, its next round): HER LINE STOPPED BREAKING ON GAMES, SONGS, FILMS AND «افتكري»: IT WAS THE SHAPE OF HER TOOLS.
      · It corrects 24.85, which said that the sentence breaks the line whatever the setup is. Not so: the same sentences with no `play` tool never broke («Internal error», 1011), so the tools were looked at one by one on the
        house's bench (jobs r107a … r107i on the branch `farida-bench`, her real setup, her real voices, the words written as the tablet writes them).
      · FOUND: (1) `play` with its list of fifteen games, its actions and its cell: 7 of 12 broke. With ONE free text field and nothing else: 0 of 22. One number more in it: 2 of 10 again. (2) The word «required» on any
        tool's field: the same five sentences («افتكري إني …», «انسي …», «شغلي فيلم …») broke 6 times of 10 with it and twice without. (3) `people` with its «do»: a tool for each (`people`, `meet`, `remember`, `forget`)
        ended it on her main voice, and she really calls it, where before she promised and called nothing.
      · NOW, with the whole list exactly as the tablet sends it (taken out of her page, the apps' tool and all her screens in it): 23 of 24 different sentences answered on her main voice, 9 of 9 on the second. WHAT IS LEFT: a
        film or a cartoon by its name («هاتي سبونج بوب», «عايزة أتفرج على توم وجيري») still breaks the main voice now and then, in each of four shapes of the `tv` tool tried; the second voice, which takes over at once, answers them.
        On her SECOND voice (it takes over only when the first breaks) the four tools broke 3 of 5 and the one tool none of 5, so it keeps the one (`second(model)`); there
        «افتكري …» may still be promised with no call (`taught.js` keeps such a sentence by itself anyway).
      · KEEP: a tool of hers has as few fields as can be, free text before lists, never `required`, and a new one is measured on the bench on both voices before it ships.
      · Which game his words mean the tablet finds (`gameOf()` in `voice-tablet.js`, `FaridaGames.named1`): the names in Arabic or English, the old ids, a contest = the one with a star, none of them = another game, «خلاص» = stop.
      · An independent reviewer read it (the advisor's own model at its limit): twelve findings, all handled. The gravest: with nothing `required`, «رجّعي النت» sent without its action would have CUT the internet (`netPick`): the
        tablet refuses such a call now and asks for the action. Also «خلاص نلعب استغماية» only stopped, «start» was a star, a song's title or «حدوتة» began a random game (`none` → she tells it herself), an abandoned X-O board.
      · إكس أو: her cell was a number in that tool, so the tablet plays her move now (it did whenever she was late), 1.6 s after his, and her voice only says a word. The game named again in the middle doesn't wipe the board.
      · A second safety: a line that breaks all the same opens again WITHOUT the games' tool for that one talk (`makeLive(…, lean)`).
      Tests: `engine_test.js` «build 107» (two), `faces_ui.js`. NOT KNOWN: measured with written words and made-up answers of the tools; not heard yet from the family on the tablet.
    24.87 (versionCode 108, Dec 26, the night's third round): A NEW GAME, «خمّن وشي», AND THREE NEW MOVES (his rule of every day: something new, and new shapes and moves).
      · The game (`games.js` `feel`): she makes a face and keeps it, the child says what she feels: glad, sad, angry, scared, surprised, sleepy, shy, dizzy, in love; nine different ones before one comes again. Beside her eyes
        what a small child knows it by: tears, puffs of steam, z z z, a tremble, marks of surprise. Right = why she feels so, in a sentence («عشان الآيس كريم بتاعي ساح»). Wrong or stuck = when WE make such a face, then two to
        choose from, then the answer. Close feelings both count (an angry face is «زعلانة» to a child).
      · KEEP: her face stays what the game shows whatever else asks for another expression (`Face.wear`, taken off by the game's end or by sleep). «خايفة» alone is an answer; «أنا خايفة» is a child who is afraid: the game ends and
        she talks with them. «بحبك» in the middle of it is never a wrong answer.
      · A guess is a feeling's name alone or beside small words («إنتي زعلانة؟»). What a child says of herself («أنا زعلانة عشان …», «أنا تعبانة») ends the game like «أنا خايفة»; «بابا زعلان مني», «ارسمي وش فرحان»,
        «هاتي الموبايل» are talk. (An independent reviewer read it: twelve findings, all handled; her sadness had been cheered as a right answer.)
      · It starts by «نلعب خمّن وشي», «لعبة المشاعر», «لعبة الوشوش», in its turn among her games, and from his phone's order `feel` (the house lets it; the phone has no button for it yet).
      · The moves (`moves-new.js`, where each night's new ones go): a turtle who hides in her shell from a noise, a penguin who slips and slides on the ice, a dragon who tries to breathe fire and blows bubbles. «اعملي سلحفاة / بطريق /
        تنين». 84 moves now; the test holds 80. Their sounds are ones she had already.
      Tests: `feel_test.js`, `feel_ui.js`, `engine_test.js` «build 108», `moves_test.js`, `sfx_test.js`.
    24.88 (versionCode 109, Dec 26, the night's fourth round): «هاتيلي لون», A GAME AWAY FROM THE SCREEN (`game-hunt.js`, `hunt`).
      · She asks for a thing of a colour (red, yellow, green, blue, pink), a splash of it in both her eyes for who doesn't know its name yet. The child looks for one in the house («بس براحة، من غير جري») and holds it up. The TABLET
        sees the colour, in the small picture her eyes have anyway (64 × 48): nothing of it leaves the tablet. Three colours a round, three dots.
      · KEEP: a colour somebody wears or that hangs in the room now isn't asked for. «جبتها» and she sees nothing: «قربيها شوية», and the second time she believes the child («مش شايفاها كويس من هنا، بس أنا مصدقاكي»), never
        «غلط». «مش لاقية»: where to look, then another colour. Only safe things are named (a toy, a crayon, clothes). What they shout to each other on the way isn't said to her. Nobody back after 35 s: a word; after 70 s it is over.
      · A dark room or no camera: the game isn't offered.
      · Measured on 31 photos of rooms and people under five lights: a thing held up was seen 2611 times of 3100 (84 %), a child coming nearer was taken for one 3 times of 676. A look costs .08 ms here. The things were
        drawn onto the photos; not tried yet with a real child at the tablet.
      · Read by an independent reviewer before it shipped: ten things, all handled. The ones to keep: a child who is hurt, needs the toilet or wants to stop is NEVER told «قربيها»; «مالقيتش», «زهقت», another game's name are heard on
        the way too; «أهي!» as she sees it by herself is about that thing, not the next colour; her minute of waiting begins again when they come back; news («ماما جابت لعبة ألوان», «حاجة مهمة») is no wish for it.
      Tests: `hunt_test.js`, `hunt_ui.js`, `engine_test.js` «build 109».
    24.89 (versionCode 110, Dec 26, the night's fifth round): A MESSAGE FOR SOMEBODY WHO ISN'T HERE (`carry.js`): «قولي لماما لما تيجي إني جعانة».
      · She promises it word for word («حاضر! أول ما أشوف ماما هقولها.»), keeps it when the talk is over, and says it, with who sent it, the moment that face is in front. Before it she said «حاضر» and nothing was kept.
      · KEEP: a face she doesn't know is never promised («أنا لسه ماعرفش وش أحمد»). Kept only when she promised. Not heard = again later (2, 5, 15 minutes, an hour), said = its words are wiped at once, two days at most.
        Never at work, at night, silent, in a meeting, a game, a song. Its words are on the tablet only, in no log; they go to Google when they are said, as her talks do. The board of stars isn't hers to change this way.
      · «قلتي لماما؟» gets the truth, «في رسالة ليا؟», «انسي الرسالة».
      · Measured on Google (24 calls, made-up names): asked in English 11 of 12 were passed on whole and one wasn't said (she asks again); in Arabic two came out cut and five had a made-up name for «ماما» / «بابا».
      · Read by an independent reviewer before it shipped: ten things, all handled. The ones to keep: «أوعي تقولي لماما …» is never told and never promised; it is kept at the promise itself, from his whole words, never guessed after the talk;
        «said» = that very answer was heard to its end; an unsaid one stays; a closed mic: her usual hello comes and the message waits.
      Tests: `carry_test.js`, `engine_test.js` «build 110».
    24.90 (versionCode 111, Dec 26, the night's sixth round): A STORY THE CHILD LEADS (`game-saga.js`, id `saga`): «احكيلي حدوتة», «كملي الحدوتة», «حصل إيه لفلفل؟».
      · Four stories of four parts, written here and read by her as they are; her eyes show who the part is about, then the two ways it can go; a word or a finger chooses, and after what came of it «دلوقتي ولا بكرة؟».
      · KEEP: it goes on from the very same place (`farida.saga` on the tablet), whoever asks; a story told isn't told again before the others. «حدوتة عن الفيل», «ليلى والديب», «قبل النوم» stay hers to tell as before.
      · Measured on Google: 24 of 24 lines read to their end by their length (97 ms a letter; Google's own writing of them stops after a few words, the sound doesn't).
      · His «صوتك ده غريب كده ليه؟», «بتنطقي الحروف غلط» (Dec 25, 22:26; she had made up reasons): a true answer, and the voice, its gaps and the tablet's longest standstill of that moment beside the mark (`gripe-odd.v09.0.403.350`).
      Tests: `saga_test.js`, `saga_ui.js`, `sure_test.js`, `engine_test.js` «build 111».
    24.91 (versionCode 112, Dec 26, the night's seventh round): «فكريني …» (`carry.js` mindLine / remind / time): kept for him who asks, said when SHE SEES HIM after it: «لما أرجع» = after ten minutes away, or after the day / the hour / «بعد نص ساعة» he named.
      · KEEP: she is no alarm and says so by her words («أول ما أشوفك … هفكّرك»); a medicine, an oven = «حط منبه على موبايلك كمان»; a time late at night = in the morning (she is silent at night); a time she can't keep = she says it, never a promise.
      · Only for one she sees alone, or whose voice she knows; its words are in no log and are wiped once said; «انسي التذكير» takes one of his own only. Kept on the tablet, at most two days after its time.
      · Measured on Google: 10 of 10 reminders said to the right one with the whole thing (once she guessed which match: now told not to).
      Tests: `remind_test.js`, `engine_test.js` «build 112».
    24.92 (versionCode 113, Dec 26, the night's eighth round; his «العاب تعليميه تناسب KG2»): «نلعب التجربة» (`game-try.js`, id `try`): which of the two? The child guesses by word or finger, she says how it is and why in a small sentence, and what can be tried at home.
      · KEEP: a guess is never called wrong («تخمين حلو! بس اللي بيحصل بجد …»); what is to be tried is always «مع ماما أو بابا»; none comes again before the others.
      · A child she called who sits out of the camera, her voice surely known in the last minute, is «here»: her question is hers, not the room's talk (a real talk of Dec 24: a child's question about food got no answer).
      Tests: `try_test.js`, `try_ui.js`, `engine_test.js` «build 113».
    24.93 (versionCode 114, Dec 26, the night's ninth round): who was just given a message answers it within a minute, «قوليله حاضر» / «ردي عليها إني جاية» (`carry.js` backLine): kept for the one who left it, said with what it answers. She never asks for an answer by herself.
      · KEEP: only the one who was told can answer, and only the sender gets it; the words are wiped once said, as every message's. Measured on Google: 8 of 8 brought back to the right one.
      · A touch where the «المايك مقفول» button stood a moment before (a written line moved it) opens the mic (`ear.js` meant()).
      Tests: `back_test.js`, `mic_ui.js`, `engine_test.js` «build 114».
    24.94 (versionCode 115, Dec 26, the night's tenth round): two more stories in parts (now 6), six more questions of «التجربة» (now 20), and «هاتي مسابقة», «عايزة أكسب نجمة», «اسأليني أسئلة» begin the star game on the tablet (`game-read.js` STARQ; Dec 25 she only asked back, twice).
      · «هاتي لعبة» alone may be a toy: only «… جديدة / تانية» begins a game. Tests: `saga_test.js`, `try_test.js`, `read_test.js`.
    24.95 (versionCode 116, Dec 26, the night's eleventh round): a tale to sleep on (`game-bed.js`): «احكيلي حدوتة قبل النوم», «نيميني» / «نيميها», and «مش عارفة أنام» from a child. One quiet tale, nothing asked, «تصبحي على خير» at its end; one more if asked, no third.
      · KEEP: her eyes get heavy with it and shut near its end (drawn: the screen stays at full brightness); it is no game (no pictures, no star); a plain «احكيلي حدوتة» is still the story they lead. Tests: `bed_test.js`, `bed_ui.js`, `engine_test.js` «build 116».
    24.96 (versionCode 117, Dec 26, the night's twelfth round): three newly drawn moves (his «يوميا تتعلم اشكال و حركات جديده»): an owl whose head goes all the way round, a giraffe who eats a leaf high up, a kangaroo with a little one in her pocket (`moves-new.js`, their words in `moves-say.js`, sounds she had already in `sfx-cues.js`). Tests: `moves_test.js`, `sfx_test.js`.
    24.97 (versionCode 118, Dec 26, the night's last round): twelve more jokes and sixteen more facts in her book (`riddles-w.js`; his «ابقي قولي حجات مختلفه دايما»): 67 and 75, none twice before all are told. Test: `riddles_test.js`.
    24.98 (versionCode 119, Dec 26): what an outside read of 115, 117 and 118 found: «كسبنا نجمة» and «أنا معايا مسابقة» are talk, «عايزة مسابقة» and its like begin the star game; a story asked for by its hero is that story, and the one they were in waits where it stood (`held` in the saga's memory); «المفتاح تقيل مش هيتحرك» and «الشمسية ماتبلش» are right answers; the owl looks behind her, no full turn (untrue); a few facts and jokes said better. Tests: `read_test.js`, `saga_test.js`, `try_test.js`.
    24.99 (versionCode 120, Dec 26, his words: «الارقام تبقي كده مثلا 16 مش ١٦ / الاسئله تبقي 20 سؤال مش 10 / الاسئله اللي بتجاوب عليها صح ماتجيش تاني قريب / الاسئله اللي بتغلط فيها تتعاد عشان تحفظها /
      كلمات العربي اللي بتتسال فيها تبقي من غير تشكيل و متتكررش»): the reading game (24.80-24.82) is twenty questions, ten Arabic and ten English (`TEN`, `HALF`); digits 1…20; words with no marks (`t: w`).
      Right = not again before more than half of its kind, also between a child's own queue and the queue of a face she doesn't know (`lately`: that was how right ones came back at once); no word again
      before every word was asked (`line`). Wrong = three right answers owed: second or third of the round that begins, and once more in its second half (`LATER`). What stays: one mistake = from the start,
      no hints, 60 s. Eleven sentences that said «عشرة» were said again in her own voice («عشرين»). A star of the board says twenty, one won before this build says ten still (`farida_say.line`).
      Tests: `read_test.js` (his five points by name), `read_ui.js`, `engine_test.js` (build 101…), `test_farida_star.py`.
    24.85 (versionCode 106, Dec 26, the night he left her to grow till six: «كل ماتخلص دوره تدخل فدوره تطوير جديده لحد الساعه ٦ الصبح»): THE LETTERS' GAME STARTS WITH NOBODY'S HELP, AND A POWER CUT IS SAID ALOUD.
      · FOUND by reading the evening of Dec 25: «شغلي لعبة الحروف يا فريدة» was no wish for the game («شغلي» belongs to songs and films), so Google was asked, and its live line broke (1011) on that very sentence
        each time it was said. MEASURED on the house's bench with her real setup: 6 of 6 broke, on both of her voices; the same with the tool's names changed, with free text in place of its lists and with a tool of
        its own for the game; a sum asked in the same way 6 of 6 fine, a line she only reads out 5 of 6. So the sentence itself is what breaks it, and nothing in the setup mends it.
      · NOW `game-read.js` `STARTS`: «شغلي / افتحي / ابدئي / هاتي لعبة الحروف …» is a wish; `hello()` says her hello from her kept sentences (`rd-hello`, `rd-only-w/l/n/e`, `rd-starnote`, recorded on the bench in the voice he chose);
        `talk.js` `lettersSaid` / `lettersNow` begin it on his final words and nothing goes to Google. A child with a pet name in front of her and a line that is well: the hello stays Google's, for the name in it.
        «ماشي» to her own offer of it («نلعب لعبة الحروف سوا؟») begins it too (`agreed`); an offer of two things doesn't.
      · A POWER CUT (he asked, Dec 25, 22:20, on the phone: «لما النور بيبقى قاطع انت بتعرفي تردي عليا ع الموبايل عادي جدا، لكن فريدة اللي ع التابلت ما بتعرفش، إيه السبب؟»). THE REASON: his phone has a mobile line of its
        own; the tablet has only the house's Wi-Fi, and with the router off she loses Google AND the house. It cannot be mended inside her: a battery for the router (the NAS already has one), his phone's hotspot (Android joins one it knows by itself), or a data SIM in
        the tablet (it is the LTE model). What she does now: touched, she SAYS it from a kept sentence (`net-out`, three of them; `noNetSaid`), with the way out («شغّلولي النت من الموبايل»). Never by herself. Called by name in a cut she
        still can't hear it (her name is heard by Google's ears or the house's); her own ears' model may (`spotWake`), with a face in front, once in three minutes.
      · Over a game nobody is welcomed aloud (Dec 25, 23:01: «نورت» fell into a child's question): a glad look (`faces.js` greet). «أو» written «0» by the pen is right for the letter O.
      · AFTER A GAME she asks «نلعبها تاني ولا لعبة تانية؟» ONCE (Dec 25, 23:07: three times running at a child who was telling her about her toy, and «ماشي، تيجي نعمل…» gave her ten new questions): a yes is
        an answer (`yesTo`: a few words), a talk is answered as a talk, the second one ends the game with no word of it.
      · Her voice out of order (written answers, not silent): what is said with no name gets an answer only within 8 s of her line, 15 s after a question of hers (`goesOn`; 23:49: a child's homework words each got one).
      · An independent reviewer read it (the advisor's own model had reached its limit that night, so it was another one): eight findings, all fixed: an order to the house in the same sentence was swallowed; a story of hers
        wasn't stopped by the game; «عجبتك لعبة الحروف؟» was taken for an offer; another kind asked for over the hello was lost; the wish said again over a question went to Google; one failed connection was called «no
        internet» (Google is looked at first now); her own ears passed his switches; a wish heard before her name was sure.
      Tests: `engine_test.js` «build 106» (six), `games_test.js` (once), `read_test.js` (the wishes and what is no wish), `faces_ui.js`. NOT KNOWN: not heard on the real tablet; a real power cut was not tried (made up in the tests).
    24.84 (house only, Dec 26): HIS VOICE FROM HIS PHONE'S CALLS. He said (Dec 25, to the phone's thread): «اتدرب على صوتي كتير لما بكلم فريدة وخد منه عينات عشان فريدة تتعرف عليا على التابلت. المفروض على
      التليفون انا الوحيد اللي بكلمك، فغذي فريدة بالمعلومات ديت بحيث انها تبقى معاها عينة صوت قوية جدا من صوتي تقدر تتعرف عليا في التابلت بسهولة.»
      · After a call at home the phone sends up to 8 of his turns (`op: farida_voice_phone`, μ-law, one by one). Each becomes 384 numbers and the sound is thrown away. The home Wi-Fi itself only (no
        Tailscale, no outside door, no ntfy, not the tablet); the answers stay in the house; counts only in the logs.
      · They are a SECOND print of his (`ph`), never mixed with the tablet's (another microphone). A turn on the tablet is held against both, the nearer counts. It holds from 4 turns alike, 8 s, two calls.
      · Measured on 56 real men, clean recording against a room's microphone (`farida_voice.score`, families of four): surely him 91.2 % with the tablet's print alone, 89.8 % with the phone's alone,
        94.2 % with both; somebody else taken surely for him 3 in 10,000. NOT measured in his house yet: `house farida voices` («phone», «from_phone») says how it goes.
      · Somebody else on his phone: a child is refused by how the voice is; a turn unlike the print is «not his» and waits; where the tablet's print says the phone's one is another person, or another
        voice came in more calls than the first, the phone's print is made again. Its first four turns stay. Tests: `test_farida_voice.Phone`, `test_farida2.test_his_voice_from_his_phone_s_calls`.
    24.83 (versionCode 105, Dec 25): THE CAMERAS' ICON IS OUT ON HER FACE'S SCREEN AND HIS FACE IS ITS KEY. He said (Dec 25, 20:00, dictated): «طلع زرار الكاميرا بره مع بقيه الزراير اللي موجوده على الشاشه بره تحت على
      اليمين، وخلي الزرار على طول دمد لغايه لما فريده تشوف وشي يبقى انا مسموح لي ان انا افتح الكاميرات. طول ما انا وشي مش موجود يبقى الزرار دوت دمد محدش يقدر يدوس عليه، كأن وشي هو المفتاح. بمجرد ما فريده تشوفني ولمده 10
      ثواني اقدر ادوس على المفتاح دوت طول ما انا موجود قدامها. مجرد ما وشي يبعد الزرار ده تاني يرجع دمد. وطالما شغلت الكاميرات حتى لو انا مش موجود الكاميرات تفضل شغاله لغايه لما اطلع من الشاشات بتاعت الكاميرات.» Asked on
      the phone (20:26) whether asking her for them BY VOICE, when he isn't in front, opens them as before: «لازم وشي برضه».
      · WHERE: `#faceCams`, a small icon like the others on the right of her face's screen, the uppermost (cameras / stars board / apps / weather / clock); it comes down a place for each one under it that isn't
        there, and goes with them in a game and in a song. The «Cameras» button of the clock page is gone (its place there: nine hours of weather instead of six).
      · THE KEY (`camkey.js`; my reading of «ولمده 10 ثواني», told to him on the phone before building and not objected to): a face her eyes follow that bears his name, whose NEWEST compare scored not under
        .42 for him (her own line for a name; `t.sc`, so a look-alike who steps into his place under her eyes turns nothing), from a picture taken in the last 10 s. It lights the moment she sees him and goes
        dim 10 s after her last sure look of him. While it holds but 5.5 s passed without a sure look, her eyes compare every 1.5 s (`keen()`), so one turned head doesn't dim it while he stands there (in a
        talk when the page itself runs the models she looks every 8 s; and by herself she compares the two widest faces only: behind two children it may be dim, and one touch compares up to four).
        TWO CLOCKS must both say «within ten seconds»: the tablet's own (it goes on while she sleeps, so nothing from before a sleep holds) and one nobody can set (`performance.now()`, kept with each
        compare as `t.cmpM`, faces.js): the tablet's clock put back to the minute he stood there opens nothing, and after a clock set back a new look counts at once
        (her eyes' own pace may wait then; a touch brings the look).
      · DIM: nobody opens them. A touch on the dim icon only makes her eyes look afresh at once (`Faces.again()`, 2.4 s at most, whatever their pace; six such looks a minute at most, so a child who keeps
        touching it never keeps her eyes at full pace, least of all while she speaks; several touches during one look = one look, one answer): him → the cameras come from that one touch; not
        him → a short WRITTEN line («الكاميرات لصاحب البيت بس» / «لو إنت هو: بُصّ لي ثانية ودوس تاني»; one in four seconds at most), not a sound, nothing opens. The line is honest about why when she can't see
        at all: her eyes don't work, she has no face of his yet, the room is dark (then his phone is the way).
      · BUILD 133 (he said Dec 26: «لما بدوس في فريدة تابلت على الزرار بتاع الكاميرات ما بتعرفش وشي، مع ان المفروض حتى لو مش عارفه وشي تبص على الكاميرا وتشوف دوت انا ولا لا، عشان لو بعد كده تعمل ديتكشن للكاميرا وتفتحها»):
        a touch = she LOOKS, twelve seconds (`seek()`, it was 2.4), «بُصّ لي… بشوف ده إنت ولا لأ» on the screen, and the cameras open by themselves the moment she is sure of him (still .42: his daughters' best looks
        come up to .46 now and then only with a middle that isn't his, so the line isn't lowered). Dark is no reason not to look: the screen's edges go white and light his face. Cause found: her picture was black
        (light 0) after half an hour with the screen off, and a dark picture refused with no look at all: a picture older than 1.5 s says nothing now, a black one opens her camera again (`Senses.again`; by itself
        too after 20 s of black in a lit room, once in ten minutes). Refused: the line says what she saw (nobody / somebody she isn't sure of / dark).
      · BY VOICE THE SAME («لازم وشي برضه»): «وريني الكاميرات» → her eyes take the same fresh look first (`talk.js` waits for `FaridaCamKey.fresh()`), then a plug guard: without the key the tool isn't done,
        and she is told to say so in one short kind sentence and never to say she opened them. At home and away.
      · THE DOOR ITSELF (`app.js` `fetchIn`): «cameras» on her screen comes only with the key or from his own phone (`his`), whoever asks; without `camkey.js` nothing opens (it fails closed). The stills'
        own hook (`Stills.show`) has the same door. A door that shut after her eyes' answer (the key ran out on the way) is told to her as «the cameras didn't open», never as «that screen doesn't exist».
      · «تفضل شغاله لغايه لما اطلع»: what the key opened (by a touch or by voice) has NO idle clock (`FaridaNative.camsStay` → `CamsActivity.stay`; before: ten idle minutes). It goes by ✕, back, «اقفلي
        الكاميرات», another screen somebody asks for, his phone, the screen's own button, a meeting, an app opened over it. Her own cards and screens already wait while the cameras are over her (plug
        "pause": morning, what's new, seen …). A new star / X from his phone still takes the screen (his rule of 24.80), and the cameras come back after it AS WHAT THEY WERE (`FaridaNative.camsUp()`: "stay" /
        "on" / plain) and only when they were REALLY up and nobody left the board meanwhile (before: any cameras asked for in the last ten minutes came back by themselves after a star, closed ones too: with a key that was a way round it); they
        come back after her face's own return, never before it (its fetch closes «the cameras» on its way). An event's own view ("ev") is not put back as a plain one: it was never his (as before 105).
        Under them her eyes rest: «وريني الكاميرات» while they are up is answered with nothing (they are there). Left on for hours they are not «he saw it all»: only the first ten minutes of a view with no idle
        clock count as seen (`free` in `camsResult`, `CFG.hisFreeMs`); what passed later is still told to him.
      · NOT THE KEY'S: his own phone's «الكاميرات» button (that is him: `his`, three hours as before), a camera event's own view (it comes by itself and goes with the event, a touch keeps it two minutes, as before; and while an event
        is on, her `seen` tool, «حد جه البيت؟», opens that same view for anybody, as before), the cameras on the
        TV, the `seen` screen.
      · AWAY FROM HOME the key brings the stills (as that place always did), for an hour at most instead of three minutes, NOT without an end: each still is his mobile data (about 144 MB an hour for four
        cameras). My decision, told to him.
      · HOW STRONG: exactly as strong as her knowing his face. Somebody she takes for him at .42 or more turns it; in a dark room, asleep behind the screen's button or with her eyes off it never turns (his
        phone remains). A PICTURE OF HIM HELD TO HER CAMERA TURNS IT TOO (nothing here tells a living
        face from a photo). Her heartbeat's `ck` (kept by the house in `_FARIDA_TK`, 24 characters at most) counts: holds now . times lit . opened by a touch . touches refused . by voice refused . by voice let . fresh looks asked, to tune the line from his real days.
      · NOT DONE / NOT KNOWN: not tried on the real tablet before it went out (the real page with made-up faces; the native side read, compiled and pinned by its text); how long a fresh look takes on the
        tablet itself is an estimate (about a second); cameras left on for hours with the charger out empty her battery and stay at full brightness all night (no guard: he asked for no clock); her own
        update or restart closes them and nothing brings them back; anybody's ✕ closes them.
      · THE CHECK LINES (his photo, 22:12: «ايه اللي طالع فالصوره من تحت ده ؟»): what she senses, in small blue English lines at the bottom left, comes with FIVE quick taps in the top left corner (2.5 s) and used to stay
        till five more: a child's taps left it over her small icons. It goes by itself after two minutes now (`face.js`, `camkey_ui.js` F).
      Fable read it before it went out (eleven findings, all checked in the code: nine fixed, among them the cameras coming back though somebody had left the board, hours of them
      counted as seen, his face never compared behind two children, and the counts the house dropped; the `seen` tool kept as it was and written above; the papers made true). Tests: `farida/tests/camkey_test.js` (the key's rule in a made-up world, and the lines of app.js / talk.js / faces.js / board.js and the two Java files
      that keep it), `farida/tests/camkey_ui.js` (the real page: where it is, dim and lit, a touch with and without him, ten seconds, by voice, his phone, the stills, a new star over the cameras),
      `farida/tests/page_ui.js`.
    24.82 (versionCode 104, Dec 25; THE VOICES' NIGHT, cycle 3, the tablet): SHE ASKS FOR A VOICE HERSELF AND COUNTS IT AS ASKED ONLY WHEN SHE REALLY SAID IT, A CHILD LEARNS BY «قولي ورايا», HIS WHOLE SENTENCE REACHES
      THE HOUSE, AN ORDER IS NEVER LATE FOR IT, AND A LOOK-ALIKE NEVER TEACHES ANOTHER ONE'S VOICE. He said (Dec 24, 23:46): «تحليل الاصوات سئ جدا / مش بتعرف تميز حد و حتي لما بتقولي حفظت الصوت بترجع تنساه كانه اول مره»,
      (23:49) «شوف حل لان الموضوع بتاع تحليل الصوت ده مش مظبوط خالص», and (Dec 25, 1:07) «عايز فريده توصل لدرجه مزهله فتحليل الاصوات». What his house's own numbers of a morning said (`house farida voices lab`, counts only):
      ONE voice known; of 31 turns her eyes gave 4 their owner though a lone face she knows stood there in 19; one piece in five that reached the house was shorter than 1.2 s and half were under 2 s; nobody says
      «احفظي صوتي» by himself. And the measured houses (24.79): the lesson decides everything. So the tablet must bring the house whole sentences, the right owner for each, and lessons nobody has to think of.
      Agreed (`farida/app/src/main/assets/voices.js`, `talk.js`, `faces.js`, `faces-core.js`):
      · HIS WHOLE SENTENCE (`wants`, `LAST` 250): a piece went again only when it had grown by 900 ms, so of «فريدة … أنا بابا» the house heard her name and never the sentence. Now what he said since his breath goes
        too at his turn's END (once, when it grew by a quarter of a second at least), as the same turn; whoever waits for the voice (a claim, «أنا مين؟», a lesson) waits for that one, inside the same 1.1 s.
      · THREE MAY WAIT (`S.q`): one turn only waited while another was on its way, and the next one took its place: the end of the sentence before it never went home. Now three wait; first the one whose words
        need the voice, then the newest; a turn that MUST go is never the one dropped, and a longer piece of the turn that just went goes next. The house takes the longer piece as that same turn wherever it is in
        the talk (`home-agent/farida_voice.py`, on main since Dec 25 8:21).
      · THE LOOKS OF HIS TURN (`looks`, `stood`, `speaker`): (1) the looks counted are those WHILE he spoke (a third of a second around it, 1.6 s at least), not till a second and a half after his last word, when
        a child has turned away; (2) a face her eyes follow (faces.js `tid`) that lost its name for a look is still whose it was only BETWEEN two looks of this turn in which it bore the name, and only when it bore
        it in most looks (who steps into another one's place takes his face's number: nameless for most of the turn = a stranger); (3) a face that isn't made out yet ALONE in front is a look that missed him, not
        a stranger; one that is surely nobody's of hers (`newOk`) is one. Three looks with him at least, and one in five may miss him. Why a turn taught nothing: the marks `vox-un.*` (`vox-un.dim`, `vox-un.face`).
      · HOW SURE SHE IS OF A FACE (faces-core.js `noted`; voices.js `FACE` .5, `NOW` .42): a followed face keeps what THIS look scored for the name it bears (`sc`) and the best of its last SIX compared looks
        under that name (`best`); another name = the six start again; no name = nothing. Sure for a voice = `best` ≥ .5 and the last look itself not under .42. The face's lifetime best (`top`) is no proof any more:
        a sister who steps into the place and is taken for the first one for a look never inherits how sure she was of the first.
      · SHE ASKS FOR THE VOICE HERSELF, IN THREE STEPS, AND NO ORDINARY TURN PAYS FOR IT (voices.js `may` → `offer` → `asking` / `offered` → `reply`; talk.js `voiceAsk`, `voxLine`, `voxTold`, `offerOk`, `voxHeard`):
        step 0, nothing said: at the end of a turn of a talk HE opened (her name, or a tap: «متتكلمش غير لما حد يرد عليها باسمها» stands) that is no order, game, song, goodbye or question about voices: one of the
        house's own people (owner / family) whom she surely knows by face, ALONE in front of her, whose voice the house doesn't have, in a turn the house heard WHOLE (a second at least) that can be his kind of
        voice and sounds like nobody she knows → remembered for a minute and a half (`S.due`). The rules of his words (they cost) run only when there is somebody to ask (`may`).
        step 1, with his NEXT turn (two words at least; the same one still alone in front NOW; and nothing else of hers goes before his words: an order, an app, a song, a game, a drawing, her stars, a child she
        chats with always win): ONE line before his words tells her Google voice to answer what was said first, then to say that his voice isn't saved yet and that she wants to save it, and to ask one question
        (`ASKS`). The line says who STANDS there, never who speaks (the father may ask the time from behind the mother).
        IT COUNTS AS ASKED ONLY WHEN HER OWN ANSWER SAID IT (`voxHeard`: «صوت» with «حفظ» / «حافظة» / «محفوظ» / «أتعلم» in what she said after that put, or «قولي ورايا» / «قولي بعدي», or three words in a row of the
        question). Her voice answered him and left the line out → `unheard()`: the day's ask is given back, what he says next is NO answer to anything, she tries once more in this talk and never a third time
        (`vox-unheard`); TWICE unheard = asked for today (the stamp goes back for the one retry only: when it is her wording that the rule misses, she did say it twice and must not say it in every talk);
        and a no right after the put that carried the line is a no to it, proven or not: dropped without a word, asked for today. He went on and the put she
        answers doesn't carry the line (an order came after all) → it was never said (`unsaid`, `vox-unask`). Said and stamped: `vox-ask`, once a talk, once a day for each one (`GAP` 20 h; whom she asked is in
        her memory only till her page starts again: nothing of the voices is kept on the tablet).
        step 2, his answer within 45 s begins the lesson with that very turn, only when: the same lone face by the looks of THIS turn; the house HAS judged the voice (a slow house = no lesson by a voice nobody
        judged, the ask given back, `vox-slow`) and doesn't say it is somebody else's; not the television; three words of a grown-up at least. An order or what follows one up, a game, a goodbye, a question of
        his, what hurts, or a no in the ways people and children say it (`REFUSES`: a bare «لا» / «لأه» / «تؤ» / «بلاش»; at any length «مش هقول», «مش لاعبة», «سيبيني», «مش عايزة ألعب»; in a sentence of four words
        at most, or after a «لا»: «مش عايزة», «بعدين», «مش دلوقتي», «عايزة ماما», «زهقت») → dropped without a word, he is answered as always. A LONG SENTENCE WITH «بعدين» / «بلاش» / «خلاص» INSIDE IS HIS ANSWER
        («رحت الشغل بعدين رجعت وطبخت»): the words that end a lesson (`LESSON_END`) and the no's of what hurts (`hurts()`, pals.js `calm` / `hurt`) follow the same rule; what really hurts counts at any length.
        A lesson SHE asked for is never pressed: three questions at most, a no ends it at once, two short answers in a row / he left / somebody else stands there / an order = over without a word to him.
      · A CHILD LEARNS BY «قولي ورايا» (`askKid`, `REPEAT`: eight short sentences a child of five can say, two and a half seconds and more): she says a sentence and the child says it after her; each next note
        gives the next sentence; the child's «ماشي» begins it. No promise is made to the child (the first wording promised «هعرفك وإنتي مغمضة», and nothing took it back when the lesson failed: taken out).
      · AN ORDER IS NEVER LATE, SWALLOWED, OR FOLLOWED BY AN ASKING (`ordered` / `plainAsk` / `afterOrder`, `S.orderAt`): in ANY lesson, his own «احفظي صوتي» too, an order or its follow-up («وطيه شوية كمان») ends
        the lesson and is done; an order after her asking is asked of Google as soon as any order (`voiceNeeds` doesn't hold it for his final words: the engine's test finds the same delay with and without her asking); and
        for a MINUTE after any order (his words, a sure order of the tablet, a command sent to the house) she asks for no voice, looks for nobody to ask, and takes nothing as an answer to her asking: what follows
        an order up may be an order that no rule of hers knows («خليه على عشرين»).
      · SHE NEVER CLAIMS A VOICE THE HOUSE DOESN'T HAVE (24.77 stands) here too: a lesson she asked for that ends without the voice (`quit` → `S.owe` → `owed`) tells her Google voice so with the next put that is
        no order, as knowledge and not as words to say (`unlearnt`: the voice isn't saved, don't say you learnt it, don't bring the voice up). Once; never with an order or within its minute; not when the house
        has the voice by then; a new talk says what she knows at its start. What she knows about herself (`fact()`) says that she may ask for a voice herself.
      · WHICH TURNS ARE A LESSON'S (`begins`, `learn`): a turn goes home as a lesson's only when the lesson is that person's and the turn came after the one it began in, or it is that very turn and it is marked
        (his own «احفظي صوتي», or his answer to her asking). «احفظي صوت سلمى» said by her mother is never Salma's lesson turn, whatever the order of the house's answers.
      · SISTERS (the second review): a lesson's turn is the strongest label the house gets, so it goes home as one only when her eyes compared that face from a picture taken WHILE he spoke (faces.js `t.cmpAt`,
        voices.js `learn`: some look since the turn began knows a compare of that face whose picture was taken between the turn's start − 0.3 s and its end + 0.3 s, also when its answer reached her eyes after
        the turn's last look, as the tablet needs half a second for one; else it goes as any other turn, `vox-stale`); and while a voice is asked for or learnt (`keen()`: somebody to ask, her asking in the
        air, a lesson) a named face is compared every second and a half, not every five (faces-core.js `due`). NOT DONE: when the models run inside the page (faces.js `held()`: the faces' worker died) a
        compare comes only every 8 s while a talk is on, so there most turns of a lesson go home as ordinary ones; and a sister whom the matcher ITSELF takes for the other one at .42 to .5, in the very place
        the other stood, keeps the first one's best for six compares (about 14 s in a lesson).
      The advisor read it three times (read-only, «use fable as advisor»): the first review's ten points became the decisions above; the second found eight more, of which seven were real and are fixed here (the
      lesson began when the line was never said; a child's «لأه» / «بلاش» / «مش هقول» / «تؤ» was pressed; a named face was compared every 5 s and a look-alike kept the first one's best for ever; an order after the
      asking was a quarter of a second late and «خليه على عشرين» began a lesson; the line named the wrong speaker; a promise nothing took back; a lesson without the house's verdict) and one, «the asking is undone
      when he gives an order over her voice», was tried in the engine and is not so: his words over her voice are a new turn, the asking stays said and is dropped without a word (pinned by a test).
      The third read, of those fixes themselves, found four more, fixed here too: (1) the time of a compare had been written into `t.shot`, which is the PASSER-BY'S KEPT PICTURE of Dec 22 (24.8): no such
      picture was taken any more, and the one kept of a stranger who had left was cut from the frame at his old place, the wall or whoever stood there (now `t.cmpAt`; faces_test pins that only the
      snapshot writes `t.shot`, faces_ui that it is taken while he is here: the old test passed on the fallback); (2) a child's «مش لاعبة» / «عايزة ماما» still began the game; (3) «مش حافظة صوتك» and
      «قولي بعدي» were no saying of the line, so she asked twice in every talk for ever, and a child's «لأ» after it was not honoured; (4) a real answer with «بعدين» / «بلاش» in it was a refusal.
      Each rule of the second and third reviews is tied to a test that fails without it: 64 rules taken out one at a time, each caught, the file put back each time.
      MINE TO TELL HIM, NOT AGREED YET: «did she say it» is read from Google's own writing of her answer; when that writing is missing she takes the line as not said and asks once more (twice a talk at most,
      then not again that day). The engine's test world has no pals.js: what hurts is read there from pals.js's own lists in the third review's test only.
      MEASURED: nothing of this on his real house yet. The tablet was away from home the evening it shipped, and the day's real numbers were lost with the power cut of 16:08 (the lab lives in memory while the
      house's program runs, and is written to a file at home only when it stops cleanly). Every number about learning so far comes from simulated houses. What to look at after a day at home: `house farida
      voices` (the prints), `voices lab` (`eyes` of `turns`, `sec`), and the marks `vox-ask` against `vox-les`, `vox-unask`, `vox-unheard`, `vox-slow`, `vox-stale`, `vox-un.*`.
      ALSO IN THIS BUILD: the reading game's last fifteen sentences are in her own kept voice (24.81's «15 of her sentences have no kept sound yet»; the nine old recordings nothing named are gone); and «كام
      واحدة؟» can be started from his phone (`game many` = her counting of the pictures; `FARIDA_GAMES` in `home-agent/agent.py`; a name like `constructor` is no game): the button itself is the phone thread's.
      Tests: `farida/tests/voices_test.js` (the whole sentence, three that wait, the looks of his turn, how sure, the three steps and who is never asked, unheard / slow / stale / owed / keen),
      `farida/tests/engine_test.js` (the tests named «build 104»: the asking in real talks, orders, a child's lesson, the second and the third review), `farida/tests/faces_test.js` (`noted`, `due`, and that faces.js uses them),
      `farida/tests/faces_ui.js` (a real compare keeps `sc`, `best`, `cmpAt`; the passer-by's picture is taken while he is here), `farida/tests/read_test.js` (every kept sentence of the game has its sound), `farida/tests/games_test.js`,
      `home-agent/tests/test_farida2.py` (`many`), `home-agent/tests/test_farida_voice.py` (the longer piece of an older turn).
    24.81 (versionCode 103, Dec 25): THE READING GAME AS HE SAID IT: SHE ASKS AND WAITS, TEN VARIED RIGHT ANSWERS = A STAR, ONE MISTAKE = THE TEN AGAIN, NO HINTS, A MINUTE A QUESTION WITH A ROUND CLOCK, ALL ON HER OWN FACE.
      He said (Dec 24, 22:03): «العبي مع [بنته] العبا تعليميه تناسب KG2 / يعني مثلا وريها حروف بسيطه او كلمات سهله زي / بابا / ماما / [اسمها] / نمله / فيل / وهكذا و هيا تنطقها وتتعرف عليها لوحدها / و الارقام برضو»; (22:15): «وحلي في كمان حروف انجليزي فقط مت غير كلمات /
      و اعكلي معاها لعبه لو جاوبت ١٠ اسئله ٥ عربي و ٥ انجليزي تاخد نجمه / و دايما تركزي عالحجات اللي بتغلط فيها و تعديها / ولو غلطت غلطه واحده من ١٠ اسئله النجمه تضيع و تعيد م الاول / و كل ماتتحسن معايا و تجاوب صح تغيرلها الاسئله»; (Dec 25, 8:33): «المفروض انا قايلك
      فوق تلعبي مع [بنته] العاب تعليميه زي الحروف و الارقام عشان تتعلم / عملت فيها حاجه ؟»; (8:50): «[بنته] اخدت الحروف العربيه كلها / و كلمات بسيطه من ٣ حروف زي / ملح . اب . ام . اخت . باب . نمل / و اخدت الحروف الانجليزي كلها بس من غير كلمات / و اخدت الارقام لحد ٢٠ /
      عايزك تطوري لعبه تلعبيها معاها علي الشاشه و تساليها و تستني منها اجابه / ولما تجاوب صح ١٠ اسئله متنوعه تديها نجمه / و لو جاوبت سؤال واحد غلط تعيد م الاول ال ١٠ اسئله / و الاسئله اللي تجاوبها صح تبقي فاخر ال Q و متتعادش قريب / و تعيدي ليها الحجات اللي بتغلط فيها
      باستمرار عشان تتعلم / و اهم حاجه متديهاش hints عشان متخربش من الحفظ و تحاول تعرف الاجابه . و كل سؤال يبقي ليه وقت اقصي ٦٠ ث مثلا تجاوب فيهم الاجابه الصح / و تبقي مطلعالها دايره ساعه كده بتنقص فالوقت عشان تعرف الوقت الباقي . / و الاهم ان كل ده علي شاشه فريده
      الاساسيه مع التفاعل معاها بعنيكي و بحركات و اصوات لما تحل صح او غلط»; (15:30, a reminder): «متنساش الالعاب التعليميه التفاعليه اللي قولتلك عليها فوق». (The first draft, of Dec 24, never went out: it helped her with pictures, first sounds and «قولي ورايا», which his words of Dec 25 forbid.)
      · WHAT IS ASKED is what she has learnt: the 28 Arabic letters, the 26 English capitals (never an English word), the numbers 1-20, the short words (his six among them: ملح، أب، أم، أخت، باب، نمل) and her own name, the first word she is shown. Longer words wait till every short one was read right, the small
        English letters till the capitals are known. A card shows the thing alone: no picture, nothing to count.
      · THE TEN. «يا فريدة نلعب حروف» (or «نلعب على النجمة», «حروف وكلمات») = the star's ten: five English letters and five Arabic ones (a letter, a word and a number at least), mixed, never three of a tongue running. Ten right one after another = the star: confetti on her face, and on the stars board when the
        house takes it (`POST /farida/star`, five a day; refused, she says the star stays with her and why). ONE mistake = «النجمة طارت», she shows and says the right one once, and a new ten begins (since build 133 she puts it right FIRST and twice: he said Dec 26 «لما [بنته] تلعب … و تغلط، غير ان هي هتعيد من الاول … المفروض فريدة تصلح لها الغلط وتقول لها ايه الصح»: «لأ مش دي! هقولك الصح! ده حرف الشين! كمان مرة عشان نفتكرها! ده حرف الشين!», then what became of the star; never «غلط»; `no()` in `game-read.js`, `read_test.js`). A kind named alone («نلعب أرقام», «حروف إنجليزي بس») = ten of it for practice, no star. A ten is one child's (the one
        her camera saw most while it was played).
      · THE LINES (one of each kind for each child, by the child's number, on the tablet only). Right: the card goes to the end of its line, and is not seen again before the others had their turn. Missed (a wrong answer or the time): she owes it three right answers running (`OWED`); it comes back among the first
        questions of the ten that begins, before anything new, its kind gets the free places of that ten, and it stays third in its line till they are paid.
      · NO HINTS («اهم حاجه»). While a question waits nothing is shown or said of it. «مش عارفة» once: she is only waited for («مستنياكي يا بطلة»), twice: she is told, and the ten restarts. One of a card's family said for it (ب ت ث، سبعة وتسعة، كلب وقلب) is asked once more, for an ear may be wrong. Heard so
        again, whichever of them, nobody can know (her pen wrote a true «خ» as «ق», an «إف» as «ار»): NO mistake and nothing told (a third asking would tell her it is neither), another card is asked, and this one COMES BACK FOR HER FINGER («فين حرف…؟», three cards: the two others look like the right one and
        never sound like it), which no pen judges: right there counts, wrong there is a mistake and she is taught. So does every card three tries or a whole minute of her words left unknown; and the card just before being this one's look-alike changes nothing of it (the F right after the R: «ار» was passed over in
        silence as «the one she was just told, said back», and her minute ended as a mistake). Otherwise the finger comes only when her ears are no use (her pen is down, the room is loud, nobody was heard twice
        running); a finger counts only once she has said which one she asks for. The one she was just told, said back, is no answer to the next card. Every English letter is asked with the same words, and her own name with «دي كلمة إيه؟» only.
      · WHAT COUNTS AS AN ANSWER. The card's name said as one: alone, in the words an answer is given in («ده حرف الباء», «أنا عارفة دي باء», «أكيد باء»), said again, in the words she was asked with («حرف ب», «مكتوب هنا باب»), with whom she says it to after it («خمسة يا ماما», «باب يا بابا»), after a word that buys her a moment («استني.. باب»), or as the LAST of several of its kind
        («تاء.. لأ، باء»; «باء تاء ثاء» is right on ث only). The same name in a sentence about something else is none («بابا في الشغل» on ف, «هو الفيل بياكل إيه» on A, «اقفل الباب», «الساعة خمسة», «يا ماما!», «ماما استني», «مش بابا», «بيت بابا», «يا قمر» on ق, her name called by her sister): one other word
        beside it and she is asked again, two and it is a talk. A right word counts only once she has finished what she says («ماما», then «ماما عايزة أشرب», is a talk), and her pen's first thought counts only when its word is gone or changed, not when it only grew («باب» → «بابا جه», «خمسة» → «خمستاشر»). A name
        that is a little word of every day too («في», «إيه», «هو», «ده») is her answer only quite alone (or pointed at: «دي في»); on the A's own card her question said back («ده إيه») may be her answer «ده A»: she is asked with other words. A word of every day that only sounds like a card's short word is never
        right (بلح / ملح، أخ / أخت، «با», «مش», «إيه» on عين, «انتي» on أخت); her own way of saying a word is («ثمك», «خلوف», «أمر» for قمر). Her name's card: the name as a pen writes it, one word (a short name's soft last letter or a letter said long too: «ندا» for «ندى», «نوور» for «نور»). «خمسة بس», «ماما كده» are a house's talk: asked again. «باي باي» is a goodbye, on the B too. A mistake is only: another card's own name said alone and clearly (no
        look-alike of this card's), a finger on the wrong card, «مش عارفة» twice, the clock.
      · THE MINUTE. Sixty seconds a question (`LIMIT`), from the moment her question is over; a round clock beside the card empties (`read/view.js` `.rdk`). A talk about something else stops it, and it goes on from where it stood (it is not filled again); a page that stood still costs nothing. The time over = a
        mistake, but not when she was still trying in its last 15 s (`TRY`) and nobody heard her well: then the card goes back third in its line and another is asked. Over a ten the talk is not closed for silence before 80 s, nor at its twentieth minute (`talk.js`, cap x4).
      · UNDER A NEW STAR'S BOARD. A new star or X from his phone comes up over a game too (24.80: «لو اي حاجه شغاله على التابلت المفروض تقف واللوحه دي تطلع … وبعدين ترجع تاني»). The game stands still under it and does not end (`games.js` tick: `G.star0`; every game of hers, two minutes at the most): nothing is
        asked, no hint, a question's minute stops where it is, and nothing said then is an answer, right or wrong (nobody reads a card that isn't there). Her face back: she asks the question again and what was left of its minute goes on (`held`). A board that stays up after its star was shown ends the game as any
        other screen does; one arrival never holds a game more than two minutes, nor twice (`G.starMax`). Her OWN star's board still saying its reason when she says «كمان»: the next ten waits for it (30 s at the most) and asks its first question once.
      · ON HER OWN FACE: her eyes stay, smaller, over the card; ten marks and the star under it; a right answer = one of her happy moves with its sound, another each time; a wrong one or the clock = an «oops» move and the soft sound; a wish for another kind, «كفاية», «مع السلامة» or silence ends it.
      · KEPT ON PURPOSE, AND TOLD HIM: names no ear tells apart count for each other (ت/ط، ح/ه، ق/ك، B/P، A/E/I when the pen writes «اي», G/J); a right answer heard from far is taken (a soft voice is not punished) while far wrong words are nothing; three tries nobody understood swap the card with no mistake; English is
        five of the ten (his words of Dec 24); no button to leave it (her voice, or silence); a card's name said quite alone is right even when it is a word of every day («إيه» on A, «في» on ف, «بابا» on ب: the pen writes the letter so), and so is the thing a letter was taught with («قمر» for ق); the finger question
        of a card her pen couldn't judge is a choice of three (a guess is right one time in three): that is what is left where no ear can decide.
      · NOT DONE / NOT KNOWN: 15 of her sentences had no kept sound in build 103 (the five newest words, «ناخد سؤال تاني», «مستنياكي يا بطلة», the two of the time: her live voice said them, a second or two later): recorded in build 104 (24.82); the judge is measured on made-up and synthetic voices only (read_test: of 212 true answers 206 right, 6 asked
        again, none a mistake; of 9,451 answers of ANOTHER card 39 taken; of some 330 sentences of every day tried against every card 217 were «right» somewhere before the last review and 126 after, all of them a card's own name said alone; a made-up child who knows every card and whose pen writes one of her letters
        as its neighbour: 71 stars of 192 before the last review, 192 after; the pen's own writings of true answers put into the phrases an answer comes in: 298 of 2,308 are asked again, none is a mistake): the real tablet with the real child is not tried yet; a star from his phone over a real game is tried in the tests only; «she offers to learn a voice herself» is NOT in this build.
      · Files: `game-read.js` (the judge, the lines, the plan of a ten, the clock, the finger, `held`; pure), `read/book.js` (cards and her sentences), `read/view.js` (the card, the clock, the marks on her face), `games.js` (`asksFor`, the stand-still under a board in `tick`), `talk.js` (`gameWaits()`), the house's
        `farida_board.earn`. Tests: `farida/tests/read_test.js` (18,459 checks since build 104: every rule above; each of the 66 fixes of the three reviews and the re-check was taken out again and a check failed each time), `farida/tests/engine_test.js` («build 101: …» and «build 103: …», 16 talks with her whole talk engine),
        `farida/tests/read_ui.js` (the page: the card under her eyes, the clock, no picture beside a question that waits). The child's own name is never in the code, a test or a paper.
    24.80 (build 102, Dec 25, thread «Farida Naughty Board»): A NEW STAR / X BREAKS THROUGH ANYTHING, AT ONCE (15:10, he said again «لما بابا او ماما
      يدوها نجم … في ساعتها على طول اللوحه تتفتح ويعمل صوت التشجيع ويتقال لها سبب النجم او الاكس ايه، وترجع تاني للحاجه اللي هي عايزاها … لو اي حاجه شغاله على التابلت
      المفروض تقف»). Build 101 still waited while she was asleep (drawn sleep), under a film, a song, a game, the cameras, at night, and she asked only
      every 20 s. Now she asks every 4 s at home (`?sig=`: the house answers «same» in a few bytes; 20 s away; also by Away.java's tick under a film);
      a new one waits ONLY for the screen he turned off with its button and a meeting; otherwise her eyes open (silent too), a film is stopped her home
      button's way and its app opened again after (paused), a song stops, a game / a drawing / the cameras are covered and come back; at night (23-6)
      drawn and written, no sound. Heartbeat `brd` + shown . waiting . what it came over (app / cams / asleep / face …). Test `board_ui.js`.
    24.79 (the house only, no new build; Dec 25, THE VOICES' NIGHT, cycle 2): A VOICE SHE HAS IS KEPT, A VOICE GOES TO NOBODY ELSE, AND «SURE» IS NO LONGER CHEAP. He said (Dec 24, 23:46): «تحليل الاصوات سئ جدا / مش بتعرف تميز حد و
      حتي لما بتقولي حفظت الصوت بترجع تنساه كانه اول مره». Found by five readers of the code and on 240 made-up houses (real recorded voices of strangers, NOT his house: every number here is from them): a people list that came
      short for five minutes threw every other voice away for good; the turns that wait for their owner were written every half hour at the most, and every update of the house lost them («by the way» needs two talks);
      a file of another model, or a row that was no row, made her wake up knowing nobody, and the next write went over it; a write that failed was forgotten; what her eyes said was refused while her ears were being made
      again; with ONE voice known «nobody» stayed 2 in 10, so his sister, whose voice is half like his, was «surely» him and her turns went into his print; a print fresh from his own lesson moved to a child whose face stood
      there five times; three turns that were a chain of two voices counted as one voice.
      Agreed (`farida_voice.py`):
      · WHO GOES AND WHEN (`only`, `GONE`): whoever he deletes from his phone loses his voice AT ONCE, in the very call that deletes him (`agent.py` `_farida_forget` → `_voice_forget`: it went at the next look, up to five minutes
        later), off the disk too, with what a file put aside or half written may hold of him; the look every five minutes still takes whoever is on the house's «forget» list; one who is only MISSING from the people list keeps it for 7 days, and coming back
        clears the count; an empty list is no list (nobody is «missing» by it), and whom he deleted goes all the same, the last one too. `voices forget` throws everything away: the file itself and what stands beside it go BEFORE the empty
        book is written (a write that failed left every print on the disk); a put-aside file goes with whoever is forgotten, and a week after it was put aside anyway (it bears the date of that moment, not the old file's).
      · NOTHING IS LOST ON THE WAY (`load`, `save`, `agent.py` `_voices_flush`): the file is written and synced before the old one goes; a write that failed stays owed; a file she can't read is put aside (`.bad`), never
        written over, and bad rows are left out one by one; a disk that doesn't answer is no empty book (`unread`: nothing is written over the file till it was read, tried again in a minute); what waits is written ONCE more when the house's program stops (one small write: the NVMe rule); a waiting turn older than 3 days (`AGE`) is dropped; what his own face said for or against his print (`h`) marks the book only when it changed (every agreeing turn did: the whole file six times as often); her eyes'
        turns count while her ears are away (the numbers are at home already); her ears get 3 s to answer (her page gives up after 4).
      · A VOICE GOES TO NOBODY ELSE: turns are «alike» only each against the OTHERS (`alike`); what he taught her in his own lesson (`b`) is not moved by the way to whoever's face stood there, only once his own face has
        spoken against it; in the other one's OWN lesson three of her turns put right a print that her answers had put under his name; in a lesson a voice NEAR one she has for another waits for five turns, unless it is the
        very voice of a print its owner has proved; a sister's voice, surely hers, beside his face says nothing against his print, UNLESS the two prints are swapped (`beside`: each one's voice heard with the OTHER one's face
        five times at least and more than twice as often as with its owner's): then his turns count again and both are put right by the way (40 turns on made-up houses; one side alone, a sister who only ever talks from
        the sofa, never counts); a lesson counts only the turns said IN it (they bear a "!" before their talk: his sister's two turns before it made «known» of HER voice at his first answer), within ten minutes
        (`LESSON_S`); a print born in his own lesson that has not proved wrong takes five turns of a lesson to replace, whatever the tablet calls them (its «new» is said for every turn that isn't the print's voice).
      · «SURE» (`guest`, `agent.py` `_voice_house`): the people of the house (owner and family, named) whose voice she doesn't have yet, and whoever stands in front of her with a name (a guest she knows by face), count as «nobody she
        knows» before anything is heard: with one voice of four known,
        «nobody» is 8 in 10, not 2. Every voice known = 2 in 10 again, the number the limits were measured with. How much of a child a voice is no longer grows with the talk's length (`told` `kid`).
      · WHO IS A CHILD (`agent.py` `_kid_words` → `_kid_grown`, `_KID_ACTS`; found Dec 25 in his house's own numbers: a child's voice with 13 turns and no print): HIS LITTLE GIRL WAS A GROWN MAN FOR THE HOUSE, because
        his words about her began with her father («بابا دلعها …»): any grown-up's word anywhere in them made the person grown, and «بابا» as the first word a boy. So her voice could never get her name (the tablet
        refuses a child's voice for «a man», `voices.js` `can`), and she was no child for the games and the reading. HOW: a grown-up's word says «grown» only when it says who the person IS: not after «بتحب», «مع»,
        «حبيبة» (somebody of theirs), not before a verb that is done TO them («بابا بيدلعها»), and a father's word followed by words about a girl (a mother's by words about a boy) is their parent, not they; as a
        head word it weighs less than two words about her that follow. Put right on the house by hand the same morning (`house farida kid <name>=girl`, `=kg2`: what he is told wins over his words).
        PREVENT: `test_who_is_a_child` (made-up words of the same kind, and who IS a grown-up stays one); `house farida kid` shows what each one is and by which words: look there first when a child's voice
        gets no name.
      · READ BY THE ADVISOR before it went out (his rule «use fable as advisor»): eight defects, each done with a test that fails when it comes back (the swap, the lesson's own turns, «new», the writes, forget at
        once, the put-aside file's date, the face in front outside the house, forget's files, the disk that doesn't answer). Known and kept: a grown-up's print fresh from her own lesson, whose own face has not
        spoken with it since, can go to a child in whose lesson she says all five answers (her eyes ask for him alone in front and for his kind of voice first); a print whose owner is only missing from the list
        answers «other» for its week; `saw()` judges the voice without the face in front; `g` is the wall clock.
      Measured, with a lesson for each on the first day: prints under a wrong name 1-4 → 1-3 of 520, mixed prints 57-59 → 45-47, a child «surely» called by a wrong name 1-2 of 100 turns (as before); WITHOUT lessons
      23-84 prints of 520 are under a wrong name with the old rules and the new ones alike: THE LESSON DECIDES, and she must offer it herself (the next build of the tablet).
      Tests: `home-agent/tests/test_farida_voice.py` (`test_a_list_that_came_short_takes_no_voice_away`, `test_the_house_people_she_has_no_voice_for_are_a_nobody_too`, `test_three_that_are_a_chain_are_no_one_voice`,
      `test_what_she_was_taught_isnt_given_to_whoever_stood_there`, `test_a_lesson_a_sister_took_is_put_right_in_her_own`, `test_a_sister_beside_his_face_says_nothing_against_his_voice`,
      `test_a_file_she_cant_read_is_put_aside_and_a_write_that_failed_is_owed`, `test_how_much_a_child_it_is_doesnt_grow_with_the_talk`, `test_people_go`,
      `test_two_prints_that_got_swapped_are_put_right_and_a_sister_on_the_sofa_changes_nothing`, `test_a_lesson_counts_only_what_was_said_in_it`,
      `test_a_print_born_in_his_lesson_isnt_replaced_by_three_turns_whatever_the_tablet_calls_them`, `test_turns_that_agree_dont_rewrite_the_file_and_old_waiting_turns_go`,
      `test_a_disk_that_doesnt_answer_is_no_empty_book`, `test_a_face_in_front_that_has_no_voice_is_nobody_she_knows_of_the_house_or_not`), `test_farida2.py`
      (`test_her_eyes_teach_while_her_ears_are_away_and_a_stop_loses_nothing`, `test_whose_voice_is_it`, `test_who_is_a_child`).
    24.78 (the house only, no new build; Dec 25, THE VOICES' NIGHT, cycle 1): HER EARS HAVE ROOM, HER VOICES ARE COUNTED RIGHT, AND THE HOUSE KEEPS THE NUMBERS OF WHAT SHE HEARD. He said (Dec 25, 01:07): «عايزك تسهر طول الليل
      بدون توقف لاي سبب فدورات متتاليه … بهدف واحد تطوير تحليل الاصوات . عايز فريده توصل لدرجه مزهله فتحليل الاصوات» and (01:15) «استعمل اقوي مودل و قوه عندك لحل المشكله دي و تمكين فريده من التعرف عالاصوات». What the house said that night:
      ONE voice was known (4 sentences) and three people had sentences waiting; her ears' container sat at 1.316 of its 1.367 GiB at rest and docker had made it again 3 times in the evening, the last time at 23:36, the very minute
      he asked her to learn his voice (each time her name wasn't heard at home and no voice was told); and «known» in `house farida voices` read 0 with a voice on the disk (a counter had been written over the count).
      Agreed: HER EARS' ROOM is 2200 MB and still never a swap (`--memory` = `--memory-swap`; never started with less than 2600 MB free: the NVMe rule); they say what they hold (`/ping` `mem`: `anon` = their own, `now` / `top` /
      `cap` = with the files they read, most, room), the house keeps the last numbers, says them when they «came up again by themselves» and asks docker AT ONCE what stopped them (`_ears_why`: docker forgets it within the
      hour; 137 + oom = over their room, 139 = the program fell, its trace is in `ears log`). One that answers with THIS ears.py in the old small room is made again too, and «once per version» counts only one docker really
      made (its number in the answer; three tries at the most). «known» = the voices she has, «learnt» = how many became known since the house's start.
      THE VOICES' LAB (`farida_lab.py`, `house farida voices lab`): for each turn the house is asked about, its numbers (seconds of speech, how high and how child-like the voice is, which known faces stood there, what the voice
      said alone and joined, whose turn her eyes said it was and what the learning made of it) and the turn's own 384 numbers; for each call of her name heard AT HOME, that call's numbers (3 s later, never in the way of her
      second hearing or of a turn that is being told, never for a name the second hearing refused). RAM only: the last 500 turns and 150 calls, nothing older than 36 hours; written ONCE when the program stops (under 1 MB, mode
      600), READ AND REMOVED by the next one (on the disk only while no program runs; whoever only imports the file reads nothing); `voices forget` empties it, the memory first, then the disk; whoever he deletes loses every
      turn he stood in or that was likely his; `voices off` hears nothing. The report is NUMBERS ONLY: people are #1, #2 …, never an id, a name, a word or a sound. What it is for: the limits in `farida_voice.py` rest on
      recordings of strangers; from now on they are set from his own house (how long real turns are, how often one face stands alone, how alike the family's voices are on this tablet in this room, whether a call of her
      name tells who calls). THIS WIDENS 24.75, which threw a turn's numbers away at once: they now stay a day and a half, in the house, as numbers (no sound, no word, no name); said to him in the morning's report.
      Tests: `home-agent/tests/test_farida_lab.py`, `test_farida2.py` (`test_the_voices_lab_is_numbers_only`, `test_her_ears_say_how_much_memory_they_hold`, `test_her_ears_are_made_again_until_docker_really_made_them`,
      `test_her_ears_coming_up_again_by_themselves_is_said`, `test_ears_redeploys_a_changed_script`), `test_farida_voice.py`.
    24.77 (versionCode 100, Dec 25): THE BOARD SAYS ITS REASONS AT ONCE, A FINGER IS NOBODY'S VOICE, SHE NEVER CLAIMS A VOICE SHE HASN'T LEARNT, ALWAYS ANOTHER RIDDLE. He said (Dec 24, 21:29): «تحليل الاصوات لسه مش افضل حاجه / لوحه النجوم / - الاعداد فيها مش مظبوطه عشان بتعد اللي اتمسح /
      - عايز اوبشن اعرف امسح نجوم او اكس بعينها مش لازم اصفر اللوحه كامله / - عايز اعرف اضيف نجوم او اكسات من فريده موبايل / - لما بنضغط عالنجوم او الاكس فالتابلت تبقي اسرع فشرح السبب»; (22:56): «لما تقوليلها فازوره و تحلها ماتقوليهاش تاني كتير لانها بتزهق . ابقي قولي حجات مختلفه دايما /
      زي فازوره المشط اللي ليه سنان ده اللي قولتيها اكتر من مره»; (23:46): «تحليل الاصوات سئ جدا / مش بتعرف تميز حد و حتي لما بتقولي حفظت الصوت بترجع تنساه كانه اول مره», «شوف حل لان الموضوع بتاع تحليل الصوت ده مش مظبوط خالص».
      · A STAR'S REASON AT ONCE. A touch used to wake a talk and ask Google for the sentence: her voice came 2-3 s later, and the touch's own knock cut it. Now the house makes each sentence ONCE, in her own voice, when he gives the star (`farida_say.py`: one short session with Google in the voice he chose, the words heard
        again by the house's own ears when they are free (while somebody talks to her they are his: the sentence is then taken by its length alone), ~45 KB kept beside the board and gone with its star; one at a time, 8 s apart, never in a meeting; counts only in logs, never the name or a reason). board.json carries each sentence's key, the tablet fetches `/farida/board/<key>.ogg` and says it the
        moment the star is touched (`Talk.sayReady`): in the talk she is in, on a line that waits since the board was opened, or by the tablet alone when there is no line. What somebody asked her just before is answered first; another star stops the first one; the same star touched twice is said whole the second time; silent,
        asleep, in a meeting: not a sound, and alone it is never said over a song of hers or while her name is being heard. No sound yet (a star of the last seconds, another voice chosen) = asked for live, as before. In the made-up room her voice begins within 180 ms of the touch; the tablet's own number is in the heartbeat (`brd`: touches . said . ready ones . sounds held . ms to her voice . stars won . no answer).
      · THE COUNTS ARE THE BOARD'S OWN (21:22: «وريني بس معاكي كام نجمة؟» and she said five where the board held two): what the board holds now stands among the facts of every talk at home, and she says no other count; what he takes away or gives back on his phone shows on the open board within 5 s, and a star taken away before it was
        seen is never announced. «وريني النوتي بورد» / «فين نجومي؟» opens it (she had said she had no such thing); «ليه عندي إكس؟» / «كل نجمة عشان إيه؟» reads the newest three reasons from it. One star deleted or brought back («امسح» / «رجّعها» on the page) and stars given in a call with the phone's فريدة are the mobile thread's
        (UI 325); her answers to «أزود نجوم إزاي؟» say it that way since then (`how.js`).
      · ONE WAY IN FROM THE TABLET, BY HIS OWN WORD (22:15: «لو جاوبت ١٠ اسئله ٥ عربي و ٥ انجليزي تاخد نجمه»): a star won in the reading game (the game itself is the next build). The tablet only asks (`POST /farida/star` {game, pid}); the house decides: its own fixed reason (`farida_board.GAMES`), only for somebody her eyes know and
        whose board it is (a face nobody knows gets none, on a board with no name too), at most 5 a day, never twice within 45 s. Nothing else can be put on the board from the tablet, as before.
      · A FINGER ON THE GLASS IS A KNOCK AT THE MIC ITSELF, NOBODY'S VOICE (he saw it at 21:00: every touch on a star stopped her sentence for 2 s, and she went on softer). The page tells the engine when a finger comes down, moves and lifts; 60 ms before to 440 ms after it the mic's level is hidden from «is somebody talking over her» and
        from how loud the room is (`FaridaTurn.noKnock`, `KNOCK`); what is still loud when the knock is long over, and goes on, is a voice and stays. Measured in made-up rooms: six taps over a story, soft or hard: she stops 0 times in 16 stories and her voice isn't made softer; a sentence said with a tap is heard 24 of 24 (she stops .57 s
        after his first word), said while a finger drums on 24 of 24 (.61 s), while he draws 16 of 16; «بس!» alone 24 of 24. KNOWN LIMIT: «بس!» said in the very moment of a tap is heard 4 of 24 (a half-second word and a knock can't be told apart by loudness, and under her own voice the pen doesn't listen): he says it again. A tap
        while she thinks of her answer delays it by .6 s at most. Each real knock is marked `tap<dB>.<ms>` in the talk's line (tune `KNOCK` from them), a turn begun with a finger down `finger`.
      · THE VOICES, WHAT WAS WRONG (read in the house's state and her talks of Dec 24): (a) only the exact «احفظي صوتي» began a lesson: his words of 23:37 («عايزك تتعلمي الاصوات», «تتعلمي صوتي») went to Google, which answered «بقيت أميز الأصوات أكتر من الأول» and «أنا بتعلم طول الوقت»: none of it true, no lesson had ever run,
        after a whole evening the house knew ONE voice; (b) the house's own code of build 98 shut all voice telling for up to 5 minutes after ANY single failed hearing and for the first minute of every start of the house, and the tablet rested 5 more minutes after one refusal: that is his «بترجع تنساه كأنه أول مرة»; (c) by the
        way a voice is learnt only with one known face alone in front for three turns: 6 turns of 125 that evening; (d) «أنا مين؟» alone is half a second of voice, too little to know anybody by.
      · THE VOICES NOW. ANY WORDING begins the lesson («عايزك تتعلمي صوتي», «اتعلمي الأصوات», «افتكري صوتي» …): he stands there alone, she asks two small things, and says «خلاص، حفظت صوتك» ONLY when the house answers that it has it. SHE NEVER SAYS SHE KNOWS OR HAS LEARNT A VOICE THAT THE HOUSE DOESN'T HAVE: every talk carries
        what is true (`FaridaVoices.fact()`: whose voices the house knows, which come with her settings as `vx`; or that it knows none; or that it can't tell voices right now), and «أنا مين؟ / صوت مين؟» is never left to Google: a sure voice = the name; a face = «شايفاك…»; else «مش عارفة صوتك لسه», or for a short one «الجملة دي
        قصيرة أوي! عايزة أسمع جملة أطول…», and then his next plain sentence is the test (a question, an order or a wish of his is answered as always). «نجرب تاني» right after = the test again; «جربي تفتحي النور» stays an order. ONE FAILED HEARING NEVER CLOSES THE VOICES: the house asks her ears again at the door (1 s, every 3 s
        at most), a good hearing opens them, refusals are counted (`house farida voices`: `refused`); the tablet rests 4 → 8 → 16 → 32 → 60 s (403 / 404: 5 min) and marks `vox-no.<code>`; a turn that taught nothing says why (`vox-un.<why>`). Her ears coming up again by themselves (docker started them 3 times that evening;
        why is NOT known yet) are counted and said in -diag (`ears_born`), and `house farida ears log` shows what stopped them (the oom flag, docker's events, the memory). Their memory limits were not touched. What it can't promise: sisters who sound alike, a visiting child.
      · ALWAYS SOMETHING ELSE (22:56). What it was: three tellers who knew nothing of each other; her list of ten riddles began at the comb after every start of hers; a child's «قولي» after her own «عندي فزورة…» was left to Google, whose best-known riddle is the comb. Now ONE book (`riddles-w.js`: 256 riddles, 55 jokes, 25
        secrets, 59 facts, story seeds) and ONE memory for all who tell from it, kept on the tablet and outliving her updates (`riddles.js`): one never told first, then the one told longest ago; A SOLVED RIDDLE (or one whose answer she gave) RESTS 45 DAYS; «قولي» / «إيه هي؟» after her own offer is answered from the book; «آه» to
        her offer of the ANSWER is no wish for a new one; what Google tells by itself is noted when the talk closes, and the ones they are tired of stand among every talk's facts; a KG child gets none that needs thinking unless she asks for a hard one. Heartbeat `bk`. A broken memory never throws in the middle of a game. New ones are added at night.
      · SMALL ONES: typed on his phone «قوليلها / قوليلهم …» is said to them in her voice as his words (`toThem`; left to Google she had said «هقولها: كلمي بابا»); nobody in sight and only an app's name in the air («يوتيوب»; he: «ما طلبتش منك تفتحي يوتيوب»): she asks first, the yes opens it (`apps.js`); the names of the house go to
        the pen as hints, so it writes them right (`penNames`); `house farida talks find <word>` and `marks [N]`: cheap looks at what was said and marked (nothing written, names masked); `house farida kid <name>=kg1|kg2`: a child's class for the games (on the NAS only).
      · FABLE'S REVIEW (read only, 11 points, each checked in the code and mended): an answer he still waits for is never thrown away for a star's sentence; the two voice rules above (the test only for plain statements, «جربي …» an order); the board's sentences one at a time; no star for a face nobody knows; the same star
        twice; nothing said alone over a song or her name; talking while tapping (the crossing rule, and the limit above); the answer's offer; the memory's loader; the house's own slow start of her ears isn't counted as docker's.
      `board.js` (`say`, `earn`, `SND`), `talk.js` (`sayReady`, `readyOver`, `soloSay`, `finger`, `voiced`, `toThem`, `penNames`, `voiceAsk`), `turn.js` (`noKnock`), `voices.js`, `riddles.js`, `riddles-w.js`, `how.js`, `apps.js`, `MainActivity` (MINE `board/`, POSTS `star`); the house: `farida_say.py`, `farida_board.py` (`earn`),
      `farida_voice.py`, `agent.py` (`farida_star_in`, `_voice_ready`, `_ears_ping`, `farida_voice_in`); tests `ready_say_test.js`, `voices_test.js`, `riddles_test.js`, `how_test.js`, `sure_test.js`, `apps_test.js`, `board_ui.js`, `engine_test.js` «build 100», `test_farida_say.py`, `test_farida_star.py`,
      `test_farida_board.py`, `test_farida_voice.py`, `test_farida2.py`.
    24.76 (versionCode 99, Dec 24): THE NAUGHTY BOARD HAS ITS ICON. He said (21:05): «اعمل ايكون لل naughty board علي ياسمين بره» (= على اليمين بره); five minutes before he had asked her where it was. Until then it was two swipes away, behind the weather.
      · On her face's screen, right side, the uppermost of the small icons (clock, weather, apps, board): a gold star and an X like the board's own, the size of the others; it comes down a place for each one under it that isn't there. One touch = her eyes bring the board, not a word is said; her small eyes, or 90 s
        without a touch, bring her face back. Nothing of the board here yet (she has just started, the house is out of reach) = she says so on the screen and stays. Not shown at his work (it carries a child's name and the reasons). It opens the board and no more: stars and X's are given from his phone only.
      · TWO QUICK TOUCHES ON A SMALL ICON bring its screen once and are never her silence: until now the second one sent it back and fetched it again, and the two of them were the double tap that silences her (all four icons: `data-nodbl`, `FaridaUI.chip`).
      · HOW IT IS USED, SAID AS IT IS (20:59: «ازاي أزود نجوم أو إكسات؟», and she made up «بتدوس عليها في المكان اللي أنت عايزه»): `how.js` has the true sentence for how one is given / taken back / earned, how the board is opened, when it empties, and for an order to her («زودي نجمة»: she can't from here), said word for word,
        a child gets the child's one (dad gives them from his phone; do something nice). «عندي كام نجمة؟»: she counts them on the board itself (counts only, never a name or a reason; not away from home). In a drawing or a game the same words are theirs. Mark in a talk's line: `how-<how|del|get|order|open|week|count>`.
      `app.js` (`boardHere`, `FaridaUI.chip`), `style.css` `#faceBoard`, `how.js` (`FaridaHow`); tests `boardicon_ui.js`, `how_test.js`, `engine_test.js` «build 99».
    24.75 (versionCode 98, Dec 24): SHE KNOWS WHO TALKS BY THE VOICE, AND NOBODY FOOLS HER. He said (10:07): «عايز فريده باستخدام wishper المحلي او اي اداه تانيه تتعرف علي اصوات اللي بيكلموها و تربطهم بشخصياتهم / ولو العيال حاولوا يضحكوا عليها و يقوللها انهم حد تاني تقولهم لا مش هتعرفوا تضحكوا عليا انت فلان مثلا و انا عارفاك كويس».
      Whisper writes words, it doesn't know whose they are; so another tool does it: ReDimNet2-B3 (Palabra.ai, MIT, 18 MB), beside Whisper in her ears' container on the NAS.
      · WHAT SHE DOES WITH IT: «أنا ماما» in a daughter's voice: she laughs, her face too, and says his sentence with the right name («لا مش هتعرفي تضحكي عليا! إنتي <الاسم> وأنا عارفاكي كويس!»), once; whoever insists gets «ماشي ماشي، هعمل نفسي مصدقة …». «أنا مين؟», «عارفة صوتي؟»: by the voice, though nobody is seen. «حافظة صوت مين؟»: the ones she knows. Who talks from
        behind her or in the dark is told to her quietly with his words, with what she knows of him; her memory gets who said what (`w` of a talk's lines), not whoever stood in front. An order in the same sentence is done, whoever says it: her tools never hang on a voice.
      · HOW A VOICE GETS ITS OWNER: BY HER EYES, never by what somebody says he is, and nobody is asked for anything: one known face alone in front of her, near, all through a turn with words in it, three such turns and 5 s of speech at least, in two different talks with five minutes between them. «احفظي صوتي» makes it at once: he stands alone before her, she asks small questions
        (what he likes to eat, what he did today …) and answers what he says, till she has it: «خلاص يا …، حفظت صوتك!». An order or something that hurts ends the lesson. A mother who speaks for the child before the camera isn't that child's voice, nor a child's voice his father's (`fits`, `suits`).
      · BROTHERS AND SISTERS WHO SOUND ALIKE: one turn can't tell them apart, three together mostly can (≥ .75 alike = that very voice). A print that has proved right is never taken from its owner; whoever stands silent while his sister talks beside him doesn't get her voice; a sister who answers in his lesson is heard: «أنا سامعة صوت … كمان! عايزة أسمع صوتك إنتي لوحدك». A print that is wrong
        8 times in 10 in front of its owner is learnt anew.
      · NOBODY IS DOUBTED WITHOUT PROOF. Told who he is: only when his own voice says it (≥ .7, ≥ .95 with a stranger's face there). Before she knows a voice: «أنا بابا» in a child's voice, or a grown man who is «مريم», gets «مين اللي بيضحك عليا؟» or the ones who stand before her; between two children only a voice may say it, or her face alone in front with two turns so near to her print.
        Not sure = he is believed and nothing is said. At first she'll often not be sure: it grows with every talk.
      · AT HOME ONLY. The sound of a turn goes to the NAS on the home Wi-Fi (`farida/voice`, never over Tailscale, ntfy or to Google), is turned into 384 numbers and thrown away; what is kept is numbers (`/data/farida_voices.json`, mode 600), written when something was learnt. No name, word or number of a voice in a log, a -diag line or git: counts only. Whoever he deletes from her
        people loses his voice too. `house farida voices [off | on | forget]`. NOTHING THAT MUST BE SAFE MAY HANG ON A VOICE (a recording fools it).
      · HIS ANSWER DOESN'T WAIT: an ordinary sentence goes to Google as ever; only one that needs the voice («أنا ماما», «أنا مين؟») waits for it, a second at the most. The house doesn't answer = she goes on by her eyes, and asks the house again after five minutes.
      · MEASURED on open recordings (families made of 615 people who were never used to teach it, children in a room, 3 s a turn): the first guess right in 97 of 100; surely and right 78, surely and wrong 0.05; of 100 who say they are somebody else 88 are told who they are; of 100 who tell the truth 0.2 are doubted. One second of voice: 92 / 51 / 0.1. Two who sound alike: 92 / 55. A visiting child whose voice she
        doesn't have is taken for one of the house in 7 of 100, «maybe» in 38. Is it a child's voice at all: 86 of 100 Egyptian children surely, no Egyptian woman, 6 of 100 other Arab women; through a microphone of a kind it never met only a quarter of the children surely (then she isn't sure, and says nothing). Not seen in his house yet: `vox` in the heartbeat = turns heard . sure . maybe . tricks caught .
        «أنا مين؟» . told by her eyes . voices she knows . ms there and back, or why not; marks `vox-…`, `trick` in `house farida talks`. CHILDREN'S VOICES CHANGE: the prints follow slowly by themselves; after half a year «احفظي صوتي» once more is worth it.
      Fable read it twice (9 points, then 5), all in. Tests: `voices_test.js`, «build 98» in `engine_test.js`, `test_farida_voice.py`, `test_farida2.py` (`whose_voice`, `voices_model`, `who_said_what`, `ears_py_voice`, `voice_must_fit`).
    24.74 (versionCode 97, Dec 24): HIDE AND SEEK WITH HER CAMERA. He said (10:45): «فلعبه استغمايه المفروض فريده تغمض عنيها عالتابلت )انيميشن( / لكن فالحقيقه الكاميرا شغاله و بترصد الاطفال فين استخبوا و تقولهم». Till then (24.62) she shut her eyes and only guessed places at random.
      · ON HER SCREEN her two hands lie over her shut eyes while she counts aloud, each number in a ring between them in the moment it is said (`seek-view.js`, `seek-pics.js`, canvas `#seek`); they never open before the count is over. «خلاويص؟», then 2.2 s for «لسه!» (six while somebody still speaks): she counts five more, three times at the
        most, up to twenty. «عدي لحد عشرين» says how far she counts (3 to 20). «ما تبصيش يا فريدة» gets «مغمّضة أهو!». What they shout to each other meanwhile is no question of hers; her name with a question is answered, and she counts on from there.
      · IN TRUTH HER FRONT CAMERA LOOKS ON (`seek.js`, `FaridaSeek`): who moves, eight times a second, and about once a second a small model that knows a room's things (`vendor/room-w8.onnx`, EfficientViT-Seg B1, Apache 2.0) says what stands where. When she has counted she says where they went, her finger on the place: «أهو! شايفة حد مستخبي ورا
        الستارة!» only when it is sure (≥ .6), else «أنا حاسة إن في حد …»; out at a side = «جري الناحية دي»; two children, two places; whoever still stands before her makes her laugh and count again. «لأ» = her next place (six at the most, then she gives up and asks). Somebody who sat there before the game, a television that is on, a light that goes on or off are not
        the one who hid. She never names a window, a kitchen, stairs, a balcony, and sends whoever hides there back at once (as in 24.62).
      · NO PICTURE LEAVES THE TABLET and none is kept, neither at Google nor in the house; the way they went is numbers that are gone with the round; logs and the heartbeat hold counts only. What stays is her sentence («… ورا الستارة»), as of any talk; when no kept sentence can be said, her Google voice is given that sentence.
      · «لقيتك!» BY ITSELF only when one more face comes before her than stood there while the others hid; not for whoever sat there all along and turned their head, nor for a grown-up she knows who comes to look (unless it was grown-ups alone who began to play). A guess is never said as «شايفة حد»: somebody who sat there from the start (grandma, a coat, a picture on the
        wall) is «أنا حاسة إن …». Her camera follows nobody for longer than three minutes, whatever happened to the game; a tablet too slow for the map of the room (two looks of more than 3 s) or whose models run in the page itself goes on by who moves alone.
      · HER COUNT AND HER SENTENCES ARE HER OWN VOICE, kept on the tablet (87 sentences, `kept/book.js`, made by `farida/tools/songs/kept.py`): in time with the numbers, said at once, also when the line is slow. No camera, a dark room, no memory for the model = the same game, and she guesses. No kept sentence can be said for 8 s = the old way (24.62).
      · MEASURED on 180 made-up rounds (people walking through pictures of real rooms, never used while it was made): the way they went right in 96 of 100, the thing named right at once in 72, within two guesses in 83; when she says it surely it is right in 88. A real round in his room wasn't seen yet: `hid` in the heartbeat = counts . «لسه!» . counts by her old voice . looks at the room . ms of one . rounds somebody
        was seen to go . places said for sure . why it couldn't look (cam, dark, mem, slow, err); `house farida selftest room` = five looks at the map of the room now (how long each takes, the names of the things).
      Tests: `seek_test.js` (the eye, in numbers), `hide_test.js` (the game), «build 97» in `engine_test.js`, `seek_ui.js` (whole rounds on her page with a made-up camera), `line_ui.js` line.
    24.73 (versionCode 96, Dec 24): THE STARS BOARD REACHES HER SCREEN. Build 95 asked the house for `farida/board.json` without her key (`MainActivity.MINE` lacked it), so it was refused («farida: refused /farida/board») and the board on
      the tablet stayed empty whatever he gave from his phone. The path is in the list now. `farida/tests/paths_test.js` had said it («goes without her key: the house refuses it»): a build ships only when every `*_test.js` passes, whoever makes it.
    24.72 (versionCode 94, Dec 24): ANY TOUCH WAKES HER, AND A CLEAR CALL; WHAT SHE ADDS TO A DRAWING IS IN HIS OWN LINES.
      HE SAID (14:59): «فريده نايمه و مش عايزه تصحي لما بنادي او المس الشاشه». WHAT WAS FOUND: her numbers of that minute (awake, her eyes shut, no touch counted) are what something that RESTS on the glass makes: it is a palm for her (the peekaboo of Dec 21), so
      her eyes stayed shut for as long as it lay there, and every other touch came as a second finger, which counts for nothing. Made again on the real page; what lay there (a cover, a cable, a hand) nobody saw, so this is the likely reason, not a proven one. The call: a loud clear
      «فريدة» was heard by the house and thrown away, because its second hearing (without the hot word) didn't write it and Google's pen was broken at that minute.
      · ANY TOUCH ON HER FACE WAKES HER, however she sleeps (by herself, after a goodbye, in the dark, «نامي» from his phone): her eyes open at once and a talk opens when the finger lifts, or after 0.6 s when it stays. Two fingers that stay = the meeting; in her silence only her eyes open. TWO QUICK TAPS
        ON A SLEEPING FACE WAKE HER, they never silence her, nor do eight in a row (silence = two taps on open eyes, as ever). The touch that woke her begins no game and no hearts. Before, only a short tap opened a talk: a press, a stroke or a palm opened her eyes and no more (`talk.js` `wakeTouch`,
        `Face.seen("touch")`). NOBODY SEEN FOR A MINUTE (a night, a dark room): her eyes open at any touch all the same, but her VOICE only at a short and narrow one, as a finger makes it, and after two of those unanswered within the hour not even then: a sleeve, a cat, a touch that the charger makes up doesn't
        make her talk to an empty room. The finger that ends a song is the song's.
      · WHAT LIES ON THE GLASS IS NO FINGER (`glass.js`, `FaridaGlass`): still for 5 s when it is wide (15 s with a face in front of her: his palm game; 15 s when narrow, 90 s when it holds a drawing that lives), or at once when another finger comes and it hasn't moved since it came (2.5 s at the edge, 5 s elsewhere; a finger that rests in the middle of its line isn't one): everybody is told that it is gone, and the fingers after it count as if it weren't there. After two
        minutes his phone says it under «المشاكل» («في حاجة ساندة على شاشتها»). Heartbeat `gls` = things . seconds one lies there now . where (l r t b m, w = wide) . fingers heard in spite of it . touches; `tap` = touches . talks they opened . woke her . did nothing . why.
      · Eyes shut for 12 s while she is awake (no game, no meeting) = they are opened, with a line in her log: nothing may hold them shut any more.
      · A CLEAR CALL COUNTS (`_ears_clear`, `EARS_CLEAR`; `hunchNow`): only her name, said clearly, when neither Google's words nor the second hearing can tell: seen within ten minutes = she answers; nobody seen = the second one within 12 s. Google's words that say another whole sentence win. The same when Google's pen has given up and rests (the talk opens in doubt then: `doubtNow`). MEASURED on
        1,896 clips: of 64 made-up calls the house hears 33, its second hearing confirms 11, now 15 count; of 1,652 pieces of real Egyptian talk not one lone name comes over the line. Words that rhyme with her name can («قريبة», «بعيدة»: 6 of 180). An
        empty room at night (540 made-up noises: fan, hum, rain, breath, a voice behind a wall): her name was written into 13 of them, not one of those clear.
      · His phone's «نامي» lights for her own sleep too, and one more tap there opens it.
      HE SAID (12:35): «لما حد يرسم و تحبي تكملي رسمته يبقي بنفس الخطوط مش تجيبي رسمه online». They WERE that: a voice model can't draw, it recites icons out of its memory, and they were painted flat over his glowing lines (24.32).
      · THE RULE: what she adds is drawn line by line by HIS pen (as wide, the same rainbow going on from where his ended, the same glow, a hand's shake), growing out of his drawing, at the place where it belongs, and it lives with it (a flag bends with its house). Never a ready picture. A second door or a
        second sun is never added; asked for one colour it is one colour.
      · The TABLET chooses and draws (`living-add.js`: 105 things and what suits each of the 92 drawings; the shapes are people's own doodles from «Quick, Draw!», CC BY 4.0; `living-pen.js`: the pen); her voice is told in one line what is being drawn and only talks about it. In turn, never the same way twice
        running: on it / on it and beside it / beside it / only words. In her silence her pen draws just the same, without a word.
      · ASKED FOR BY ITS NAME it is drawn at once, before any answer of Google's («ارسميلي قطة وكلب», «زوديلها شمس», «هاتي سمكة وفرخة يتحركوا», Santa, the Christmas tree; four at the most, big / small / a colour as he says), and it wakes and moves; «كمّلي إنتي الرسمة» / «زوّدي عليها حاجة من عندك» = her pen
        chooses by itself (`living-ask.js`; `drawAsked` in `talk.js`). What he drew himself is never added again, unless he asks for one more like it.
      · A TALK THAT A DRAWING OPENS BEGINS WITH THE DRAWING. Till now it began with «wait for the picture», and she never waited: she guessed aloud at a drawing she hadn't seen, and her words about the real one came 7 to 12 s after it (ten real talks of Dec 24). Measured at Google on 130 drawings: facts in brackets
        alone came back empty 5 times of 14; the same facts and then a small question as if his («بصي رسمت إيه!…») were answered 25 times of 26, in 1.2 to 4 s, with what he drew and what she adds.
      · A line, a circle or a wheel of a drawing is no message to her («رسمتلك دايرة» in the middle of a house): told to her voice only when it stayed alone. A snowman, a mushroom and a tent don't jump out of the screen any more.
      WHAT SHE WAS TAUGHT IS KEPT (Dec 24, 13:07: she was told what to answer to a question, and three minutes later, with somebody else in front, said the opposite): «لما حد يسألك … قولي …» goes with every talk at home for a day, whoever is there (`taught.js`), and the house's digest keeps it for good;
      «انسي الكلام ده» takes it back («انسيها» only what was just said). Never from a talk nobody was sure of, and nothing that hurts somebody.
      A page that stands still in a talk says who held it (`stall-<ms>.<name>` in `house farida talks`; nobody = the tablet itself was busy), and a models' line that goes silent says what it was at.
      Fable read it before it went out: ten points, all done (the empty room, a lift that got lost, the pen that rests, the finger that rests …). Tests: `glass_ui.js` (parts A to G on the real page), `living_ui.js` E, F, G, `adds_test.js`, `drawme_test.js`, `taught_test.js`, the rows «build 94» in `engine_test.js`, `test_a_clear_call_is_not_thrown_away` and `test_something_lies_on_her_glass`.
    24.64 (versionCode 86, the night of Dec 23-24): THE MISTAKES OF YESTERDAY'S REAL TALKS (all 53 of them were read, as he asked: «لازم تقرا كل محادثه باستمرار … لتحسين رد المودل»).
      a) «نادي على … بصوت عالي» (six times at 15:52: refused, or she asked who calls): she calls out, an exact line, in one of three ways; «تاني» / «مجاش» = the same one, another way; «… وقوليله العشا جاهز» has
         the message in it. `sure.js` `callOut`, `talk.js` `beside()` (`u.exact`). Silent = one written line that says how her voice comes back.
      b) «ما تعمليش صوت عشان بسجل», «اسكتي», «ششش»: she is quiet AT ONCE and says NOTHING about it (she had answered aloud five times): the talk closes, a line under her eyes («حاضر، ساكتة. ناديني لما تعوزني.»)
         and for ten minutes she starts no talk by herself; her name or a tap brings her back. An order or a question beside it («خلاص اسكتي قوليلي الساعة كام») is answered as before; said to somebody else
         («يا ماما اسكتي») isn't hers, nor is a story, a condition («لما أنام اسكتي») or «اسكتي مش هتصدقي اللي حصل»: the whole sentence must be the order, with a reason beside it or not («بابا نايم»). In writing too
         (silent): no answer at all, and nothing begun for ten minutes. Never confuse it with the silent mode of his double tap (orange eyes, till he taps twice again) nor with a meeting (24.56). `sure.js` `quiet`, `talk.js` `hushSaid` / `hushNow`.
      c) «اعملي أي صوت», «فين صوتك» (four times «لأ»): a merry sound of hers, word for word (`voice`).
      d) What is new in her build is told by voice ONLY with her answer to a grown-up's plain hello, one line (the FIRST of `WHATS_NEW[build]`: write it short, a sentence she can say), once; never in the middle of an
         order, never to a child (a grown-up she knows was in front of her in the last minute: a voice from the dark hears none), never in a game. The gift on her screen shows all of it as before (`newsLine`, `FaridaWhatsNew.line/heard`).
      e) A line she was given to say (what he types on his phone, a game's line, a call) and she «stays quiet» on it: refused once, then she says it.
      f) HER PHOTO ALBUM. «وريني الصور» / «هاتي الصور وانا امسحها» / «امسحي صورتك دي» at 22:22, and she said «وريتك الصور أهي» with nothing on her screen. `album.js` + `Photos.java`: the photos she took
         (Pictures/Farida, hers only: another app's pictures are never listed), the newest first; a tap = big, a finger slides; by voice too: «وريني الصور», «وريني الصورة» right after one was taken, «اللي بعدها»,
         «امسحي الصورة دي», «رجّعيها», «اقفلي الصور». Doors: her words, the square «صورنا» among the apps, the frame of a photo just taken. RULES: a photo goes only after her question and a yes, one at a time,
         never all of them; a whole copy stays 30 days in the app's own files; the photos never leave the tablet; away from home the album opens only with his face in front, and the small ones go when he goes.
         What counts (Fable read it before it went out): she asked it ALOUD = «أيوه» does, a moment after the question and not somebody else's in a loud room; the bin asked it (a finger) = a finger or the word
         «امسحيها»; «تمام» / «ماشي» / «أوكي» never. «امسحيها» alone means a photo only while one is big there, or in the minute after it was taken (else it is a drawing, a reminder). She does what he said as soon as his
         last word is written; only a deletion waits for her «حاضر», so there is time for «لا». THE WAY BACK, a child had the bin under her finger: «رجّعيها» on the screen goes back one by one, the album's last square says how
         many wait in the bin, and «رجّعي الصور اللي اتمسحت» brings back all of the last day. «رجّعي القناة» never touches a photo.
      g) MEASURED, not used yet: one turn in four Google writes nothing for (58 + 27 of 357 yesterday). Her ears at home hear such a turn once more and only the NUMBER of words goes into the talk's line (`ears-4`,
         `ears-none`) and into her report (`mwd` = turns heard . with words in them). If there were words in many of them, she must ask «قوليها تاني؟» or answer from the ears at home instead of keeping quiet.
      Tests: `sure_test.js`, `album_test.js` (the words, both sides), `engine_test.js` (rows «build 86»), `album_ui.js`, `apps_ui.js`; the native half was tried on an Android 10 machine.
    24.63 (versionCode 84, Dec 23 at 18:16, for the children): THE TABLET'S OTHER APPS, WITH NO GOOGLE PLAY. «نزل plex علي التابلت عشان لو العيال عايزه تتفرج علي فيلم عليه و شوف
      البرامج المهمه نزلها برضو / بس خلي بالك مفيش google play عشان ده تابلت هواوي / انت نزلها apk و ابعتها و سطبها عالتاب».
      · SHE PUTS THEM ON BY HERSELF, NO TAP (`Apps.java`, she is the tablet's owner): Plex (its maker's own server, 10.28: a film from home plays with no purchase), Shahid (its edition for
        Huawei, from Huawei's store), Prime Video (a mirror: Amazon gives no file), VLC, GCompris (learning games for children, free, no ads); YouTube's app doesn't open without Google, so its
        own site opens full screen with its restricted mode on (`WebActivity`). Which version and from where: `home-agent/farida_apps.py`; `house farida apps [off <id> | on <id> | again]`.
      · ONLY THE MAKER'S OWN FILE: package + the maker's signature are compiled into her app; whoever stood in the NAS's place could name no other app (tried: another app under Prime's name and
        VLC signed by somebody else were both refused). The files go from the maker to the tablet, never through the NAS or its disks, over Wi-Fi only (never the SIM), one at a time, not in a
        talk, not under a film. A file that fails rests longer each time; what he takes away stays away; an app he put there himself is never hers to remove.
      · HOW THEY OPEN: the four-squares chip above the weather = «البرامج» with big icons and how far each one still is; «افتحي بليكس»، «شغلي توم وجيري على يوتيوب»، «عايزة أتفرج على فيلم
        هنا»; from his phone (act `app`, show `apps`). No place said = the tablet; «على التلفزيون» = the TV, as always. She says her word first, then it opens; «لا» in that moment stops it.
      · UNDER AN APP SHE RESTS FOR REAL (`Away.java`): mic, camera and voice closed, nothing of a film is heard; the app has its own loudness and hers comes back. THE HOME BUTTON = HER FACE, AND
        THE FILM STOPS: she takes the sound, asks it to pause, closes its little window (2.5 s at the most). By herself after ten minutes with nobody and no sound. Her own update waits.
      · He signs in to Plex, Shahid and Prime by himself, once (never ask for his password).
      · Fable read it before it shipped: 11 points, all done. Her Tailscale that stands still is started again (`Ts.stuck`: ten minutes at «NoState» on Dec 23).
      Tests: `apps_test.js`, `apps_ui.js`, `keep_test.js` (native rules), rows «the tablet's own apps» in `engine_test.js`, `test_farida_apps.py`. Heartbeat `app` = opened . by voice . ready . on the
      list; report `apps`, `dsk` (GB free / all).
      ALSO: the everyday ways of asking for a game start one («افتحيلي لعبة»، «عايزة ألعب على التابلت»), «وريني الألعاب» = she tells them.
    24.62 (versionCode 83, Dec 23, 22:20-22:26, the girls in front of her): GAMES, ANOTHER ONE EACH TIME. «و دايما غيري الالعاب غير اكس او / اي حجات جديده / فزوره . لعبه .
      قوللها تستخبي فالقوضه و انتي تخمني مكانها . العاب اطفال كده / طلعلها صورتين فعنيكي و قوللها طلعي اختلافات و هيا تقولها بالصوت». And «مهم جدا يوميا تتعلم اشكال و حركات
      جديده عالشاشه عشان ميزهقوش».
      · THE TABLET IS THE JUDGE, NOT GOOGLE (`games.js`): it chooses the game (the one played longest ago, never the last one, never X-O by itself), keeps the round, hears the
        answer in the child's own words, and hands her one exact line to say («قولي بصوتك الجملة دي زي ما هي …»: 8 of 8 measured); Google decides nothing, so a right answer is
        never wrong. Eleven games: الاختلافات (two pictures in her eyes, three differences out of eight scenes), استغماية (with her camera since build 97: 24.74; before, she shut her eyes and counted to ten, then guessed places in
        the room, six at most, never a dangerous one, no camera in it), فوازير, إيه اللي اختفى؟, صوت مين؟, ضل مين ده؟, حجرة ورقة مقص, مين الغريب؟, كام واحدة؟, ارسمي معايا, كام صباع.
      · HER EYES ARE THE WINDOWS (`game-view.js`): they grow into two pictures and shrink back into eyes; nothing is drawn while nothing moves; a found difference gets its ring on both;
        a finger on a picture is as good as a word; a small ear beside the game's name is lit when she waits for a word. Her build number and the minutes stay in sight.
      · A wrong guess gets a warm line and a hint; ~9 s of silence a hint, then another, then the answer; a question nobody answers at all ends the game; «كفاية» ends it at once; after three
        rounds «كمان ولا لعبة تانية؟». Talk in the middle of a game is answered as a friend's, and she comes back to the game. Hurt, crying, a goodbye end it. Silent, asleep, the clock or
        the cameras on her screen end it. His phone's «ألعاب» start one too (`game` = next or its id; the house lets through `FARIDA_GAMES` in agent.py, which is the tablet's own list: Dec 25 it still knew four games of twelve and eight of
        the phone's buttons answered with an error; `test_farida2` and `games_test.js` each read the other side's file, so a game added on one side only fails a suite). A game that is on may go on for 20 minutes, not 10.
      · WHAT DOES NOT START A GAME, AND WHAT IS NO ANSWER (Fable's 12 points before it shipped): the house's own talk starts none («الغاز خلص»، «العيال بيلعبوا»، «نلعب بعد الأكل»: `asksFor` in
        games.js, 107 sentences in the tests); «بتعرفي تلعبي إيه؟» = she tells her games and the next word chooses; a bored child is asked which one. In a game: talk at the other end of the room, a
        television, a word that is no thing on the pictures is never a wrong guess and is not hers (`fits`, `farOff`); the same right word once more changes nothing (`echo`); a line that breaks
        goes on with the same picture; she never sends a child to a dangerous place (balcony, kitchen, stairs, cupboards that lock, water: `DANGER`); a game begun on a first guess of his words and
        gone with the whole ones leaves nothing on her eyes. An animal that only looks the other way is no difference (a four-year-old can't say it).
      · THREE NEW SHAPES OF HER EYES EVERY DAY, BY THEMSELVES, FOR EVER (`moves-daily.js`): put together from shapes, motions, things to wear and colours by the day's number, no internet, nothing
        kept; the same one never comes back within 60 days, with their own two lines and words. A new day's three come first everywhere (idle life, a chat, «اعملي حركات بوشك»); «وريني الأشكال الجديدة»،
        «اتعلمتي إيه النهارده؟» = all three; she calls a child to see them. The nightly drawn moves (24.61 b) go on beside them.
      · A GIRL WAS A BOY FOR HER (`_kid_girl` in agent.py): words about her family had decided («ابوها»، «اخواتها»، «ولدت»). Now the word that says who somebody IS, then «دلعها / دلعه»، «بتحب /
        بيحب»; `house farida kid` shows what it was read from (family words only, never a name) and `house farida kid <name or id>=girl` settles it.
      · THREE THINGS SEEN IN THE EVENING'S TALKS: (1) what she only has to know about who is in front was sent again with every face lost and found, and she read it aloud («(قدامك: …)»): each
        known face is told once a talk (`toldWho`), and again only with words that ask who is there; read aloud all the same it is cut (`NOTE` in tail.js). (2) What he types on his phone
        («قولي حاجة بصوتها») is said word for word like a game's line; two in a row are both said; an order in it («قولي لماما …») is done in her own words, never answered «حاضر». (3) A talk of more
        than 240 marks shows how many of its middle are not kept (`more-57`): it had read like four silent minutes.
      Tests: `games_test.js` (the judge), `games_ui.js` (the real page: only the three differences really differ, dot by dot, in all eight scenes), `scenes_test.js`, `pics_test.js`, `daily_test.js`,
      twelve rows in `engine_test.js`, `moves_test.js`, `pals_test.js`, `test_who_is_a_child`, `test_she_is_told_who_is_a_girl`. Heartbeat `gam` = begun . right . wrong . hints . the last one.
    24.61 (versionCode 82, Dec 23, four messages of his between 22:18 and 22:26 while the girls played with her: «الوشوش الجديده و الانيميشن بتاعها عالشاشه جميل اوي بس
      متعرضهمش كلهم مره واحده ممكن ٣ اشكال كل مره … يكلموكي»; «و مهم جدا يوميا تتعلم اشكال و حركات جديده عالشاشه عشان ميزهقوش»; «و لما تشوف حد فيهم نادي عليهم، قولهم
      مثلا …»; «و دايما غيري الالعاب غير اكس او»): (a) THREE SHAPES A TIME: «اعملي حركات بوشك» = three big moves (`SHAPES` in talk.js), three others the next time; in a talk
      with a child three come by themselves, one with an answer of hers (`kidShape`; the one shown longest ago, so a new one first), none when the child is hurt or going, in
      a game or a drawing; a single move asked for always comes. (b) NEW ONES EVERY DAY: each night's build brings at least three new drawn moves (GROWTH.md), never seen =
      first. (c) SHE CALLS THEM IN HIS WORDS (`LINES` in pals.js, 28 of them, for a girl / a boy / a few): «إيه ده! …! يا صاحبتي وحشتيني، تعالي العبي معايا!»، «ماتسيبينيش
      وتمشي، إنتي وحشاني أوي!»، «تعالي يا قمر نلعب سوا، عشان أنا زهقانة من القعدة لوحدي!»; said word for word, the one said longest ago, none again within eight calls; «تعالي نلعب»
      is one call in three, and her «العب معايا» starts another game each time, never X-O unless a child asks for it by its name. (d) PET NAMES: the NAS keeps whose is whose (his own words about them first: «دلعها …», else `house farida nick
      <name>=<pet name>`), she uses it two times in three; a line of somebody's memory that calls them by another child's pet name is never sent to her (she had called one
      of them twice by the other's, and the child told her). Never in git, never in a log line. (e) «ابنتي» was read as «ابن»: a girl was a boy for her. Tests: `pals_test.js`,
      two rows in `engine_test.js`, `test_a_pet_name_is_one_childs`, `test_who_is_a_child`.
    24.60 (versionCode 81, Dec 23, his talk with her at 21:08): WHAT SHE SAYS HER FACE DOES, IT DOES. He asked three times for moves with her face («اعملي حركات بوشك»,
      which Google wrote down as «عامل ايه حركات بوشك»; «وريني عملتي ايه»; «هي هي، ما فيش أي حاجة، نفس العينين، انا باقول لك اعملي وشوش على الشاشة»); she said «عملت لك
      وشوش حلوة أهي» and nothing was seen: the misheard verb started nothing, and «وشوش» was five little looks of a second each, over before her voice came. Now: (a) several
      asked for = A SHOW (`moveShow` in talk.js, `SHOW` in moves-say.js): three (five in build 81) of her big moves one after the other, each to its end, others each time; «اعملي حركة»
      is still one; «كفاية» stops it at once, another question after the move that plays, «حلوة أوي» leaves it. (b) «نفس العينين»، «هي هي»، «ما عملتيش حاجة» while they speak of
      her face (90 s) = she says they are right and does it big: the same one again after one certain look. (c) HER OWN WORDS COUNT (`facesSaid`): when she says her face does
      something and nothing on it moves, it does, with her voice («تحب أعملك وشوش؟» is only an offer). (d) His words that come after his turn's end are asked with when they
      have stood for half a second (`stoodWords`; that talk's first answer waited 2.6 s for Google's final ones). (e) «في إيه؟»، «مش فاهمك»، «ليه؟» are clear words: she
      answers them and never says «مش سامعة حاجة واضحة» (20:08 that night, three times in a row, by my own rule 5; measured on her real voice: asked to repeat 5 of 25 short
      sentences before, none of 18 after, the graded talks the same). Tests: `moves_test.js`, five rows in `engine_test.js`.
    24.59 (versionCode 80, Dec 23, his «اتاكد دايما ان الواي فاي مفتوح و لو اتقفل مجرد مافريده شغاله لازم يتفتح تاني / لو مطفيه مش مشكله / لكن لو برنامج فريده مفتوح
      لازم واي فاي»): WHILE SHE RUNS THE TABLET'S WI-FI IS ON (`Wifi.java`, started and stopped by `KeepService`). What he had seen: opened at 20:01 with the Wi-Fi off she
      stood without a net till it came at 20:04, and a minute later he closed and opened her by hand to be heard. (a) Switched off by anybody, she switches it on
      again in about two seconds and tries on until it is; airplane mode too (the owner's «no airplane mode» rule for four seconds makes Android leave it, then the
      switch is his again); closed by his kill switch she never touches it; a hotspot opened on the tablet is left alone. (b) ANDROID 10 LETS AN APP DO THIS ONLY WHEN
      IT IS MADE FOR ANDROID 9 OR OLDER, its owner app too (tried on an Android 10 machine: «setWifiEnabled not allowed», though the documentation says owners may):
      `targetSdk 28` in `farida/app/build.gradle`, never raised while the tablet is Android 10. (c) A network that comes back takes the waits the dead line had
      left with it (`netBack` / `netWaits` in talk.js: her voice's, her ears', the ready session's), and where she is (home, away) is read again at once; what
      Google itself refused (a day's share, a key) stays. (d) Told as solved in «المشاكل» with how long it took; a Wi-Fi that won't open is a line that needs him, on
      her screen too. `house farida wifi try` = she closes it herself once and must bring it back (never in a talk or 20 s after one: asked of the talk itself, never by the sound's
      mode: her open mic alone makes it a call's). PROVED ON HIS TABLET Dec 23 21:33: closed, back by herself after 3 s at the first try, no question from Huawei. Device report: `wf` = on | off | opening | hotspot . times she
      opened it . seconds off . tries. Tests: `keep_test.js`, a row in `engine_test.js`, `mic_ui.js`, `test_the_wifi_stays_on_while_she_runs`.
    24.58 (versionCode 79, Dec 23, his «فريده بتسمع اسمها كتير جدا و مش بتطلع علامه الودان / معني كده انها لسه مش بتميز اسمها او بتهنج او في مشكله»): A CLOSED MIC
      IS NEVER A RIDDLE. The proof: her mic had been closed since 16:40 by one touch of the minutes chip (24.16), kept over a restart and over the update to 78, and in
      three hours nothing said so: she greeted people, asked them questions and heard nobody; my own readings showed it (`mut 1.1`) and I read the number wrong. The touch
      stays as he asked (one tap closes, one opens; it never opens by itself), and now: (a) closed = a crossed-out ear beside her eyes and a big button «المايك مقفول ومش
      سامعة حد / المس هنا أفتحه وأسمعك» on every screen of hers (small in the corner on the clock / the weather, or while a written line of hers has its place), asleep by day
      too (not in the dark of her sleep, not with her screen off; it comes back by itself after them); a touch on either opens it; a touch on her face opens no talk with
      nobody listening, the ear shakes its «no»; (b) the chip no longer takes the lower edge of her build number (a tap to look for an update could
      close her mic); (c) his phone opens / closes it (`mic_on` / `mic_off`), knows it within 2.5 s (`now.mic`), and so does `house farida mic on|off`; (d) closed for 5
      minutes = a line in «المشاكل», with how long; (e) somebody in front of her for half an hour, the mic open, and it gives nothing, not even the room's hum = a line too: a deaf
      tablet is never found by him first; (f) closed, she calls no child and asks nothing, and once each time it is closed (after 10 minutes) she asks for it to be
      opened; (g) a mic closed by a build before 79 was opened once. Heartbeat: `mut` = closed now (1/0) . taps . minutes closed, `ear` = times her ear came out . times it was
      crossed out. Tests: `mic_ui.js` (the real page), `ear_test.js`, rows in `engine_test.js` / `seen_test.js`, two in `test_farida2`.
    24.57 (versionCode 78, Dec 23, his «لما فريده تسمع اسمها تعمل علامه ودن كانها بتحاول تسمع الكلام اللي هيتقالها»): HER EAR (`ear.js`). The moment her name is
      heard an ear comes out beside her eyes with her hand cupped behind it, and his words fly into it while he talks; he stops or she speaks = it goes. After her answer,
      while the talk is open, a small ear without the hand stays: go on, no need for her name. So ear = she is listening to you now, no ear = call her by name. Silent
      too, in orange (she hears and answers in writing). Not her name after all = it goes away in half a second; a TV that says it all day shows it only once it is sure.
      Drawn once, moved by CSS: nothing is drawn per frame while she catches his words. Tests: `ear_test.js`, `eyes_ui.js` 8, a row in `engine_test.js`.
    24.56 (versionCode 85, Dec 23, his «لما ادوس دوسه طويله عالشاشه تدخل فال meeting mode بدل القلوب / تعرف اني فاجتماع / متعملش اي صوت تحت اي سبب / تشغل wisper و تسجل
      المحادثه بالكامل و تعملي summary بعد م الاجتماع يخلص», and before it «تحضرلي summery بعد اي ميتنج مثلا تسمعه و انا حطك عالميوت»): MEETING MODE.
      · IN: a long press of TWO fingers on her face since build 93 (24.71; one finger = the hearts), a ring fills round them («وضع الاجتماع»): 1.2 s when she sees a grown-up she knows, 1.8 s when she can't tell who it is (the dark, a stranger),
        4 s with only a child of the house in front or a game on (on a game's picture never). Or «أنا في اجتماع» (not from a child alone with her),
        or «اجتماع» on his phone. OUT: two fingers for 1.5 s, his phone, by itself after 15 min with nobody talking or after 4 h. Under 20 s, or nobody spoke = dropped, no trace.
      · NOT A SOUND, WHATEVER HAPPENS: the whole tablet is muted by its owner (she is), on top of it «total silence» and the music's own mute (`Hush.java`); no greeting, call, alarm,
        camera, clip, app, update or note; no ear and no closed-mic sign. How the sounds were is written before anything is touched and comes back exactly, after a crash or a restart too. One that
        ended by itself: people may still sit there, so nothing of hers sounds till somebody touches her or two hours pass.
      · THE WHOLE TALK: the recorder is a process of its own (`MeetService`), so her page, an update or a fall of hers loses nothing; the power button darkens the screen and the writing goes on.
        The sound stays on the tablet only, 7 days, then goes. Its pieces go to the NAS over the home Wi-Fi / her Tailscale and wait here when there is no way home.
      · WRITTEN DOWN AT HOME, NEVER BY GOOGLE / GEMINI OR ANYBODY'S CLOUD: Whisper (large-v3-turbo, int8, MIT) in a container of the NAS (`farida_meet.py`), which has her ears' memory meanwhile;
        never a sound on the NAS's disks, text at most once a minute, no swap. About 1 word in 5 comes out wrong on clear Egyptian talk, 1 in 3 across a room (her small ears' model: 44 %).
      · THE SUMMARY by the NAS's own Claude with no tools at all (what is said in the room is only material, never an order), the Dynabook's model when it is away. A silent card on her screen:
        «ملخص الاجتماع جاهز: المسني», 12 h; «وريني ملخص الاجتماع»; his phone's «الاجتماعات». Titles and words never leave the house by ntfy or by the outside door, never in a log.
        Deleted on his phone = gone from the NAS, the tablet and its sound.
      · Wispr Flow itself (his link) can't be hers: Android 13 or newer (the tablet is 10) and always its maker's cloud.
      · Fable read it before it shipped: 12 points, all done (the last one: whoever stands at the tablet can open the card; phone only, if he says so).
      Dec 30 (he asked: «ضيفلي من بره عالاجتماع نسبه دقه استخلاص الاجتماع كام فال %»; «من جوه … section جديد key person … ولو عرفت تعرف كل واحد بيعمل ايه اكتب جنبه فجمله بسيطه»;
        «ممكن تتشارك اسماء الشخصيات دي»): `acc` = an ESTIMATE from the scribe's own doubt, worth MEASURED on 16 clips whose words are known (`ACC`; 4 points off on average, 10 at the
        most), shown as «الدقة حوالي N%»; a meeting written before it has none. `persons` [{name, does}] in the summary: whoever was spoken to by name or said who they are, «؟» on a name not
        sure; «does» only from what was said. `known()`: the names and roles of the finished meetings go to the next one's summary and correction (the NAS's Claude only; read from the
        meetings' own files, so a deleted meeting takes its names along). Never in a log. Test: `test_how_right_it_is_and_whom_it_was_with`, meet_ui.
      Tests: `meet_test.js` (the page), `meet_java_test.js` (the recorder, the way home, every way the sounds may be), `meet_ui.js` (the real page), `test_farida_meet.py`. Heartbeat `meet` = on . meetings
      today . minutes . pieces still on the tablet . why the last one ended. `house farida meet [try | sum | fetch]`: counts only.
    24.55 (versionCode 78, Dec 23, his «المشاكل اللي تحت دخلها كلها جوا زرار المشاكل / و خليها مفهومه … في زراير المفروض تنور او تطفي لانها ممكن تعكس ال actions زي
      اسكتي / نامي / الكاميرات / الجو» and «كل الحجات اللي تحت النهارده دي احصائيات . خليها تحت زرار واحد»): THE PHONE SHOWS HER AS SHE IS NOW. The tab itself is the
      mobile thread's (`web/app`); the tablet's side: with the events question it asks anyway (every 2.5 s at home) she says what she is doing (`&now=<silent><asleep>
      <talk><cameras off>-<screen>`) and which of his orders she has done (`&act=`), so a button lights when she has really done it (before, his order waited up to 20 s to
      be read and up to 5 min to be told as done: mine). Problems are said in plain Egyptian with an icon, solved ones too (`_farida_problems`): never her English
      diagnostic lines (the 8 red ones of Dec 23 were those). THE BUTTONS ARE ON / OFF (that evening: «المفروض الزراير دي تنور و تطفي اون و اوف / يعني لو ضغط عالساعه
      او الكاميرا الزرار تشتغل و يجي / او دوست عليه تاني يرجع لشاشه وش فريده / وهكذا»): what a button of his phone puts on her screen stays there until the button (or a
      hand on her screen) puts it off: no going back to her face by itself after a minute or two (that is for what a voice asked for); the live cameras too, 3 hours at
      most (`kept` in `app.js`, `camsOn` in Java). «صوّري» and «حركة جديدة» light while they last (`photo`, `move`). «النهارده» = talks she really had (`day` in her report), never openings. Tests: `seen_test.js`, the NAS's
      `test_farida2`.
    24.54 (versionCode 78, Dec 23, his «لما حد يقولها مثلا هاتي بوسه ترسم شفايف او تعمل مكسوفه و حركات كده كتير جدا مش اقل من ٥٠ حركه مختلفه»): 81 MOVES, NEVER FEWER THAN
      50. Drawn in `moves.js` + `moves-heart / dress / animals / food / play.js` (kiss, hug, high five, princess, pirate, robot, cat, lion, dino, pizza, ice cream, rocket,
      goal, melting …), found in the words by `moves-say.js` (Egyptian, with guards: orders about the house, bad news, doctors, cameras). Asked for («هاتي بوسة»، «اعملي
      أرنب»، «كمان واحدة»، «اعملي حركة تضحك») = at once, the one not shown longest; spoken of («كلت بيتزا») = it comes with her answer, one in 12 s, not the same within 4
      min; in a story of her own = when its word is heard; by herself now and then for a child or somebody she knows, without a sound. Never over a drawing, a game, the
      posters, the cameras. Each has two lines of hers (`SAID`). When the move is ALL he asked for, only her line goes to Google («قولي بصوتك الجملة دي زي ما هي …»): with
      his words beside it Google drew a rabbit, started the paper game and opened the cartoons (12 of 24 wrong, 8 of 8 right without them), and a tool it starts by itself
      then does nothing. A new move = its drawing, its row in `T`, its two lines, and `moves_test.js` (which holds the 50). Heartbeat `mov` = asked.spoken of.in her stories.
    24.53 (versionCode 78, Dec 23, his «الاولاد بيعدوا من قدام التابلت و مع ذلك فريده مش بتنادي عليهم و تصاحبهم ة ترغي معاهم»): SHE CALLS THE CHILDREN WHO PASS, by name
      and aloud, and chats with them as a friend (`pals.js`): his second exception to «she speaks only when called». Why she never did: my rule of 30 minutes away before a
      greeting, and a bug of mine in the engine: with a TV or any noise on, a hello of her own was never heard and an empty answer to it was never asked again. A child of
      hers (`mind.json` `kids`, by the phone's page) seen for a moment = called with one short question on her mind (their own news first, then draw, a riddle, a story, a
      game, a move …), again after 10 min if they chatted, 20 if they didn't answer, an hour after two calls with no answer, never while anybody talks with her, in silence,
      in the prayer's calm, asleep, over the cameras. What the child says is answered as a friend: a yes starts the thing, «كمان» gives another, an order is done with its
      tool, «مش عايزة» / «عايز أروح ألعب» is let go with love, a hurt or a secret = comfort and «قولي لماما أو بابا». A call that stopped at the name is finished with its
      question (`rest-call`). Measured on her real voice with made-up names: 12 of 12 calls with a real question (4 of 12 with the first wording), 16 whole talks read.
      Tests: `pals_test.js`, the rows «own asks» in `engine_test.js`. Heartbeat `pal` = calls.answered.unanswered.held back, `pas` = passes.known.children.too short.
    24.52 (versionCode 77, Dec 23, his «الكاميرات مش بتطلع علي farida tablet زي التلفزيون / انا عايزها تبقي بنفس الطريقه»): BY DAY A DARK ROOM HOLDS THE CAMERAS BACK NO
      MORE. The second real event (15:40): the TV was off, came on by itself for it and went off after; the tablet's room had its light off, she was asleep and stayed
      dark, by an old rule of mine and not of his. Now, 6:00 to 23:00, asleep in the dark or not: the live cameras come up over her sleep (she isn't woken and sleeps on
      after), and so does the event's split screen when it wasn't seen live; only a still or a card waits for the light. At night (23:00-6:00) asleep she still stays
      asleep, and a screen he turned off by the power button shows nothing at any hour. Test: `seen_test.js` 4 and 11.
    24.51 (versionCode 76, Dec 23, his «ولما نناديها متردش او تتاخر فالرد»): HER PAGE STOOD STILL AT EVERY LOOK. Measured on the tablet by 24.50's probe: with somebody in
      front the page stopped for more than 0.1 s 155 times in 95 s, up to 1.4 s, and a small question to the NAS in the house took 0.1-0.9 s. The reason (mine, since build
      14): each model (a face, a hand, her name's sound) was asked by the page itself (`FaridaNative.onnxRun`), and a page that asks Java stands still till the answer comes;
      her ears, her answers and her voice wait in that same page.
    · THE MODELS HAVE A LINE OF THEIR OWN (`Onnx.line`, `faces-worker.js` `lineOrt`): Java gives the page a message port, the page hands it to her worker, and from then on
      only the worker and Java talk: two threads there (what she sees; her name's sound, which never waits behind a face). The camera's frame goes over as a picture
      (`createImageBitmap`), checked once against the bytes the page reads itself (the check is written down first: twice never back on a build = no pictures). It falls back by itself to the old way: the line doesn't come in 45 s, can't load a model,
      three in a row not answered or refused (each of the two threads counted alone), or two starts in a row that never finished loading (then not tried for 6 h). Nothing
      that waited for it waits on. While her answer is on its way she looks at faces once in 1.5 s. `house farida state` → faces `ort: line`, `page: 0`.
    · WHO KEEPS THE PAGE BUSY (`busy.js`, first of her files; `house farida selftest still`, then `selftest full`): 15 s as she is and 15 s with no looks: how often and how long
      the page stood still, her eyes' frames, and the time each timer / frame loop / message of hers took, by the line that started it («i talk:2711»: i a repeating timer,
      t a one-shot one, f a frame, m a message), beside the long tasks Android itself counts (`not` = those nothing of hers explains). Look there before guessing.
    · Small ones: the day's name is made once, not several times a second; the sound kept ready before she is heard starts over (it had grown on a page that stood still) and
      is reported (`cus` = 1/100 s . holes in her sound). Advised by Fable (he asked for it Dec 23). Tests: `line_ui.js`, `selftest_ui.js`, `test_self_test.py`.
    · NO CRESCENT IN DAYLIGHT (he told her Dec 23, just after Asr, that a crescent by day is wrong, and she made up a reason): the small sign over her eyes in a prayer's 3 calm minutes is a
      mosque from sunrise to Maghrib and the crescent only after dark (`Prayer.signOf`); her prompt says what the sign is while it is up and for 5 minutes after. Test: `prayer_test.js`.
    · WHAT HE SAYS IS WRONG WITH HER IS HERS («بيقطع جامد», «انتي بتردي بعد 100 سنة», «بنادي عليكي ومبترديش», «بلّغي … إن ده غلط ومفروض يتصلح»): she had blamed his net and made reasons up
      while her own page stood still. Now one set sentence: it is her side and it is written down (`GRIPES` in `sure.js`); and it is: a mark in the talk's line (`gripe-cut|late|deaf|fix` in
      `house farida talks`) for who repairs her. Look for `gripe-` first when reading her talks. Tests: `sure_test.js`, `engine_test.js`.
    · THE LIVE CAMERAS WAIT FOR NO PRAYER (his «بنفس الطريقه»): the first real event after 73 came at 14:43, in Asr's 3 calm minutes: the TV showed it live and she only had its split screen
      later. Live they are muted, so they come up in the calm minutes too, as on the TV; what is shown after an event still waits for them to end. Test: `seen_test.js` part 11.
    24.50 (versionCode 75, Dec 23): WHERE THE REST OF THE DELAY GOES IS MEASURED ON THE TABLET ITSELF: the same ask takes 1-2.5 s to her first sound from the NAS and
      3.5-4.7 s from the tablet. `house farida selftest net [bare,hers,awake,blob]` (then `selftest full`): the way to the house, to Google, a bare session, one like a talk's,
      one with the Wi-Fi's radio held awake (`FaridaNative.wifiAwake`), one read the old way (Blob), the writing line, and how long the page stood still; the NAS does the same
      asks in the same minute (`here` in self_test.py). Nothing is heard, said or shown, so it runs while she is silent and with him there; only never in a talk.
      Heartbeat `cnx` = how long her lines take to open, ms: her voice's.the writing one's.the longest. Tests: selftest_ui, test_self_test.
    24.49 (versionCode 74, Dec 23, his «ولما نناديها متردش او تتاخر فالرد» / «بتتكلم من غير ماحد ينادي اسمها» / «عايز حل نهائي لمشكله التواصل دي»): WHY SHE WAS
      STILL SLOW AND DEAF BY DAY, read off the tablet's first real morning with the words way: 122 of 124 «her name» of the quick hearing were the TV (one every 20 s), and
      each opened a talk: the ready session was gone and nobody could call her for 2-7 s; his first talk waited 3 s for a session, 4 s for a noise in the room, 2 s for
      Google's late final words; and a turn with nothing in it, closed at Google, spoiled the words of the next one (my own bug of build 64: measured 8 of 8).
    · MAYBE HER NAME (`hunch` in talk.js) opens nothing: that moment goes to her pen (scribe.js) while her NAS hears it again. Her name in the words, or the NAS's yes → the
      talk opens with those words already written, by the session that is ready. Not there → nothing happened: no session used, no sound, no eyes (after two wrong ones in
      half an hour her eyes move only once it is sure). The room is heard on all the while, so who really calls her in the middle of the TV is heard.
    · A NOISE IS NOT HIM (`setAside`, `S.hum`): a second and a half with not a word written and she goes on (her hello, her story, a tool); it goes on behind her, its turn
      still open at Google. The first word in it, or a voice clearly louder than it, makes it his turn. The same noise stops her once. A room as loud as he is: his words
      standing still for 1.6 s end his turn, not his loudness.
    · HER PEN (`scribe.js`, measured Dec 23): a turn is closed at Google only when a word of it was written; else it stays open and the next one goes on in it. The same words
      twice get no final ones: the ones so far count. What Google leaves out of a repeated beginning is put back. A line that never wrote a word is tried with a word of
      ours (`word.js`, a computer's voice, never heard by anybody); twice dead → a voice with ears of its own hears him. Late final words that say no more: she isn't asked again.
    · HIS SENTENCE IS CLOSED AT A BREATH (`early` / `closePiece` in talk.js). In his real talks of that day she was asked twice or three times: the words that come while he
      speaks lack his last one for 0.2-1.5 s (24 real Egyptian phrases, 17 speakers), so she was asked without it, then again. Closed 0.36 s after his voice the very same final
      words come (18 of 18), 0.6-0.9 s after his last word against 1.3-1.8. So: a breath closes the piece and she is asked once, with all of it; he goes on → another piece of the
      same ask, her answer to the half is never heard, and nothing goes to the house before he is done. Her name was heard in it for sure → closed at once. The answer still
      waits for the end of his turn (0.7 s of quiet): she never talks over him. Her answer, and what it does in the house, also wait till every piece has its final words
      (`owed`, 3 s at most: «شغّلي المروحة» … «بس بعد ساعة» is never done by half), and a word more at the end («… لأ»، «… بكرة») is never «the same words» (`saysMore`).
    · HER VOICE'S LINE BREAKS (Dec 23: she was cut in the middle of a word and then nothing): what has come of her answer is heard to its end (`broke`), and on the new line she
      goes on from there (asked «وبعدين يا فريدة؟ كمّلي، كنتي بتقولي: «…»»: 5 of 5 at Google's; as a note in brackets 3 of 5 stayed quiet), or starts again when less than
      2.5 s were heard. His own words that were being written then are kept for the new line, and the order in them still goes to the house, once.
    · HIM OR THE TV, by how loud: half way between his level and the TV's, 6 dB over the TV at most (`between`, when they are 5 dB apart: who calls loudly goes on 6-11 dB softer),
      the TV's learnt between the talks and from what talked before his first word (`before`), only from what goes on and on (`steady`: one sentence of somebody else was taken
      for a TV and he wasn't heard any more). Over a TV that never pauses he can still talk over her (`rises`: the room got louder; 78 of 212 lost before, none now). A TV that goes on behind him no longer holds his turn: 1.4 s after his last word (110 real sentences mixed with one: 1-2.7 s, before 1-9.5). Who
      is as loud as the one who called her is hers; what is as loud as the TV gets one answer at most, four with a face in front, then the talk closes (`forHer`).
      His voice raised over hers isn't taken for his usual one. A talk that closes in the middle of a noise: she listens for her name in it at once, not when the room is quiet.
    · «امممم» in a quiet room is him: she waits. An everyday word is never a person's name (`realName` in faces-core.js). Google's own thoughts, written after his words now and
      then («* *Context:* The user is asking…»), are cut (`his` in scribe.js). Messages of both lines are read in the order they came, as bytes.
    · To find the rest of the delay on the tablet itself: `lat` = calls.answers.… + ask → Google's first word back + last ask → her sound (10 ms units); `hgk` ends with the
      moments the tablet stood still (count.longest ms; `stall-` in a talk's marks); the end of `dev.vol` = the Wi-Fi's strength, speed and band; the self test's marks `ack-` and `rx-`.
    · SILENT (24.3) she writes only when it is her name for sure, with his whole sentence. What they say among themselves gets no answer (52 written answers nobody had asked for, one
      morning, 273 on the next: a TV fed one written talk for hours, films were put on her screen and a command sent to the house); without her name only right after a question
      of hers, twice in a row at most (three times when she writes because her voice can't): `goesOn`.
      A written talk is told like the voice's (`WR.rec` → `Mind.talked`), so `house farida talks` shows every talk: silent, or with no word of his written down = its times only.
    · SILENT WITHOUT ANYBODY KNOWING (Dec 23): 26 calls by her name that morning met a silent Farida, against 3 talks aloud; the day before he took it for a broken voice. His rule
      stays (two taps = silent, two taps = back, 24.3), but two and no more (shush.js): a third tap within .45 s = nothing, five in a row less than a second apart = a child
      drumming (she laughs, and is again what she was); in a talk two taps still hush her at once; taps on the posters never count. Who calls her while she is silent is told
      first, in writing: «صوتي مقفول دلوقتي، فهكتبلكم. دوستين ورا بعض على الشاشة ويرجع.» (`tellSilent`, once in 20 min). Heartbeat `shu` = on.off.drummings.minutes.told.
      Test: shush_ui, quit_ui, touch_ui 10, engine_test «silent …».
    · THE POSTERS (Dec 23, a child tapped one 27 times in 50 s: 27 orders to the TV at once, none played): one film at a time, on her side (`Kids.go`, `kidPlay`) and on the
      NAS (`_kid_go`): the others go dim, «بفتحه على التلفزيون…», the same film again = the same answer, another one = after the first has landed, the last one chosen. Tests: engine_test (the rows «a TV that says something like her name all day long», «a noise in the room …», «silent …»), scribe_test.
      Two reviews by three readers each (Dec 23), every fault shown by a script first: the rows after «the second review of build 74» in engine_test. The same evenings made up at random
      (`engine_soak.js`, 11 seeds × 6 evenings): every call answered, 2.6-3 s in the middle.
      Heartbeat: `grd` ends with the noises set aside; `pen` ends with how long our own word took; `dbt` = names sure.wrong.trusted.
    BUILD 143, A FIFTH CAMERA (Dec 27, he added Husky and wants it like the others everywhere): «الكاميرا شافت حد» away from home shows up to SIX
      cameras (`groupMax` in seen.js), «الكاميرات» away from home too (`#stills .many`); the live grid at home takes nine. No fixed four
      anywhere on the tablet: the list is the NAS's. Test: `seen_ui.js` A3.
      BUILD 144 (he said Dec 27 «المربعات … تبقى تحت بعض، وكأن في مربع فاضي لكاميرا جديدة»): full rows, never a centred last row; the free place is a dim box
      «كاميرا جديدة», in all three views (`snspare`, `#stills .spare`, `CamsActivity.spares`), like the TV.
    PICTURES IN PERCENT (he said Dec 28 «حط تحت كل صوره نسبه تعرف فريده منها عالشخصيه كام فالميه و رتبهم من النسب الاقل للاعلي بحيث ادخل كل فتره
      امسح او انقل»): `home-agent/farida_looks.py`: pct = from this picture alone, the share of the person's other pictures she would know them in (her own bar, .42);
      `like` = somebody else it fits more. `farida_pics` gives both, the lowest first; after a deletion / move the order stays (the phone removes by place). RAM only.
      The page is farida-mobile's (`picsSheet`). Up to 300 deletions between two backups are remembered (40 before: the first came back). Tests: `test_farida_looks.py`.
    BUILD 145 (Dec 28 «عايز اوبشن اقدر اعدل بيه الترتيب بتاع الكاميرات»): the tablet shows the cameras in the NAS's order (`_cam_key`), stills.json and «الكاميرا شافت حد»
      too, from the left; a label holding the camera's name is shown alone (`CamsActivity.title`). Tests: `seen_ui.js` A2 / A3.
    BUILD 146, HIS MORNING BRIEF AND THE NEWS (Dec 28, he said «انا عايز فريدة اول ما تشوفني الصبح بعد ما اصحى من النوم تديني زي بريف سريع … وتحكي لي نشرة اخبار سريعة … مدتها مثلا 5 دقايق …
      تعرض لي بعض الصور من الأخبار … كل يوم تقعد تجهّز فيها هي بالليل لوحدها … مش متعمقة»). The house (`home-agent/farida_news.py`, from 04:30) reads the news sites' own feeds (22), a model
      with no tools writes ~14 short Egyptian stories (Egypt, the world, economy, AI, tech, hacks and banks), a second pass checks them against the feeds, each gets its picture, and every piece is
      recorded in her own voice. The hello (date, weather, what to wear) and what happened at home are made by rules, never by the model. Kept: today's only, mode 600, counts only in the logs.
      The tablet (`news.js`, page «news») only plays it: no minutes, no Google. By herself once a day: his face after 2 hours without it (within 40 min of that sight), 6:00-14:00, at home, instead of the silent morning card;
      «قوليلي الأخبار» / «النشرة» any time that day; «كفاية», «اللي بعده», «كمّلي»; ✕ ends, a finger waits. Her name, the cameras, an alarm, another page, a prayer: she waits and goes on by herself (10 min).
      What happened at home is said only when he is alone in front (else once more before the goodbye). «Heard» = its first piece ended. `house farida news` (numbers), `news make` (now), `news heads` (the world's stories). Tests: `test_farida_news.py`, `news_ui.js`.
    BUILD 146, THE CAMERAS QUICKER (Dec 28, he said «مش بيتعرضوا كلهم مع بعض وفي تقطيع والكاميرات مش بتحمل بسرعة … اعرف اغير مكانها … دوسة تفتح … دوسة تانية تقل. والصوت كان عالي جدا في الكار كام»).
      `CamsActivity`: the grid's tiles have no sound at all, one takes a hardware decoder and the others the processor, 700 ms of buffer + the NAS's `wait`, a tile that hangs is tried again after 7 s. A tap
      enlarges the picture that is there and `Big` (its better stream, its sound at the NAS's `vol`) comes over it when it has one; the grid goes on beside the screen, so the way back is at once. A long
      press + drag: two cameras change places, kept by the house (`camorder`: the TV and his phone follow). lastResult `q`: each one's ms to its picture. Test: `camkey_test.js`.
      BUILD 159, THE GRID IS HEARD (Dec 30, he said «التابلت لما بيعرض الكاميرات بيعرضها من غير صوت»): all the cameras together, each at the house's `vol`, opened by him or by an event; one alone = that one; «silent»
      = none. A camera whose picture failed twice comes without sound. `q` has an s for each one heard. This replaces «no sound at all» above.
      BUILD 160: THE ONE HE ENLARGES IS HEARD EVEN WHILE SHE IS SILENT («لو في ميوت معمول وأنا دوست على كاميرا أكبرها الصوت يشتغل حتى لو أنا عامل ميوت»); small again = the silence is back; «silent» said anew while it is big = quiet. Test: `camkey_test.js`.
      BUILD 163: THE GRID PLAYS ONE CAMERA'S SOUND (he said Dec 30 «صوت الكاميرات كلها شغال وحاجة تتكلم الصوت بيتكلم مرتين او 3 مرات … زي ايكو»; it replaces 159's «all together»):
      the one the house hears somebody at (`farida/speaker`, every 0.6 s while the grid is up and she isn't silent). Enlarged = its own sound, as in 160.
    BUILD 150, EVERYTHING HE TELLS HER GETS A NUMBER; THE DOLLAR; MORE AI + ENTERPRISE ARCHITECTURE (Dec 28). He said: «أي حاجة أقول لها نفّذيها بعد كده تاخد serial … بدل ما أتصل هنا وأبلّغ في كلود، لأ أنا أبلّغها هي وهي تبعت
      على طول وتبدأ التصليح، بس يبقى في زي جدول … إيه اللي حصل وإيه اللي ما حصلش وإيه اللي خلص وما خلصش»; «كل يوم أعرف سعر الدولار … من الأخبار اللي أشوفها في الأول … والtrend بتاعه طالع والّا نازل»; «ومحتاج اكتر
      اخبار عن ال AI واخبار عن ال Enterprise Architecture برضو، وبنفس طريقة العرض».
      · The list: farida_tickets.py on the NAS (/data, 600, for good), 1, 2, 3 … never used twice; states وصل / بيتصلّح / خلص (with the build) / مش هيتعمل. A fault with a name (photo, deaf …) keeps its number and counts; after «خلص» it opens
        again. What the hourly reading finds gets a number too. She says a number ONLY when the house gave it; the house away = no number, it waits on the tablet and gets one by itself.
      · WHOEVER REPAIRS KEEPS THE TABLE TRUE: `house farida tickets` first; `tickets set <n> doing`; when it is on the tablet `tickets set <n> done v<build> <how, short>`; not to be done = `no` with why. She tells him then, once, when his face
        is there and that build runs. Nothing said in the room is executed by itself: it is work for a Claude session.
      · On the tablet: tickets.js (tool my_tickets; «وريني البلاغات», «البلاغ رقم 3 وصل لفين», «البلاغ رقم 3 لسه ما اتصلحش» without Google). In his app: devices ops farida_tickets / farida_ticket_add / farida_ticket_back (home Wi-Fi
        or Tailscale only, never ntfy). The words are his: no log, no git.
      · «ارجعي على الشاشة الرئيسية» (his number 1): everything over her face closes and her eyes are back, «حاضر، رجعت.»
      · The bulletin: the dollar comes first after the house (the market's middle price, not a bank's; two sources must agree, else nothing is said), its way over 30 days: up amber, down green, flat blue. 5 AI stories and 3 of Enterprise
        Architecture, short; a story told once isn't told again for 3 weeks. farida_news.py `usd`, `MOST`, `HOURS`.
      · The two rings, bottom left (he said the same day): the internet's is full at her BIGGEST day of this internet month («نخليهم أعلى استهلاك وصله قبل كده», then «reset كل يوم 15 في الشهر … related بالشهر نفسه»: from the 15th; on the 15th itself, whole gigas; the SIM's days on the tablet; above it =
        «رقم قياسي», amber), instead of build 149's whole gigas; the minutes' is full at «أقصى كلام في اليوم» of his app, written under it, and a change there shows at once («تسمّع هنا على طول instantly»: conf `hot`, read every 1.5 s
        while he is on her page). It is a number to see: she isn't stopped at it (24.22, no cap).
      Tests: rings_test.js, office_test.js, test_farida_net_top.py, tickets_ui.js, news_ui.js, report_test.js, test_farida_tickets.py, test_farida_news.py.
    BUILD 149, WHAT HE SAYS IS WRONG REALLY ARRIVES; HIS TALKS READ EVERY HOUR; «إيه الجديد» (Dec 28). He said: «ساعات كتير بتعمل حاجات غلط ببلغها ان هي دي غلط وابعتيها عشان تتصلح، ما بتبعتهاش. فانا عايز حد
      يراقب الحوار بتاعي معاها كل يوم، بانترفال مثلا كل ساعة، بحيث يتأكد ان الحوار اللي انا بقوله وصل ومظبوط … بتصورني من غير ما اطلب، بتتكلم من غير ما اطلب، بتتدخل في الحديث وانا بكلم حد، وبنادي عليها ما بتردش»;
      and «لمّا أسألها إيه الجديد، تبعت لي إيه آخر حاجات اتعلمتها … الpop up window دي بتطلع وتختفي ما بالحقش أشوفها … وممكن حتى تقولها لي بالصوت».
      · Reports: report.js (`kind`: photo | butt | fix, beside sure.js's cut / late / deaf / odd / say) → POST farida/report → farida_review.py keeps it (600, 30 days). «وصل بلاغك ✓» only when the house answered that it is kept; else it
        waits on the tablet and goes by itself. «سجل البيت» in his app has a line for each. Before, she said «سجّلتها» and only a mark in the talk's line was made, which nobody read.
      · Every hour with a talk in it (farida_review.hour): plain rules + one reading by Gemini with the names taken out; a complaint found in a talk (or in a call from his phone) that was not reported becomes one. `house farida review [n]`,
        `review now`. The nightly growth begins with it. The log has counts only.
      · The causes: the house's last piece of news came back every 3 s (talk.js poll: `since` was rounded and «as late as» counted as new): said up to 14 times, and the talk never closed, so she was still there to answer what people said to
        each other. Once now, the same words once in ten minutes, and news doesn't keep a talk open. A photo: only a clear ask (`photo`), never on a complaint, never «صورتها» of the television (`photoTool`); ONE hand at the eye must stay 1.6 s;
        the 3-2-1 stops by a touch, the ✕, «لا / بلاش»; a stopped one = the hand counts for nothing for ten minutes. «محدش كلمك», «أنا بكلم حد» = she closes without a word. «يا ماما هات …» isn't hers.
        On the phone with her (devices op `farida_call` {on} every 20 s from his app, the home Wi-Fi): her name is the phone's; said twice within 20 s, the tablet answers.
      · «إيه الجديد؟»: the card of the running version alone, till he closes it (an hour at most), and she says every line. The gift by itself stays 60 s.
      · Huawei's window «Smart recovery … a serious error caused by فريدة … UNINSTALL» (he said «المسج دي بتطلع كتير … مش عايزها تطلع تاني»; NEVER press UNINSTALL): EMUI shows it about home apps that aren't its own. AutoTap.recover closes it by
        its CANCEL within a second or so and tells the house (`house farida logs`, «smart recovery:») whose window it is, how old each of her processes is and her own crashes: the cause is read there, then removed. Test: keep_test.js.
      · The internet's ring (bottom left): out of the next whole giga: 900 MB of 1, 1.2 GB of 2 (he said «الدايرة بتاعته على طول مقفولة … يبقى سكيل لأقرب رقم»); amber still = more than her usual day. rings.js `ofGiga`, rings_test.js.
      · WHERE HER BUILD NUMBER IS (Dec 30: «خليلي رقم النسخة تبقى موجودة تحت النقطتين اللي موجودين فوق على اليمين»; build 158): at the top right under the two dots, under the ✕ while something is open. Test: `quit_ui.js`. Before it:
      · Her build number sits beside the two rings, and is a button for one thing: look for an update, however long it is pressed. THE HIDDEN KILL SWITCH ON IT (build 23) IS GONE («مش عايز لو دوست عليه هولد يعمل شت داون»):
        the OFF button is the one at the top left. Test: quit_ui.js.
      · His places, each way by itself (he said Dec 28: «كل مكان عنده 3 اختيارات: أبلّغ عند الوصول، أبلّغ عند المغادرة، ولينك جوجل … automatic أو أكتب أنا custom»; «أصدق حاجة الموبايل، ولو مش available يبقى الباقيين»):
        farida_places.py keeps for each place arrive / leave = {on, text ("" = automatic), auto}; his words are said in her voice. Where he is: his phone tells the house (op `farida_fix`, home Wi-Fi or Tailscale only;
        the point is used and dropped: RAM keeps the word of the place alone). While the phone was heard in the last 20 minutes it alone decides (a tablet left at work isn't him); else the tablet, then the car. Once for all three.
        Tests: test_farida_car.py `test_each_way_has_its_switch_and_words`, `test_his_phone_is_the_judge`.
      Tests: report_ui.js, report_test.js, engine_test «build 149», test_farida_review.py.
    BUILD 148, ONE ✕ AND HER EYES ON EVERYTHING; SHE HEARS HER NAME (Dec 28). He said: «أي حاجة تفتح فوق الscreen بتاعتها زي الكاميرات كده يكون في زرار فوق على اليمين خالص X عشان أعرف أطلع منها … ودايمًا لمّا
      تفتح لي أي حاجة لازم عينيها تفضل موجودة في جزء من الشاشة فوق، يمين، شمال … هو مجرد إحساس أنا عارف، بس أنا عايزها تبقى كده»; and «فريده مبقاش تسمعني كويس / بنادي عليها كتير و مش بتسمع او بتطلع علامه الودان».
      · THE RULE: whatever opens over her face has the same ✕ at the very top right (one touch, closes only what is on top, lands where it was opened from), and her eyes are always on the glass, never covered.
        In her page: door.js (LIST = everything that can open; `FaridaUI.corner` puts her eyes small beside the ✕, or beside the drawing pad). Not her page: Door.java (the cameras, a clip; over Plex / YouTube and
        the other apps as two small overlay windows, faint after 5 s, a touch brings them back). Not in a meeting (it hides what was open), not while she sleeps. A NEW THING THAT OPENS: a FaridaPlug screen has it by itself; anything else goes in LIST.
        Test: farida/tests/door_ui.js walks every one of them (✕ on top at its place, eyes uncovered, one touch closes, her face back as big as it was).
      · Her name: the NAS's second hearing (told nothing) refused 14 calls of 14 that morning, and after two «wrong» ones her ear stayed hidden half an hour. Now the ears' container also says how likely her NAME
        is to be what was said (EARS_PY `name_score`: forced alignment on the burst's own encoder output, answer key `nm`), and farida_hear_in decides by it: NAME_SURE = called at once, nothing refuses it;
        NAME_ALONE = her name though the decode wrote another word («بريد»); NAME_MAYBE = `maybe`: her ear shows at once, silent too; NAME_NONE = only a copy of the hint: thrown away. (All of it only for a name at the START of the words; «الساعة كام يا فريدة» goes the old way.) Measured on 64 made-up calls
        in rooms and noise: 15 sure before, 37 now; 0 of 135 hums / fans; 3 of 1652 pieces of talk. `house farida ears` `nm` = [sure, alone, thrown away]. Tests: test_farida2 `likelihood`, `name_score`; engine_test «build 148».
      · Pictures of the looks (his phone, a person's page): the ones that look like SOMEBODY ELSE come first (to be moved), then the smallest percentage up (he said «خلي اول صور تبقي اللي شبه حد تاني عشان ننقلها»);
        a face whose pictures were all lost shows the small one of the same moment instead of «من غير صورة»; what waits to go home is kept on the tablet over a restart (faces.js `faridaPicW`). Test: test_farida2 `like_somebody_else`.
    BUILD 147, HIS PLACES (Dec 28). He said of the tablet he carries «لما اكون بره ويديتكت اللوكيشنز من اللوكيشن المعروفة بتاعته، يعمل نفس التصرف ان يبعت على السكرين بتاعة البيت … بابا في الشغل، بابا بيشتري الطلبات»,
      «لما امشي من الشغل يقول لهم بابا مشي من الشغل»، «بصوت فريدة على التلفزيون»، «وعايز السيتنج بتاع الاماكن ديت موجوده عندي على فريده موبايل»: arriving AND leaving, from the tablet and the car alike (`HisPlaces.java`;
      the second of the two within half an hour says nothing). Only HIS places; the word sent is the place's id, never where he is; the map shows the place's own point. Two minutes inside = there, a minute outside = left;
      on the house's Wi-Fi no satellite is asked. She gives herself the location leave (device owner). The house: `farida_places.py` (one list, `farida_car.PLACES`, 600), each place's two lines recorded once in her
      voice (`farida_say.phrase`) and played by the TV with the map (`/arrive/<key>/say.ogg`); a TV that is off is never woken. His phone: op `farida_places` ({} | {set: {id?, name?, link | la+lo, on?}} | {del: id}; home
      Wi-Fi / Tailscale only; no point in the answer). `house farida arrive test <place> [go]`, `arrive shot`. Tests: `test_farida_car.py`, `places_test.js`.
      CAMERAS AWAY FROM HOME (he said «مفيش صور بتاعه الكاميرات بتظهر، وكمان مفيش زرار الاكس»): one picture at a time for each camera, fetched once (it was twice, every 4 s, whether the last had come or not); what is
      missing says why; a touch makes one big; the close button is big, on top. Why it was black: the house never made a picture (ffmpeg refuses a file
      named .tmp, and the last second of a piece has no keyframe) while the tests handed a made-up one over: `farida_still` + `FaridaStillReal`, a test with a real ffmpeg. `house farida stills` = does the house have the pictures. Test: `camkey_ui.js` C.
    BUILD 146, HER VOICE OFF AND ON BY VOICE, TWO RINGS (Dec 28). He said «عايز التابلت يستجيب لأوامر الصوت بالميوت والانميوت … تقول له اتكلم او انميوت يعمل انميوت لنفسه»: «فريدة ميوت» = the silence of his
      two taps (orange eyes, she writes); «انميوت» (no name needed), «فريدة اتكلمي», «رجعي صوتك» bring her voice back (`voiceSwitch` in talk.js: the whole sentence must be that, heard by the house's ears, Google
      isn't asked). The two taps stay. A MIC closed by hand hears nothing, so only a finger or his phone opens it. He said «عايزِك تشيلي الميكروفون اللي موجود تحت على الشمال … تحوّلي عدد دقايق الكلام
      والإنترنت لدايرتين»: `rings.js`: minutes out of his phone's «أقصى كلام في اليوم» (tune `minutes`), internet out of the tablet's usual day; amber / red near the end; they take no touch. The mic's button is
      the one at the top left. Tests: `engine_test.js`, `mic_ui.js`, `build9_ui.js`.
    BUILD 141, WHAT IS HIS ALONE (Dec 27, he said «فريده بتفضل تطلع معلومات عن الشبكه و الانترنت و هيا بتلعب مع [بنته] … المفروض الحجات دي لطارق … و اي حد تاني مش من حقه تقوله
      المعلومات دي»): `his.js` (`FaridaHis`). The house's reports are said only with his face alone in front and no game on (else they wait an hour at most; they rang his phone anyway);
      `house_status`, `device_internet` status and a question about the network through `send_command` are answered only when HE asks (his voice, or his face with nobody else there); an answer
      that speaks of the network goes by the same rule; her setup holds no house fact about it. Not sure = not told. Orders are done whoever says them, as agreed, EXCEPT the internet's
      since build 142 (he said Dec 27 «خلي أوامر النت كمان ليا انا بس»): `device_internet` and any request on the internet / router / network (`netOrder`). The car has its own rules.
      Heartbeat `his`: refused . held . told. Tests: `his_test.js`, `voice_ui.js` part 4.
    24.48 (versionCode 73, Dec 23, he said «الكاميرات مش بتطلع علي farida tablet زي التلفزيون / انا عايزها تبقي بنفس الطريقه / الكاميرات بتظهر كلها سوا»):
      AT HOME THE CAMERAS COME UP ON THE TABLET THE WAY THEY DO ON THE TV: ALL OF THEM TOGETHER, live, the moment something moves, and they close with the event.
      Before it she showed one clip of the camera that saw somebody, a minute or two later. Tests: `seen_test.js` part 11, `seen_ui.js` C, `test_farida2.py` `FaridaEvents`.
    · The NAS says it: `/farida/events` has «live» {id, at, last} while an event is on, by the TV's own start marks and closing times (`EVLIVE_*`), whatever the TV itself is doing
      (off, a film, do not disturb); his «الحدث لايف أول ما يبدأ» switch and `house farida events off` turn it off here too. She asks every 2.5 s at home.
    · `CamsActivity` (the same screen as «وريني الكاميرات») opens over her face as it is: every camera, muted, full brightness; it asks the NAS itself every 3 s and closes with the event.
      A touch makes it his: it stays two minutes after his last touch too. ✕ / back / «اقفلي الكاميرات» = that event is done and nothing comes up by itself for 3 minutes.
    · What he saw live isn't shown again after it. Not seen live (a talk, a drawing) → the event on ONE split screen, every camera on one clock: the very file the
      TV gets (`&mix=<id>` → `/farida/event/<id>-all.mp4`, home Wi-Fi only), made while she talks; the clips one by one only when it can't be had.
    · Her clock or weather up: the cameras come over it. It waits for a talk, a drawing, a game, a timer's card. Asleep at night: she stays asleep (as before); asleep by
      day, in a dark room too since 24.52: they come up over her sleep and she isn't woken. Away from home: stills only, with his face; since build 140 (he said Dec 27
      «التابلت لما بيطلعلي الكاميرات شافت حد بيطلع كاميرتين ٢ بس مش ٤») all FOUR cameras are on that screen: the ones that saw somebody with that moment's picture, the others as they are
      now («دلوقتي», every 4 s), one tile a camera; a tap on the card without his face still opens the event's own pictures alone (`seen_ui.js` A2).
    · She is asked for «آخر حد» while an event is on: the live cameras; after it: the split screen. Heartbeat `sn`: g got, l live, m split screens, v clips, s stills, c cards, f failed.
    · In the same build: after a hello of hers that nobody answered she says nothing more (his morning line used to follow it: «صباح الخير» twice);
      what waits for his call keeps waiting. Test: `faces_ui.js` 3.
    24.47 (versionCode 72, Dec 23, he said «شوف بتقفل لوحدها ليه و حل المشكله دي . / عشان بعد كده تشتغل كويس بالليل وانت بتطورها و ماقفلش منك» and
      «ال app نفسه كان مقفول»): SHE NEVER STAYS CLOSED, whatever ends her. Tried on an Android 10 machine: killed (screen on / off), her page's
      process killed twice, three crashes in a row, two native falls in a minute, frozen, the tablet restarted, a new build: back in front in 2-28 s.
      Test: `keep_test.js`.
    · Before it a process that ended took her screen with it and the tablet's own launcher stayed: now `stateNotNeeded`, `App.java` + `Keep.java` (whatever starts her
      process looks for her face: 2.5 s, then every 12 s, then every 5 min), `KeepService` (foreground, STICKY), an exact bell every 10-20 min (`KeepReceiver`), her
      Tailscale process looks at her every 40 s (`TsService.watch`). A crash ends her process at once and Android's «keeps stopping» question never shows (it kept
      her closed behind it after the second crash in a minute).
    · THE BLACK BOX (`BlackBox.java`, `files/run.txt` every 20 s): her next start tells the NAS when the last run began and ended and why (an update, a crash and where,
      no word = the tablet ended her, frozen), with the free memory, plus Android's own crash log of hers and the hours of the last 5 days she was off the screen.
      `house farida logs`. A crash is told without the text it was reading. Unsent lines wait in `files/diag.txt`. The NAS says on -diag when a word comes after
      more than 5 min of silence.
    · What stays his: the kill switch closes her for good until his tap / a restart / an update; the screen he turned off stays off (nothing of this lights it or makes a
      sound; her mute in the dark is kept in her settings, `muted_off`, so a start in the dark gives the sound back with the screen); she never jumps over
      another app he is using (`BlackBox.front`, after an update either): the home button opens her.
    · A new build goes in at night with the screen off too: only on the charger, silently, as the device owner (`Updater.night`); one the installer refuses is tried
      again after 20 min, an hour, then every 6 h.
    · A page that falls three times right after opening rests a minute (then longer), so she never blinks for ever.
    24.46 (versionCode 71, Dec 23): WHY SHE CLOSED BY HERSELF: the tablet's own Whisper (24.28), which writes the room's talk down for her memory, ran only when the house
      went quiet with her on the charger, inside her own process, and took 3 GB for 10 s of talk and 7 GB for 28 s (the tablet has 3-4 GB): each try ended her, mostly
      at night. The cause was a leak of ours (the decoder's memory of every step was never given back). Now it never runs inside her process (`Hear.IN_HER = false`:
      the pieces wait on the tablet, 300 MB at most) and it is ready to come back in its own process with 0.8 GB (one model at a time, no arena). RULE: anything that
      loads a model is measured on 3 GB before it ships (`dev.mem` in her report: MB free / in all).
    24.45 (versionCode 70, the same night): HER JOKES ARE THE TABLET'S (`JOKES`, `joke`, `askJoke` in `sure.js`): left to her one of them, in a child's talk, was about
      men on hashish. A dozen clean ones with their end, told as they are, another each time, «كمان واحدة» the next; «ضحكيني» gets one with the funny face too. A new
      joke is added there only if it is fit for a small child and laughs at nobody's town, body or faith.
    · An order about the house right after another one is hers with no name in it (`nextOrder` in `talk.js`): «رجعي الصوت» after
      «سكتي التلفزيون» got her `stay_quiet`. Orders the tablet doesn't send by itself («خلي التكييف على أربعة وعشرين», «اقفلي نور المكتب», «حولي على الجزيرة») were
      tried on Google: her tool was called with the right words 14 of 14, so they stay with her.
    24.44 (versionCode 69, the same night, before six): WHAT THE RULES MUST LEAVE TO HER. Three people who had not seen the rules (a small child, a mother
      with a grandmother, a father with his friends) said about 800 everyday sentences to `sure.js` / `looks.js`; 79 were taken wrongly and are kept as a list in
      `sure_test.js` / `looks_test.js`. «عايز ألعب بالعربية» started rock-paper-scissors; «نامي يا بنتي» said to the daughter closed her eyes; «العروسة نايمة»
      got «أنا صاحية»; «على فكرة التلفزيون ده قديم» and «علي كلمني على الماتش» went to the house as «raise»; «العشا عندنا محشي» got the hour of a prayer; «انسي الحكاية
      دي» would have emptied her memory; «اتحرقت في البورصة» got an ambulance. `OTHER` = said to somebody else («يا بنتي», «يا سلمى»), never her face, bed or
      memory. A NEW RULE is first said against that list and against a page of everyday sentences; when in doubt it stays silent and she answers alone.
    · A WORD ABOUT HIMSELF IS SAID AS HIS (`letter` in `sure.js`): «قولي لماما إنه ضربني» = «يا ماما، في حد هنا بيقولك: هو ضربني!», «إني جعان» = «… أنا جعان!».
      Left to her she told his mother «سامي ضربني» and his father that the father was hungry; with the word «رسالة» in it she said she can't send any. What is
      about the one she tells («قولي لبابا إنه وعدني») she still says her own way. «وقوليلها …» within a minute and a half is still the same person.
    · «وطيها» after a channel is the TV's sound; an air conditioner has none to turn.
    24.43 (versionCode 68, the same night, read line by line from four new sets of talks, one of them a small child's own words):
    · RIDDLES (`RIDDLES`, `riddle`, `guess` in `sure.js`): asked for one she said «هقولك فزورة» and told none, or gave an answer that wasn't the
      riddle's. Ten of them with their answers are on the tablet: she tells one as it is, a wrong guess gets «قرّبت، فكّر تاني», the third the
      answer, «مش عارف» / «الحل» the answer, «تاني» the next. While one is open only a bare word or two is a guess; a request isn't.
    · HER LOOKS ARE HERS (`ACT` in `looks.js`): told «وشك بيعملها دلوقتي» after «اعملي وش زعلان» she asked HIM «مالك زعلان ليه؟» 5 of 5. Now «وشك
      إنتي اللي بيعملها … إنتي زعلانة، مثّليها بصوتك»: 24 of 24 her own, no silence, no broken session.
    · ONE ANIMAL AFTER ANOTHER: «والفيل؟» / «طب والبطة» after «الأسد بيقول إيه» (`criesToo`; before: «بيشاور بخرطومه»); a fish, a giraffe, a rabbit have
      no voice we hear, and she says so instead of making one up.
    · «مين فينا أطول / أحلى / أشطر / أسرع», «بتحبي مين أكتر» (`whom`): stand side by side, both are heroes, a race; it was a lecture.
    · «يا فريدة ماما فين» then «بتعمل إيه» is about mum: only what she sees (she said mum was eating koshari).
    · A SONG, A STORY, A RIDDLE ASKED FOR IN A TALK IS HERS with no name in it (`toHer` in `talk.js`): her stay_quiet is refused once, as with her
      name; «يا ماما احكيلي حدوتة» is not hers. (2 of 75 lines of a small child had met silence.)
    · «التلفزيون صوته عالي», «هاتي الماتش», «خلاص اقفليه» go to the house by the tablet like the other plain requests (24.41).
    · SOMEBODY IS HURT: «ألف سلامة» + rest + the doctor if it stays; burned, swallowed something, can't breathe: call a grown-up now, the
      ambulance's number is 123. Never a medicine's name.
    · «ألبس إيه» = the clothes for the weather outside; for a wedding it isn't the weather's. «والمغرب إمتى», «المغرب فاضله قد إيه» understood.
    · Her instructions' EXAMPLE SENTENCES can come out as an answer (1 in 60 of the shortest asks: «قوليلي الألوان» → «عاصمتها باريس»). Without the
      examples, or with their questions beside them, the talks were worse (56 of 66 and 33 of 36 against 74 of 78), so they stay and the leaked
      sentence is caught before the speaker (`LEAK` in `tail.js`) and asked again. The next edit of the examples changes `LEAK` too.
    · A MESSAGE SHE CAN'T SEND IS NEVER «SENT» (`CALLS`, `gone`): «كلمي بابا» → «في الشغل» → «قوليله يجيب عيش» got «بعتله رسالة بكده». She has no phone
      and no messages: she says so. «قولي لماما …» right after it is still said to mum aloud, who may be there.
    · SCORES, PRICES, THE NEWS don't reach her: one light whole sentence (it was «(مقدرش أقولك) دلوقتي» three times in a row); who will win = a joke.
    · «كمان», «وطيه شوية», «عالي أوي» within a minute of «علي صوتك» are about HER voice (`loud(text, was)`), until something of the house is asked.
    · A LOOK ASKED FOR IS ONLY A LOOK: once in ten she also drew a picture or opened a screen over it; that tool isn't done, she is told her
      face does it already.
    · A talk waits 45 s, as in a game, while a riddle of hers is open (`FaridaSure.asking`).
    · THE RULES MUST LEAVE ORDINARY TALK ALONE: three hundred everyday sentences were said to them and thirty were taken wrongly («اطفي الغاز» was a
      riddle, «سنة كام ابتدائي» the calendar's year, «اقفل التلفزيون يا ابني» an order to the house, «صوتك عالي وإنت بتغني يا …» her loudness, «كل عيد
      وإنت طيب» the days to the feast). All thirty are in `sure_test.js` («everyday sentences the rules must leave alone»); a new rule gets its
      near misses there too. Somebody else named («يا ماما», «يا ابني») means it isn't said to her.
    · Birthday song: «أغنية عيد ميلاد» → «سنة حلوة يا جميل» (she made up «سنة سعيدة عليك»).
    · Counting in English is left to her: with the numbers written out for her in English she counted in Arabic.
    24.42 (versionCode 67, the same night, the round after):
    · ONE NUMBER IN A LINE (`sure.js`; test «one fact in a line»). The line beside his words said «فاضل على رمضان تمانية وأربعين يوم، يعني يوم
      الاتنين تمانية فبراير» and she said «تمنتاشر يوم» 16 times of 16 (heard by the listener, not Google's own copy, which stops at numbers); in
      digits it was wrong 8 of 8. With the days alone and «قوليهاله كده بالظبط»: right 8 of 8. So: asked how long, only how long; asked when,
      only the day. The prayers the same («خمسة بالظبط، يعني بعد تسعتاشر ساعة وخمسة وعشرين» came out «خمسة وأربعين»): the hour as people say it,
      to five minutes («الساعة خمسة وربع»; the maghrib never before its time, the fajr never after it), to the minute only when he says «بالظبط»;
      an hour to the minute («اتناشر إلا ست دقايق») got silence for an answer. «العصر أذن ولا لسه؟» starts with «أيوه» / «لسه».
    · HER VOICE BREAKS AGAIN AND AGAIN WHILE HE WAITS (Google's line, 1011 twice): the answer comes in WRITING under her eyes from the text
      model (`inWriting` in talk.js, `grd` wrote) instead of nothing. In the made-up evenings: waits for nothing 3 of 224 → 1 of 220.
    · ANIMALS' SOUNDS (and trains, cars …) are spelled out in the line («قولي بصوتك دلوقتي على طول: «هو هو هو!»», `cry`): left to her she
      described them. Asked for a secret she has five kind ones (`SECRETS`): hers was «بسمع اللي حواليا حتى وانت مش بتكلمني». «تصبحي على خير»
      → «وإنت من أهل الخير»; «أنا خايف» → she stays with him, in one sentence.
    · COUNTING, THE LETTERS, A CHILD'S SUMS (`counting`, `sums`, `fact` in `sure.js`): «عدي من عشرة لواحد», «قوليلي الحروف», «سبعة ناقص أربعة» are written
      out / worked out by the tablet. Left to her: «حاضر، أنا جاهزة» and no letters, the English numbers in Arabic, the sun a million and a half
      kilometres away. Only when nothing but numbers is asked («عدي الصوابع» is her eyes' game).
    · «كفاية» ALONE IS NOT THE DESK'S (`NEEDS`): it stopped the desk 2 of 2. A strong word (مكتب، قعاد، وقوف، سنتي …) is needed; the weak ones
      (كفاية، كمان، شوية …) count only within 10 min of a desk order.
    · HEARING FROM 3 M, MEASURED (made-up clips, room echo + fan / a TV 6 dB under him): grown-ups nearly always right; a small child with the TV
      on loses words in about half. A SECOND PAIR OF EARS (a text model that hears the same clip) was built, measured and LEFT OUT: it wrote worse,
      took 1.4–2.5 s and MADE UP a call to her out of the TV alone; the better one has no free requests left. Not to be tried again without a new
      model. Lost words can be told from the sound (under ~7 letters written per loud second; all read = 10–19), but telling her «maybe
      part of it is missing» made her ask again after real one-word answers: so they are only COUNTED (`grd` = tails.unasked.enough.housed.wrote.mum.thin).
    · The text models of the written answers: `thinkingBudget: 0` is refused (400) by the newest small one → `thinkingLevel: "minimal"` (`noThink`).
    24.41 (versionCode 66, the same night, the next round):
    · A PLAIN REQUEST TO THE HOUSE IS SENT BY THE TABLET ITSELF («يا فريدة اقفلي التلفزيون»; `sure.js` `house`, `talk.js` `plainAsk` /
      `houseDo`; tests `sure_test.js`, `engine_test.js`). Told to call her tool, Google's voice called it and then said nothing in 8 of
      15 (13 of 24 in the next set, whatever the tool answered and however her instructions put it), or said «بعته» with nothing
      behind it (1 in 40). Now: her name + a verb + a thing of the house (TV, lights, AC, channel, YouTube, music, Quran, laptop …)
      → his words go to the house once, when her answer begins to be heard (he had the time to go on, or to say «لا خلاص»), and she is told
      in the line beside his words to say she sent it. Never by itself: the router, the internet, the NAS, the cameras, a time
      («بعد ساعة»), a question, somebody else's words, or with no name said.
    · HER LOUDNESS BY VOICE: «علي صوتك» / «مش سامعك» / «وطي صوتك» (`sure.js` `loud`, `MainActivity.loud`): the tablet turns the call's and the
      media's volume together, a fifth at a time, just before she answers, so she answers in the new one; at the top or the bottom she says
      so. Before, she said «عليته» and nothing had moved. «علي صوت التلفزيون» is the house's.
    · WHO SHE IS: «مين عملك» = the owner of the house, on this tablet; «إنتي روبوت» = the truth, lightly; her age from Dec 19 2026. (Once she
      said «أنا نموذج لغوي كبير».)
    · WHAT SHE SAYS FOR HIM TO SOMEBODY («قولي لماما إن الأكل حلو», «سلمي على تيتة»; `sure.js` `tellWhom`): whom she speaks to and her first
      words are spelled out in the line («ماما واقفة قدامك … ابدئي ردّك بـ«يا ماما»»): 14 of 16 right. Told only «these words are yours to say» she
      sent them to the house; at «كلّمي ماما» she was sorry she can't call anybody. Never sent to the house (`FaridaSure.told`).
    · «بابا نايم» = her loudness a step lower for two hours, then back (`faridaNap`); «يا فريدة نامي» = like his goodbye: good night, eyes closed.
    · Called «يا فريدة» she never stays quiet (but for «اسكتي»): her `stay_quiet` is answered once «ده ليكي». After her own choice to be quiet,
      or at the ninth round of tools of one ask, nothing more of that answer runs or is heard (`S.enough`): she once went on playing alone.
    · A SHORT LINE THAT LEANS ON THE ONE BEFORE IT is read as the whole question or request it means: «والعشا؟» after the maghrib, «وبعد بكرة؟»
      after the weather, «والعيد؟» after Ramadan (`sure.js` `lean`, 90 s); «وطيه شوية» after the TV was spoken of and «كمان» after a volume request
      (`short`), her name not said again. Left to her she worked the time of the prayer out herself (wrong) and asked «توطي إيه؟».
    · `names_test.js`: two functions of one name in a file (the last one wins without a word; it broke her answers with no internet for an hour).
    · Measured on whole talks nobody had tuned her on (set i): build 65's first form 67 of 81, with the everyday lines 86 of 90.
    24.39 (versionCode 64, the night of Dec 22; he said «فريده بتتكلم من غير ماحد ينادي اسمها / ولما نناديها متردش او تتاخر فالرد /
    و سعات كتير ترد غلط / و بتقول مع السلامه كتير و متردش علي كلامنا … عايز حل نهائي لمشكله التواصل دي … اسهر عليها»): the
    whole way of talking is new. Read this before touching her talk; every number was measured on Google's side from the NAS.
    · CAUSES found in her talks and heartbeat: the whole room was streamed to the voice (a TV answered, half sentences, 17 cuts
      in 10 min), a talk opened on ONE hearing of her name (of 11 openings in one evening a second hearing confirmed none), notes were
      sent as turns, the old session was resumed with its old mistakes, 29 tools (the voice read their names aloud:
      «end_call»), and the phone's own call rules (goodbye, end_call) face to face.
    · HIS TURN is marked by the tablet itself (`turn.js`): over 0.7 s after his last loud moment, 0.9 s when his words are
      written (`WORDS_TAIL`), 1.3 s after her name alone, whatever the TV says meanwhile. Google's own turn detection is off.
    · HIS WORDS go to Google's live transcription (`scribe.js`, `gemini-transcribe-live-1`, ar-EG, a small vocabulary: never her
      own name, never «المكتب»: it turned «نكتة» into «مكتب»), only after her name was heard. His sound never reaches the voice.
      A turn with not a word in it stays OPEN there (closed empty, the next one's last words never come); a waiting session
      needs 100 ms of quiet every 50 s.
    · SHE IS ASKED IN WRITING (`clientContent`: the notes, then his words). In his first breath (0.36 s) with his words whole
      she is asked already (`early`): her sound and her tools wait for the end of his turn. He went on: asked again with all of
      it BETWEEN our marks (activityStart, text, activityEnd): one answer, 1.2-2 s; two empty marks + a clientContent made her
      answer the OLD ask first (6 s). Never an early ask for a drawing (cut while it is made, the next ask got nothing, 3 of 3).
    · A cough, a door, he starts to talk: her voice PAUSES (the speaker's clock), goes on when there was no word in it, is
      dropped when there was.
    · HER NAME TWICE: the talk opens on the quick hearing but not a sound or a tool until a second hearing (the NAS without the
      hint, `farida/again`) or Google's own written words say it (`dbt` = yes.no.trust). No = closed without a trace.
    · GOODBYE: end_call is gone; the talk closes when HE said goodbye and she answered it, never on her own word.
    · Tools: 13 short ones of hers (`voice-tablet.js`), send_command for the house, stay_quiet for what isn't for her (twice =
      they talk to each other, the talk closes). A ready session waits when somebody is in front (`wrm`).
    · Never silent: a voice that failed twice in 2 min (1011 comes in rows) rests 5 min and the next takes over (09-2025, 12-2025,
      then the fast one, which hears his sound itself: also when the transcription is down); all resting = the one that rested
      longest is tried; a dead line = the same words on a new one, once (6.5 s, a drawing 10 s).
    · What was said < 10 min ago with the same people at the same place goes as a note with his first words (`justSaid`).
    · App notices are his own words («يا فريدة، لقيتيني!»): the voice gave an EMPTY answer to bracketed ones.
    · Tests: engine_test.js (62 made-up talks, both ways), scribe_test.js, turn_test.js, paths_test.js, voice_ui and the other
      page suites. Heartbeat: `lat` connect.first-answer.wait, `tn` turns.answers.quiets.noAns.caps.byes.garbled, `pen`
      sessions.broken.late.ms, `dbt`, `wrm`.
    · SELF TEST (`selftest.js`, `home-agent/self_test.py`): `house farida selftest <branch>/<job> [steps] [force]`: made-up
      sentences replace her mic, the whole way runs for real on the tablet with her speaker at zero, no tool runs, nothing in
      her memory, the screen covered; `house farida selftest` = when each thing happened. Use it after every change of her talk.
      `house farida bench <branch>/<job>` measures Google alone from the NAS (`live_bench.py`, whole talks with `ask` steps).
    24.38 (Dec 22, inside versionCode 64; he said «للرد لسه بطئ و بياخد وقت و بيترد كتير كمان غلط», «كل م .. بنتي الصغيره تقولها
    العبي معايا اشكال بوشك تقولها مع السلامه», «لازم تقرا كل محادثه باستمرار و بدون توقف لتحسين رد المودل عالبني ادمين»):
    · a child's unclear words are still for her, never a goodbye: she plays with them at once (rule 6 of her prompt).
    · EVERY talk is reviewed on the NAS (the digest 90 s after a talk, ≥ 5 min apart, 40 a day; was 20 min / 12):
      her answers judged against what the person meant (a child's / far voice), what she missed, ended too soon, said
      too long...; `lessons` (≤ 25, «درس: …», ≤ 4 new each, drop the wrong ones) go into her prompt (Mind.note:
      «دروس اتعلمتيها …»). His phone can remove one (_mind_fact_del pid lessons). test_farida2, mind_test.
    24.37 (versionCode 63, Dec 22, he said «لسه في مشكله ان ال response time فالتابلت فالرد بطئ جدااااا و بياخد وقت طويل
    اوي عشان يرد عالناس»): her heartbeat had `lat` 2282.33372.2312 (connect / her FIRST sound after her name: 33 s median /
    reply) and `hgk` 6 real hangs. Since 24.6 the mic streams on in the quiet and only Gemini's VAD ends his turn; in the
    room (a fan, a TV, people far off) that VAD kept waiting. Now her own ears are the backstop: 1.5 s (EOS_MS) after his
    last word with no sound of hers and no tool running, ONE audioStreamEnd ends his turn for Gemini, and the room's quiet
    after it is held back until he speaks again (300 ms before his words go too). A pause inside his sentence (< 1.5 s)
    still never cuts him (24.6 kept). Heartbeat talk `eos`. Test: voice_ui 2 (one end, quiet held, his voice back at once).
    24.36 (versionCode 62, Dec 22, he said: «انا مش عايز يبقي في عدد معين للصور طالما لسه مش بيتعرف صح عالناس / بعدين بقه
    لما يتحسن مستوي ال app فالتعرف ممكن نبقي نحط حد لعدد الصور لكل شخص و كمان نخلي ال app يعمل optimization و يستبعد الصور
    المتشابهه / و كمان في غلط فالايكون بتاع الموبايل مش كل الاشخاص ظابط صورتهم عالايكون بره المفروض اكتر صوره واخده match
    للشخصيه و البرنامج بيستعملها اكتر واحده للتعرف عالشخص تبقي هيا صوره بروفايل الشخص ده»; on the phone he chose «سقف أمان
    ٣٠٠، ومتسألنيش تاني»):
    · looks a person: 300 for everyone (OWNER_MAX, C.MAX_EMB, NAS_EMB, the NAS's FARIDA_EMB_N; the backup up to 7 MB, the
      NAS takes 8 MB). Only near copies (> .97) are skipped, as before. LATER, once she knows people well: a smaller
      ceiling and dropping the alike looks (he will say when; don't ask him about the 300 again).
    · his phone's icon of a person = the picture of the look that named them most: every person's looks count their uses
      (ownerUse for all), the backup sends `bk` (the 5 most used keys), the NAS's people view makes the icon from the first
      of them pictured on the NAS (ffmpeg 96 px, kept in RAM only, `_ficon`), else her own icon, else any pictured look,
      so everyone has one. Tests: faces_test (bk), test_farida2 (the icon).
    24.35 (versionCode 61, Dec 22, he said «الصور لسه مش ظاهره عالموبايل» with the same 13 looks): the NAS's new `looks`
    in `house farida state` showed his: emb13 lk13 pic5 drop11. The tablet's nasGet passed the NAS list through clean(),
    which keeps only her own fields, so `drop` (looks he removed on his phone) and `got` (looks he moved to someone) never
    reached applyDrops / applyGot since 24.10 / 24.17: the tablet kept all 24, the NAS kept leaving the 11 out. nasGet now
    carries drop / got on. Test: build9_ui I12d. State: `looks` per person id (emb / lk / pic / drop / got, puts ok/bad).
    24.34 (versionCode 60, Dec 22, he said with his phone's screenshot (13 looks, 8 «من غير صورة»): «في مشكله تانيه صور الناس
    اللي بتتعرف عليهم بتتمسح لوحدها و كمان في صور مش بتظهر»):
    · the cause (mine): 24.33's sweep (orphans older than 1 h) ran before the tablet sent his 24 looks, so the pictures of
      the 12 looks the NAS didn't list yet went; the tablet still counted them as sent (faridaPicK), so never again. And
      with his set full, a new look replaced an old one (and its picture) every 2 min.
    · now: GET /farida/people carries `pk` per person (the looks whose picture IS on the NAS); the tablet forgets a key
      the NAS doesn't have, so picFill pictures it again (one each 20 s, a sure him ≥ .45 to the look, others ≥ .55).
      A full set takes a new look only when it is new (< .75 to every look), at most every 10 min, and gives up a look
      with no picture first (keepPics). The sweep waits 3 days for an orphan. build9_ui I12d, test_farida2.
    24.31 (versionCode 58, Dec 22, he said: «عايز لما المس الشاشه صباعي يبقي زي القلم اقدر ارسم بيه عالشاشه حجات فريده
    تفهمها و تتفاعل معاها و طبعا بعد ماشيل ايدي ب ٤ ثواني مثلا تاخد الرسمه تتفاعل معاها و بعد ماتخلص الرسمه تعمل دخان و
    تختفي / بس طلعا فريده تفضل فاكره الحوار / و خليها هيا كمان تعرف ترسم عالشاشه»):
    · ink.js: one finger on her full face leaves a glowing line in her eye colour (#ink, z 6, never takes a touch); her
      touch games stay (pat / tickles / spin / shapes / two fingers / palm); a tap leaves nothing.
    · 4 s after the last stroke: a real drawing (strokes she didn't already answer as a game, ≥ 250 px, two strokes or
      one with height and width) goes to her live talk as a small JPEG (sendImage) + «guess it, answer, draw back with
      draw if you like»; no talk → one opens like a tap and gets it; silent / asleep / no minutes → a curious look.
    · after her answer (her voice came and went quiet 1.2 s; 2.5-15 s) the drawing goes up in smoke (grey puffs from
      its lines, no sound). Her own drawing (draw.js clear) goes in smoke too.
    · memory: «رسم بصباعه على شاشتها» joins the talk's lines (MindCore, with her answer), so later talks remember it.
    · heartbeat `ink` = strokes.drawings.sent.talks-opened.smokes. Test: touch_ui 24.31.
    24.30 (versionCode 57, Dec 22, he said (with a selfie of his one-hand «camera»): «لما بتصور حد مش بتعمل فلاش ينور
    الشاشه كلها ب bright 100% عشان تنور وشه / و مش بتاخد صور مع انها بتقول انها انحفظت فالمعرض / لما تاخد صوره المفروض
    تطلع الصوره ف frame لمده ٣ ثواني / مش بتفهم رمز اني نعمل كاميرا بايد واحده قدام عيني معناها صوريني زي الصوره دي / و
    خليها باستمرار تلقط صور للي بيعدي و تطور الشخصيات اللي تعرفهم و لو شافت وشوش جديده تعملهم شخصيات لحد مازودها
    بمعلومات عنهم»):
    · the flash: the whole screen white (#flash.full, z 100, the photo frame #shot above it) for 650 ms (was 350) before the grab,
      brightness 1 said again; then the photo framed in the middle for 3 s (#shot, in .42 s, out .32 s, photo.js showShot).
    · «صوريني» in a talk takes the photo from HIS words (talk.js photoAsked, one per 20 s), not only if the voice model
      calls take_photo (it used to just say «saved»); her tool then waits for the same photo (Photo.take returns the one
      being taken). Photos.java reads the Gallery file back and says «ok» only if all its bytes are there; a failure →
      her honest «ماعرفتش أحفظها» + a diag line. Heartbeat `ph` = flashes.saved.failed.shown.last-failure. wake_ui 10.
    · his one-hand «C» camera (index out, thumb out under it, ≤ 55° apart, a gap 0.35-1.7 hands, two fingers folded) at
      his eye = the camera gesture (hands-core.js frameC, camera() why «ok C»); the points the real hand model read from
      his own photo are in hands_test 0 (they were «not an L: thumb angle 21»).
    · passers-by: a clear face of nobody she knows seen ≥ 1.2 s (3 looks) is kept unnamed («غير معروف») when it goes,
      quietly (no flash), with the picture/icon taken while it was in front (faces.js passerOk / t.shot); up to 30
      unnamed (was 12); everyone keeps up to 8 looks (was 5; the NAS takes 12). Heartbeat `pas`. faces_ui 23.
    24.29 (versionCode 56, Dec 22, he said: «جهّز الموديل المصري الأدق وحطه على التابلت / و خليني لما اضغط click علي ال
    version يروح يدور عال update / لما بضغط double click عالشاشه المفروض يبقي في رمز speaker فدايره عليه / يعني مفيش اصوات
    تشتغل و طبعا مش بياثر عالمايك هيا بتفضل تسمع عادي / و العكس ازرار الميكروفون بتبطل تسمع لكن تقدر تتكلم عادي / و كمان
    شوف الصوت لانه مش شغال خالص»):
    · her Whisper is the Egyptian fine-tune (IbrahimAmin/code-switched-egyptian-arabic-whisper-small, Apache-2.0),
      exported to k2-fsa's sherpa-onnx format, int8 (egy-encoder / egy-decoder / egy-tokens): 25 Egyptian clips = 44.7 %
      word errors vs 56.7 % for plain Whisper small (same WhisperCore). Kept in 45 MB parts on the repo's orphan branch
      `farida-whisper-egy` (pinned commit f6526400; releases can't be made from here); the NAS joins the parts, checks each
      file's sha256 (WHISPER_PARTS) and deletes an older model's files; the tablet (Hear.FILES) does the same.
    · a short tap (< 350 ms) on her build number = look for an update now: home.json `upd=1` (the NAS looks at GitHub at
      once, at most once a minute), then up to 3 more asks 15 s apart; a newer build → FaridaNative.updateNow(v)
      (Updater.now: no 20-min wait, no «handed lately»); her words in the toast: «بدوّر على نسخة جديدة…» / «لقيت النسخة N،
      بتنزل…» / «أنا على أحدث نسخة (vN)» / «مش قادرة أوصل للـ NAS». The hold (3 s) is still the kill switch. quit_ui 7.
    · silent (double tap) shows a round amber chip with Phosphor's speaker-slash (fill) under her minutes (#sil, shush.js
      badge), also after a restart; silent never closes her mic. His mic chip closes only her ears; her sound stays.
      quit_ui 6.
    · «her voice doesn't work at all» (Dec 22 morning): her heartbeat said `sil:1`: she was in silent mode (a double tap)
      with only her orange eyes to show it: the new chip is the fix.
    24.28 (Dec 22, he said: «عايزك تنزل whisper علي التابلت بحيث يلقط الكلام ٢٤ ساعه من مايك التابلت و يحوله ل text و
    يطور بيه ال app لما يكون فاضي و مش بيعمل حاجه عشان فريده تتعلم من ال context اللي حواليها سواء و حد بيكلمها او لا و ده
    حاجه منفصله عن الكلام و التفاعل خاصه بتطوير معلومات فريده عننا»): Whisper runs ON the tablet, apart from talking to
    her. listen.js takes every piece of speech her ears cut out of the mic (ears.js «end», ≥ 0.7 s, long ones in 28 s
    pieces) with who was in front, and hands it to Hear.java, which keeps it in her own files (hear/, ≤ 300 MB, oldest
    dropped). Only while she is idle (20 s of quiet, no talk) AND on the charger, WhisperCore.java (pure Java on Android's
    ONNX Runtime, the same one as her face models; k2-fsa's int8 Whisper small export; greedy, Arabic, 30 s windows,
    pieces of the same people joined up to 28 s) writes it down, and the sound is deleted at once. The words go to the
    NAS: POST /farida/heard {lines: [{at, t, who}]} → her memory's `heard` (RAM, ≤ 24 h, now up to 4000 lines) → the
    next digest grows what she knows about each of us (mind.js reads it back). Day and night, at home only: never at
    work, never with his mic chip closed, never in «شششش», never while she is in a talk (that already reaches her
    memory), and his phone can turn it off (tune `listen`). The model (~360 MB) is kept by the NAS (/data/whisper,
    fetched once from k2-fsa's Hugging Face export, a one-time write) and taken by the tablet over the house Wi-Fi only
    (/farida/whisper/<file>, resumable, never Tailscale / mobile data). No sound leaves the tablet; no words or names in
    logs (counts only). Heartbeat `lsn` = model state . queued s . pieces done . dropped . failed . ms per s . lines
    sent. Accuracy measured on 25 Egyptian clips (Habibi EGY, 185 s): Whisper small int8 = 61% word errors (tiny 84%,
    base 75%); IbrahimAmin/code-switched-egyptian-arabic-whisper-small (Apache 2.0) = 41%, the best small one; its
    export to the tablet format is the next step. WhisperCore was checked on a desktop JVM against sherpa-onnx itself
    (same words). Tests: listen_test.js (in page_ui), test_farida2 `test_her_whisper_*`.
    Her own name model (build 54, Dec 22, he approved «ابدأ بتسجيلات اسمها من الموبايل» after the night showed the generic
    spotter can't tell his call apart: her name .37 vs the top other .52, DTW .42 vs .52):
    · his phone, «فريدة» tab, row «علّمها اسمها» (app.js `nameSheet`, `NameRec`; devices op `farida_name`, home Wi-Fi /
      Tailscale only, never ntfy): the TABLET's mic records (best: the mic that will listen) or the phone's (away from
      her: 2.5 s mu-law, ≤ 64 KB through /cc/in/cmd). The plan (farida_name.PLAN): 30 × «فريدة» (near, far, low, loud,
      fast, slow, 5 each) + 10 near misses («فريد», «جريدة», «بريدة», «فريق», «حديدة», «فرحة», «سعيدة», his normal talk ×3).
      A ring «N من ٤٠», the step to say, a tap on a done take = redo it, «وقّف». A take under -50 dBFS is asked again.
    · the tablet (namem.js `Rec`): conf.json `name.rec` → her screen «قول «فريدة»» + the way, ٣ ٢ ١, a ring while her
      ears' ring gives 2.5 s (0.3 s before «دلوقتي»), POST farida/name {op: take}. TEXT ONLY, no new sound. Meanwhile
      `window.FaridaRec`: no burst becomes a talk, wakeByName refuses (talk.js). Never while asleep.
    · storage: RAM, then the HDDs (`/volume2/farida-name/takes`, one tar per ≤ 10 takes through ssh): never the NVMe,
      never git, never a log (-diag has counts only). The tablet's old spotter «not her» embeddings (1 byte a number, no
      sound) go along as generic negatives (op negs).
    · training (farida_name.train, after the session ends with ≥ 12 + 4 takes, or «اتعلّمي من التسجيلات تاني»): a
      throw-away container `farida-name-train` (python:3.11-slim, numpy + onnxruntime installed once on the HDDs, 900 MB
      capped, 2 CPUs, cpu-shares 256; only with ≥ 1100 MB RAM free) runs `farida_name_train.py`: the SAME mel + embedding
      models read out of /data/farida.apk (checked: the JS and Python embeddings agree to 1e-4), a burst from 0.6-1.0 s
      before the voice like spot.js; 8 augmented copies of each take (speed+pitch 0.88-1.12, a room, gain, white / pink /
      brown noise / mains hum, his near misses as background), his takes reversed + noise as negatives; head = the last
      10 embeddings → 32 → 1 (openWakeWord style, the normalisation folded in). 20 % held out: report `ta` (held-out
      accept), `fa` / `fa_h` / `neg_min` (false wakes over how many minutes of other sounds), the line = the lowest over
      every held-out other (≥ .5); then trained again on everything. `/volume2/farida-name/model.json`; served by
      POST farida/name {op: model} (her key). No public speech sets (on-prem; the house's own «not her» instead).
    · SHADOW (namem-core.js `Head` / `Shadow`, spot.js feeds every embedding): per burst its best score vs what her NAS
      judged; heartbeat `nmd` = v/hers/others/her median %/top other %/caught/false/missed/woke; insights `namem`. It
      wakes her ONLY with his switch (tune `namem`, default off, his phone shows it once the shadow is clearly good:
      ≥ 5 of hers, ≥ 30 others, her median over the top other, no false one, ≥ 70 % caught; or after a day), never asleep,
      silent, recording or at night; her NAS's ears still check every such wake (spotVerify, `wrong` counted).
    · LESSON (Dec 22): her app (MainActivity.java) refused GET/POST farida/name with 403 up to build 63, so no take from
      the real tablet ever reached the house; the fix is in 64 (by the tablet thread) with farida/tests/paths_test.js.
      Any new NAS path her page asks for goes into MainActivity's allowed lists (MINE / POSTS) in the same change.
    Tests: test_farida2 `test_name_*`, test_farida_name_train (numpy + onnxruntime only), farida/tests/name_ui.js (in
    page_ui), web/tests/farida_name_ui.js.
    24.23 (Dec 21 22:55, NOT built yet; he said: «نسخه رقم ٤ افضل من الباقيين … اعتمدها مؤقتا و افضل حسن فيها»): her
    house voice (for when Gemini can't) is Habibi-TTS (SWivid, Apache 2.0, F5-TTS) **Unified** model with dialect `EGY`,
    cloning voice 4 = speaker 14 of the Habibi benchmark's EGY set (its clip «نخلي بالنا من إيه بقى…»). Unified+EGY
    read a test sentence with 0 word errors (Whisper small) vs 20% for the EGY Specialized model; a longer two-clip
    reference made it worse (the reference text leaked in). Rejected: Piper Kareem / Emirati, MMS-ara (robotic, male);
    voices 1, 2, 3, 5. Speed: ~25 s of 4 CPU cores for a short sentence, so it needs a GPU: the Dynabook (the NAS has no
    room: 7.7 GB RAM mostly used). Keep looking for a smoother voice. The samples live outside git.
    24.22 (versionCode 45, Dec 21 22:15, he said: «ارفع الحد بتاع الصوت عالتابلت لحد ما جيميناي نفسه يرفض الرد بحيث نعرف
    حد gemini»): no cap of ours (talks or minutes: `CAP = false` in talk.js); only Google's own quota refusal stops her
    voice. Its first refusal of the day is kept (`faridaGQ`): heartbeat `gq` = real-talk min . open min . talks . code .
    daily . HHMM . refusals. Google's daily refusal («day») now keeps her ears on the NAS and her written answers, like
    the old caps did. The minutes chip shows «١٢ دقيقة كلام» (no «من ٩٠»). Test: wake_ui (900 talks / 300 min still talk; a
    daily refusal kept).
    24.21 (versionCode 44, Dec 21 21:45, he said: «فريده عالتابلت ملهاش صوت و بتكتب بس»): she wasn't broken: her own cap
    of 120 talks a day was used by 21:00 (91 by her name, 23 taps) with only 38 of 90 minutes, so she answered in
    writing (22.5), and the tablet's own voice has no Arabic. The cap is 400 now; the minutes (real talk only, 22.3)
    stay the limit. shush_ui reads her colour from the eye that isn't the lens (24.19's clear glass).
    24.20 (NAS only, Dec 21, he said: «حاولت اكتر من مره اضيف شخص من ال app مش بيتضاف / شيل الوجه من شروط الاضافه»):
    «ضيفه» from his phone puts the person on the NAS's list at once with no face (`ph` + id, kept until the tablet's
    backup carries them; the same name twice = one person); the tablet takes them at its next sync. Her face comes
    later from «اتعرفي على وشه» on their card, a picture moved from someone else (`farida_pic_move`), or her own
    «meet» when he names them to her in a talk (it joins the same name). Test: test_learn_a_face_from_his_phone.
    24.19 (versionCode 44, Dec 21, he said: «شكل العدسه مش حلو اوي ظبط الوانها»): the detective lens is polished silver
    (light from the top left) with a graphite handle and a silver collar, a thin inner line in her own eye colour, cool
    clear glass (her tint .1 inside it, so the face keeps its own colours), a cool white sweep; found = a soft green
    glow (green = fine), no more brown / gold. `mirror.js`; test: build9_ui I16 (lens drawn).
    24.18 (versionCode 43, Dec 21): her ears' watchdog took the frames stopping while asleep (and, from 24.16, while his
    tap closed her mic) for a dead worklet and moved her to the old ScriptProcessor for good (20:25 «on-script-warn»):
    asleep / muted now reset it. Test: build9_ui I15 (16 s closed, the tap stays).
    24.17 (versionCode 42, Dec 21, he said: «فريده سعات بتتعرف عالناس غلط فخلي في option اعمل move لصوره من شخص لشخص
    تاني صح»): phone op `farida_pic_move` {id, k, to} (Wi-Fi only): the look (numbers + picture) leaves the wrong
    person (its key in their `drop`, the tablet drops it) and joins the right one (`got` [{k, e}] ≤ 40 + emb/lk); a
    tablet backup before it has it never loses it, and `got` ends once the tablet's backup carries it (`applyGot`);
    the picture file stays (keyed by the look); the last look of a person can't move. fc `lrn` = learned.moved.
    Tests: test_farida2 (move), build9_ui I17.
    24.16 (versionCode 42, Dec 21, he said: «لما ادوس علي اللي تحت الشمال تحت اللي فيه عدد الدقايق و المايك يعمل mute
    للميكروفون بحيث فريده متسمعش حاجه … و كل مادوس تقفل او تفتح المايك»): a tap on #mins toggles `Ears.muted` (ears.js
    drops every frame: no name, no talk, nothing to Gemini or the NAS), kept across a restart (`faridaMicOff`), an open
    talk ends; the chip says «المايك مقفول» in amber with a crossed mic; the chip keeps its size (a wider tap area).
    Heartbeat `mut` closed.taps. Test: build9_ui I15.
    24.14 (versionCode 42, Dec 21, he said: «فريده المفروض تستعمل دايما الكاميرا الاماميه فثط للتعرف علي الناس و الوشوش
    مش الخلفيه ابدا … الكاميرا الخلفيه ملهاش استعمال تقريبا الا لو طلب منها عكس كده»): `senses.js` asked for
    facingMode «user» as a wish only. Now `frontStream`: facingMode exact user (the wish only if the WebView refuses
    exact), then checks what opened (the track's facingMode, else its label); a back camera is closed at once and the
    front one opened by its deviceId; only the back one = no camera (retried in 30 s), never the back. Heartbeat `cf` =
    front / back / ? . back ones refused. Test: build9_ui I12c. No use of the back camera exists; one would need his ask.
    24.13 (versionCode 42, Dec 21, his phone showed «من غير صورة» on all 5 looks of a child's and 12 of his: «الصور مش
    بتظهر»): looks learned before build 40 never had a picture. Now when she knows someone again (clear, ≥ .5) the
    stored look nearest this face (≥ .6) with no picture gets this one (`picFill`, one per person each 20 s); the keys
    with a picture are kept on the tablet (`faridaPicK`, ≤ 800); the NAS writes each once. Heartbeat `lp` gained a 4th
    number (filled). Test: build9_ui I12b.
    24.12 (versionCode 41, Dec 21, from the main chat, TOP PRIORITY: the phone's voice is «احلي بكتير وواقعي و تفاعلي
    اكتر», «شغلي زوتوبيا» failed several times on the tablet and worked first time on the phone, «بيعلق كتير اوي»): the
    tablet already ran the phone's live.js + voice-core.js (the same model list from config.json, the same voice from his
    phone, the same dial prompt and DIAL_TOOLS); what differed was hers on top: her own VAD (silence 800 ms +
    activityHandling), behavior flags on newer models, a speech languageCode, and an English «RESPOND IN EGYPTIAN ARABIC»
    lock around the prompt. All gone: `setupExtra` = her tools + the sliding window only, so live.js's setup is the
    phone's. «زوتوبيا»: 24.9's guard took every «كرتون» / cameras-on-TV command as hers and refused send_command (v39 had
    no cartoon tool, so nothing happened); now those go to the house like from his phone (only her face / screen / games
    stay hers). Hangs measured: heartbeat `hng` = hangs (his words, then 8 s with no sound of hers and no tool running)
    . the Live model; `lat` gained a third number, her reply time after his last words. Test: build9_ui I14 (setup =
    the phone's, «زوتوبيا» and the cameras reach farida/cmd), voice_ui (no lock).
    24.11 (versionCode 40, Dec 21, he said: «طور فريده تاخد اوامر زي انها تشغل البث الحي للكاميرات عالتلفزيون او انها تشغل
    فيلم كارتون للاولاد فالبيت علي برنامج plex سواء عشوائي او من اختيارهم و تتفاعل معاهم و تطلعلهم صور … و طور من الحركات
    و الانيميشن اللي بتعملهم بوشها بالذات للاطفال»): her tool `tv_cameras` {on} → op act live_on / live_off (only when he
    or someone asks her, never as a test); her tool `cartoon` {action list / play / pictures, query, key, number, random}
    → NAS ops `farida_kids` / `farida_kid_pics` / `farida_kid_play` (allowed from her and his phone): his Plex's movie /
    show libraries filtered to children (animation / family / kids genres, a children's rating, or a library named for
    them), list + posters kept in RAM 6 h (nothing on the disks), a show plays its next unwatched episode, the live view
    stops first, the TV goes through `clips_his_tv("tv_resume")` + `plex_resume`. Her screen (`kids.js`): a numbered
    poster row (a child taps one → it plays and she's told), pictures as a slideshow. New animations: balloons, bubbles,
    tongue, peekaboo, fireworks, rainbow; `make_faces` styles silly / party / peekaboo. Heartbeat `kid`
    plays.posters-shown.taps.cams. Tests: test_farida2 (kids from Plex), build9_ui I13.
    Fix the same day (he said «لما بطلب تشغل الكاميرات عالتلفزيون بتستعمل vlc مع ان ال configuration … claude tv app»):
    at 17:33 the TV had just woken and Claude TV showed no picture in its 25 s, so the NAS went to VLC silently. Now, with
    `live_player` claude, Claude TV gets a second go before VLC, and when VLC is used after all the answer says so
    («بـ VLC، لأن Claude TV ماجابش صورة مرتين»). Test: test_agent `test_claude_tv_gets_a_second_go_before_vlc`.
    24.5b (versionCode 36): `FacesCore.sameName` ignores spaces too (and diacritics, أ/ا ى/ي ة/ه as before), the same rule as his phone's picker (farida-mobile UI 279), so what the phone says will join, the tablet joins.
- **His asks of Dec 20 night (after 22.1; «لما تخلص التحديث السريع الاول قولي و بعدها ابدا فاللي تحت ده»)**:
  (1) she knows HIM again and shows it: happy when she sees him, sad when he leaves, bored when idle long (moods from her
  face events, never a new sound without his OK). (2) Talk minutes count ONLY real talk (his voice or hers), never the
  open-but-silent time; after every talk a review like the phone calls' (`STYLE_NOTES`) improves her so minutes aren't
  wasted; a local model on the tablet helps (build 24). (3) Every faridaphone ability and permission is hers too (same
  tools, same reads of every device and number). (4) The internet-usage counter vanished, like other things: find every
  regression against older builds and bring them back, each pinned by a test. (5) Touch = expressions: a stroke on the
  top = petting her head, a stroke on the bottom = tickling, a tap on top = a knock on her head, and many more.
  (6) Above the bottom-right clock, same size and transparency: a weather icon + the temperature. (7) What he draws with
  his finger she understands and plays with or answers. (8) The top-right dot = farida mobile's Conn dot (green Home,
  blue Online, red Offline).
- **She knows where she is and acts the part** (he said Dec 20 night: «المفروض يعرف اللوكيشن لوحده و علي اساسه يلبس
  جرافته ويعرف انه بيقابل زملاء شغل او يبقي فالبيت مع العيال مثلا عندي و يهزر»): she finds home vs work by herself
  (the house's network / `net.at`, never asking him). At work she wears a tie drawn under her eyes, is polite and
  short with his colleagues, and keeps the work rules (house tools only with HIS face). At home there's no tie; she is
  playful and jokes with him and the kids, in a kid-safe way. The look changes with a move when the place changes.
- **When her voice can't (minutes used, Live down), she talks in writing** (he said Dec 21 morning, photo of «اتكلمنا كتير
  أوي النهارده، هرجع أرد عليك بكرة» left on her screen: «لو الصوت بايظ تكتبلي الكلام تحت بنفس الطريقه دي ك نوع تاني من
  التواصل بدل ماهي سايبه جمله كده شكلها وحش»): no stuck sentence on the screen. She still hears him (the NAS ears' words)
  and answers in written lines under her eyes, in the same subtitle style, from a text model (no voice minutes), with
  the same tools; the lines come and go like talk. Her voice comes back by itself when it can.
- **The power button = she sleeps for real** (he said Dec 21: «لما ادوس علي زرار الباور و اقفل الشاشه المفروض تنام لحد
  مافتح الشاشه تاني و متعملش اي اصوات ولا تستجيب لحاجه لحد ماشغل الشاشه»): screen off by HIS power press → no sound,
  no wake, no talk, no greeting, no ears sent to the NAS, no camera checks, nothing turns the screen back on (no
  update install, no event) until he turns the screen on; then she wakes as normal. Her own full-brightness rule
  never turns the screen back on after his press.
- **The tablet's talk engine since 24.39 (Dec 22 night)**: the VOICE stays the phone's (he compared three and said «Farida 1 phone /
  افضل»: `gemini-2.5-flash-native-audio-preview-09-2025`, Kore; another first voice only on his word), but it no longer hears
  the room: his words are written down by Google's ears (`scribe.js`) and she is asked in writing. All of it, with what was
  measured, is under 24.39 in the builds' list. The next line stays true for her voice, manner and house powers.
- **The tablet talks exactly like the phone** (he said Dec 21: the same ask from the phone is «احلي بكتير وواقعي و
  تفاعلي اكتر»; «شغلي زوتوبيا» failed several times on the tablet and worked the first time on the phone): her talk on
  the tablet uses the phone's own voice pipeline, unchanged: `web/app/voice-core.js`, the same Live model, voice,
  audio rate and format, prompt, `STYLE_NOTES` and tools. Anything tablet-only (ears gate, face, minutes) wraps it and
  never replaces it. Test: the tablet's session setup equals the phone's (model, voice, tools, prompt core).
- **The tablet's wallpaper = her two glowing cyan eyes on black** (he sent the picture Dec 20 night: «لما تخلص كل اللي
  فوق ابقي حط دي خلفيه عالتابلت»): `farida/app/src/main/res/drawable-nodpi/farida_wallpaper.png`, set as the home AND
  lock wallpaper by the app itself (WallpaperManager, SET_WALLPAPER) once, after the asks above ship.
- **Her own tab on the phone** (he said Dec 20 «اعمل لفريده زرار جديد فالمنيو اللي تحت جنب الاجهزه و انقل فيه الزراير
  بتاعتها … هيبقي فيه حجات كتير»): bottom menu «فريدة» right after «الأجهزة» (`tab === "farida"`, `faridaTab()` +
  `bindFarida(root)`): «تحب تتنده بإيه», «فريدة على التابلت», «عرّفها عليّا», «الناس اللي فريدة تعرفهم» (moved out of
  «الاتصال ومساعد البيت»). Every new phone thing of hers goes in this tab. Test: `farida_tab_ui.js` (opens
  `.nav [data-t=farida]`, checks she is next to «الأجهزة» and gone from the connection sheet).
  A new UI reaches the phone while the app stays open too: every 10 min (and when it comes to the front) the page asks
  GitHub's manifest and calls `Native.refreshUi()` when it is newer (he didn't see the tab: the phone only looked on resume).
- **Don't ask him what is already written here** (he said Dec 20 «انت بتضيع context مهم دايما»): at work she is on
  MOBILE DATA (Dec 19 «هيشتغل بره البيت عال data»), cloud Claude has full control of her (no tests on his side unless
  nothing else can tell), and every reply is مصري. Read this file before asking him anything about her.

- **A big one of the house is no small child** (he said Dec 26: «بنته الكبيرة واحدة كبيرة تينيجر عندها 12-13 سنة وفي جريد 6 … ما ينفعش تكلمها
  زي الصغيرة … فوازير صعبة بجد … تشالنج لعقلها … ماتكلمهاش كطفلة … لازم تكلميها كأنها حد كبير»), build 124:
  - The NAS marks a child of 10+ as BIG: `kids[pid][2] == 3` (1 / 2 = KG1 / KG2), from his words (an age of 10+, «grade / جريد / الصف» 4 and up,
    «اعدادي»، «تينيجر») or `house farida kid <name>=teen` (`=small` takes it back; a KG year told beats an age), or her birthday (build 124) says 10+
    (`Mind.bigAge`). `_kid_big`, `_kid_entry`.
  - On the tablet (`Mind.kid(pid).big`): pals.js calls her with her own lines and themes (`TEEN_LINES` / `TEEN_THEMES`: a challenge one call
    in three, a hard riddle, «لو تختاري», her day / school, rps, drawing her idea), never «يا قمر»، «زهقانة لوحدي»، letters, numbers, animals'
    sounds or children's songs, no pet name, no «الصغيرة»; each of her words in the talk goes with «مش طفلة صغيرة: كلميها زي صاحبة في سنها».
  - teen.js (`FaridaTeen`): 28 challenges for her mind (logic, maths, lateral thinking), each with its answer and why: Google is told the answer
    and never to say it before she tries; a hint after a miss, the answer after two. 12 «لو تختاري» questions. The one told longest ago comes;
    «عايزة تحدي»، «لغز صعب»، «لو تختاري» in her words bring one. Only which ones were told is kept (localStorage), never a name or her words.
  - riddles.js: a big one in front and no small child with her = only the hard riddles (riddles-w.js rows with [5] = 1: 10 new, 24 in all).
  - Her bracket line (faces.js context) and the voice's rule 6 (voice-tablet.js, the car's too) say she is no small child.
  - Tests: `farida/tests/teen_test.js` (in page_ui), test_farida2 `test_a_big_one_is_no_small_child`.
- 164: THE NUMBER ALONE (his word, Dec 30): the tablet and the car show only «الإصدار N», nothing beside it; a tap still looks and installs. Test: `page_ui.js`. (164 for the car was built twice before any box took it: the label used replaceChildren, newer than an old box's WebView, and app.js stopped there; `old_test.js` keeps such calls out.)

  - **165 (Dec 30), her page from the house, and at home only the house's Wi-Fi.** «أي ابديت مش محتاج إن احنا نعدل النسخة بالكامل ويبقى تعديلات في الواجهة يتعمل»: a change to her
    page needs no APK. `tools/farida_ui_pack.py` (after the page's tests) puts the page's text files and the voice's three into `dist/farida-ui.zip`, SIGNED with the APKs' own key; push it with the source. The
    house keeps it like an app and gives it at /farida/ui.json, /farida/ui.zip; `UiPack.java` takes it every half hour: only signed by the key of the APK she runs, above the page that APK carries (`R.integer.ui_v` = the
    json's number at its build, so run the packer BEFORE a release's build), and made for her build (`--min N` when the page calls something native new). It opens when nobody is with her (`FaridaUI.quiet`), or at once by his tap on
    her number; in the car at her next start. A page that fails twice (never ready, a part missing, its process dead) is never used again and the APK's own is back. The screen says «الإصدار N» alone; the
    page's number is `ui` in her report. Models, sounds, fonts, native code: still an APK. Tests: `uipack_test.js` (the real class), `old_test.js` (nothing an old WebView lacks).
    HIS CORE RULE «on the house Wi-Fi local at once, never Tailscale» (ec263288): `Nas.homeNow`: on the network the house answered on in the last 2 minutes, a miss is asked again on the Wi-Fi and never goes to
    Tailscale; another network is asked anew at once; the same for the car and Layan's phone (one Nas.java). `tsTake`: whoever answers /cc/ping can't replace the kept Tailscale address while it answers as the house.

    HIS NAMES FOR THE FIRST TWO (Dec 30, «زرار يبقى فيه الشخصيات كلها … اقدر اغير اسمهم صورتهم»): `farida_places` op `names: {him | her}` ("" = back to «بابا» / «ماما»), kept at
    home alone (mode 600), answered as `farida_names`, on his map (`name`) and at the head of what the house says («… وصل البيت»).
    A build made again under its own number (another sha256) is taken by the house too, once (`dist_sync_once`, `test_dist.py`); /farida/ui.json, /farida/ui.zip go to the tablet, the car and Layan's phone.

  - **A meeting's words: accuracy is number 1, late or not (Dec 30).** «عيد كتابه الاجتماع بنسبه ادق و تحري الدقه فاي اجتماع حتي لو هتتاخر فالوقت، الدقه رقم ١». `farida_meet.py`: the
    FULL Whisper large-v3 writes (turbo till then), her ears stay up beside it when the NAS has the RAM; after the last word Claude reads the lines again knowing what
    the meeting was about (`FIX`, `_fix`): it may mend a misheard word, `_like` refuses a line that isn't what was heard; the summary is made of the mended words. Measured
    on public Egyptian talk, wrong words: close 26 → 23 %, in a room 71 → 62 → 59 %: a far microphone is most of it, no writer makes up for that (the tablet in the
    middle of the table, near who talks). `house farida meet redo [n]` = a finished one written again from the tablet's sound (kept 7 days; `meet_again` →
    `Meet.again`, build 168): his phone keeps the old summary till the new one is ready, a piece that doesn't come back keeps its old words. Tests: `test_farida_meet.py` (`Exact`), `MeetTest.java`, `meet_test.js`.
  - **In a meeting his phone doesn't ring (Dec 30).** «لما فريدة تابلت تتحط على وضع الاجتماع، فريدة موبايل تعمل دو نوت ديسترب … مستقبلش اي مكالمات بقى من فريدة او رن او حاجة». In the
    house, no APK: every ring goes through `ntfy.publish("q")` (the house's calls, call_phone of every chat), and `farida_dnd.gate` holds it there while `farida_meet.busy()`: not kept for his phone on the Wi-Fi,
    not sent outside. Half a minute after the end ONE call: a single held one as it was (its buttons work), several in one report «بعد الاجتماع»; a chat he hasn't switched on is never spoken by the house.
    call_phone answers «في اجتماع» and says not to ring again; a NAS job that needs his yes in a meeting is refused at once and says it waits for him. Held calls survive a restart (`/data/farida_held.json`, 600).
    `house farida dnd` = counts only. A tablet that goes silent in a meeting frees his phone after 10-15 minutes. The Claude on his own computers (`bridge/`, straight to ntfy): in a meeting only, `dnd` (epoch s, 0 = no meeting, 25 min ahead and moving) is in `/cc/out/q` and the heartbeat for his phone's own check
    (its next real release); till then the house listens to that topic, takes such a call off his phone at once (its «cancel», before the hello is ready, so before the ring), answers «blocked» (the program asks on the computer) and holds it with the others. Test: `test_farida_dnd.py`.
- **Six more switches under each person (Dec 30, 23:20, page 15)**: drawing on the screen, riddles, jokes, stories, the 20 questions with the star, the other
  games (`draw riddle joke story q20 games`, `farida_places.SW`, open unless he closes them; an older house that sends none = open). Shut (`FaridaKid.shut`) = no tool,
  no door of his words, no finger's drawing, nothing she offers by herself, and she says kindly that it is closed on this phone. Never on the tablet. Tests: `kid_ui.js`
  («fun»), `test_farida_kid.py`.
- **One phone APK for anybody (Dec 30, build 170, «نفس ال apk»)**: `-Pphone` = com.claudecall.faridaphone, dist/farida-phone.*; no name in it, who the
  holder is = her code in «أماكني». Before his switches come it has no board, clock, weather or cameras. The apps of before (layan, koky) offer it once the
  house holds it, only on a tap, home Wi-Fi only, sha256 + the same signature as themselves (`Kid.ours`), then Android's own question to remove them
  (`Kid.move`, `Kid.bye`). Her row's switches stay; a new code puts the old key out. Tests: `kid_ui.js`, `test_farida_kid.py`. One download
  at a time (`Updater.claim`): two taps on a slow Wi-Fi wrote two into one file and it broke at its end (Layan's phone, 167).
- **Koky's phone is the tablet's Farida too (he asked Dec 30: «عايزه عامل زي التابلت بالضبط … ما عدا الحاجات اللي بتحتاج أدمن … مش عايز الكاميرات … ولا اللوحة بتاعة النجوم والإكس … ولا الطقس ولا
  الساعة … الشخصية بتاعة التابلت بالضبط … الوش اللي بيأكسس الكاميرا … نفس الذاكرة … مش عايز مايك لازم تدوس عليه»)**: the same build as Layan's, `-Pkoky` (com.claudecall.koky over her app, the same key,
  her link / place / Tailscale kept: prefs "board", node «farida-koky»). This replaces the Dec 29 rules for her app (no camera, mic by a tap, no games). `Kid.who` says whose phone it is, `kid.js`
  `FaridaKid.off(name)` what it doesn't have: both have no weather and no house cameras, Koky's also no stars board (no part, no button, no word, no star «on the board» after the reading game) and no clock.
  At home both are role «kid» (`farida_kidapp.py`). Built by `farida/ship-kid.sh koky N`; her icon keeps its place (the launcher entry is com.claudecall.<girl>.Farida). Test: `kid_ui.js` (its koky part).

    · THE GIRLS' OLD SMALL APPS (Dec 30, «نزل دلوقتي»): up to 165 (Koky) / 164 (Layan) they can't take a file over 40 MB, so the house gives such a phone the bridge first and the whole app
      once it says it has it (`KID_BRIDGE`, `kid_app_seen`, `_bridge_file` in agent.py); one that never said its build is offered the two in turn, an hour each. Test: `test_dist.py`.


    · THE NIGHT OF DEC 30 (his cycles «لحد الساعه ٦ الصبح», his tickets, shipped in the UI bundle, no APK):
      #16 his elder girl's riddles and jokes: 8 hard riddles more (level 2) and her own jokes (`jokesTeen` in riddles-w.js), the grown riddles first
      while she is in front without the little one (`riddles.js`; test `teen_test.js` §6).
      #11 «ميوت» didn't mute: «ميوت يا فريدة ميوت» (the word said twice), «اعملي ميوت لنفسك», «ميوط» now mute (`RE_MUTE`, talk.js; engine_test build 146).
      #14 her work badge: «فريدة» on it, and the WORK's own name and logo from his «أماكني» (`carplace.json?badge=1` + `carpin.jpg?of=work`, the paired tablet only, paths build 139 already signs; never in git),
      drawn in her own lines, worn at work only like the tie (wardrobe.js `BADGE`; tests `wardrobe_test.js`, `test_farida_car` badge).
      #10 «ابعتيها لكلود / دوّريلي وابعتيلي»: she sends his question to the house (send_command «دوّر وابعتلي الرد: …») instead of «مقدرش» (voice-tablet.js).
      The answer comes back to HER (`handle()` origin farida → /farida/out), the phone only when she isn't listening. A question about somebody's day with no «فريدة»
      («قد ايه عند الدكتور؟») = stay_quiet (#8 #12). Her prompt stays under 6000 characters (build9_ui I14): trim before adding.
      Pages 17 and 19: six new drawn moves with sounds (rooster, cow, horse, octopus, parrot, kite); «ديك النهار», «بخيل», «لديك» never start an animal (the advisor's read).
      Pages 20-26 (Dec 31, 02:00-03:30): «فزورة صعبة / دي عبيطة» = the thinking riddles (level 2), never with a child of the house in front (a known child: Mind.child > 0, unless a big one is
      there), «مش صعبة» / «فزورة عبيطة» never count (`teen_test`). What is told to her only AT THE MOMENT it is asked, never as a context line of the whole talk: her own sound of the last 30 s
      (`FaridaSfx.mine`, he asked «ايه الصوت ده؟» and she had said «a motorcycle in the street») and her taste (`taste.js`, idea 10: one colour, food, animal… in the code, the same on every
      Farida; `taste_test`). Her real version number is a short context line. A drawing she isn't sure of = «شكلها…». After a TAP, his first ask (as it grows) being only an app's name
      («بليكس») opens it, within 15 s, never in a game (`apps_test`, engine_test). Three more moves: watermelon, starfish, corn.
      Pages 27-31: ONE PHOTO FOR ONE «صوريني» (Dec 30, 17:13: a child asked twice and ten were taken: her own turns called take_photo again with no new words): a second
      call in the same ask, or one with no words of his within 90 s of a photo, is refused (engine_test). His words heard back in a script nobody in the house speaks (Hebrew,
      Cyrillic…, no Arabic in them) = «ماسمعتش كويس، تاني؟», never a guess. A big one asking «معلومة» hears `factsTeen` (true ones only). Her colour is the purple of her own
      secret: what taste.js says never contradicts riddles-w.js `secrets`. More thinking riddles; three more moves (snail, crab, balloon: «انفخي بلونة» only, «بالونة» is the day's eyes).
      Pages 32-35: a photo that failed is never told as taken; her own turn with no words of his never takes one; «كمان واحدة» right after her photo = one more. After two
      «ماسمعتش» at foreign letters (a TV) she stays quiet. A taste note only for a real question about hers, never an invitation («تحبي نلعب؟»). The reading game: one
      «ماسمعتش» on a card after one her ears missed. Ten more jokes for a big one. shush_ui no longer fails by the hour (her night cap was read as eye colour).
## فريدة in the car (he asked Dec 26, thread «Farida Car»)
- The car is let in over HIS TAILNET too (Dec 26, he was out of the house): `house farida pair car` opens 10 min for the first new Farida asking from
  the home Wi-Fi OR Tailscale (100.64/10); the box joins the tailnet only by his own sign-in on his phone (the QR on her screen), so it is still his act.
- ONE IDENTITY (he said Dec 26: «ايدنتيتي واحده … كلهم بيتشاركوا نفس المعلومات ونفس المخ ونفس كل حاجه»): the tablet's فريدة and «فريدة كار» are one
  Farida on two devices: the same icon (`ic_farida`), the same face, voice and brain (the NAS); each device only does its own job. One app on the box
  (he said Dec 26: «application واحد اسمه فريدة كار»): `-Pcar` builds Farida as com.claudecall.faridacar over the app that was there, updating from
  dist/farida-car*; debugging at start is a switch in its settings (CarSettings), never a second app. Her memory and the house's
  orders are open to the car since build 129 (below).
- **THE MEMORY AND THE ORDERS, FROM THE CAR** (he was told on the phone, Dec 26, that no camera there can tell it is him, and that whoever sits in the car can ask her what she remembers or order the
  house; he answered «الذاكرة والأوامر»; build 129, 25.8). The lock is on the NAS (`farida_car.allow`), never only in her page:
  - Memory: READ AND WRITE since build 156 (asked whether the car may write too, he said Dec 29: «اه فريده العربيه ليها full access . read and write»; before it only read). She reads all the tablet reads
    (`farida_car.mind`), in RAM only on the box. Her talks there go home like the tablet's (`/farida/talk`, filed under him, place "car": the digest is told no camera sees who speaks, so a passenger's
    words aren't taken for his), and `car_remember` keeps or forgets one thing or a birthday at once (`/farida/mind`, `_farida_car_mind` finds whose it is). What the house couldn't take waits on the box
    and goes by itself. No picture, voice or star goes there; what is only heard around her there is never kept. What is private about somebody is told only when asked for.
  - Orders: `send_command`, `device_internet`, `desk`. What cuts, deletes, sends or moves something is answered 409 by the house till he says yes to «أكيد؟» (`FaridaCar.ask` / `yes`: his own next
    short words, for that same order, within 90 s). THE CAMERAS STAY CLOSED from the car, on the TV too.
  - The answer of an order from the car goes to the car (`origin="car"`), never to the tablet; if she stopped listening there it rings his phone.
  - Tests: `test_farida_car.py`, `car_ui.js`.
- Her buttons on the car's screen (he asked in the car thread, Dec 26: «عايز يبقى في على الشاشه زرار … تيرن اوف للابلكيشن … زرار يعمل ميوت وزرار يقفل الميكروفون»; build 131, 25.10,
  `car-controls.js`, the car only): sound, mic, OFF on a second tap within 3 s; by voice `car_quiet`, `car_mic`, `car_off`. The sign-in QR is big and centred there («كبر لي مساحه الكيو ار كود»). Test: `car_ui.js`.
  On the tablet too since build 138 (he said Dec 26: «ونفس الزراير اللي انت معاملها لي على فريدة كار فوق على الشمال اعملها لي برضو على التابلت»): the same three, same corner,
  on her face's screen only (away in a game, a song, a meeting); OFF closes her app as his hold on the build number does, and there a second tap under .7 s is a child's double tap: nothing. Test: `ctl_ui.js`.
- She hears her name in the car EVERY time (he said Dec 26: she answered once after the install and never again; he wants the answer almost at once; build 132, 25.11). Why: (1) `car.js` let only 8 bursts be
  asked of the house, then 32 an hour, and the road's noise spent them in a minute: now 40 at once and 600 an hour, a voice right at her always (what it costs him in data is `ears.kb`); (2) half of «answer quickly» waits for a face seen lately, and the box
  has no camera: in the car somebody is always there (`talk.js` DRIVER), so a line stays ready, at night too; (3) after an update, a fall or a start of the box nothing opened her when she had been behind
  the map: now she opens and goes behind the map again at once (`Keep.carBack` / `behind`); (4) a dark screen put her to sleep: not in the car; (5) one cut of the hotspot left her without a voice for 1 to
  10 min: she is back as soon as the net is. The radio can't open her for ever: 3 unanswered in 10 min and she rests. `house farida car` now shows her talk's numbers (`talk`) and what the house heard (`ears`).
- From the car to the house (he said Dec 26 «سجّلي رسالة ابعتيها لي اللي في البيت، تاخد صوتي وتسجّله وتبعته في رسالة تتذاع على التابلت»، «تبعت مكاني»; build 133, 25.12): `car_to_house` = his words, his own voice (30 s at most) or how
  far he is and how long (two numbers, never a place) → `/farida/carmsg` (the car's key only, memory only, an hour, 6 at most). The tablet says whose it is (`say`) and then plays his voice (`play`, `talk.js` HIS): once,
  as loud as hers; silent / asleep / meeting / in a talk: it waits up to 55 min. Held till he says yes himself: reading and touching the car's screen (`HANDS`), questions about the cameras (`CAM_ASK`).
- His places, shared by all her apps (he said Dec 26: «تستخدمها مع كل ال apps و تبقي معلومات مشتركه فالعقل الرئيسي»: one copy, read with `farida_car.places()`) (build 136; he sent three links Dec 26: «هنا البيت»، «هنا الشغل»، «المكان اللي بشتري منه طلبات البيت»): kept on the NAS only (`/data/farida_places.json`, 600, `house farida place home|work|shop <lat>,<lon>|off`;
  the answer never says the point), carried only in the car's own `conf.json`, handed to the box (`FaridaCarPlaces` → `CarPlace.his`) and never kept in the page or given to her model. The newest word wins: a link, or «هنا البيت» said in the car.
  The phone (APK 47, UI 338): «فريدة تعرف إنت فين» in «الصلاحيات»; on the home Wi-Fi the word is home, else the phone's own fix goes as
  `farida_where` (home Wi-Fi / Tailscale only; the outside door and ntfy refused; no per-command diag) and `phone_where` answers ONLY
  the word (home 200 m, work 300 m, shop 120 m, + the fix's accuracy up to 150; vaguer than 800 m = no word). The phone keeps the word
  and its time in RAM (20 min), nothing of the place; the call's prompt gets `FV.placeNote(word)` only. Tests: `where_ui.js`,
  `PhoneWhereIsAWord`.
  The map from the phone's call (UI 339, he said Dec 26 «وصّل فريدة الموبايل بالأماكن كمان»): the dial call's tool `go_place`
  (home / work / shop: «أنا مروّح»، «رايح الشغل»، «رايح أجيب طلبات البيت») asks the house `farida_place_go` (home Wi-Fi / Tailscale
  only; the outside door, ntfy and the tablet refused; no diag), gets that one place in the answer, opens Google Maps driving there
  and forgets it; the model and the call's log get only the word (`FV.goResult`, `sentCmds` «map to home»). Tests: `where_ui.js`, `PhonePlaceGo`.
- Her hands come back by themselves (build 135, his yes on the phone Dec 26: «اه اعملي الحاجتين», to the box's control permission with the tap that installs her updates, and to answering who came into the cameras): the box's
  firmware drops the accessibility services at every start; `CarDebug.hands` puts CarHands and AutoTap back (WRITE_SECURE_SETTINGS from install.ps1). Reading the screen and tapping (build 137): his yes Dec 26 «افتح قراية الشاشة», told that the words go to Google and that she never taps in the settings, a store or an install (`CarHands.NEVER`, by the window in front) and never reads a password field; what is written on a screen is never an order to her.
- Behind the map only once she hears (build 134, seen on the box Dec 26, 22:09-22:15): opened by herself after an update and behind the map 0.7 s later, her request for the microphone was never answered
  (`ears` «starting» for minutes, no `rec` in `mic`). She stays in front till her ears are «on», 7 s at most, and if he touched her she stays; a request with no answer in 12 s brings her in front for
  a moment (`Hang` in `ears.js`), in 27 s it is asked again. `mic` says «noperm» when Android took the permission.
- The microphone of the box (build 133): «on» and giving nothing but zeros = she can't hear her name (Dec 26, after the box restarted). Her service is asked for again each time she is in front (Android 11 and up gives no
  microphone to an app behind another when its service was started in the dark); 10 s of pure zeros and `ears.js` (Zero) looks: silenced by Android = in front for a moment (`micFront`, once in 10 min), a phone call or another app's recording = left alone, else opened another way; `mic` in `house farida car` = what Android says of it. Never on the tablet.
- The box's name on his tailnet is «farida-car» (build 130, 25.9; it was a second «farida-tablet»). The sign-in lives in the app's own files (`Ts.dir`): an update keeps it, another package or an
- From the car she does what the phone's فريدة does in the house (he said Dec 26 «نفس البرميشن اللي على الموبايل»), (on the box what his hands would, `car_screen` / `car_tap` / `car_touch`, never a password: ON since build 137, his yes «افتح قراية الشاشة»). «أكيد؟» stays for the risky ones only (he chose Dec 26 «سيبها للخطير بس»: cutting, deleting, moving, sending, the router / NAS); a question about the cameras is answered in words, a picture or a stream of them never. To the house: his words, his own recorded voice, or how far he is and how long (`car_to_house`, `/farida/carmsg`, RAM only, never where he is). Tests: `test_farida_car.py` (his words / voice / distance; camera questions), `car_ui.js`.
- HE IS TOLD OF BEFORE HE IS THERE (Dec 28, build 151 + the house; he said «المفروض قبل ما اوصل للمكان بمثلا 5 كيلو يأناونس إن أنا مثلا داخل على المكان أو خارج منه … كده الأناونسمنت بيطلع بعد ما بكون وصلت»):
  · «بابا داخل على البيت» about 5 km before one of his places, once, when what he drives brings him straight nearer to it (`farida_places.coming`; the tablet's and the car's `HisPlaces.near` is the same); a place
    nearer than that to where he came from: when 60 % of the way to it is left. Then nothing at the door («بابا وصل …» is said only when nothing was said before, or when he wrote his own words for arriving).
    A shop on the road home isn't guessed: it is said when he stops there. «بابا خارج من الشغل»: one good fix 800 m away is enough (it was up to 7 minutes).
  · His phone gives a fix each 2 minutes at most, so «5 km» is 5 to 3 on the road. `house farida arrive` says how long ago each phone spoke (never where).
  · The map is ready before the TV is told («الخريطة تعمل لها بريبير الأول قبل ما تخش»), and wider: about 6 km across, it was 2.5 («الفيو أعلى من كده شوية»; `farida_map.FAR`, thin streets by `wide`); a Claude TV before 32 gets 4 km.
  · HIS HOME IS ON THE MAP WITH THE PLACE (Dec 29, build 152 + Claude TV 33; he said «يظهر دايمًا location البيت فين بالنسبة للمكان بتاعه … الأولاد يبقوا عارفين بُعدي عن البيت … بحجم الشاشة الكبيرة … وينفع كمان يكتب ETA»):
    the picture is as near as the two let it (`farida_map.both`), the pin with a ring in the person's colour (him #5aa9ff, her #b48cff, as in «أماكني»), a green house with «البيت», a dotted line between them, and
    under the sentence «حوالي 13 كيلو من البيت، يعني تقريبًا 30 دقيقة بالعربية»: a guess from the distance and the hour, made at home, no service asked. Coming home = the pin is where he is now. Farther than about 80 km = the place alone and the words. The wide
    picture has its own small map (`house farida map get` once, 6 MB).
  · MORE OF THE HOUSE IN «أماكني» (Dec 29; he said «ضيفلي شخصين كمان للاماكن», both with an Android phone): up to four people he adds from HIS app by a name he types (kept at home only, `farida_more.json`, mode 600; never in
    git or a log), each with his own switches for every place, said by name. Their phone is let in by a code from his page and reaches `/board/fix` ALONE: never the stars board or the house; the phone shows all the time that it sends.
    Tests: `test_farida_more.py`.
  · HIS PICTURES OF THE PEOPLE AND THE PLACES ON THE SCREENS (Dec 29, build 154; he said «الصور اللي برفعها للشخصيات والاماكن مش بتظهر عالشاشه»: they stayed on his phone alone): his app sends each one home (op
    `farida_places` `pic`, the answer's `farida_pl_pics` says which are here, so old ones go by themselves), kept mode 600, at home only; the arrival card on the TV and the tablet draws whose it is in the pin, the place's logo on
    the card and the home's on its mark. A person or place he deletes takes its picture along. Tests: `test_farida_more.py`, `arrive_ui.js`.
  · WHAT WAS ON GOES ON AFTER THE CARD (Dec 29, build 155; he said «لما بيتم التبليغ عن مكان علي الشاشه لو في حاجه شغاله مش بترجع تشتغل تاني»): the arrival card on the TV notes what plays, pauses it, and
    plays it again when the card is over (checked, up to three times); what he had paused himself stays paused, and nothing is touched when he opened something else. The card never covers a camera clip, the live cameras or
    the stars board: it waits, 3 minutes at most; a clip that comes over the card takes the film over and resumes it itself. On the tablet the page that was on comes back, and the cameras, the bulletin and the morning's
    brief aren't cut. Tests: `test_what_was_on_goes_on`, `arrive_ui.js`.
  · AI BREACHES IN THE BULLETIN (Dec 29; he sent a piece of news, «انا مهتم جدا بالاخبار اللي م النوع ده ضمها للنشره», then made it clear: «انا اقصد الحوادث المتعلقه باختراقات ال ai», not flights): a kind of its own,
    `aisec`, right after the AI news: AI companies and models broken into, agents tricked or doing harm, attacks and frauds done with AI; incidents, not opinions (`farida_news.py`). Test: `test_farida_news.py`.
    BANKS AND ATTACKS TOO (the same evening, two stories he sent: Egypt's banks limiting their apps abroad, «النوع ده م الاخبار بيهمني», and AI-driven attacks on companies in China, «اخبار بتهمني»; build 156):
    `sec` begins with the banks and people's money, Egypt first, up to 4; `aisec` has the AI-driven attacks. No site has a feed of just these, so Bing News' search feeds are asked with fixed words (never his).
  · «المزيد» ON EVERY STORY OF THE BULLETIN (the same evening: «عايز اي خبر فنشره الصباح يبقي فيه زرار "المزيد" ولو دوست عليه يديني تفتصيل الخبر بالكامل من كل وكالات الاخبار و يحلله و يشرح كامل تفاصيله و
    قصته»; build 156, `farida_newsmore.py`, `news.js` more): a touch, or «المزيد» said, stops the bulletin; the house looks for the story in other papers (up to 9 pages read, twelve days back), writes it whole
    (what happened, its story from the start, who says what and where they differ, what it means, the analysis told as analysis, what is next), each part with its papers' names, to read and in her voice part by
    part. ✕ goes back to the bulletin, at the next story. Made only when he asks, once a story, gone with its day. Tests: `test_farida_newsmore.py`, `news_ui.js` C.
  · 👍 / 👎 / SHARE ON EVERY STORY (Dec 30: «اعملي عالاخبار زرارين thump up & down عشان فريده تتعلم ايه نوع الاخبار اللي بحبه و اللي مش بيعجبني»; «ضيفلي زرار share لما ادوس عليه يفتحلي اللينك بتاع مصدر
    الخبر علي الموبايل عشان اقراه»; build 157): beside the kind's name; the reading goes on; the same thumb again takes it back. His last 400 thumbs live in the house (`taste.json`, `farida_news.vote` / `taste`)
    and the night's writer chooses by them: more like what he liked, less like what he didn't, always about 5 stories of neither so it goes on learning. «share» = the house sends the story's own link to his phone
    app (`open` on "-q", phone APK 56), which opens it; an app older than `PHONE` gets nothing (it would ring). `house farida news taste` = what it learned.
    (Dec 31, he said «زرار ال share مش شغال»: the page sent both with its own fetch, which the tablet's screen never carries to the house, so no thumb and no link had ever arrived. A page's POST goes ONLY through `Talk.nasPost`; `news_ui.js` answers any other one 404, as the tablet does.)
  · THE NIGHT'S CAMERA EVENTS AS PRINTS (Dec 31, his ask): when the home part tells of motion on the cameras, each event with somebody in it is one instant-camera print beside her words, its time in the white strip
    under it; the picture is the clearest look at the one who passed (`farida_prints.py`: how sure, how near, a face to the camera, not cut by the edge, the sharpest), cut around him, from that camera's own clip,
    never the split screen; nobody clear = no print. Up to 12 (six at a time); looked for once each, at home, till he has heard it; served on the home Wi-Fi only, never to the car or another's phone, his alone
    (somebody else in front while she waits: they go). `house farida news shots` = look now. Tests: `test_farida_prints.py`, `test_farida_news.py`, `news_ui.js` E.
  - **The stars board on a person's phone, his switch 0 / 1 / 2 (he complained Dec 31, page 39)**: «مقفولة» = no board anywhere, off the screen at once; «يتفرج» = the tablet's own board (stars, X's, their reasons),
    whoever's name is on it, to look at; «يتحكم» = the same and Heba's control (`kid-board.js`: give a star / an X with a reason, take one away and put it back, change a reason). The writes go as
    `farida/star` with the board's `farida_board_…` op (the installed apps carry that path, so no APK); the house checks the switch at every one. Tests: `kid_ui.js` («board …»), `test_the_boards_three_values_over_the_door_itself`.
  - **The cameras, the calendar, the bulletin and the meetings on a person's phone (Dec 31, he asked: «و الحجات المتاخره نزلها فالنسخه الجديده زي: الكاميرات، النتيجه، النشره، الاجتماعات», page 40)**: the four that
    said «قريب» in «أماكني» work now, each by his switch, shut till he opens it; shut = the house refuses it and the page has no way in. Cameras = the chip on her face, the home Wi-Fi alone; a switch only says
    «it is on this device», so HIS FACE stays the key (he answered Dec 31). Calendar (`kid-cal.js`) = a chip with today's number → the month, Saturday first, the Hijri day under each. Bulletin = only when asked («شغلي النشرة»), without his name, the
    house's part, the camera prints, 👍 👎 and share. Meetings = two fingers held, as the tablet, and the same
    meetings on every copy (one house); shut = the two fingers do nothing there and not a word of a meeting reaches it.
    Tests: `kid_ui.js` («four …»), `test_the_meetings_are_the_houses_on_every_copy`, `test_her_bulletin_has_nothing_of_his`.
  - **The way to work in the morning bulletin (Dec 31, he said: «زودلي عالنشره اخبار الطريق من البيت للشغل بتاعي … بياخد وقت قد ايه و لو ده طبيعي او اعلي من المعدل الطبيعي عشان اعرف لو في مشاكل فالطريق
    قبل مانزل», and the same for his wife's work; page 41, `home-agent/farida_road.py`)**: right after the hello, two ways with their minutes now, a word (طبيعي / أبطأ / زحمة جامدة) and the usual minutes; read
    with the reason when there is one (an accident, works, a closed road). Live traffic is TomTom's, with HIS free account: his yes by phone the same day («اعملي دمج لتوم توم في الأبلكيشن بتاعي كله»), the one
    exception to «no point leaves the house»: only a point of the street about 700 m from the home, never the home itself, and the work; no name goes with it. The key: from his app at home only (`farida_road`),
    on the NAS alone (mode 600), in no answer, log or git; whose work is where is kept there too, never in git. Asked every 9 min of a working morning (5:00-10:30, not Friday / Saturday); older than 25 min is
    not told; never on a person's phone. Tests: `test_farida_road.py`, `news_ui.js` part R.
  - **The bulletin on the TV, only when he says so (Dec 31, he said: on the tablet by default so the house isn't disturbed, and «شغّليها على التلفزيون», before it or in the middle of it, opens it on the TV for the whole
    house, the night's prints too; page 42, `home-agent/farida_news_tv.py`)**: the house draws every story as a short film ahead (her recorded voice, the picture, the words, her eyes), in RAM only, and plays them as one in
    the clips' player from the story she was at; the tablet goes quiet. A TV that is off is woken and put back, what was on it goes on after; the volume is 20 and his own comes back; the cameras come first. «كفاية» ends
    it, «رجّعيها على التابلت» brings it back at the same story. Never by itself, never from a person's phone or the car, never as a test. Tests: `test_farida_news_tv.py`, `news_ui.js` (T).
  - **… from ANY Farida (Dec 31, he said «لما اطلب من اي فريده تشغلي نشره الاخبار عالتلفزيون يبقي تشغل نفس النشره اللي بتشغلهالي عالتابلت»):** his phone's and the car's Farida send his words to the house as an order, and the house knows this one by itself (`farida_news_tv.said` / `order`, before `run_claude` in `handle`): the tablet's own bulletin, from its beginning; from six in the evening only the evening's. His phone rings only when it did NOT come up. A person's phone (his «النشرة» switch on, home Wi-Fi) uses the tablet's own way, without the hello by his name, the house's part and the cameras' prints; the thumbs and the links stay his. A channel, a later hour, a question or another TV by name isn't this order. Tests: `test_farida_news_tv`, `test_farida_kid`, `test_farida_car`, `news_ui.js` T.
  - **All her games beside the apps, on one screen (Dec 31, he said «ضيفلي اوبشن ايكون فيه كل العاب فريده … بس صغر الايكونات شويه بحيث الالعاب و البرامج كلها تبقي فشاشه واحده»):** `apps.js` `GI` / `game()`: a tile for each game of `games.js` (a new game there = a tile here, the test asks for it) and X-O (by a finger only: she still never offers it); nothing scrolls. A tap = her face and the game begins; silent or a shut mic is said, never a dead tap. On a person's phone what his switch shuts has no tile. Test: `apps_ui.js` A.
  - **A phone that refuses silent updates (175, Dec 31)**: Xiaomi's Android answers `INSTALL_FAILED_ABORTED: Permission denied` to an install with no question. After the first such answer `Updater.asks` is kept on that phone: Android asks, one tap, only while Farida is in front (`Updater.front` from onResume, once in 5 min); the downloaded file stays; a question nobody answered is asked again after 10 min. The tablet and the car are never in it. A phone still on 174 or older needs one update by hand. 176: Google's own scan refusing it (`VERIFICATION_FAILURE`) = the same: Android asks, the scan is never turned off or gone round; `src` in her line to the house says whether she may install and whether Android asks. He said Dec 31 «ممكن نبدأ نجرب في موبايل [بنته] بكابل؟ هو شاومي»: `house farida phone usb` (`farida_phone_usb.py`), only on that word: a Xiaomi with the one Farida on it, on the NAS's cable: the newest build, then her own helper AutoTap (her waiting update's install button only) is turned on; nothing of the phone is read, no port stays open, permissions stay as they are. Test: `test_farida_phone_usb.py`.
  - **The button's light is the only sign (Dec 31, his rule, page 51):** no «من ٩٠ دقيقة» under the minutes ring (the internet ring keeps its line); the mic, the sound or the camera
    closed / opened by its button at the top left shows nothing else: no crossed ear, no big button, no line, no small speaker, over a restart too (`Talk.micByBtn`, `faridaMicBy`, `shushBy`),
    and she doesn't ask aloud for the mic to be opened. Closed by his phone, a voice or two taps: seen as before. With the mic closed by its button, a touch on her face shows the crossed ear for
    5 s. Test: `ctl_ui.js`.
  - **«الإفيهات والقفشات» is a switch per person (Dec 31, his words «زرار الإيفيهات والقفشات», page 52):** key `quip` in `farida_places.SW` (open by default, like `joke`); closed, `FaridaKid.shut("quip")` is true and she is told not to.
    Whoever makes her comebacks (rhyme-bait, film lines) asks `shut("quip")` before each; the insult answer («كده عيب») is not a quip. Tests: `kid_ui.js` «quip», `test_farida_kid.py`. Her instructions stay under 6000 letters (`build9_ui` I14).
  - **Farida shows her feelings (Dec 31, his rule: «تضيق عنيها وتتهز وهي بتضحك، أو عنيها تحمر وتنور وتطلع دخان لما تزعل، أو عنيها تتقفل نص قفلة وتنزل لتحت لما تزهق وتنفخ، وحاجات كده أكتر»):** page 50,
    `feel.js`: 13 short feelings on her own eyes (laugh, angry with smoke, bored with a puff, surprise, shy, sleepy, love, proud, sad, think, mischief, scared, excited; 2-4 s, then her face again). They come from
    HER words as they are heard («هههه», «زعلت منك», «أوووف»), else from what he said to her («إنتي غبية» = red); «مش زعلانة» is none. Never over a move he asked for, a game, a drawing, silent, asleep; 9 s apart,
    two in one answer, the same one not again for 45 s (a laugh 20 s). Her voice does its own laugh / sigh (voice-tablet.js «YOUR VOICE HAS FEELINGS»), so no other voice is played over it. `feelings_test.js`, engine_test «her feelings».
    The car keeps its calm face for now (`Car.KEEP`).
  - **Farida knows Farida (Dec 31, his rule, approved «ممتاز ابدأ نفّذ»):** several of her devices in the house hear one call: exactly ONE answers. The house decides, before any of them makes a sound (`home-agent/farida_one.py`): each `farida/hear` is a claim the moment it arrives; once her name is in it, it waits (1.2 s at most, and only while another device's burst is still being listened to; alone: not at all), then the best score wins: nearness (`near` = dB over the room's floor there) + 10 for a face in front + 15 for a name heard twice; the others get `name: false, why: other` for the whole of that burst (when it was SAID counts, not when it was sent: `ago`), and teach their own ears nothing from it. A device that says her name itself tells the house for how long (`farida/again?say=ms`, 12 s at most, 0 when that talk ends, never the words): another device that hears it gets `why: self`, but not a call that begins with her name from somebody right at it. Only devices on the house's Wi-Fi. Her eyes on another screen are no person: 750 made-up views of 15 of her faces through the face finder, best score .16 against the bar of .75 (real faces .66-.92), so nothing more was built for it. Tests: `test_farida_one.py`, `engine_test.js` «Dec 31».
  - **How well each device hears (Dec 31, his rule «the best mic, on every phone», first step):** `house farida ears` has `one.devices`: per device how many bursts, names, unsure ones, the median certainty and nearness, and which mic Android gives (`micNow`). Numbers only, in RAM.
  - **The bulletin on the TV plays at volume 10** (Dec 31, he said «و الصوت يبقي علي ١٠»), and his own volume comes back after it (`farida_news_tv.VOL`).
  - **«المزيد» IS HEARD SOONER (Dec 31, after «لما بدوس OK … مش بتجيبلي المزيد»: the details took 40-50 s with the TV paused)**: Claude's answer is read while it is written (`farida_news._told`,
    stream-json); its first part (الخلاصة, 220 letters at most) is recorded and drawn at once, the rest follows while he hears it. The TV takes parts as they come (`view(part=True)`); the tablet and
    the phones still get the text whole, because their page lays it out once. The -diag says after how many seconds the first part could be heard.
  - **His notes after watching the bulletin on the TV (Dec 31)**: (1) «في صور مش بتظهر للاخبار»: no story is without a picture: its own, else a free photo that suits it (Wikipedia, by the title the writer gives, `see`), else one of its kind (`farida_news.picture`, `LAST`); (2) «الصور … بتتقلب بسرعه. حاول تاخد كام ثانيه زياده»: every six of the night's prints stay at least 7 s, on the TV (`PAGE`) and on the tablet (`news.js` PAGE); (3) the way to his work and his wife's, with the usual time and the cause when it is longer, is at the start of the morning's edition whenever he watches it till 18:00 of a working day; (4) «بعد الاخبار مابتقفل التلفزيون مش بيرجع لحالته السابقه»: a camera's event over the bulletin: the bulletin goes on after it from the same story, then the TV goes back as it was before the news; he closes it himself on a TV the news woke = off again after a minute if nothing was opened; (5) the remote (he said): right = the story before, left = the next, up = more of this kind, down = no more of it, OK = «المزيد» in chapters, OK again = back to the bulletin where it was (`/newstv/<key>/<prev|next|up|down|ok|on|back>`, `farida_news_tv.remote`). Tests: `test_farida_news_tv.py`, `test_farida_news.py`, `news_ui.js` E.
  - **Each app of a person's box is his switch (Dec 31, he said «افصصها عشان اقدر اتحكم انهي برنامج يظهر وانهي برنامج ما يظهرش»; page 46):** the switches are `app:<id>` (farida_apps.IDS) beside the old `apps`, which now means «any of them»; one he never touched goes as `apps` does. `FaridaKid.app(id)` decides on the phone (tile, voice, tool). The box itself was never seen on a person's phone: the app reads the list only where it may install, so the page asks for it there (`apps.js ask`); nothing is ever installed on a phone, one that isn't there says «مش متسطّب هنا»; her games keep the box when every app is off. Tests: `kid_ui.js` apps, `test_farida_kid.test_each_app_is_a_switch`.
  - **Her camera has a button (Dec 31, he said «عايزك تضيف لي فوق مع الزراير … على الشمال فوق مع الباور والمايك والسماعات واحد كمان للاكسسنج بتاع الكاميرا، بحيث لو قفلته فريده ما تقدرش تشوف الكاميرا», page 45):** the fourth button top left on every screen with her face (not the car's: no camera there). Closed = the camera is really off (no stream), the button is orange with a crossed camera, kept over a restart, nobody is taken for being there, no photo, the house cameras' key (his face) can't open, and she says so; only the button or his phone (`cam_on` / `cam_off`, state `cam`) opens it; a phone whose «face» switch is shut stays shut. `Senses.shut`, `FaridaCarControls.setCam`; tests: ctl_ui.js, test_farida_meet.py.
  - **A person's «الكاميرات» switch is one package (Dec 31, he said «فاوبشن الكاميرات كله باكج واحدة»):** open = the view (his face is the key) AND what the house's cameras catch comes up there by itself, on the home Wi-Fi; shut = neither (the page doesn't even ask, the house refuses). `farida_kidapp.NEED`, `_farida_events(tablet=False)`, seen.js `shutHere`; tests: test_farida_kid.py, kid_ui.js four.
  - **A person's phone is that person's copy (Dec 31, he held a girl's linked phone and its card greeted him; page 43, `kid.js` `me()` / `call()`, `morning.js`, the house's `me` in her settings)**: the day's card, her prompt and her
    thinking use the name / pet name of the one the phone is linked to, whoever holds it, never his; until she is known: no name at all. Test: `kid_ui.js` (`ONLY=hers`), `test_farida_kid.py`.
  - **A new build on its way is on her screen, the same in every app (Dec 31, he said: «تحفة … طبّقها على كل الـ apps»; 172, `upd.js`, `Updater.far`)**: «فريدة الجديدة بتنزل», the percent, a bar, the megabytes («12 من 75 ميجا»)
    and what is left at the real speed, then «بتتركّب». Only over her idle face (never a talk, a page, a game, a meeting, her sleep), and a finger puts it away for that build. Test: `upd_ui.js`.
  - **Every option of a person's Farida is a switch of his (Dec 31, his goal, CLAUDE.md rule 5; page 41)**: what ran on a person's phone with no switch has one now: `song` songs, `photo` photos, `apps` the apps (Plex …),
    `pray` prayer times, `sfx` sound effects, `dress` what she wears. Open by default (what the phones had); shut = her tools, her own doors and her chips for it. A new option ships with its key in `farida_places.SW`,
    its name in kid.js `MORE` and its row in his app («أماكني», the mobile thread). Tests: `kid_ui.js` («six …»), `test_farida_kid.py`.
  · EGYPT'S NEWS THAT REALLY MATTERS + THE EVENING BULLETIN (Dec 31: «عايز اعرف رؤس الاخبار المؤثره فعلا اللي بتحصل فمصر … عمرو اديب و شريف … تتعلم بيختاروا الاخبار المهمه ازاي»; «عايز نشره تانيه بالليل لو طلبت منك
    فالغالب هتبقي الساعه ٧ بالليل … لو قولتلك ايه الاخبار تبقي النشره المسائيه مش الصباحيه و يبقي فيها الاخبار المصريه دي … اكتر و متبقاش زي نشره الصبح»): every day the house gathers what «الحكاية» (Amr Adib) and «يحدث في
    مصر» (Sherif Amer) talked about (`shows.json`) and what most of Egypt's papers lead with (LEAD); the writer learns the KIND of story from them, not their entertainment. The evening one is made at 17:45, 14-16 stories,
    8-9 of them Egypt's, none of the morning's; it NEVER plays by itself, only when asked («إيه الأخبار؟» after 17:00 when it is ready; by day that stays a hello). `house farida news try / tried` = the choice alone, `news shows`.
    A FINGER ALONG THE SCREEN turns the stories («خليني اعرف اعمل swipe يمين و شمال فالشاشه عشان اتنقل بين الاخبار»): to the right the next, to the left the one before, as in the album. Tests: `test_farida_news.py` HisTaste, `news_ui.js` D.
  · THE REAL WAY, NOT A STRAIGHT LINE (Dec 29, build 155; he said «متعملش خط مستقيم بين 2 locations عالخريطه لكن ارسم path حقيقي بالوقت الحقيقي»): `farida_route.py` finds the quickest way on the streets of the house's own
    map (their kinds and one-way directions), in a process of its own; nobody outside is asked. It is on the TV, the tablet (`carmap.json` / `map.json` `way`) and his «أماكني» (`farida_where` people's `way`); km and minutes are the
    way's own, times the hour's crowd and what his real trips took (`farida_trips.json`, two numbers). It is not live traffic and never says so. A far place (Alexandria, the coast) has its way too: a wide band along the line, and far from both ends only the big roads; past 80 km the card shows the
    place alone and the words tell the road's km and time.
    THE CARD IS NEVER SILENT FOR SOMEBODY NEW (Dec 29, his try of one he had just added showed with no sound): everybody's lines are made ahead in her voice, whether their phone has spoken yet
    or not, and a line that is missing is made while the map is drawn (12 s at most); a card that still goes silent says so in the diag.
  · FARIDA TALKS ON THE YOUNG ONES' OWN PHONES (Dec 29, his words to their thread: «هيبقى خاص بيها هي … تتكلم معاها بشخصية حد كبير، ونفس الشخصية اللي على التابلت … الداتا دي كلها بتصب في مكان واحد …
    مش هيبقى عليه العاب او نجوم»; his yes on the phone the same evening): `farida/pal/` (one part for every such app; its README says what a shell adds) and `home-agent/farida_pal.py`. Each phone reads and
    writes the memory of its own one alone; no camera, no order to the house, no news, no internet info; the mic by a tap; she never hides that what they talk about is kept in the family's memory.
    Test: `farida/pal/tests/pal_ui.js`, `test_farida_pal.py`.
  · THE CAR'S APP IS CALLED «فريدة» TOO, AND ITS POWER BUTTON KEEPS ITS TWO TAPS (Dec 29, his answer in the car's thread: «دوستين يفضلوا، والاسم فريدة»). «فريدة كار» stays only as the project's word.
  · THE SAME CORNERS ON EVERY FACE OF HERS, AND A TAP ON THE BUILD NUMBER (Dec 29, his rules 8 and 9: «يبقي فيها نفس الزراير اللي موجوده ففريده تابلت فوق شمال و تحت شمال», «ال برامج كلها لو ضغطت
    علي رقم النسخه يدور علي اخر اصدار»): the car's box has the two rings (`rings.js`; its internet = the box's own bytes, `FaridaRings.net`) and its number looks for the CAR's own newest build
    (`updateNow(0)`, then `-1` = how it went), from the house's `/dist/` at home (rule 1), GitHub away. The young ones' part (`farida/pal`) has the three buttons and the two rings too.
    Tests: `car_ui.js`, `pal_ui.js`, `rings_test.js`. Tests: `test_farida_route.py`, `arrive_ui.js`.
  · THE GENIE GAME (Dec 29, build 154; he said «انسخ نفس طريقه الموقع ده … بس بطريقه فريده بحيث تلعب مع اللي فالبيت و تخمن الشخصيات … و خلي الشاشه تتحول زي جني طالع من مصباح سحري علي شكل فريده … و طلعلهم
    صور الشخصيات فالاخر»): `game-genie.js` (the guessing), `game-genie-w.js` (our own book: 344 characters, 149 questions), `genie-view.js` (the lamp, the genie with her REAL eyes, the card, the picture). Our own words and
    drawings, nothing of the site's. Never a prophet or a companion. What the house teaches her stays at home (`farida_genie.py`, mode 600, counts only in logs); a name of the family is never looked for outside. Pictures: Wikipedia,
    fetched once by the house, never in git. The ✕, the build number and the rings stay on the screen. Tests: `genie_test.js`, `genie_ui.js`, `test_farida_genie.py`; `house farida genie`.
  · HER VOICE CUT BADLY (Dec 29, build 153; he said «فريده صوتها بيقطع جامد مؤخرا عالتابلت»): the sound kept for «بتسمع اللي حواليها» (nobody writes it down since Dec 23) had filled its
    300 MB, and the page had every one of those files listed and measured each 10 s and at each heartbeat, in the middle of her talk too: the page stood still 2.35 s (`stall-2352.listen-109`)
    and her voice ran dry (14 holes, 14 stalls that day). KEEP: nothing the page calls may walk through files; `Hear` counts once, on its own thread, and keeps the sum; `listen.js` does nothing in
    a talk. A hole in her sound is marked in the talk's line: `hole-<ms>[.<what held the page>]` (no name = the internet). Tests: `hear_java_test.js`, `listen_test.js` 7b, `engine_test.js`.
  · A TV THAT IS OFF IS WOKEN FOR THE MAP (Dec 29; he said «المفروض تشغل التلفزيون لو مطفي», and asked for which: «في التجربة والحقيقي»): الوصول / المشي / قبلها بـ 5 كيلو / «جرّب»: the TV
    wakes, shows the card, and goes back to sleep after it; left on when somebody opened something or watches meanwhile; a clip, the cameras or the stars board on it are waited for; the
    photo screensaver = the TV is on, and stays. In «متزعجنيش» (his switch) a real one leaves it off, his try doesn't. `_tv_arrive_wake`, `_tv_arrive_back`. Test: `test_farida_car.py`.
  · HIS TRY SAYS THE TRUTH (Dec 29, build 153; he said «تجربه الاماكن مش شغاله»: the tablet had shown it, the TV was off, and nothing told him which): the tablet tells the house that the
    map is on its screen or why not (`carplace.json?on=<id>&no=<why>`), and «جرّب» answers with that, waited for 12 s; no word from it = «مش مؤكد». Tests: `arrive_ui.js`, `test_farida_car.py`.
  · WHERE THE TWO OF THEM ARE (Dec 29; he said «في التاب بتاع اماكني … شاشة بتوضح الخريطة والشخصيتين موجودين فين على الخريطة بالنسبة للبيت، وتجيب الكرنت لوكيشن
    بتاعهم واخر مرة جاب اللوكيشن من كام ساعة»): his app's «أماكني» asks `farida_places` `{where:{w,h}}` → `farida_where` {map, home, people} (`farida_places.where`, `farida_map.many`):
    dots on the house's own map, never a point. The house keeps ONE last place each, in RAM (600), two days at most; never a log, never ntfy, never the tablet. HERS only after a
    second yes on HER phone (`map: true` in her fix; her first yes was for the announcements), gone when she takes it back or his switch goes off. Test: `test_farida_where.py`.
  · TWO MINUTES, not four (Dec 29: «وقت الوصول أو المغادرة بعد 4 دقايق كتير قوي، كفاية دقيقتين»): `farida_places.HOLD` / `HOLD_OUT` 120 s for both of them, by a timer (a minute more only when the phone had been silent for over a minute and a half: its next word may cancel it).
  · On the home Wi-Fi he is at home whatever the phone's GPS says (Dec 29: he tried a made-up place from home and nothing was said). To try one: «جرّب» in «أماكني» (op `farida_place_test` {place, kind, who}): the real card and voice, on her tablet and on a TV that is on; nothing of where he is changes.
  · HIS WIFE'S PHONE THE SAME (he said «نفس الابديت دوت … على الابلكيشن اللي على موبايل» hers «… لو دخلت مكان من الاماكن المتسجله او خرجت منه يعمل نفس الاناونسمنت بس لهبه»): the same places, «ماما داخلة على …» /
    «ماما خارجة من …», `farida_fix(obj, lan, "her")`; never his picture on her card. He controls all of it from his own app (he said «موبايلها مش بيتحكم فاي حاجه بخصوص الـ location … التحكم الكامل من farida mobile app»): «أماكني» op farida_places, `her_arrive_on` / `her_leave_on` / `her_*_text` per place, `{her: {on}}` for her phone as a whole (`farida_fix_her`). No setting on her phone; she agrees once on it and gives Android's permission herself, and it shows there while it runs. Tests: `test_farida_car.py`, `test_farida_map.py`, `places_test.js`.
- He arrives, the house shows it (he said Dec 26 «لما اوصل لاي مكان يتفتح خريطه علي ال TV و ال Tablet فيها Pin بصورتي و فريده تتكلم تقولهم … بابا فالبيت … بابا فالشغل … بابا بيشتري الطلبات»; the look he chose: Google Maps' light default view, HIS PHOTO in the pin, a white card «بابا وصل البيت» with her eyes): the box sees a drive of 1 km+ then 2 min standing (`CarArrive.java`), home / work («هنا البيت» / «هنا الشغل», kept on the box) or the place's name; the NAS keeps his last arrival in RAM only (6 h, `farida_car.arrive`, GET `/farida/carplace.json` for the paired tablet), her tablet says the line; the map on the tablet (act «map») and the TV are their threads'. The map is drawn at home from OpenStreetMap in Google's colours (no Google service, no paid API); his photo lives on the NAS only, never git. Test: `test_farida_car.py` (arrivals).
  Built in 139, on his own yes in the tablet's thread («شغّل خريطة الوصول»): the tablet's screen is `arrive.js` (act `map`; 20 s, then her face; the light day map drawn from lines, his
  picture in the pin, the white card with her eyes; she says the line; silent = the picture only; never asleep, in a meeting, or where the tablet is away with him). His three places come
  from the house's one copy (`CarPlace.at`), the shop says «بابا بيشتري الطلبات». The map is the house's own (`farida_map.py`: all of Egypt from OpenStreetMap, once, ≈ 90 MB in /data,
  `house farida map get` / `map`), so no map service learns where he is (only a place that isn't his gets its name from the box's own Geocoder). His picture: `house farida pin`, kept in
  /data (600), never in git or a log. The place itself stays in RAM 6 h. The TV (Dec 27): `farida_tv_arrive` calls `tv arrive` with /arrive/<a key for this arrival, 5 min>/map.json + pin.jpg (home Wi-Fi door only);
  the map's lines need Claude TV 24, before it the pin and the card alone. Tests: `arrive_ui.js`, `test_farida_map.py`, `test_farida_car.py`.
  uninstall loses it. The QR shows only where `tsOk` was never set, so a QR on a box he had signed in on = the app's data is new (the tablet's Farida was on it before «فريدة كار»): one more sign-in.
- He said: «عايز فريدة تشتغل في العربية وأنا سايق علي جهاز ال carlinkit اللي عندي». His Carlinkit is an Android box
  (Carlinkit TBox Ambient, model CPC200-TBOX, 5 V 1 A over USB-C; Android 13, Snapdragon SM6225, 8 GB RAM, 128 GB; full Android, apps install on it; its picture
  reaches the car only over Android Auto / CarPlay, no HDMI), so she runs on the box itself, like on the tablet.
- What he wants (Dec 26): talk and answers by voice; the house's things (its tools, and who is at the door / a problem
  at home); her face and eyes on the car's screen, calm. «و حجات تانيه اضيفها بعدين». The box has its own SIM.
- His full ask (Dec 26, «عايزها تبقي ال car companion بتاعي اللي بيفهمني حتي من غير ماتكلم»):
  1. Full control of the box, to carry out his orders.
  2. Longer spoken orders, carried out: «أنا مروّح» = Google Maps navigating home.
  3. A channel to the house: talk with the people at home through the TV or the tablet.
  4. His apps by voice (Spotify or others), his songs, then back to the map by itself, so he never fiddles while driving.
  5. Calls by voice: «كلّمي <someone>» for his family (the names and numbers live on the box / NAS only, never git).
  6. Later: the dash cam, his picture to the house on the tablet / TV.
  7. Where he is, to the house by itself on the TV and the tablet: a map with his last place and «بابا وصل هنا الساعة
     كذا»; when he leaves work, when he gets near home.
  8. She understands him even without words: she acts on what she sees happening (leaving, coming near), not only on orders.
- She lives in the BACKGROUND (he said Dec 26, «تفضل صاحية وموجودة في الbackground … وما تطلعش على الشاشة غير لمّا أنا أطلب»):
  when she opens Maps (or Spotify, or anything) that app has the screen and she stays awake behind it, hearing him; she
  comes to the screen only when he asks her to. When the car starts she is the first thing on the screen, a greeting
  (he sets the Carlinkit's own «open this app at start» to her).
- Her name heard at any time (he said Dec 26): she wakes at once. Nothing else open → she comes to the screen. Maps (or
  another app) open → she answers by VOICE only and Maps keeps the screen. «وريني وشك» → her face comes out, whole screen.
- Messages to the house (he said Dec 26): he says a message for the people at home / the kids, she records it IN HIS OWN
  VOICE and it plays on the TV's and the tablet's screen, with a map and a pin where «بابا» is now, or the last place
  the car reached before the box turned off.
- His answers (Dec 26): calls go out from THE BOX'S OWN SIM (its number, its credit); his music is Spotify (installed on
  the box, he signs in once himself).
- Brightness in the car (he said Dec 26 «فريده شاشتها معظمها اسود فعليةال اضاءه عالاخر»): full brightness is fine there too,
  her screen is mostly black. What must never happen in the car is her taking the box's HOME (the Carlinkit launcher and
  Android Auto's screens stay the box's).
  From build 123: full light on HER OWN screen only; behind the map the box's own brightness holds (the map is not black at night).
- Behind the map (build 123, core side): in the car her WebView is always told it's visible, so Ears, the name check and the voice line go on behind another app; no native
  listener. KeepService (targetSdk 28: no microphone type needed) keeps the mic as long as it was started while she was in front: one start by the box or by him, then she may go behind.
  A process that fell behind the map has no mic till she is in front again. `my_face` (show / hide) is «وريني وشك»; her name brings her out only when `Car.top` (the front app's
  package, to be filled by the car's hands) is the box's own home; unknown = voice only. No other sound of hers is stopped or ducked there. Test `car_ui.js`; NOT tried on the box yet.
- How it is built (my design, Dec 26): «Farida Car» is its own APK in `farida-car/` (com.claudecall.faridacar, the
  keeper grows into it), because the car needs native parts the tablet never will (an accessibility service to drive
  the box's apps, calls on its SIM, the place, media control). Her face and voice are NOT copied in git: `face.js`,
  `live.js`, `voice-core.js`, `config.json` are copied into its assets at build time, as the tablet does. The NAS side
  is a `farida_car_*` section of agent.py with `/car/*` routes and the car's own key; the tablet's code is not touched.
- Safety first while driving: voice first, nothing that needs his eyes or hands (no games, no photo album, no cameras
  moving on the screen while the car moves), big and calm on the screen.
- adb on the box (Dec 26): the Dynabook is paired over Wireless debugging (scrcpy 5.1 there, `winget`); the box's own
  screen is only on the car's display. Its firmware turns USB AND Wireless debugging OFF at every boot, and it rebooted
  once while scrcpy tried to take its sound: use `scrcpy --no-audio`; adb is for the first install and checks only,
  what keeps her going must not need it (her own reports to the NAS, updates through PackageInstaller).
- The house's tools from the car (he chose Dec 26): THE CAR ITSELF IS THE KEY (its own paired key on the NAS, like his
  phone), since the box has no camera for his face; she runs them by his voice, and a risky one asks «أكيد؟» first.
- The box tells nothing of itself: `ro.product.model` «Bengal for arm64», maker QUALCOMM, device `bengal_515`, screen
  800x480 at 178 dpi, landscape; no camera of its own. So she knows she is the car's by the NAS (the key it paired as
  «car»), never by guessing the model.
- The debugging keeper (he asked Dec 26 «يفتح ال usb & wireless debug automatic»): `farida-car/keeper`
  (com.claudecall.faridacar, `dist/farida-car-keeper.apk`) turns USB and Wireless debugging back on at boot, when
  opened and whenever they go off; it needs `adb shell pm grant com.claudecall.faridacar android.permission.WRITE_SECURE_SETTINGS`
  once. Wireless debugging still lets in only a computer paired by its code (the Dynabook). Its job is
  inside her car app since build 121 (`CarDebug.java`), the same package, so her app took its place on the box; the file
  `dist/farida-car-keeper.apk` is gone since Dec 30 (he said «ادمج برنامج العربية التاني جوه فريدة»): ONE app on the box.
- The car's screen (demo `farida-car/demo/index.html?s=idle|listen|speak|door|confirm|offline`, her own face.js): the
  eyes in the middle, one line of what she said in big letters under them, one big mic button, a small card for what
  happened (green done, amber the door, red needs his «أكيد»), the house and the internet as two dots with words.
- **Build 121 (25.0), her app there** (he said «ماشي» on the phone, Dec 26). The house: `home-agent/farida_car.py`. A second Farida is let in only in the 10 minutes
  after `house farida pair car`, from the home Wi-Fi, by her own key (the first new one; its hash in /data/farida_car.json, 600); `house farida car` = her state,
  `car forget` = out. `pair` (the tablet's) closes that window and the car never becomes the tablet. She may ask for her settings, the house's state and reports,
  her name's second hearing, an answer from the house; everything else is 403. **Orders to the house (cmd / devices) are still refused in this build**: «the car is the key»
  above opens them in the next one, once he has said it to this thread too (anybody who rides in the car could give them). Nothing of hers touches the tablet's place, numbers, problems or reports; nothing said in
  the car goes to the voices (to the memory: since build 156). An unknown Farida gets the weather and no more, and is never taken for the tablet.
- The app: home.json's `role: "car"` (now asked with her key) is kept by `Car.java`; from then the page gets only the parts in `Car.KEEP` (a new part is out of the
  car until its name is put there): eyes, ears, voice, 800x480, no buttons, the whole screen = one tap to call her, the box's own brightness (never forced to
  full: he drives at night), no camera asked for, no wallpaper, awake at night too. Her words: `carRules()` in `voice-tablet.js` (talk only, one short
  sentence, never «بصّ» or «دوس», an order = «لسه ماقدرش من العربية»), tools `house_status` + `stay_quiet` only. Her name's checks over the SIM: 40 at once, 600 an hour (build 132; 8 and 40 before made her deaf in a minute).
  Tests: `farida/tests/car_ui.js`, `home-agent/tests/test_farida_car.py`. Not tried on the box itself yet (its mic, speakers and Android's call mode).
- **Build 125 (25.4), her hands in the car** (his words of Dec 26: «لما اقولها انا مروح تفتح ال google maps»، سبوتيفاي، «كلّمي بابا ماما»; written by farida-car, reviewed and merged by farida-tablet): tools
  car_go / car_music / car_app / car_call beside my_face and house_status, in the car only. `CarHands` tells `Car.top`, so her name over the box's own home brings her face, over the map her voice alone.
  Calls, contacts and location are granted on the car's box only: after an adb install the house takes them back off the tablet (`FARIDA_CAR_PERMS`). Orders to the house stay closed till he says so.
- **Build 122 (25.1), before she becomes the box's device owner** (asked by farida-car, Dec 26): home.json now says `role: "tablet"` too, to the tablet's own key. `Car.tablet()` =
  that word, or a tablet of before 122. Without it she takes nothing of the device: not its home screen (Carlinkit's launcher and Android Auto stay), not its brightness
  or screen time (glare at night), no wallpaper, no apps, not its Wi-Fi (Android Auto's own way), and she doesn't open herself over it at a start. So the first minute on
  a new box, before the house has answered, is safe with no hint from adb. «car» gives back a home she took before.
  Behind the map or Spotify she never comes back by herself (Away, the ":ts" watch, a start of the box), never pauses what plays, and a dark screen never mutes it; «back» leaves her. Her silent updates (Updater, device owner) are the same in the car.
- Away from home she reaches the NAS through Tailscale inside her (as on the tablet). Her pairing today is ONE tablet
  (TOFU in `/data/farida.json`): a second device needs its own key, asked for in the tablet thread.
- No locations, home coordinates, names or plates in git or logs. No new sound without his OK.
- Dec 28 «أماكني» on his phone (he said «عايز السيتنج بتاع الاماكن ديت موجوده عندي على فريده موبايل»): her settings card
  has the page (`placesOpen`, op `farida_places` of the tablet thread's `farida_places.py`): the list with her two lines, an on / off
  switch each (off with no point), add by a Google Maps link or «أنا هنا دلوقتي» (the phone's fix, < 150 m, < 10 min, goes straight
  to the house and is kept nowhere on the page), set the point of home / work / shop, rename and delete (asks first) only his own.
  Test: `web/tests/places_ui.js` (also checks no point stays on the page). The phone telling the house it arrived: later.
- Same day, later (he said «كل مكان يبقى عنده 3 اختيارات، اختيار وصول … واختيار أبلّغ عند المغادرة … واختيار أحط فيه اللينك … وكل
  option فيهم ليه رسالة … automatic … أو custom … اكتر حاجة صادقة في المكان هو الموبايل بتاعي، لو مش available يبقى بقية الحاجات»):
  each place: «أبلّغ لما أوصل» / «أبلّغ لما أمشي», each a switch + its own words (empty = automatic, shown as the placeholder), and
  its own link / «أنا هنا دلوقتي». APK 49 `PlaceWatch`: the phone sends `farida_fix` {src phone, la, lo, acc, age} by itself
  (moved 100 m / 2 min, or every 15 min; retries 30 s→8 min), to the house's Wi-Fi only while the house answers there, else
  Tailscale; never ntfy, kept nowhere. Needs «Allow all the time» (the page's «اسمح»); (Dec 29: the off switch REMOVED, his rule 7, his own example «a button to stop sharing the GPS»). The house
  (tablet thread) judges: the phone first, else the tablet, else Farida Car; one arrive / leave for all. Test `places_ui.js`.
- APK 50, Dec 28 (he said «كل الapplication يبقى الinstallation بتاعها من جواها على طول»; no APK in the chat ever again): the
  phone app installs its new version from inside itself (`Updater`: PackageInstaller, USER_ACTION_NOT_REQUIRED). Silent once
  the app is its own installer of record (getState `installer` = "self"); until then Android's ONE tap is shown when he opens
  the app (`confirmIfPending`, also at once if the app is in front), never as a pop-up over his work; the «new version» card
  calls `checkUpdate`, never a link (`apk_upd_ui.js`).
- Dec 29 (he said the pushed updates still ask him to install): the phone app tells the house, once each opening (at most
  each 10 min), its build, UI, who installed it and a version waiting for his tap (`phone_app`, memory only); the house's -diag says
  «phone app: vN, installed by X = updates itself / Android asks him at each update». Test `tickets_ui.js`.
- Dec 29: the prompt on each pushed update is Google's Play Protect scan (he told it). Agreed «قلل»: few phone APKs (web UI
  first; native changes gathered into one APK every few days; urgent only on his word); the rule is in CLAUDE.md «Shipping a new APK».
- Dec 28 «البلاغات» in Farida's tab (his ask: everything he tells her gets a number and a table of what is done, «integrated
  مع الموبايل»): `ticketsOpen`, ops of the tablet thread (`farida_tickets`, `farida_ticket_add` {text, k fix|new, rid one per
  press}, `farida_ticket_back` {n}); home Wi-Fi / Tailscale only; the counts with the house's words, blue / amber / green /
  grey, «رجع تاني» light red, always with the word; his words shown, never logged. Test `web/tests/tickets_ui.js`.
- Dec 28 night «أماكني» for his wife too (he said «التحكم الكامل من farida mobile app»; her phone controls nothing of it): a
  switch «مكان موبايل هبة» with when her phone last spoke to the house, and per place her own arrive / leave switches and
  words beside his (`farida_her`, `her_arrive_on` … of the house); an older house without `farida_her` shows nothing.
  APK 51: the page says what HIS phone itself did (last location sent to the house, failures and why; no place shown),
  `getState.placeWatch`, and `farida_fix` carries `vc` / `inst` so the house knows which build runs. Test `places_ui.js`.
- APK 52 (Dec 28 night, the tablet thread: «بابا داخل على …» needs a fix every 2 minutes while he drives; APK 54, Dec 29: every 55 s moving, a fix asked each 30 s, since the house says «وصل» after 2 minutes): ListenService also
  takes the `location` FGS type (FOREGROUND_SERVICE_LOCATION) only with his switch and «Allow all the time» (`withPlace`,
  re-checked on the main thread when he allows it / opens the app); any refusal leaves it specialUse, so the calls never hang
  on it. With it PlaceWatch asks a fix a minute (balanced). Fable read it: nothing breaks the calls; its note that the
  throttling may be Doze / quality, not the type, is measured by `placeWatch.got` / `fg` on the «أماكني» line.
- Dec 28 «أماكني»: each person has his own colour (he said «خلي كل شخص فالاماكن ليه لون مختلف»): him blue #5aa9ff, Heba violet
  #b48cff (`.fplwho`, never red / green); a new person gets a new hue the same way.
- Dec 28 «أماكني» (he said «كل شخص ف اماكني ممكن ارفعله صوره و كمان ممكن اعدل اسم اللوكيشن»): a round photo for each person
  (a tap picks it from the gallery, a long press takes it away), kept ON THIS PHONE ONLY (`cc_pplpic`, 192 px), never sent to the
  house, git or the internet; APK 53 opens the gallery for the page (`onShowFileChooser`). Every place can be renamed, home /
  work / shop too (only his own added ones can be deleted). Test `places_ui.js`.
- Dec 29 «جرّب» in «أماكني» (his fake GPS from home could not show the news: the house trusts its own Wi-Fi): under each person,
  «داخل عليه / وصل / مشي» sends `farida_place_test {place, kind, who}` (the tablet thread's op): the same news on the TV and the
  tablet without moving; the house's answer shown as it is; one try each 75 s (the house's limit). Test `places_ui.js`.
- Dec 29 FARIDA'S TAB TIDIED (he said «الكنترول بانل … بقى مليان حاجات كتيره قوي … محتاجه ترتيب … الحاجات اللي فيها ستاتستيك او
  تقارير … تدخل في زرار واحد … شكله الطف»): on the tab only her state, the quick grid, «قولي حاجة بصوتها», then SEVEN TILES two a row
  (`#ftiles`, arrangeable): لوحة النجوم · العبي معاهم · الناس اللي تعرفهم · أماكني · البلاغات · التقارير (النهارده + الاجتماعات +
  بتتعلم + شخصيتها وذاكرتها) · إعداداتها (أوضاعها والإعدادات + تجهيزها). A tile opens its page; the parts behind it are the old
  ones moved into the page while it is open (their buttons keep working, a refresh shows inside it, they go back when it closes).
  A new thing in her tab goes INTO one of these pages, never a new row on the tab. «جرّب» shows only on a place with a saved link
  (the page says so). Fable read it (4 points, all done). Tests `farida_tab_ui.js` (+ `ftile.js` for the others).
- Dec 29 WHERE HE AND HEBA ARE, ON A MAP (he said «في التاب بتاع اماكني عايز يبقى فيه شاشة بتوضح الخريطة والشخصيتين بابا وهبة
  موجودين فين على الخريطة بالنسبة للبيت، وتجيب الكرنت لوكيشن بتاعهم واخر مرة جاب اللوكيشن من كام ساعة»): at the top of «أماكني» a map
  card (`#fplmap`, `PlaceMap`): the house's own map (its tiles, drawn like the tablet's arrival map), the home, «بابا» blue and «هبة»
  violet with their photos (`cc_pplpic`), a dotted line to the home from whoever is away; under it a line each: where (في البيت / في
  <place> / how far and how long by car) and «آخر مكان من … · من الموبايل/التابلت/العربية» (amber and grey pin after 3 h). A tap opens it
  full screen; ↻ and every minute while open. The house answers `farida_places {where: {w, h}}` with `farida_where {map, home, people}`
  in the PICTURE'S DOTS ONLY: no lat/lon ever reaches the phone (the house side is the tablet thread's: farida_places / farida_map).
  An older house sends nothing and the card stays hidden. Test: `places_ui.js`.
  His phone's own sender (PlaceWatch) has never reached the house («house answered 0 (Wi-Fi)», a connection error it doesn't name):
  until the next APK says why, the page sends the phone's fix itself (`FaridaTab.fixWord`, the way all its commands reach the house)
  when the app opens or comes back, every 2 min while «أماكني» is open, only with «allowed all the time» and his switch on; nothing kept.
  Dec 29 later (he said «مش لاقي مكان أغيّر منه صورة كل شخص على الخريطة … زرار جرّب … مش ظاهرة … مش شايف الخريطة» and «كل مكان …
  لوجو … بالضغط على الايكون»): the map card ALWAYS shows (an older house: «الخريطة هتظهر هنا أول ما البيت ياخد التحديث بتاعها»);
  each person's row has the photo (tap = upload, long press = off) and «غيّر الصورة»; EACH PLACE'S ICON is its logo (tap = upload,
  `cc_pplpic` "pl:<id>", on the phone only): the home's logo is the home pin on the map, a place's logo stands by whoever is in it.
  ONE «جرّب» card right under the map (place, who, «داخل عليه / وصل / مشي»); a place without a saved point says how to give it one.
  Dec 29 evening (he said «ضيفلي شخصين كمان للاماكن», the house's side by the tablet thread): «ناس تانية من البيت» card, up to four
  (k1..k4): a name (kept on the house only, never git / tests / logs), girl / boy, on / off, «كود الربط» (6 digits, 10 min, typed in
  their phone's app on the home Wi-Fi); on each place their two switches + words like Heba's (`k1_arrive_on` …); on the map their
  colours k1 #ff8fd0 · k2 #4fd6d2 · k3 #ffd166 · k4 #c7d2e8 and photo (on this phone only); «جرّب» takes them too.
  Dec 29 ~19:50 (he said «الصور اللي برفعها للشخصيات والأماكن مش بتظهر على الشاشة»): every photo / logo now ALSO goes to the house
  for the TV and the tablet (`{pic:{k, jpg}}`, through the home door / Tailscale only, never ntfy; 360×360 JPEG): what the house
  lacks (`farida_pl_pics`) goes one by one when «أماكني» opens, a change or removal at once («ظهرت على الشاشات» only on the house's
  result), a failed one waits in `cc_pplpic_dirty`; an older house gets nothing.
- HIS BULLETIN IN THE CAR (he said Dec 31: «عايز اوبشن لما اقول لاي فريده شغليلي النشره عالعربيه تشتغل بالظبط زي نشره التابلت بس علي العربيه»):
  the very same bulletin as the tablet's (`news.js` is in the car's `Car.KEEP`, its tool `news_bulletin` is the car's too), played on the box, only when HE asks
  (the box has no camera: never by itself in the morning; never the cameras' part, never the house's private part: `FaridaHis` isn't in the car).
  Asked from ANY Farida: in the car itself («شغليلي النشرة») it plays there; said to the tablet («… عالعربية», tool `do: car`) or to the phone's / anyone's Farida
  (the words reach the house as an order: `farida_car.news_said` / `news_order`, hooked in `handle()` beside the TV's), the house puts `news_on` on the CAR'S OWN
  list (`farida_car.ACTS`, its conf.acts, never the tablet's; ids are ms so a house restart never goes back), the box takes it within 20 s and plays it; «اقفلي النشرة في
  العربية» = `news_off`. The car not seen for 2 min = «فريدة اللي في العربية مش شغالة دلوقتي» (nothing waits for later). «قناة العربية» is a channel, never the car.
  Tests: `test_farida_car.py` CarBulletin, `car_ui.js` (her tools, the bulletin's paths are hers).

## فريدة on Koky's phone (he asked Dec 29, thread «Farida Koky»)
He said (to the main chat): «… وستريك جديدة تانية منفصلة اسمها فريدة كوكي … جهز لي الاي بي كي فايل اللي هيروح لموبايلاتهم», and «خليه بيفولو نفس
الانستراكشن اللي بتستعملها في بقيه الابلكيشن كلها … نفس شكل الايكون، نفس الاسم فريده، نفس البوشنج ابديتس … التيلي سكيل يبقى امبيدد».
- Its own app `koky-phone/` (com.claudecall.koky, built from Heba's `board-phone` as the template, never changing it): the glossy Farida icon (the master
  ic_launcher), the label «فريدة», the same signing key; dist/koky.apk + dist/koky-version.json (a HIGHER versionCode + sha256). It UPDATES ITSELF like
  Heba's: `UpJob` hourly with the app closed + when she leaves it, USER_ACTION_NOT_REQUIRED, never over her screen; a tap on its build number looks now.
  Build 1 was the one file sent in the chat (he asked for it); never again an APK in the chat.
- Its own Tailscale (`tsn.aar` referenced, `TsService` in ":ts", node «farida-koky», control port 47249; Heba 47239, «Farida Layan» 47259); the house
  first on the home Wi-Fi; its login is a QR he scans from his own phone.
- Let in by the code of HER row in his «أماكني» page (`farida_places.more_pair`, only=place); the app sends `kid: 1`, so a stars-board code never lets
  it in (`_board_post` refuses). The page reaches only `/board/pair` and the GET of `/board/v.json` (MainActivity's bridge refuses the rest).
- NO STARS AND NO GAMES ON HER PHONE (Dec 29, he said «مش هيبقى عليه العاب او نجوم … الحاجات دي للولي بس مش لكوكي»): build 2 took the stars away; her page
  reaches `/board/pair` alone. Her place after ONE yes for the place and his map together, in words, made with her father; on / off is his. A 403 on her
  place (unlinked at the house) forgets the link and stops it. (`_board_get` still answers a young one's key with her own board only, for Layan's app.)
- WHAT IT IS FOR (Dec 29, he said «بيتكلم معاها وبيهزر معاها … هيبقى خاص بيها هي … كلكم مربوطين … الداتا دي كلها بتصب في مكان واحد … تتكلم معاها بشخصية
  حد كبير، ونفس الشخصية اللي على التابلت البروفايل بتاعها»): Farida herself on her phone, hers alone, talking and joking with her as a grown-up, the same
  Farida and the same profile of her as on the tablet, what she learns of her going to the one brain in the house; and her place. Asked of the tablet thread
  (a Farida build for her phone, like «فريدة كار»), not built yet.
- A TAP ON THE BUILD NUMBER LOOKS FOR AN UPDATE, as in Heba's app (he said Dec 29 «سيبها زي تطبيق هبة», and asked it told to the main chat for every app with Farida's face): `upNow`, test `page_ui.js` «ver».
- ITS UPDATES COME FROM THE HOUSE AT HOME (Dec 29, rule 1 of every Farida app): build 3 (shipped as 4: for a few minutes dist held build 2 under the number 3, which a phone would have marked «stuck»), `Updater.house`: on the home Wi-Fi (the /24 the house was found on) `/dist/koky-version.json` + `/dist/koky.apk` from the LAN door first; GitHub only away or when the house doesn't answer.
- FARIDA HERSELF TALKS WITH HER (build 5, his yes of Dec 29; `farida/pal/`, the tablet thread's part, copied in at build time): the page is served from the app's assets under `https://farida.app/` (never file://: the voice's sound module is refused there), the mic alone to its own page after Android's question, the bridge lets only GET `/pal/me.json` + POST `/pal/talk` / `/pal/note` beside the pairing, the screen stays on and no update goes in while she talks, the talk ends when she leaves the app. Her face fills the screen once linked; the place's and Tailscale's cards show over it only when they need a hand. His rule 9: the tablet's buttons top left (off two taps = `Nas.quit`, mic, sound) and the two rings bottom left (`Nas.net` = this app's bytes today); the app's cards start below them, the build number sits bottom right (page_ui.js checks nothing of the app touches them). Built and tested (page_ui.js); shipped only after the tablet thread's word.
- NO FULL CONTROL (his rule 10, Dec 29): her app only gets better at what it already does (talk, place, updates); no new control or feature without his word, at night too.
- ONE VERSION NUMBER (his rule 11, Dec 30): build 161 took tools/next_version.py as versionCode and versionName; the page shows «الإصدار N» + «✓ آخر نسخة» only at the RELEASE number (the highest versionCode of every app's dist file: the house's five at home, all on GitHub away; `Nas.latest`, asked on every open), else «فيه أحدث: M» in amber (build 163). This build also shipped the talk (build 5's work, never shipped under 5).
- AT HOME THE LAN DOOR ALONE (his rule of Dec 30 for every app): `Nas.call` on the house Wi-Fi (the /24 the house was found on) uses the LAN door only, never Tailscale; a new network looks for the house at once (`Nas.netChanged` from `Ts.watchNet`); on a Wi-Fi where no house answers (the same /24 elsewhere) it goes to her Tailscale.
- HER TAILSCALE ADDRESS IS NOT TAKEN FROM WHOEVER ANSWERS (Dec 30, the main chat): `/cc/ping` on a Wi-Fi's /24 sets `ts` only the first time; after that a different one replaces it only when the saved one no longer answers as the house through her own Tailscale and the new one does (`Nas.tsTake`).
- HER SCREEN COMES FROM THE HOUSE (Dec 30, the main chat on his core rule; in the first release ≥ 165): the house keeps her page and Farida's talking part (`home-agent/kid_ui.py`, RAM only, by ETag from GitHub) and serves them at `/cc/kidui/koky/…`; the app (`Ui.java`) takes a whole new set, checked file by file, and shows it from the next open; the APK's assets are the fallback. The list of files and their sha256 comes the way every call goes (the LAN door at home, never Tailscale there: his rule of Dec 30; her Tailscale away), SIGNED by the house for her phone (HMAC with the hash of her key it keeps, over a nonce and the list; `kid_ui.get` `?n=&k=`), so whoever else answers on a Wi-Fi can't hand her one. `koky-phone/ui.json` is written by `python3 tools/kid_ui_release.py koky-phone [--min N]` AFTER the tests: a file another project changes on main (farida/pal, face.js, live.js) reaches her only when this thread tests it and runs the tool again; a list that no longer matches main serves nothing (a phone keeps what it has). `min` = the lowest APK the page works with. A set whose page doesn't come up (no `uiOk` with her face and talk, twice) is dropped for a day; a new APK shows its own screen first. Reviewed twice by Fable. Tests: `test_kid_ui.py`, `page_ui.js` (ui.json released for koky-phone's own files).
- APKs AS RARE AS POSSIBLE (his core rule, Dec 30): a change to her app goes to the house side (farida_pal.py / farida_board.py) when it can; her page and the pal part are inside the APK, so a change to them waits for a release, and a release is only for native work that truly can't wait.
- THE NUMBER ALONE (his word, Dec 30): her screen shows only «الإصدار N», no ✓, «آخر نسخة», «فيه أحدث» or «·»; the tap still looks and installs (in the next release).
- RELEASES (his rule 11, Dec 30): a «release N» from any thread = her app built again at N (even with no change), dist pushed, «N shipped» answered; never a number of her own. Build: `ANDROID_HOME=/root/sdk CC_KEYSTORE=<scratch>/cc.jks ./android/gradlew -p koky-phone assembleRelease -PversionCode=N`, then dist/koky.apk + dist/koky-version.json.
- The name «كوكي» stays in git as it is (folder, package, dist): he said Dec 29 «سيب كوكي زي ما هو», asked because the repo is public; her real name never goes there.
- Tests: `koky-phone/tests/page_ui.js`, `home-agent/tests/test_farida_kid.py`.

## فريدة's stars board (he asked Dec 24, thread «Farida Naughty Board»)
He said (by voice): «عايزك تعملي لي board على التابلت بتاع فريدة … لوحة كمان، تبقى بعد اللوحتين اللي موجودين بتوع الطقس والساعة … لما بتعمل حاجة صح
بادّيها نجمة، لما بتعمل حاجة غلط بادّيها X، ولما تدوس على كل نجمة أو X أنتِ تنطقي لها السبب … التحكم كله من الموبايل من عندي»; then «كل ما تاخد نجمة تعملي صوت
… تشجيع … كل ما تاخد اكس … زي كلمة يي كده»; «تقولي لها مثلا عملتي الموقف هنا حلو او موقف هنا وحش عشان تفكريها بس»; «ريست اسبوعي كل يوم سبت الساعة 12
بالليل»; «تأثير بيوضح التوتال اماونت: لو رايحة في اتجاه النجوم فرحة … ناحية الاكس زعل»; «كل ما التابلت يعمل detect لوشها يطلّع لها البورد ديّة، ويقول لها
الحصيلة … ويدّيها نصيحة … ويرجع تاني للشاشة بتاعة الوشوش».
- The board lives on the NAS (`home-agent/farida_board.py`, `/data/farida_board.json`, mode 600, written only on a change or a new week).
  The tablet only READS it (`GET /farida/board.json`, `_farida_gate`: home Wi-Fi + Tailscale); nothing on the tablet changes it: no
  button, no voice tool; the `farida_board*` devices ops refuse `_farida` (her own house tools) and anything not home Wi-Fi / Tailscale
  (the name and the reasons never go through ntfy). Test: `home-agent/tests/test_farida_board.py`.
- The tablet (`farida/app/src/main/assets/board.js`, plug screen «board»): its icon on the right of her face's screen (build 99, 24.76) or a swipe left on the weather = the board, a swipe right = the
  weather back (app.js keeps clock ↔ weather). Stars (gold) and X (coral), the week's counts; the week's feeling: more stars = a smiling sun,
  warm light, falling star sparkles; more X = a grey cloud with rain, cold light; even = a sun half behind a cloud.
  A tap on a star / an X: the reason shows big and she says it in her voice, kindly, to remind her («… النجمة دي عشان … برافو» / «… الـ X
  دي عشان … المرة الجاية هتعملي أحسن»): Talk (her Gemini voice) when it can, else the tablet's own voice; silent mode = written only.
  A new one from his phone (Dec 25, he said «لما [بنته] تستقبل نجمة او اكس تفتح مباشره اللوحه علي التابلت و تعمل الصوت المناسب و تقول سبب النجمه او الاكس
  و تقفل تاني و تكمل اللي فريده كانت بتعمله»): the board comes AT ONCE, over the clock, the weather, another screen of hers or a talk; yay / aww, then she
  says each new one's reason (three at most; in the talk she is in if one is open), the board goes and what was on comes back (the same screen, kept if
  his phone kept it; her face). It waits only for the screen off, a meeting, an app or a song over her, a game in the middle, and the night; a second one
  that comes meanwhile follows the first (`arrive` / `now` / `back` in board.js, test `board_ui.js` «over the clock»). Before Dec 25:
  the board comes by itself (not in a meeting, a talk, another screen of hers or asleep: then when she is free),
  the new one pops in with its sound: `yay` (a happy yay) for a star, `aww` (an «awww») for an X — CC0 (`sfx/yay-1.ogg` freesound 162395,
  `sfx/aww-1.ogg` freesound 124996; he asked for both, Dec 24), her face joy / sad. Polls every 20 s while her screen is on.
  Her face seen (faces.js «seen», a known person whose name matches the board's name, ة/ه أ/ا alike): the board comes, she says the week's
  count and one small piece of advice (Talk with the reasons, else a fixed line with the tablet's voice), and her face is back after 22 s;
  at most once in 30 min, never at night, silent, in a meeting or a talk. Test: `farida/tests/board_ui.js`.
- The week: it empties by itself SATURDAY AT 8 IN THE EVENING, Cairo (Dec 26, he said «الساعه ٨ من كل يوم سبت النجوم و ال اكس يتمسحوا كلهم», 8 at night; before
  it was Saturday 12 at night; `week_start`, `RESET_DAY` / `RESET_HOUR`); last week's counts stay (`last`).
- His phone (tab «فريدة» → «لوحة النجوم», `web/app/app.js` `boardOpen`): the reason, then «نجمة» / «X»; his last reasons as chips; the
  week's list (newest first) with delete; the name on the board; «فضّي اللوحة دلوقتي». Test: `web/tests/board_ui.js`.
- Privacy: the child's name and the reasons are only on the NAS, his phone and the tablet's memory (the tablet keeps ids only); never git,
  never a log or a -diag line (`house farida board` = counts only).
- ANOTHER PHONE CHANGES IT LIKE HIS (Dec 25, he said «اعملي apk منفصل لموبايل تاني مختلف بتاع زوجتي … عباره عن اللوحه دي فقط عشان تعرف تتحكم فنجوم و اكس … زيي
  HER APP UPDATES ITSELF IN THE BACKGROUND, NO TAP (Dec 28, he said «عايز ال updates علي موبايل Heba ميحتاجش بعد كده install … تبقي فال back ground», she forgets or can't): build 5, `board-phone` `UpJob` (hourly, app closed) + when she leaves the app, installed with USER_ACTION_NOT_REQUIRED, never while the board is on her screen; only if the phone still insists, Android's screen the next time she opens it (`needTap`). Its launcher name is «فريدة» (build 4).
  HER PLACES (Dec 28, he asked through «فريدة · التابلت»: the same arrive / leave news as his, «ماما داخلة على …» / «ماما خارجة من …»): build 6, `Place.java` + «أماكني» in her app. OFF until SHE turns it on with her own tap (the house can never turn it on), her Android permission + its notice (no notice, no places), off = nothing sent; a fix per ~100 m / 2 min, 15 min still; only to the house after its /cc/ping answers (home Wi-Fi on the same /24, else Tailscale); `/board/fix` on the NAS: key first, who="her" fixed by the house, no diag, no point answered. Test: `board-phone/tests/page_ui.js` (off by default, her tap on / off) and `test_farida_board.py` (the route).
  HER APP HAS ITS OWN TAILSCALE (Dec 28, he said «ادمج tailscale فال app بتاع Farida Heba زي مانت عامل ف farida car & farida mobile»): build 6, the same `tsn.aar` referenced from android/app/libs, `TsService` in its own `:ts` process, node «farida-heba», control port 47239; `Nas.call` = home Wi-Fi (same /24) → its own forward → the raw 100.x (the Tailscale app); new network / 3 misses = started afresh; one login by HIM on her phone («سجّل دخول Tailscale» in the app). minSdk 26, arm64 only, the library compressed (~8 MB).
  HER TAILSCALE LOGIN IS A QR FOR HIS PHONE (Dec 29, he said «يطلع كيو ار كود اسكانه من موبايلي يعمل انتجريشن على طول … زي العربية بالظبط»): build 10, while her node needs a login its page is a QR in the «من بره البيت» card, he scans it from his own phone; no sign-in button on hers. Any later login of hers is the same QR. Test: `board-phone/tests/page_ui.js`.
  HER PLACE ON HIS MAP IS HER SECOND YES (Dec 29, his «أماكني» map, asked by the tablet thread): build 11, a sheet asks her once, after her places run: «طارق عايز يشوف مكانك على خريطة البيت … آخر مكان بس، في البيت، ويومين بالكتير» (`mapOk` yes / no, set only by her tap); every /board/fix carries `map`, the house keeps no point without true; taken back from the notice's «وقّفي الخريطة» or the small line under the board (one tap either way), and at once `{ask, map:false}` tells the house to forget it; her «لأ» keeps the places' news. Test: `board-phone/tests/page_ui.js`.
  NOTHING OF MY OWN ON HER APP'S SCREEN (Dec 29, he said «شيلي الكلمة … طارق شايف مكانك على خريطته ووقّفي وشغّلي، وما تضيفش option من دماغك غير لمّا أقول لك عليه»): build 12 took away the line under the board; her map is taken back only from the places' notice («وقّفي الخريطة»). No new line, switch, button or card there unless he asks. Test: `board-phone/tests/page_ui.js`.
  NO BUTTON IN HER PLACES' NOTICE (Dec 29, he said «شيل كمان زرار الإشعار ده ملوش لازمة»): build 13, the notice only says the truth (her places, and the map when she said yes); no «وقّفي الخريطة», and the map question no longer mentions it.
  A TAP ON HER BUILD NUMBER LOOKS FOR AN UPDATE (Dec 29, he said «لمّا أضغط على رقم النسخة يشوف دي آخر نسخة متحدثة والّا لأ، ولو في واحدة جديدة يجيبها يعمل لها update»): build 13, «دي آخر نسخة ✓» or the newer one fetched and installed at once (`Updater.res`, `upNow`). Test: `board-phone/tests/page_ui.js`.
  A PHONE FOR ITS PLACE ONLY (Dec 29, he said «ضيفلي شخصين كمان للاماكن», two young ones of the house, asked by the tablet thread): build 14, the house's pairing answer `only: "place"` is kept (`only`), and the app opens on one screen «مكانك بيتبعت للبيت» with its state; no board, no star, never a board request; ONE yes for the place and the map together, in words, made with their father on the phone; the notice always shows; on / off from his app (the house's `on`). Their names never in git, tests or logs. Test: `board-phone/tests/only_ui.js`.
  HER APP'S NEW BUILD COMES FROM THE HOUSE (Dec 29, his rule 1 «local on the house Wi-Fi»): build 16, `Updater` asks the house first, the main chat's `/dist/board-version.json` + `/dist/board.apk` (301bcfd, sha256 checked on the phone too); GitHub only when the house doesn't answer (or 404), or away when the file was cut on mobile data. (Build 15's own `/board/up.*` copy was taken away for it.)
  ONE NUMBER FOR ALL THE APPS (Dec 30, his rule 11): build 161 (from `tools/next_version.py`, versionCode = versionName); under the board «الإصدار N · ✓ آخر نسخة» or «· فيه أحدث: M», against the house's /dist/board-version.json (GitHub only away when the house doesn't answer). Test: `board-phone/tests/page_ui.js`. Build 163: «✓» only at the RELEASE number (the highest of the apps' dist files the house serves: board, phone, layan, koky, car), else «فيه أحدث: M» in amber.
  ONLY «الإصدار N» (Dec 30, his word, CLAUDE.md bd6b0ed): no ✓, «آخر نسخة», «فيه أحدث» or «·» beside it on her app; a tap still looks and installs (from the next release). Test: `board-phone/tests/page_ui.js`.
  HER SCREEN FROM THE HOUSE, NO NEW APK (Dec 30, he asked «عايز تعديلات الشاشه توصلها من غير نسخه جديده قدر المستطاع»): from the app build of the next release, `Ui.java` takes `/board/ui.html` (the NAS keeps GitHub's board-phone index.html in RAM, her let-in key only) THROUGH ITS OWN TAILSCALE ONLY (never a Wi-Fi address that just answers: the page gets the bridge), and shows it at the next open; never a page whose `board-native` is above the app's build, not whole (`</html>`), kept under an older build, or that twice didn't call `uiOk` (dropped for good). So: a change to her screen = edit `board-phone/app/src/main/assets/index.html` and push (raise `board-native` only when it uses a new bridge call; then it waits for an APK). Tests: `test_farida_board.py` (test_her_screen_from_the_house), `board-phone/tests/page_ui.js`.
  STRAIGHT ON THE HOUSE WI-FI (Dec 30, his rule 1 «local على طول»), from the next release: `Nas.call` tries the house's door on this Wi-Fi first (the saved one, else a look over this /24) and Tailscale only when this Wi-Fi isn't the house's (kept an hour per /24, `nh`); a door counts only when it PROVES it is the house (`/board/hi?n=` = HMAC(her phone's secret `uk`, "hi|"+n)); `uk` (= HMAC(home secret, her key), kept nowhere on the NAS) comes in a new pairing's answer at home or through her Tailscale only (`/board/uk.json`), never to the page; her screen then comes signed (`/board/ui.json`, HMAC(uk, html)) the way she reaches the house. `/board/ui.html` stays for build 165. Tests: `test_farida_board.py` (test_her_screen_signed_for_her_phone).
  HER PLACE THE «أماكني» WAY (Dec 30, he asked «عايز تطبيق هبة يبقى زي … أقدر أضيفه من تحت كده ويشتغل بنفس الطريقة»): on her board a card «كود «أماكني»» (gone once linked, `placeLinked`); he makes the code with «حد جديد» in his app's «أماكني», she types it on the house Wi-Fi; the house then takes her fixes as that row (`more_who`), and her key KEEPS the board (`_board_post`: `board or who and p == /board/fix`); right after linking her one yes (the place and the map, `onlycard`). Web + house only, no APK. Tests: `test_place_only_keys_first`, `board-phone/tests/page_ui.js`.
  NO «أماكني» CARD ON HER BOARD (Dec 29, he said «شيل المربع اللي فال app تحت بتاع اماكني»): build 7, her one-time yes is a sheet over the board, only while she hasn't answered (or the permission is missing); once on, Android's own notice says it. Her yes stays the only way it starts. Test: `board-phone/tests/page_ui.js`.
  بالظبط»; his word overrides «one app» for this): the app «لوحة النجوم» (`board-phone/`, com.claudecall.board, dist/board.apk + dist/board-version.json, the
  same signing key; it updates itself through Android's own «تحديث» screen when a higher versionCode is in dist). It holds the board page alone, the same ops
  as his (`farida_board.other` = `PHONE_OPS`), never the house's secret: its own random key, let in by a 6-digit code from HIS board page («اربط موبايل
  تاني»: 10 min, 5 tries, typed in her app on the home Wi-Fi; the NAS keeps the keys' sha256, mode 600; «افصل الموبايلات التانية» lets them all out).
  Routes `/board/v.json`, `/board/pair`, `/board/op` on the LAN door only (home Wi-Fi / Tailscale, never the outside door); its key goes to /board/ alone;
  a change is never sent twice. Diag lines: counts only. Tests: `test_farida_board.py` OtherPhone, `board-phone/tests/page_ui.js`, `web/tests/board_ui.js`.
- AT NIGHT ON THE TABLET TOO (Dec 30, he said «خلي صوت اللوحة يشتغل بالليل على التابلت كمان»): a new star / X plays yay / aww and her reason is said at any
  hour (23-6 it was drawn and written only); board.js, `farida/tests/board_ui.js` «at night too». The daily recap of the board stays off at night.
- ON THE TV TOO, LIKE AN ANNOUNCEMENT (Dec 27, he said «عايز ال naughty board تظهر عالتلفزيون مع كل نجمه او x زياده زي مابتظهر عالتابلت بالظبط
  كانها announcment»): a new star / X opens Farida TV's board (`BoardActivity`, TV 25) like the tablet's: the week's stars and X, the sun / the rain
  cloud, the new one popping in with yay / aww (the tablet's files), then Farida's card saying its reason in her own voice, then the TV goes back.
  The NAS (`farida_board_tv.py`) WAKES A TV THAT IS OFF and puts it back to sleep after (Dec 27, he said «لو التلفزيون مطفي يشتغل»); AT ANY HOUR,
  WITH ITS SOUND («متعملش وقت من ١١ ل ٦ ميشتغلش فيه … اي وقت يتضاف نجوم او اكس تظهر فورا»: no quiet hours on the TV); a film is paused under it and
  goes on after («لو فيه فيلم شغال يقف و بعد عرض اللوحه يكمل تاني»); it waits behind a camera clip / the live cameras (3 min at most); several within
  5 s = one announcement (3 sentences at most), one at a time; any key = back at once. The TV's volume is 20 while it shows (Dec 27, he said
  «الصوت واطي … اتاكد انه علي ٢٠ مثلا عشان يبقي مسموع») and back as it was after (`VOL`). Nothing on the disk, no name or reason in any log. Test: `test_farida_board_tv.py`.

## فريدة on Layan's phone (he asked Dec 29, thread «Farida Layan»)
He said (through the main chat): «اعمل لي ستريك جديدة منفصلة اسمها فريدة ليان … جهز لي الاي بي كي فايل اللي هيروح لموبايلاتهم … نفس شكل الايكون، نفس الاسم فريده، نفس
البوشنج ابديتس سيناريوز اللي احنا بنستعملها … التيلي سكيل يبقى امبيدد، استعمل معاهم نفس اللي احنا بنستعمله في كل الابس التانية».
- Its own app `layan-phone/` (com.claudecall.layan), made from Heba's (`board-phone/`, read, never changed): the same glossy Farida icon (`ic_farida.xml` = the
  phone app's `ic_launcher.xml`), the label «فريدة», the same signing key, minSdk 26, arm64.
- IT UPDATES ITSELF, NO TAP (like Heba's): `UpJob` hourly with the app closed + when she leaves it, never over her screen; dist/layan.apk + dist/layan-version.json
  (a HIGHER versionCode, its sha256). Build 3 (his general rules of Dec 29): on the home Wi-Fi the update comes from the HOUSE (build 4: `/dist/layan-version.json` / `/dist/layan.apk`
  on the LAN door, the NAS keeping every app's newest build), GitHub only away or while the house has no such door (404); no line under her stars (rule 7); build 5: a tap on its build number looks for an update at once
  (his rule 8, «زي تطبيق هبة»). Build 1 was sent ONCE in the chat (he asked for the file; the app had no updater on
  her phone yet); never again.
- ITS OWN TAILSCALE: the phone app's tsn.aar in `TsService` (":ts"), node «farida-layan», control port 47259 (phone 47219, tablet 47229, Heba 47239, Koky 47249); the house
  first on the home Wi-Fi (same /24), then its own forward, then the Tailscale app's 100.x. HIS one login: a QR on her screen he scans from his phone.
- LINKED WITH THE CODE OF HER ROW IN HIS «أماكني» (the place-only pairing, `only: "place"`); a stars-board code is refused on her screen (it would make it a board
  phone), and the key the house let in that way is thrown away (`newKey`: her place never goes under a board key, which the house would take for Heba's). Its calls carry
  `X-Board-App: layan`, and its pairing `kid: 1` (build 2: the house refuses a board code before it keeps any key, as for Koky's app). UNLINKED BY THE HOUSE (her row gone, a 403 on /board/fix): her yes forgotten, the place service stopped, the linking screen again.
- WHAT SHE SEES (build 1, before his answer of what more he wants): her place (the place-only phones' ONE yes for the place and the map, made with her
  father, the notice always shows) and HER STARS OF THE WEEK, READ ONLY (counts, the sun / the cloud, the week's reasons, newest first): the app's bridge lets
  only GET /board/v.json and POST /board/pair through, never a change. The stars show only when the house gives them to her key (a NAS change asked in «Farida
  Heba»: read only, and only when the board is hers); a 403 hides them and never unlinks her. No name kept on the phone, in git or a log. Test: `layan-phone/tests/page_ui.js`.
- HER COMPANION (he said Dec 29: «عايز ازود على التطبيق بتاع ليان الموديول اللي بيقعد يلعب مع ليان … التعليم والحروف والارقام … والنكت والهزار … كومبانيون او رفيق ليها
  … اللوكيشن بتاعها يبقى مدمج مع الموبايل بتاعي … تقدر تحصل على نجوم … من الابليكيشن بتاعها»; asked, he said «أيوه نفس مفتاح Gemini بتاع التابلت»): a copy of the tablet's
  play / teach / jokes part on her phone, her voice talk with THE SAME GEMINI KEY as the tablet (from the house, never in git). Asked of «فريدة · التابلت» as a `-Pkid`
  build of the same Farida (com.claudecall.layan, over this app, no house things: cameras, news, internet, TV, meeting). A star won in her reading game goes through
  `/board/earn` (made by this thread when the build is ready: her place-only key, her name from the house never the body, `farida_board.earn`'s 5 a day and name match).
  Her place on his map: already (her one yes). Koky's app gets none of it (he said so to «Farida Koky»).
- Built here with a Gradle init script that puts Google's mirror of Maven Central first (Maven Central answered 429), the SDK in the scratchpad.

- HER COMPANION, build 6 (Dec 29; his rule 9 from `farida/pal/`: off / mic / sound top left, her minutes and the internet rings bottom left, `net()` / `quit()`): the page is served
  under `https://farida.app/` from the assets (never file://, the voice's sound module is refused there); `farida/pal/` + face.js +
  live.js copied in at build time; the mic to its own page only, after Android's RECORD_AUDIO; GET `/pal/me.json`, POST `/pal/talk`,
  `/pal/note` with her key; no update installs while she talks. Once linked her face fills the screen; her stars are a chip at the
  top right (the tablet's buttons are at the left), a tap opens them, ✕ or back closes. Test: `layan-phone/tests/page_ui.js`.
- HER APP BECOMES THE TABLET'S FARIDA (he asked Dec 30: «المايك يكون شغال على طول … الشاشة تكون بالعرض … نفس الإمكانيات اللي موجودة على
  التابلت … متشال منها بس … الطقس والأخبار والكاميرا … زرار واحد بس اللي هو لوحة النجوم تتفرج عليه»; NO CAMERA, he said «من غير كاميرا تمام»):
  he then said «ابنيها انت على طول» and, the same hour, «عايز نفس الشكل … الديتكشن بتاع العيون … الاكسسوارز … حتى التعرف على الاشخاص … معظم
  الشخصيات … هو ليان نفسها»: so her EYES ARE THE PHONE'S FRONT CAMERA (faces, her picture in her eyes, accessories, knowing people), the house's cameras never.
  BUILT (build 165): `farida/ -Playan` = com.claudecall.layan, targetSdk 34 for it only, a manifest generated from the tablet's without HOME / AutoTap /
  CarHands / Admin / calls; Kid.java + KidNas + KidPlace (163's prefs "board": her link, her place's yes, her Tailscale «farida-layan» stay); role «kid»
  (Car.role); kid.js hides the weather and cameras chips, keeps apps + the stars board (view), her link card («أماكني» code) and her place's one yes, her
  mic with the echo canceller and without noise suppression. On her phone she never takes HOME, never opens over her lock or over another app, never
  forces brightness, no meetings, never «his places». Updates: dist/layan*, on a Wi-Fi only (~80 MB). The house: `farida_kidapp.py`, her key = role «kid»:
  Dec 30 (his report #16: riddles and jokes «اصعب … مش اطفالي … ناضجه» for a grown-up of the house): `riddles.js grown()` = only people the house says are grown (or him) in front: rows with 2 and
  `jokesBig` first, never a child's joke; a child beside them, or an age nobody said, never one of these. Test: riddles_test.
  Dec 30 (one Farida for everybody, CLAUDE.md rule 5), the house's half: each row of «أماكني» has its switches `f` (board 0 / 1 look / 2 control, cams, cal, clock, news, meet, mic, spk, face,
  loc = the old «on») and `pid` = who it is of the faces she knows (never the owner). `farida_kidapp.gate` answers by them («off»: which one is closed), cameras' links on the home Wi-Fi alone,
  meetings not yet (`SOON`: they have no owner). Ops: farida_places {sw: {id,k,v}} · {tie: {id,pid}} · {adopt: id} (the old stars-board phone). A phone linked before keeps what it had (no `f` in its settings
  till a switch of its row was touched or its app said who it is). The page's half: `kid.js` keeps `f`, closes the mic / camera on the spot at the one door (getUserMedia), her voice = silent, the board and
  the clock leave the page, and it loads again when she isn't talking; nothing on the phone opens what he closed. «قريب» = meet, cams, news, cal (no screen on a person's phone yet). Tests: `Switches`, kid_ui.
  her memory only, ears, games, moves, people's faces (read), her own board; never cams / news / net / orders / the tablet's state; the house's words
  (weather, internet) are not hers in /farida/think. Tests: `farida/tests/kid_ui.js`, `test_farida_kid.py` (KidRole).
- His rule 11 (Dec 30): its number is the ONE number of all the apps (`tools/next_version.py`, versionCode = versionName); it shows
  only «الإصدار N», nothing beside it (his word Dec 30); a tap checks and installs (rule 8); every release rebuilds it at N.
## Breakthroughs (things that took long to find; don't search again)
- A Farida page test that depends on the time of day must set `FaridaPlug.clock`: the real clock can fall inside a
  prayer's 3 calm minutes (build 9's gift test failed at 05:13 Cairo, just after Fajr) (Dec 20).
- Farida's eyes "racing" (Dec 20): an explicit spring step of up to 50 ms is unstable for her stiff gaze springs once
  frames are ≥ ~37 ms apart (a busy tablet after an update): the swing grows every frame. Sub-step springs (≤ 8 ms).
- A WebView bridge method (`@JavascriptInterface`) blocks the page's JS thread until it returns: never a network call or
  a LAN scan in one; cache in the background and return the cached value (Dec 20).
- "On Wi-Fi" is not "home": an office or café Wi-Fi has a private /24 too. Home = the network whose /24 is the NAS's
  LAN address (the NAS tells her) and where the NAS last answered over the LAN (Dec 20).
- The LG 47LA7400 can't be re-flashed / "formatted to a better system" (he asked Dec 18): locked bootloader, signed LG
  firmware, no webOS/Android/Linux image exists for its chip; a reset restores the same NetCast. Don't chase it again.
- LG NetCast (2013) is a hardware dead end: no webOS/Android, 04.28.18 is the final firmware, every root tool is
  webOS-only (Dec 18, verified). Don't re-research "upgrade the LG TV's OS"; work with its browser + DLNA + UDAP.
- The LG TV is on the LAN by its Wi-Fi MAC (10:08:c1:…), not the wired MAC shown on its screen (CC:2D:…) (Dec 18).
- NetCast's UDAP `AppExecute` can't point the browser at a URL — only its home page — so the portal must be set as the
  browser home page; launching the browser is the whole "open the portal" trick (Dec 18).
- The TV's black screen = the video format, not the TV or VLC settings: baseline H.264 plays (Dec 12).
- The TV screenshot is reliable for "is there a picture" (Dec 12).
- ntfy.sh allows 250 posts a day per address: the NAS counts and shares them (`ntfy.SPARE`), the house talks on the
  Wi-Fi first (Dec 12).
- A Python name defined twice silently replaces the first: guarded by `test_no_shadow.py` (Dec 13).
- The NAS's «Microsoft (حاجات تانية)» (Dec 16 «ليه الناس ساحب من مايكروسوفت و جوجل»: 394 MB by noon, 1.2 GB the day
  before) was its own updates: each home-agent commit took GitHub's tarball of the whole repo (58 MB, the APKs in
  dist/) twice (`_verify` here, `_deploy` on the NAS), on GitHub's Azure addresses. Now `_stage` takes home-agent's
  top-level files only, by git hash (`/data/agent_src`, a file that didn't change is never downloaded again), into
  `/data/agent_stage`; the NAS copies them from there and keeps what they replaced in `.prev/` (the way back); the
  whole tarball only if the staged files can't be read. ~0.6 MB the first time, then a few KB. Test
  `UpdateTakesOnlyItsFiles`. Never download the whole repo from the NAS again (dist/ holds the APKs).
- The NAS doesn't update while one of its Claude jobs runs (`JOBS[0]` in `nas_update`): a fix can wait for it.

## Saving tokens (he said Dec 20)
- «البروجيكت ده بيسحب tokens اسرع م الطبيعي … استعمل كل قدراتك و ال سكيلز اللي عندك انها توفر tokens و كمان اربطه بال
  dynabook»; he agreed («موافق على التلاته») to: (1) CLAUDE.md holds rules only (88 KB → 12 KB), the status bullets live
  in `STATUS.md` (read the part you need), this file is read through its index; (2) the NAS's own Claude jobs run on
  Sonnet (naming on Haiku), at most 15 turns, text jobs on the Dynabook's ollama when it answers; (3) the device-names
  sheet sync runs once a day instead of four times.
- Measured Dec 20 (token-usage report): one session ran 16 days (9,710 steps, ~245k tokens re-read per step) = about
  two thirds of the use; workflows' subagents about a third. Rules: a new session per task; workflows only for big
  builds, routine / read-only agents on Sonnet or Haiku.

## Projects and threads (he said Dec 20: «تعمل تحت مشروع فريده thread لكل مشروع … اللي يحتاج حاجه من مشروع التاني يقراها ميبوظهاش»)
- His main chat stays one; each project's work and context run in its own thread (a Claude session titled
  «فريدة · <project>», created from the main chat and briefed there). A thread reads only its project's section of
  STATUS.md / AGREEMENTS.md and its files; it may READ another project's files, never change them; a change another
  project needs is asked for in that project's thread.
- Projects and their files (`PROJECTS.md` has the full map): farida-tablet (`farida/`, dist/farida*), farida-mobile
  (`web/`, `android/`, dist/claude-call.apk), cameras, network, desk (`home-agent/desk.py`), screensaver (`tv/` Photo*,
  the NAS's photos code), tvs (`tv/` the rest, tv_stream.py, tv_portal.py, LG), nas-core (the agent's own loop, update,
  watchdog). `home-agent/agent.py` is shared: a thread edits only its project's functions there and runs the whole NAS
  suite before pushing; it never pushes a half-done change to main (a branch until it ships).
- Why (his words): «مشروع ال screen saver كان شغال و زي الفل وقف . مبقاش يعرض صور» while other parts were changed; and
  each thread uses fewer tokens since it carries only its project.

## The phone app: what stays native, and how the rest changes with no APK (Dec 30)
He said Dec 30 «أي ابديت مش محتاج إن احنا نعدل النسخة بالكامل ويبقى تعديلات في الواجهة يتعمل … بس الحاجات الضرورية جدا جدا … APK»;
the main chat approved this plan (it is his ask, not a feature he sees). In the APK after 164 (the next one really needed, or a release of its own at ≈06:00):
- Native words: every `Prefs.t("Arabic", "English")` can be changed from `web/app/native.json` `s` ({the Java Arabic: [Arabic, English]}),
  which comes with the web UI (the house's copy first); the Java text is the fallback. Numbers: `n` (`Prefs.n(name, default, lo, hi)`:
  the hello wait, how old a question may be, the link window, the location timings), kept inside their bounds.
- General abilities of the page (`Native.nativeInfo / perm / intent / notify / unnotify / pref / setPref`, events by `onNative`):
  `intent` only from a short list (android.settings.*, VIEW of https / geo / market, SEND text; never call, delete, install or files);
  `notify` is a quiet notice of the page's own and is REFUSED while a call rings or talks (a call is a call only); `perm` asks only
  for what the APK declares (background location keeps its own way). A notice opens its page (`route`, read once).
- Declared now for later: Wi-Fi state, nearby Wi-Fi (never for location), Bluetooth connect, activity recognition, photos and videos.
- What stays native, by need: the listener and the ring in the background, the call filter (`CallRules`, its rules are the page's
  data), the updater, the Tailscale inside the app, the background location. Everything else (every screen, the call screen too) is web.
- Test: `web/tests/native_ui.js` (every word and number in native.json is a real one of the Java and inside its bounds; no notice in
  the call pages or LanQ).
- Meeting mode on the phone (Dec 30, the main chat for him): for the NEXT real release, the listener holds a call from ntfy while the
  house's meeting flag is on (`dnd` = «valid till», now + 25 min moved on while the meeting goes, 0 = none, top level of the /cc/out/q
  answer and the heartbeat, agreed with the tablet thread): `ListenService.dndUntil`, `ring()` holds the queue (not expiring) and
  rings after; a call the house cancels meanwhile leaves the queue. On main, ships in the next real release.
