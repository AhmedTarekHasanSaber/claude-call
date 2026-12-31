# شاشة الصور على التلفزيون (Farida TV)

## من «The «الكاميرات» tab and Claude TV's clips» في الدفتر القديم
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
· (اتغيّر: الإخفاء بقى بزرار 0، شوف آخر البند اللي فوق ده.)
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
- (Dec 31: «it is on volume1 NVMe» في أول القسم قديمة، الألبوم على الهاردات والقراية منه مسموحة.)
- The TV app is «Farida TV» (he said Dec 26 «سميه Farida TV و اديله نفس الايكون بتاع فريده»): its label, icon and
  TV-home tile are Farida's own face (her two cyan eyes on the dark screen, `ic_farida` copied from the tablet's,
  `banner_farida` the 16:9 tile); the package stays com.claudecall.tv so the NAS, the screensaver and the updates don't
  change. Claude TV 19.
- (اتغيّر: الاسم على الشاشة بقى «فريدة» (Dec 29)، شوف آخر قواعد التطبيقات في CLAUDE.md.)
- Dec 26 23:18 the line again, on a blank screen: the NAS restarted twice in 6 min (other threads' pushes) and each
  start had ~1 min with no album (503 / 404), and its first scan left the HEIC out so the album's version flipped.
  ✓ How: the kept list (`/data/photos_list.json`) is served from the agent's first second; the HEIC reader counts as
  ready at start when it is on the disk; the TV (Claude TV 21) shows «مش قادر أوصل» only after 90 s of failing in a
  row (`QUIET_FAIL_MS`), keeping the photo / clock meanwhile. PREVENT: a NAS restart must never empty the album;
  test `test_a_nas_restart_doesnt_blank_the_album`.
