# البيت: الـ NAS والدواكر والقواعد العامة

## من «Cameras and clips on the TV» في الدفتر القديم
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
  NAS watchdog leaves alone); one he starts from the portal outside the hours runs 3 h, then stops. (اتغيّر Dec 26: اتلغت، والاختبار بقى `NoOffHours`.)
- (اتغيّر: ‏whasync شغال على طول، والباقي 7-10، شوف بند Dec 14 تحت.)
- Dec 14 he widened it («كل ال docker اللي بتعمل tasks تشتغل مع بعض فنفس ال ٣ سعات … سيب بس whasync شغاله علي طول لكن ال
  task اللي جواها تشتغل مره واحده فاليوم و ugreen link»): `QUIET` = Tdarr, Themerr, Posterizarr, Kopia, Kometa, ImageMaid,
  Plex Auto Languages, together 19-22; a changed list acts at once (`quiet.json` `set`). whasync is out of it and up all
  day (`whasync_once`, `/data/whasync_up_1214`); its own job once a day is the next step (house action `whasync` reads
  what sets it). UGREEN Link is UGOS's own app: never touched. Plex, Tautulli, the portal, cam-live, Tailscale, Yasmina,
  claude-home stay up. Kopia only 19-22 means the Mac / Dynabook backups must run in those hours.
- (اتغيّر Dec 26: مواعيد 7-10 للدواكر اتلغت، شوف البند الجاي.)
- No off hours for the containers (he cancelled them Dec 26; out of the repo Jan 2, 2027, because every agent update brought
  them back over the NAS's own edit): `quiet_tick` and `QUIET` are gone, nothing stops, starts or puts in manual-off a
  container because of the time of day, with or without `/data/quiet_off` and whatever an old `/data/quiet.json` says.
  One he turns off from the portal stays off: `watch_services` reads manual-off and never restarts it nor calls; any other
  one that is «down» / «warn» shows in «المشاكل» at any hour. Tdarr's 19:00 scan and Tdarr's / Plex's own 19-22
  schedules stay as they are. Tests: `NoOffHours`, `ServicesWatch`.
- whasync broken = not retrying all day (Dec 16, he asked why the NAS pulls from Google): its sync failed every 4 min
  from Dec 15 13:04 (WhatsApp Web's getContacts timed out in its Chromium) and its code retries every minute until a
  run of the day goes through, listing all the Google contacts each time (~88 MB a day on www.googleapis.com).
  `whasync_guard` (every 10 min): 3+ «Sync failed» in 30 min and no «Run done» = `docker restart` (≤ 2 a day, an hour
  apart); still failing = stopped (manual-off) till 03:20, its daily run (01:30 UTC), and problem `whasync`; a run
  done closes it. Test `WhasyncGuard`.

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

## من «The TV's menu» في الدفتر القديم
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

## Repair, not reports
- Fix it yourself and check it worked (-diag / log / state). A problem fixed shows ✓ with how it was fixed, and the
  way is kept (`/data/prob_solved.json`).
- **Looking has its own tool** (Dec 28, he said of the «Allow once» cards «بتعطلني و بتضيع وقتي … شوف حل نهائي»): `house_look` (`mcp_server.house_look`, `agent.house_look`) gives the answers that change
  nothing and carries `readOnlyHint`; `house` stays as it was. The hint is a promise: an action goes on `LOOKS` / `LOOK_FARIDA` only after every path through it was read (no file written, nothing
  sent or started, no device asked), and what isn't there is refused in the code. No permission was loosened for it. Test: `test_house_look.py` (watches every write, process, connection and thread).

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
