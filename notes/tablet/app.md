# التابلت: التطبيق نفسه (الشاشات، التقارير، البلاغات، دفعات النسخ)

## «فريدة» on the tablet (he asked Dec 19)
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
- The NAS (`agent.py` «Farida» section, LAN face only, never the outside door): `/farida/home.json?v=<build>` =
  `{t, weather, wx_at, app, cams:[{n,l}]}` (`_wx_refresh`: open-meteo now + 24 h + 7 days + air quality, ≥ 15 min apart,
  dropped after 6 h without internet; the TV screensaver's weather follows it); `/farida/cams.json` = the camera links
  (relay; they carry passwords) only for the paired tablet: the first tablet that asks with an `X-Farida-Key` header
  pairs (TOFU, its sha256 in `/data/farida.json`), any other gets 403 and a -diag line; `/farida/app.apk` = her newest
  build (`dist/farida.apk` + `dist/farida-version.json`, taken from GitHub every 30 min into `/data/farida.apk`).
  `house farida` = state; `house farida pair` = forget the tablet so the next one that asks pairs. The page's JS never
  sees a camera link; the Java logs camera names only.
- **One place for settings: his phone** (he said Dec 19 «اي مفاتيح او حاجه تحتاجها ليه تاخدها من برنامج فريده بحيث يبقي
  ال settings كلها واحده و مركزيه عندي»). The tablet has no settings screen of its own and nothing to type: whatever she
  needs comes from his phone app («فريدة», Claude Call) through the NAS, which hands it only to the paired tablet on the
  home Wi-Fi (like the camera links). Today she needs no key at all (weather, cameras, updates come from the NAS); her
  voice later takes the Gemini key the phone app already holds, the same way, never a second copy he has to set.
- What comes next (research, `reports/أفضل الأفكار لتصميم فريدة.md`): her voice with the wake word «فريدة»
  (microWakeWord trained on her name, a second check on the NAS), Gemini Live (free tier ≈ 20 requests a day per project,
  shared with the phone app), faces known on the NAS (YuNet + SFace), MediaPipe in the page only with its telemetry
  host blocked. Charging limit 70 % and Huawei's keep-alive settings on the tablet.
- Tests: `FaridaTablet` (test_agent.py: the weather's shape, home.json, the pairing, cameras through the relay, LAN-only
  routes, the apk); `node farida/tests/page_ui.js` (the screen: wake → clock, the flip clock's 12 hours / AM-PM /
  seconds / English date, weather now + hours, the weather page and back, her face and back, Cameras → native, the
  updater offered a newer build, the NAS down, every expression draws).

### Build 8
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
- **Her build number shows on her face**, small and faint at the bottom left, with today's talk minutes.

### Build 9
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
- «لما ادوس دوسه طويله عال version number يقفل ال app ك hidden kill switch»: holding her build number closes her app;
  she is no longer the home until he opens her icon, the tablet restarts or an update installs (build 22).
- (اتغيّر: الضغط الطويل على رقم النسخة ما بيقفلش التطبيق، بيدوّر على تحديث بس، شوف BUILD 149 في `tablet/app.md`.)
- «وانا فالبيت المفروض الاتصال يكون افضل من كده زي farida mobile app»: at home every request takes the Wi-Fi first.

### Build 16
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

### Build 18
- **Build 18 (Dec 20): her data chip counts everything she used today** («مطلعالي ٠ ميجا داتا … مش بتحسب سحبت انترنت
  النهارده قد ايه»): it counted mobile data only, so at home on the Wi-Fi it said ٠. Now `Diag.allToday` = her app's own
  bytes (TrafficStats by her uid: page, cameras, updates, her Tailscale; Wi-Fi + mobile) per local day (`Diag.today`,
  restart-safe), in the feed as `all` and in her report as `device.all` (MB); `plug.js` passes `data.all`, `office.js`
  shows it (mobile `rxtx` only on an older APK); `body.js` still says the MOBILE data. Tests: `office_test.js`, `plug_test.js`.
- She took the house for the office: her requests went over Tailscale all evening (build 21's 10-min Wi-Fi miss, again
  and again), and 12 min of «Wi-Fi + Tailscale» = away: strangers got the office's waving-hand card (office.js
  `hello`, the «old hand» he saw) instead of the police act, name checks were rationed. Now Java's feed has `net.at`
  (the last time the house's Wi-Fi address answered, the comeback ping too, `Nas.lanAt`): fresh = home
  (`office.js` step; test `office_test.js`). The agreed wave back (fx.js `byebye`, build 16, her colour) is pinned by
  `office_test.js`.

### 24.66
24.66 (versionCode 88, the morning of Dec 24): WHAT SHE USED OF THE INTERNET TODAY IS ALWAYS ON HER SCREEN. He said «عداد استهلاك فريده تابلت للنت اختفي من تحت شمال». The chip (`office.js`
  `showData`, `#officeData` under the minutes) was made in build 9 to show only while she is out of the house; since build 22.1 she really knows when she is home, so there it was gone. Now it shows
  wherever she is, once there is a count: all her app pulled and sent since midnight, Wi-Fi and SIM (build 18's `Diag.allToday`), arrows at home, the briefcase at work, hidden only in a meeting. Found with it:
  a tablet whose date was ahead for a while would have shown ٠ till that day came: a day that hasn't come yet is dropped. Tests: `office_test.js` 7, `build9_ui.js` E.

### 24.67
24.67 (versionCode 89, the same morning): THAT COUNTER IS INTERNET ONLY. He said «السحب ده المفروض استهلاك انترنت مش wifi traffic / العداد ده عشان اعرف لو التابلت بيسحب نت كتير». Build 18's count was all
  her app's traffic: 928 MB that morning, with her updates, the cameras and her pages in it, all from the NAS. Now at home it is the router's own number for the tablet, the one «استهلاك النت» shows on his
  phone (`_farida_net` in home.json `net`: {mb, day, usual}); out of the house the SIM's bytes (Android's count) and what she used on somebody else's Wi-Fi go on top (`office.js` `netReading`,
  `usedToday`). At home with no number from the NAS it says «— نت», never the Wi-Fi traffic in its place. Above its usual day (the middle one of the last 7: half as much again and 200 MB more) it is amber
  with «أكتر من العادي». Tests: `office_test.js` 7, `build9_ui.js` E, `test_farida2.py` «the routers number».

