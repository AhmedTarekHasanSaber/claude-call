# الموبايل: التطبيق

## من «Internet lines and plans» في الدفتر القديم
- ONE FARIDA ICON IN EVERY APP, FROM ic_farida (Dec 26, «غير صوره فريده اللي عالموبايل بنفس الايكون اللي عالتابلت. عايز اوحد ال icon ده فكل ال apps»):
  the drawing is the tablet's `farida/app/src/main/res/drawable/ic_farida.xml` (dark screen, two cyan eyes); the phone's
  launcher `android/.../drawable/ic_launcher.xml` is a copy of it (APK 45), the page icon `web/app/img/icon.svg` the same drawing,
  and her picture inside the app (`FARIDA_ICON`: the nav tab, her hero card) the same shape in one colour (eyes cut out) so the state
  colours still read. A new app or a new place for her picture takes it from ic_farida.
  GLOSSY (Dec 26, «عايز ايكون فريده يبقي glocy زي ايكون الاتصال و الرسايل»; he saw it beside them and said «نزّلها»): the master is now
  `web/app/img/icon.svg` and its vector twin `android/.../drawable/ic_launcher.xml` (APK 46): the same drawing lit like the `.pro`
  buttons (a light top deepening down, a white shine on the top, a thin light rim, lit eyes with a gleam, a cyan glow); her hero
  card shows it; the tablet, Claude TV and Heba's stars app copy ic_launcher.xml as their ic_farida.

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
- (اتغيّر: مفيش كاميرات في منيو التلفزيون، شوف `tv/haier.md` (Dec 15).)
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

## من «The «الكاميرات» tab and Claude TV's clips» في الدفتر القديم
- ONE ICON FOR EVERY APP (he said Dec 26 «عايز كل ال apps تبقي بنفس الايكون … فريده تطبيق واحد علي كل الاجهزه ولكن بوظائف
  مختلفه … يبقي ليهم identity واحده»): the master is the phone's glossy `android/app/src/main/res/drawable/ic_launcher.xml`
  (= web/app/img/icon.svg); the tablet's and «فريدة كار»'s `ic_farida` and Farida TV's `ic_farida` are exact copies, the
  TV's tiles (the app and «كليبات الكاميرات») put it on her dark 16:9. A new app or a new launcher entry takes a copy of
  the master, never its own drawing. Test `home-agent/tests/test_icons.py` (fails if any copy differs). Claude TV 20;
  the tablet and the car get it with their next build.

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

## من «فريدة in the car» في الدفتر القديم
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
