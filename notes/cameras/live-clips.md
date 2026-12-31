# الكاميرات: البث والكليبات والتسجيل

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
- (اتغيّر: صوت الكليبات بقى حوالي 25 (من 18 لـ 32) والبث 26، وهو كمان بيظبطه، شوف كلام Dec 15 وDec 17 في الملف ده.)
- «الكليبات»: picked clips show their play order (1 = playing now), a finished one loses its mark, a playing one is
  never queued twice; a long press takes a waiting one out of the line or stops the playing one (next plays).
  Tests: `clips_ui.js`, `ClipsOnTv`, `ClipsNoTwice`.
- **Showing something on the TV leaves it as it was** (he said Dec 13, for the live view and the clips): volume 20
  while showing (clips 16..26 by their loudness), his own number back after; on before = stays on with what was open
  and playing again; off before = off again; he opened something himself = left to him (only his volume back). One
  «before» for a chain (picked clips back to back, live then a clip): `TV_ORIGIN`, `_tv_take`, `_tv_restore`,
  `_tv_release`, `LIVE_VOL`. Test: `TvBackAsItWas`.
- (اتغيّر: صوت الكليبات بقى حوالي 25 (من 18 لـ 32) والبث 26، وهو كمان بيظبطه، شوف كلام Dec 15 وDec 17 في الملف ده.)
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
- (اتغيّر: التسجيل طول اليوم على Volume 1، شوف «Recordings: All-day» فوق.)
- **An event seen live never plays again** ✓ (Dec 23 «اخر حدث اتكرر مرتين لوحده»: the 22:48 event showed live, the live
  view closed at 22:51:39, Cam2's clip of 22:49:34 came at 22:52 and woke the TV for its split screen). HOW: the last
  live view's span is kept (`EVSEEN`: a minute before its mark → when it closed); a clip whose event began inside it is
  not played (logged «its event was seen live … not again»); an event after it closed still plays. PREVENT: test
  `test_a_late_clip_of_an_event_seen_live_is_not_played`.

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
- (Asked by the cameras thread for him, Dec 26: no tvs thread exists.) The TV's live view showed 2 of 4 cameras, a
  different 2 each time: the Haier TV has two hardware video decoders. ✓ How (Claude TV 22, `LiveActivity`): at most
  `HW_MAX` = 2 tiles take the hardware decoder, the others and any tile that failed twice decode in software.
  Test `home-agent/tests/test_tv_live.py`.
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
- (اتغيّر: السكوت بقى بزرار mute قبل الصورة، مش صوت 0، شوف بند Dec 29 فوق.)