### 24.63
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

### BUILD 150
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
    amber; nothing is written under it: he said Jan 1 «الكلمه اللي تحت العداد تحت شمال شيلها، بتاعه اعلي يوم», `tickets_ui.js`), instead of build 149's whole gigas; the minutes' is full at «أقصى كلام في اليوم» of his app, and a change there shows at once («تسمّع هنا على طول instantly»: conf `hot`, read every 1.5 s
    while he is on her page). It is a number to see: she isn't stopped at it (24.22, no cap).
  Tests: rings_test.js, office_test.js, test_farida_net_top.py, tickets_ui.js, news_ui.js, report_test.js, test_farida_tickets.py, test_farida_news.py.
· (اتغيّر: سطر «من ٩٠ دقيقة» اتشال، شوف «The button's light is the only sign» في `tablet/face.md`.)

### BUILD 149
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

### BUILD 148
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
- **His asks of Dec 20 night (after 22.1; «لما تخلص التحديث السريع الاول قولي و بعدها ابدا فاللي تحت ده»)**:
  (1) she knows HIM again and shows it: happy when she sees him, sad when he leaves, bored when idle long (moods from her
  face events, never a new sound without his OK). (2) Talk minutes count ONLY real talk (his voice or hers), never the
  open-but-silent time; after every talk a review like the phone calls' (`STYLE_NOTES`) improves her so minutes aren't
  wasted; a local model on the tablet helps (build 24). (3) Every faridaphone ability and permission is hers too (same
  tools, same reads of every device and number). (4) The internet-usage counter vanished, like other things: find every
  regression against older builds and bring them back, each pinned by a test. (5) Touch = expressions: a stroke on the
  top = petting her head, a stroke on the bottom = tickling, a tap on top = a knock on her head, and many more.
  (6) Above the bottom-right clock, same size and transparency: a weather icon + the temperature. (Since Jan 1 the order from the bottom up is his: «حاله الجو، الساعه، لوحه النجوم، البرامج، الكاميرات»; one that isn't there leaves no gap; `camkey_test.js`, `boardicon_ui.js`, `camkey_ui.js`.) (7) What he draws with
  his finger she understands and plays with or answers. (8) The top-right dot = farida mobile's Conn dot (green Home,
  blue Online, red Offline).
- **Don't ask him what is already written here** (he said Dec 20 «انت بتضيع context مهم دايما»): at work she is on
  MOBILE DATA (Dec 19 «هيشتغل بره البيت عال data»), cloud Claude has full control of her (no tests on his side unless
  nothing else can tell), and every reply is مصري. Read this file before asking him anything about her.

### 164
- 164: THE NUMBER ALONE (his word, Dec 30): the tablet and the car show only «الإصدار N», nothing beside it; a tap still looks and installs. Test: `page_ui.js`. (164 for the car was built twice before any box took it: the label used replaceChildren, newer than an old box's WebView, and app.js stopped there; `old_test.js` keeps such calls out.)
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

## من «فريدة in the car» في الدفتر القديم
- **Her camera has a button (Dec 31, he said «عايزك تضيف لي فوق مع الزراير … على الشمال فوق مع الباور والمايك والسماعات واحد كمان للاكسسنج بتاع الكاميرا، بحيث لو قفلته فريده ما تقدرش تشوف الكاميرا», page 45):** the fourth button top left on every screen with her face (not the car's: no camera there). Closed = the camera is really off (no stream), the button is orange with a crossed camera, kept over a restart, nobody is taken for being there, no photo, the house cameras' key (his face) can't open, and she says so; only the button or his phone (`cam_on` / `cam_off`, state `cam`) opens it; a phone whose «face» switch is shut stays shut. `Senses.shut`, `FaridaCarControls.setCam`; tests: ctl_ui.js, test_farida_meet.py.
· THE SAME CORNERS ON EVERY FACE OF HERS, AND A TAP ON THE BUILD NUMBER (Dec 29, his rules 8 and 9: «يبقي فيها نفس الزراير اللي موجوده ففريده تابلت فوق شمال و تحت شمال», «ال برامج كلها لو ضغطت
  علي رقم النسخه يدور علي اخر اصدار»): the car's box has the two rings (`rings.js`; its internet = the box's own bytes, `FaridaRings.net`) and its number looks for the CAR's own newest build
  (`updateNow(0)`, then `-1` = how it went), from the house's `/dist/` at home (rule 1), GitHub away. The young ones' part (`farida/pal`) has the three buttons and the two rings too.
  Tests: `car_ui.js`, `pal_ui.js`, `rings_test.js`. Tests: `test_farida_route.py`, `arrive_ui.js`.
