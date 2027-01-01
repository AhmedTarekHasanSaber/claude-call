# التابلت: التثبيت والتحديث، إنها ما تقفلش، والشغل بره البيت

## من ««فريدة» on the tablet» في الدفتر القديم
- Updates: the page hands `home.app` to `FaridaNative.update(v)`; a newer build streams from the NAS into
  PackageInstaller (silent once she is device owner, else Android asks once). To ship: build with a higher
  `-PversionCode`, copy to `dist/farida.apk`, bump `dist/farida-version.json`, push; also send `Farida-N.apk` in the
  chat for the first install.
- (Dec 31: «send `Farida-N.apk` in the chat» اللي فوق قديمة. مفيش APK في الشات غير أول مرة لتطبيق جديد خالص، CLAUDE.md «Shipping a new APK».)
- Full access = device owner: `adb shell dpm set-device-owner com.claudecall.farida/.Admin` (needs no accounts on the
  tablet, no Huawei ID, and USB debugging on); then `Owner.apply` grants the camera / mic, turns the lock screen off,
  makes her the home app for good and keeps the screen on while charging. Until then: pick her as the Home app and
  allow the camera / mic once. HarmonyOS NEXT can't run an APK at all (HarmonyOS 2–4 can).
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
- **She comes back by herself as the tablet's main app** (he said Dec 19: «المفروض لما التابلت يفتح او يتحمل update ترجع
  تشتغل تاني automatic لانها التطبيق الرئيسي التابلت»): she is the persistent HOME (device owner,
  `addPersistentPreferredActivity`, asserted again at every boot / update by `Owner.home`), and `BootReceiver`
  (BOOT_COMPLETED, QUICKBOOT_POWERON, MY_PACKAGE_REPLACED) starts her: a device owner is exempt from Android 10's
  background-start rule; no lock task.
- **Old WebViews start her too**: `polyfills.js` (ES5) adds what Chrome < 90 lacks (`at`, `flat`, `replaceAll`,
  `Object.fromEntries`, `Promise.allSettled/any`, `structuredClone`, `AbortSignal.timeout`, `randomUUID`…); her ears: a
  refused 16 kHz context → the default rate + resampling, no AudioWorklet → the old ScriptProcessor, a mic that gives no
  frames for ~10 s is reported and a silent worklet is swapped for the old processor (`Ears.why`, `Ears.tap`). Her heartbeat says the name check's health (`gst`, `gok`, `gno`, `gnil`, `gms`) and
  `ears`. Test `build8_ui.js` A deletes the modern APIs before the page runs (a real old Chromium isn't run here).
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

### Build 12
- **Build 12 (Dec 20, at his office):** she never reached the house after he left (07:39, nothing over Tailscale though
  her node said Running), and she never heard her name: every name check failed with status 0, at home too (the
  WebView's `fetch` to generativelanguage.googleapis.com; Google's CORS answer for https://farida.app is fine). Now the
  check's POST goes through Java (`FaridaNative.gemPost` → `window.__gemCb`, only that host, its real error in her
  report), her Tailscale (`:ts`) is started fresh on a new network or after 3 misses over it (`Ts.restart`, ≤ 1 per
  5 min, logged «tailscale: started again»), and the camera preview (`#campeek`) lets go of its video when hidden: the
  Huawei WebView drew it as a black box over her left eye (his photo).

### 22.5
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

### 24.59
24.59 (versionCode 80, Dec 23, his «اتاكد دايما ان الواي فاي مفتوح و لو اتقفل مجرد مافريده شغاله لازم يتفتح تاني / لو مطفيه مش مشكله / لكن لو برنامج فريده مفتوح
  لازم واي فاي»): WHILE SHE RUNS THE TABLET'S WI-FI IS ON (`Wifi.java`, started and stopped by `KeepService`). What he had seen: opened at 20:01 with the Wi-Fi off she
  stood without a net till it came at 20:04, and a minute later he closed and opened her by hand to be heard. (a) Switched off by anybody, she switches it on
  again in about two seconds and tries on until it is; airplane mode too (the owner's «no airplane mode» rule for four seconds makes Android leave it, then the
  switch is his again); closed by his kill switch she never touches it; a hotspot opened on the tablet is left alone. (b) ANDROID 10 LETS AN APP DO THIS ONLY WHEN
  IT IS MADE FOR ANDROID 9 OR OLDER, its owner app too (tried on an Android 10 machine: «setWifiEnabled not allowed», though the documentation says owners may):
  `targetSdk 28` in `farida/app/build.gradle`, never raised while the tablet is Android 10. (c) A network that comes back takes the waits the dead line had
  (اتغيّر 1 يناير: هو اختار APK واحد للتابلت والموبايلات، حتى لو مش هتفتح الواي فاي بنفسها (09:14)، فالرقم هيعلى لما التابلت يتنقل بكلمته، وساعتها دي أول حاجة تتجرّب: `../devices/one-apk.md`. لحد النقل 28 زي ما هو.)
  left with it (`netBack` / `netWaits` in talk.js: her voice's, her ears', the ready session's), and where she is (home, away) is read again at once; what
  Google itself refused (a day's share, a key) stays. (d) Told as solved in «المشاكل» with how long it took; a Wi-Fi that won't open is a line that needs him, on
  her screen too. `house farida wifi try` = she closes it herself once and must bring it back (never in a talk or 20 s after one: asked of the talk itself, never by the sound's
  mode: her open mic alone makes it a call's). PROVED ON HIS TABLET Dec 23 21:33: closed, back by herself after 3 s at the first try, no question from Huawei. Device report: `wf` = on | off | opening | hotspot . times she
  opened it . seconds off . tries. Tests: `keep_test.js`, a row in `engine_test.js`, `mic_ui.js`, `test_the_wifi_stays_on_while_she_runs`.

### 24.47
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

### 24.46
24.46 (versionCode 71, Dec 23): WHY SHE CLOSED BY HERSELF: the tablet's own Whisper (24.28), which writes the room's talk down for her memory, ran only when the house
  went quiet with her on the charger, inside her own process, and took 3 GB for 10 s of talk and 7 GB for 28 s (the tablet has 3-4 GB): each try ended her, mostly
  at night. The cause was a leak of ours (the decoder's memory of every step was never given back). Now it never runs inside her process (`Hear.IN_HER = false`:
  the pieces wait on the tablet, 300 MB at most) and it is ready to come back in its own process with 0.8 GB (one model at a time, no arena). RULE: anything that
  loads a model is measured on 3 GB before it ships (`dev.mem` in her report: MB free / in all).
- **The power button = she sleeps for real** (he said Dec 21: «لما ادوس علي زرار الباور و اقفل الشاشه المفروض تنام لحد
  مافتح الشاشه تاني و متعملش اي اصوات ولا تستجيب لحاجه لحد ماشغل الشاشه»): screen off by HIS power press → no sound,
  no wake, no talk, no greeting, no ears sent to the NAS, no camera checks, nothing turns the screen back on (no
  update install, no event) until he turns the screen on; then she wakes as normal. Her own full-brightness rule
  never turns the screen back on after his press.

### 165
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

## من «فريدة in the car» في الدفتر القديم
- **A new build on its way is on her screen, the same in every app (Dec 31, he said: «تحفة … طبّقها على كل الـ apps»; 172, `upd.js`, `Updater.far`)**: «فريدة الجديدة بتنزل», the percent, a bar, the megabytes («12 من 75 ميجا»)
  and what is left at the real speed, then «بتتركّب». Only over her idle face (never a talk, a page, a game, a meeting, her sleep), and a finger puts it away for that build. Test: `upd_ui.js`.
