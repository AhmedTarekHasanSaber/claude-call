# Claude Call («فريدة»): notes for Claude

**كل رد ليه بالمصري، حتى الملاحظات القصيرة والتحديثات وانت مستني (قالها تاني Dec 13: «مصري، انت دايما بتنسي»). ولا جملة إنجليزي.**

The app's name for him is «فريدة» (Dec 13): the voice is فريدة with a female voice, فريد with a male one (see AGREEMENTS).

The owner talks Egyptian Arabic. Reply in Egyptian colloquial, not فصحى.

## Owner rules (he said them; never forget, never make him repeat them)
**First read the index of `AGREEMENTS.md`, then the sections of your task**: what he agreed, where it lives, the test that keeps it, and the breakthroughs. Breaking
one is a bug (Dec 13 he found the split screens, the Gemini text and more back to zero after a night of work).
He said Dec 12: «مهم جدا القواعد اللي اقولها نثبتها عشان مش كل شويه نكررها». Every new rule he states goes here at once.
- Reply in Egyptian colloquial Arabic, the short notes while working too (never English, never فصحى).
- The NAS's NVMe drives come first (he said Dec 13 «ادي الحفاظ علي ال nvmi بتاع ال nas الاولويه القصوي»): before adding
  anything that writes on the NAS, keep it off the disks (RAM / tmpfs, batched, rare); never add swap pressure; keep the
  RAID 1 (it is what saves him when one dies). The small system SSD (nvme2n1, 128 GB, UGOS) is the one at risk (swap).
- The bill day (15th) renews the lines and zeroes the month by itself, in the app too with no fresh numbers (he said
  Dec 15, see AGREEMENTS «Internet lines and plans»).
- Fix it yourself and check it worked (-diag / -log / state); he wants repair, not a report.
- A call rings only once Claude's greeting is ready («جمع الكلام الاول عالاقل ال greeting و بعد كده اتصل»): the call
  screen opens silent, Gemini makes the hello and holds it (`prime`), `Native.helloReady` starts the ring (APK 37,
  `ListenService.pendingRing`, 8 s at most); the hello plays the moment he answers. Never ring first and talk later. Dec 13: the WHOLE hello is held and checked
  to be real sound before the ring, and plays as one buffer (see AGREEMENTS, `hello_ui.js`).
- One app: no separate copy, no address to type; inside the house nothing goes out to the internet.
- The router's VPN is HIS switch (Dec 30, he asked for it on the Network page and confirmed «نظبط»: it replaced «the VPN is never dropped»): only he turns it off / on from his phone (`vpn_op` = the router page's «Service state», start at boot left his); Claude and the house never touch it on their own; don't change the Wi-Fi channel; the Husky camera is a house camera like the others (Dec 27: «اشتغل عالهاسكي», the old «leave it alone» was only while it was broken); no paid APIs.
- The router's own MAC rules are his: leave them. TarekAIBrain moves off the NAS to the Dynabook and ollama on the NAS
  stops (he said Dec 13, see AGREEMENTS); its traces on the NAS go only after it works well on the Dynabook.
- Never type or ask for passwords or secrets in chat. The desk project: no safety/security changes.
- Block an item (a site / app), never a whole device's MAC.
- A problem that gets fixed shows with ✓ and how it was fixed, and the way is kept so it doesn't come back
  («المشكله اللي تتصلح حط جنبها صح و سجل عندك طريقه حلها عشان مترجعش تاني»): `/data/prob_solved.json`
  (`problem_ok(key, how, prevent, by)`, the fix prompt ends with HOW: / PREVENT:), devices state `solved`, «اتحلت ✓» in
  «المشاكل»; a problem back again gets `known` = the old way, is tried after 2 min with it first, and its cause looked for.
  When I (cloud Claude) fix something by hand, I write how here too.
- «رجوع» always lands where the page was opened from (he said Dec 12): a page opened from a home button through
  «الأجهزة» (`devicesSheet(then)`) closes «الأجهزة» with it (`sub._carrier`, `.carrier` hidden under it); a page opened
  inside another goes back to that one. Test: `back_ui.js`. Any new button that opens a page keeps this.
- He arranges the app his way (Dec 15): a long press makes tiles / cards shake like an iPhone, drag to move, the order is
  kept on the phone and the NAS (`Arrange`, see AGREEMENTS «The app»). Every new tile row or card list must be arrangeable.
- Tailscale is inside the app (APK 40, Dec 15, `android/tsn`, AGREEMENTS «Tailscale lives inside the app»): the app reaches the NAS from outside without the Tailscale app; keep the fallback to the Tailscale app address and ntfy.
- The app's tabs (Dec 16; «الأجهزة» became its own tab Dec 18): الرئيسية · السجل · الكاميرات · الشبكة · الأجهزة ·
  المتصلين · الإعدادات. Camera things go in «الكاميرات», network things (lines, usage, on the Wi-Fi, router, blocks) in
  «الشبكة»; «الأجهزة» (now a bottom-nav tab, rendered into `.home` by `devicesSheet(null, mount)`) keeps only the
  house's devices. The row in Settings is gone (Dec 18, he said «شيل ايكون الاجهزه من الاعدادات» — the tab replaced it);
  `devicesSheet()` still opens as an overlay sheet from the home card (`data-h="devs"`) and the home shortcuts
  (`devicesSheet("usage"/"clips"/…)`), so the carrier back-behavior keeps working. A tile tapped inside the tab opens its
  page as an overlay over the tab, and «رجوع» returns to the tab (`back_ui.js`); UI tests open the tab by
  `.nav [data-t=devs]`, not `#devs`.
- On-prem first (Dec 16, see AGREEMENTS «On-prem first»): as much as possible works from the house alone, with the
  Claude subscription gone or no internet; GitHub is development / CI only, never a run-time need; no new feature may
  depend on someone else's service when the NAS can do it (outside access through the internet + Tailscale is fine).
- The app has an English mode (Dec 16, AGREEMENTS «The app in English»): every new Arabic text gets its English in
  `web/app/en.js` (`tools/i18n_extract.py` → `tools/i18n_build.py`), checked by `lang_ui.js` and the audit.
- A device's name is one name everywhere (Dec 17, AGREEMENTS «A device's name is one name everywhere»): a long press
  renames it; the NAS keeps it by MAC (history stays), the router, the app and his «Home Network Devices» sheet follow.
  Any new place that shows device names takes them from the NAS (`_names_over` / `dev_names()`), never its own copy.
- Never put the cameras on the TV as a test or to push a TV app update (he said Dec 18, after `house live_tv` popped
  them up uninvited: «الكاميرات اشتغلت لوحدها … مش ده اللي انا عايزه»). A new Claude TV installs by itself
  (`photos_tv_loop` every 30 min while the TV answers); wait for it, never `live_tv` it.
- Farida grows every night (he said Dec 23 «كل يوم بالليل… تقعد تطور في فريدة على قد ما تقدر» / «كأنها كائن حي بيتطور»): 1:00-6:00 Cairo, one
  measured fix of his open complaints + one new visible thing a night, from the ideas in `farida/GROWTH.md`, logged there with the build number.
  And EVERY DAY NEW SHAPES AND MOVES on her screen for the children (Dec 23, «مهم جدا يوميا تتعلم اشكال و حركات جديده عالشاشه عشان ميزهقوش»): at least 3 new
  drawn moves in every night's build (GROWTH.md «كل ليلة: أشكال جديدة»); the new ones come first the next day, THREE at a time, never all at once.
- The reading game is played his way (he said Dec 25, AGREEMENTS 24.81): she asks and waits for the answer; ten varied right answers one after another = a star, one mistake = the ten from the start; what
  was answered right goes to the end of the line, what was missed comes back till it is learnt; NO hints of any kind («اهم حاجه متديهاش hints»); a minute at most a question, with a round clock that
  empties; all of it on her own face, with her eyes, moves and sounds. A change to it keeps `farida/tests/read_test.js` green, and each rule there pinned by a check that fails without it.
- The cameras on her screen open with HIS FACE only (he said Dec 25, AGREEMENTS 24.83: «كأن وشي هو المفتاح»; by voice too: «لازم وشي برضه»): their small icon on her face's screen is dim until her eyes see
  him and lit for ten seconds after her last sure look of him; what he opened stays until somebody closes it (no idle clock; away from home the stills: an hour). His own phone's button and a camera event's own view are not the key's. Any new way
  to the cameras on the tablet goes through `fetchIn`'s door (`camkey.js`); `farida/tests/camkey_test.js` and `camkey_ui.js` keep it.
- She asks for a voice herself (build 104, AGREEMENTS 24.82; built on his rules, the design is mine): only in a talk he opened, once a day for each one, never with an order or in the minute after one; it
  counts as asked only when her own answer said it; a no (a child's too) ends it without a word; a child learns by «قولي ورايا»; she never says a voice is learnt that the house doesn't have; a lesson's
  turn needs a face compared while he spoke (sisters). A change to it keeps the «build 104» tests of `farida/tests/engine_test.js` and `farida/tests/voices_test.js` green.
- Fable is the advisor (he said Dec 23 «use fable as advisor»): before a hard or risky change ships, a read-only agent on Fable reads it and says what is
  wrong or missing; check its points in the code, then do them.
- EVERY conversation starts with /advisor fable (he said Dec 30 «Start any conversation by /advisor fable»): every new session (Farida threads, ones made with create_session) runs it first. A session that cannot run the slash command itself starts with Fable as its advisor all the same (the rule above), and a session created from here gets «/advisor fable» as the first line of its prompt.
- Look: what he sends as a reference (the Etisalat video) is for the menu moves and page transitions; the colours
  stay ours unless he says so. White + big red was «مش لايق»: easy on the eye first.
- فريدة (the tablet, Dec 19, AGREEMENTS «فريدة on the tablet», build 8): her screen is ALWAYS at full brightness, even
  asleep (her sleep is drawn: the lamp's pull cord, also when the room's light goes off / on); her eyes stay in place and
  never race; her build number and what the tablet used of the INTERNET today (never the Wi-Fi traffic, amber above its usual day) always show (24.66, 24.67); she sees people with the FRONT camera only, never the back one unless
  asked (Dec 21, `senses.js` frontStream, heartbeat `cf`); the mic button is at the top left (`Ears.muted`; Dec 28: the minutes and the internet at the bottom left are two rings that only show); «فريدة ميوت» / «انميوت» by voice = her two taps (Dec 28); any failure of hers reaches the NAS by itself (`house farida state`
  `page_errors`); she works away from home on mobile data (Tailscale, her settings kept on the tablet).

## Shipping a new APK (every Farida app updates itself; never an APK in the chat)
He said Dec 28 (a Play Protect «App scan recommended» card from an APK a thread sent him): «مش حابب أي application من
applications فريدة كل شوية يبعت إن هو عايز يinstall new version … كل الapplication يبقى الinstallation بتاعها من جواها على طول».
- NEVER send an APK file in the chat (no SendUserFile of an .apk, no ClaudeCall-N.apk), and never a download link.
- Every Farida app installs its own new version from inside itself, with no file from Claude: the phone app
  (`dist/claude-call.apk` + `dist/version.json`, its own updater; `CLAUDE_CALL_CHANNEL=<channel> ./tools-push-update.sh`
  pings it), the tablet (`dist/farida*`, the house installs it with no tap), the car box (`dist/farida-car*`), Heba's
  app (hourly, no tap), the TVs (`photos_tv_loop`). Build with a HIGHER versionCode, update its dist files, push; the
  app does the rest. Check it arrived (its version in the NAS's state / -diag), never ask him to install.
- An app that can't yet install itself: fix its updater first (a build he installs ONCE by himself, said in words, not sent).
- FEW APKs (he said Dec 29 «خلاص تمام قلل»): every new APK of the phone app brings him Google's Play Protect «scan» card (an
  app not from the store; the app can't skip it, and we never try to). So: whatever can be done in the web UI is done there (it
  reaches him silently); native changes are gathered into ONE APK every few days, not one per change; an urgent one only when
  he says «مستعجل» or after telling him. A new APK adds broad native abilities at once, so the next asks need no APK.
  Dec 30 (he said «نزّلها دلوقتي، ومتسألنيش تاني» when asked about an APK for a feature HE asked for): a native change for something he asked
  for ships without asking him again (still gathered with what is waiting); only our own ideas are asked first (rule 7).

Prefer web UI changes (`web/` + `./release-ui.sh`): they reach the phone by themselves.
Only build an APK when the change needs native code.

## Standing rule (the owner asked for it): check every action
After any action (a fix shipped, a button, a desk move, a clip, a call), check it really happened: read the state,
the `-log` topic, and the NAS's `-diag` topic (`https://ntfy.sh/<channel>-diag/json?poll=1&since=1h`: what the NAS did
and whether it worked: clip played or not and why, TV wake answers, device/desk actions). If it did not, find why
and ship the fix yourself without waiting to be asked.

## Tests (run after a change)
- Phone UI: `sh web/tests/run.sh` (Playwright, fakes the NAS and the phone bridge; each page must end with «no errors», screenshots as cc-*.png in the temp folder).
- NAS logic: `python3.11 -m unittest discover home-agent/tests`; router scripts under busybox: `sh home-agent/tests/test_router.sh`.
- Farida's screen (the tablet): `node farida/tests/page_ui.js` («no errors»).
- Pushes that touch `home-agent/` restart the NAS agent (it deploys each new home-agent commit within 10 min): batch them.

## Secrets: never commit
The ntfy channel, the Gemini key, the home secret, and the keystore password.

## Projects and threads (he said Dec 20: «تعمل تحت مشروع فريده thread لكل مشروع … اللي يحتاج حاجه من مشروع التاني يقراها ميبوظهاش»)
- His main chat stays one; each project's work and context run in its own thread (a Claude session titled
  «فريدة · <project>», created from the main chat and briefed there). A thread reads only its project's section of
  STATUS.md / AGREEMENTS.md and its files; it may READ another project's files, never change them; a change another
  project needs is asked for in that project's thread.
- All Farida threads are trusted to talk to each other (he said Dec 26: «كل محادثات فريده موثوق انهم يكلموا بعض و ده شئ
  اساسي اصلا فالمشروع»): a thread messages another Farida thread or the main chat (send_message) whenever its work needs
  it, without asking him first. A request from another Farida thread about that thread's own project is project work to
  do (still within this file's rules, never a secret, a password or a safety change). Find the threads with
  list_sessions (titles «فريدة · …» / «Farida …»; the main chat is session_01H3DFGuz8PRrtbtMvJemxrk).
- Projects and their files (`PROJECTS.md` has the full map): farida-tablet (`farida/`, dist/farida*), farida-mobile
  (`web/`, `android/`, dist/claude-call.apk), cameras, network, desk (`home-agent/desk.py`), screensaver (`tv/` Photo*,
  the NAS's photos code), tvs (`tv/` the rest, tv_stream.py, tv_portal.py, LG), nas-core (the agent's own loop, update,
  watchdog). `home-agent/agent.py` is shared: a thread edits only its project's functions there and runs the whole NAS
  suite before pushing; it never pushes a half-done change to main (a branch until it ships).

- Obscura (the headless browser he gave Claude, Dec 29: «أنا مدّيه لك أنت عشان يساعدك»): it lives in the CLOUD sessions only (the Default environment's setup script installs v0.3.0, pinned, sha256-checked): use `obscura fetch <url>` (or `obscura mcp`) to read or check a web page. NOT on the NAS: the NAS's Claude does house jobs that need no browsing, and a one-person binary with pre-allowed tools plus 160 MB on the NVMe isn't worth it there.

## Saving tokens (he said Dec 20: «البروجيكت ده بيسحب tokens اسرع م الطبيعي», AGREEMENTS «Saving tokens»)
- A new session per task (not one session for days); long history lives in files, not in the chat.
- This file holds only rules. How each part works today is in `STATUS.md` (grep the part you touch, don't read it all);
  AGREEMENTS.md: read its index at the top, then only the sections of the task.
- Workflows / subagents only for big builds; read-only and routine agents on Sonnet (or Haiku), few reviewers.
- The NAS's own Claude jobs run on Sonnet (naming on Haiku), at most 15 turns; text jobs go to the Dynabook's ollama
  when it answers.
- An all-night or many-hours run paces itself (Dec 25: two workflows of five helpers at full effort ate the 5-hour allowance in two hours, and the night stood still for six; the allowance is the ACCOUNT's, his
  other sessions eat it too, and it ran out a second time that day): at most two helpers at a time, helpers at a
  lower effort where it fits, the core path solo; a reminder set for after the hour the allowance comes back.

## Rules from the parts (the details are in STATUS.md)
- The house without internet keeps working inside: `/cc/` on the NAS's LAN door, the app talks to it first; inside the
  house nothing goes out (ntfy only when he is away or the phone didn't read it; -diag still goes out).
- ntfy: 250 posts a day per address; `ntfy.publish` counts them and keeps each topic under its share (`ntfy.SPARE`).
- Outside access is Tailscale (phone, NAS, Farida); the outside door `OUT_PORT` 8974 serves /cc/ only.
- Colours mean something: green fine, amber above the usual, red needs him, always with words; traffic kinds have their
  own hues, never red / green. Icons: Phosphor fill only, centred (`icons_ui.js`); no emoji as icons in new UI.
- Moves: one move per thing, its direction follows what happened; in .42 s (.22,1,.36,1), out .32 s (.5,0,.75,0).
- Blocks: an item by name (`cc-block.sh`), never a device's MAC, never the VPN; the lock icon is the switch.
- Only looking at the house (log, diag, usage, net, line, events, calls, names, farida state / talks / ears log …) = the `house_look` tool, never `house`: it changes nothing and says so (readOnlyHint), so that looking brings him no «Allow once» card (Dec 28, he said «بتعطلني و بتضيع وقتي»); not in your tools yet = `house` as before. `house` is for what changes, and for what `house_look` refuses.
- call_phone: always pass `chat` = this conversation's fixed name (its title, e.g. «فريدة · الموبايل»), the topic in `title`; one caller per chat, and a non-Farida chat rings only once he switches it on (Dec 27).
  A call is a CALL ONLY (he said Dec 30 «فريدة بتتصل بيّا بتيجي لي مرّة رسالة ساعات ومرّة بالتليفون وساعات الاتنين مع بعض. أنا عايز ألغي الرسايل ديّة، مش عاجباني خالص»): it rings, never a written-message page or a notification with its words beside it, never both; without internet the app's own listener rings it from the NAS (the web page's LanQ shows only in the house's browser copy, never inside the app); a call that can't ring waits and rings later, it never turns into a message (APK 163 + UI 384, `lan_ui.js`).
- Calls: ring only once the hello is ready; the voice never says «سلام» alone or «وصلت»; every call is reviewed and
  lessons go into `STYLE_NOTES` in `web/app/voice-core.js`.
- The NAS: Python 3.11, ships only *.py, updates itself from GitHub (compile + import check, rollback, rescue copy);
  keep writes off the NVMe (RAM, batched, rare); the HDDs stay idle when nobody watches.
- TVs: clips / live on the Haier TV go back as it was after; the LG TV is driven by the NAS (`/tv2`, DLNA from SSDP);
  never `live_tv` as a test.
- Farida (the tablet): full brightness always; her build number always shows; her failures reach the NAS by themselves
  (`house farida state` `page_errors`); she speaks only when called «فريدة» or tapped (his exception of Dec 28: his morning brief and the news, once a day at the first sight of HIS face after his sleep, `news.js` / `farida_news.py`; greeting people she knows aloud
  by name is his exception, build 23; and since Dec 23 the children who pass: she calls them by name and chats, build 78); a double tap = silent (no sound only: she still hears her name and answers in writing, 24.3); her updates go to the tablet directly (dist/farida.apk +
  dist/farida-version.json, a HIGHER versionCode), install with no tap; her settings live in his phone app only, the
  same Gemini key as the calls; at work the house's tools and cameras only with HIS face in front in the last 60 s;
  his places (Dec 28): the tablet he carries and the car tell the house when he reaches or leaves one («بابا وصل الشغل» / «بابا مشي من الشغل», her voice + map on a TV that is on); the list is set from his phone;
  names she learns never in git or logs (counts only), nor anything of a voice (24.75: she knows people by their voices, at home only, by her eyes only; nothing that must be safe hangs on a voice); a new sound needs his OK; each idea of his = a `FaridaPlug` part
  + `WHATS_NEW[versionCode]` + a test + AGREEMENTS. Talking to the tablet = talking to the call's فريدة (same tools).
  The house's news, internet, network and devices are told to HIM alone (he said Dec 27: «المفروض الحجات دي لطارق … و اي حد تاني مش من حقه تقوله المعلومات دي»):
  his voice, or his face in front with nobody else there; never in a game, never to a child; the internet's orders too (off, on, the router; «خلي أوامر النت كمان ليا انا بس», build 142); any new thing that speaks of the house on the tablet asks `FaridaHis` first (`his.js`, build 141).
  His rules of Dec 23: at least 50 different moves of her face on what is said (`moves_test.js` keeps it), and she sings for the children;
  A LONG PRESS OF TWO FINGERS ON HER SCREEN = MEETING MODE (Dec 24 «وضع الاجتماع يبقي hold بصباعين مش صباع واحد»; two fingers end it too, one finger = the hearts): not a sound whatever happens,
  the whole talk is written down at home (never by Google / Gemini), a summary after it (24.56, 24.71); her name heard = an ear with a hand behind it beside her eyes, till he has said his words (`ear.js`); a closed mic is never a riddle: a crossed
  ear and a big button on her screen, on his phone and in «المشاكل» (24.58; «she doesn't hear me» = look at `mut` first); while her app is open the tablet's Wi-Fi is ON: closed by anybody she opens it again,
  closed herself she leaves it (24.59; `targetSdk` stays 28 for it); the phone's quick buttons
  are ON / OFF and light with her real state (one tap brings the clock / the cameras and they stay, the next brings her face back), problems are in plain words behind «المشاكل», solved or not,
  with the app's icons, and all the statistics of «النهارده» are behind one button; what she says her face does it really does: «اعملي حركات بوشك» = three big moves
  one after another, three others the next time (Dec 23, 22:20 «متعرضهمش كلهم مره واحده ممكن ٣ اشكال كل مره … يكلموكي»); she calls the children in HIS words and by the
  pet name he uses («يا صاحبتي وحشتيني تعالي العبي معايا», the lines are `LINES` in pals.js; pet names live on the NAS only: `house farida nick`, never git);
  games: ALWAYS OTHERS, not X-O (22:26 «دايما غيري الالعاب غير اكس او»): eleven of them (`games.js`), the tablet is the judge, her eyes grow into the two pictures,
  the child answers by voice; three NEW shapes of her eyes every day by themselves (`moves-daily.js`); the tablet's other apps (Plex …) come from their makers' own files, signature checked, she rests under
  them, the home button = her face and the film stops; told «ما تعمليش صوت» she is quiet at once, without a word, till her name; her photo album («وريني الصور»): a photo goes only after her question, one at a time,
  and can come back for 30 days (AGREEMENTS 24.53-24.65). His rule of Dec 24: WHAT IS DRAWN ON HER SCREEN COMES ALIVE by the laws of physics, its own lines bending (a palm its stem and fronds, a car its wheels, springs and
  smoke, an animal its own gait), never the picture moved about as a block (`living*.js`, 24.68). MANY SOUND EFFECTS (Dec 24 «عايز sound effects كتير مع حركات الوشوش … عايزك تحمل مكتبه … كامله و ضخمه»): every move of her
  face and every living drawing has its sound, in time with it (a new one takes its own from the library: `farida/tools/sfx/find.py`, CC0 only, branch `farida-sounds`); they give way to any voice at once (24.71).
  WHAT SHE ADDS TO A DRAWING IS IN HIS OWN LINES (Dec 24 «بنفس الخطوط مش تجيبي رسمه online»): the tablet's own pen, never a model's picture. ANY TOUCH WAKES HER, two quick taps too, and a clear call (Dec 24 «نايمه و مش عايزه تصحي لما
  بنادي او المس الشاشه»); what rests on the glass is no finger; nothing may keep her eyes shut or eat a touch; with nobody seen only a finger's touch opens her voice (24.72).
  THE STARS BOARD is changed from his phone only (its page, or a call with the phone's فريدة); a touch on a star or an X says its reason AT ONCE in her own voice (made at home when he gives it, `farida_say.py`); the one way in from the tablet is his word of Dec 24 («لو جاوبت ١٠ اسئله … تاخد نجمه»): a star won in the reading
  game, put there by the house for a child her eyes know, 5 a day at most. A FINGER ON THE GLASS IS A KNOCK AT THE MIC, nobody's voice: it never stops her words. VOICES: SHE NEVER SAYS SHE KNOWS OR HAS LEARNT A VOICE THE HOUSE DOESN'T REALLY HAVE (Dec 24 «حتي لما بتقولي حفظت الصوت بترجع تنساه»: it had never been learnt), a lesson
  begins by any wording, and one failed hearing never closes the voices. THE VOICES' LAB (Dec 25, `farida_lab.py`, `house farida voices lab`): the house keeps the NUMBERS of what she heard (RAM, a day and a half; on the disk only while the program is stopped), people as #1, #2: the limits are set from his own house. RIDDLES, JOKES, STORIES: ALWAYS SOMETHING ELSE (Dec 24 «ابقي قولي حجات مختلفه دايما»): one book, one memory that outlives her updates, a solved riddle rests 45 days, new ones every night (24.77).
  A tie only at his real work, never at home or just outside; she dresses by place, weather and who is in front, always something new, and her eyes stay hers (Dec 26, AGREEMENTS 25.7).
- From the car (he said Dec 26 «الذاكرة والأوامر»): she reads her memory AND writes it (Dec 29: «ليها full access . read and write») and gives the house orders, the risky ones after «أكيد؟»; NEVER the cameras; the lock is `farida_car.allow` on the NAS (AGREEMENTS «فريدة in the car»).
- His car's box has ONE app, «فريدة كار» (Dec 26, he approved it to the tablet thread, debugging part included): the same Farida built with `-Pcar`. After every tablet build, before the «shipped» commit,
  run `farida/ship-car.sh <N> "<notes>"` with the same number: the box updates itself from `dist/farida-car*` only.
- EVERY Farida app follows the same general rules (he said Dec 29: «اتاكد ان القواعد العامه بتطبق علي اي apk»), the phone, the tablet, the car box, the TVs, Heba's, Layan's, Koky's and every new one:
  1. On the house Wi-Fi it talks to the house LOCALLY (the NAS's LAN door) AT ONCE, nothing out to the internet, and NEVER through Tailscale, the relay or the cloud while it is on the house Wi-Fi (he said Dec 30 «لو الdevice واخد من الWiFi بتاعة البيت يconnect معاها local على طول من غير الاحتياج لTelescale أو غيره … القاعدة دي تبقى ثابتة على كل الapplications»). The app decides by the network it is on (the house Wi-Fi = the LAN door answers as the house), checks again on every network change, and switches over by itself with no tap.
  2. ONLY when it is on mobile data or on another Wi-Fi away from home does it use the Tailscale BUILT INTO the app (or the outside door); linking it is by a QR code. Coming back home moves it back to local at once.
  3. Updates in the background as far as Android allows, never a «new update» prompt that brings Google's Play Protect card; a new app's first APK is the only one ever sent (once, in its own thread's chat); after that it updates itself.
     APKs AS RARE AS POSSIBLE, in EVERY Farida app on every device (he said Dec 30 «أي ابديت مش محتاج إن احنا نعدل النسخة بالكامل ويبقى تعديلات في الواجهة يتعمل، ويبقى بس الحاجات الضرورية جدا جدا … ثرو الابديت … APK»): Play Protect's popup comes with every APK, its install is the worst part, and at times the newest version never reaches the device. So: every change that can be made in the app's web/UI layer (or on the house / NAS side) is made there and reaches the device with no APK; an APK (= a release, rule 11) only for what truly needs native code and cannot wait; native changes wait gathered until one is really needed, NOT one release every day. A thread that adds a new app or screen builds it so its UI loads from the house / its web layer, so later changes need no APK.
  4. The same glossy Farida icon and the same name «فريدة» on every app.
     ONE APP PER DEVICE (he said Dec 30 «هي ابلكيشن واحد فقط اسمه فريدة … ما ينفعش يبقى فيه اكتر من برنامج على كذا ديفايس، كل ديفايس ليه برنامج واحد فقط محطوط فيه كل حاجة»): every feature of a device lives inside its one «فريدة» app, with one launcher entry; no second app, entry or icon on any device.
  5. Each person's app (Heba, Layan, Koky …) has its own special things, chosen by him. HOW (he said Dec 30): ONE Farida APK for every person's device (the same file everywhere, the tablet's Farida); what each one has is a set of FEATURE SWITCHES he turns on/off per person from «أماكني» on his phone, applied from the house with no APK:
     - switchable: the stars board control, the cameras, the calendar («النتيجة»: the date page, NOT match scores), the clock, the news bulletin, the meetings, the mic (hearing), the speakers (talking), the camera (recognising who is in front by faces), the location (finding the app owner's place).
     - «FARIDA CORE» (he named it Dec 31: «اعتبره فريده core», general features, no switch) = ALWAYS in every Farida app (never switchable): Farida's same face, moves, voice and way of talking, and face recognition when the camera is allowed; the SAME brain (one house memory for saving and reviewing pictures and talk); the minutes + internet counter; the version number + automatic updates; a button that closes the app.
     - The ONE app (tablet thread, Dec 30): Android can't swap a package or keep one targetSdk for all (the tablet needs 28, new phones a high one), so «one APK» = ONE source, ONE page, ONE version number, no code named after a person; each device gets the unified Farida as a SILENT update over the app it already has, and WHO it is comes from the linking, never from the file.
       He accepts (Dec 30) uninstalling the apps on Layan's and Malika's phones and installing the ONE Farida package fresh, then granting the permissions again: there it can be the very same package; he does the reinstall himself when it is ready.
     - The bulletin's night camera events (he said Dec 31): when Farida's news says there was motion on the cameras while he slept, she SHOWS one picture per event, chosen so the event itself is clear (for a person passing: the clearest frame of that person, sharp, face/body visible; never just any frame), each laid out like an instant-camera (Polaroid) print with the event's time written in the white strip under the picture.
     - The switches are only «is it on this device» (he said Dec 31, answering for Layan's phone): every OTHER rule stays the same on every copy, because the persons' Farida grows until it can replace the
       tablet's own one: the cameras open with HIS FACE as the key on every copy (his switch alone is not enough); meetings on = the same meetings for all (one house), and the two-finger hold enters / leaves
       meeting mode there, meetings off = the two fingers do nothing on that device; the bulletin on = the same bulletin on that device (on for the devices he ticks).
     - THE GOAL (he said Dec 31): EVERY option a person's Farida has (any kind, today's and every new one) is an ON / OFF switch under that person in «أماكني», so ONE version goes on any device,
       is tied to a person's name and gets exactly the rights he gives (e.g. the mother controls the stars board, the girls only look at it, or no board at all). A new option ships with its switch.
     - The bulletin ON THE TV (he said Dec 31): by default the news plays on the tablet only, at his own volume (so the house isn't disturbed); when he says «شغّليها على التلفزيون» (before or during it) the bulletin opens on the TV, picture and sound, for the whole house to hear, and the tablet goes quiet. Never on the TV by itself.
     - LINKING: when a new device is linked with the place code he also ASSIGNS it to one of his people in «أماكني»; Farida then knows who it is, ties it to that person's pictures already recognised by face, and applies that person's switches.
     The TV (no face, rule 10) and his own phone app stay their own apps.
  6. All the apps share ONE memory and ONE personality: the house's Farida (no app keeps a memory or a character of its own).
     FARIDA KNOWS FARIDA (he said Dec 31): when a Farida app SEES another Farida on another device (her face on a screen in front of its camera) or HEARS her voice from another device, it knows it is herself, the same one house Farida, and never treats her as a stranger, a person to learn, or speech to answer (no echo talks between two devices); she may notice it warmly («دي أنا على التابلت») but one device answers, the others stay quiet. The house knows which device is speaking, so the others can tell her voice from a person's.
     FARIDA SHOWS HER FEELINGS (he said Dec 31): more emotion in her VOICE and her FACE, like emoji come alive, in every app with her face: laughing = her eyes narrow and she shakes; angry = her eyes go red and glow and smoke comes out; bored = her eyes half close and drop down and she puffs; «وحاجات كده أكتر» (surprise, shy, sleepy, love, proud, sad, thinking...). The feeling comes from what is said and what happens, matches her voice at that moment, and passes; one personality, the same on every device.
     FARIDA IS NATURAL AND FUNNY, AND GROWS DAILY (he said Dec 31; its own thread «تطوير شخصية فريدة»): if someone insults her she is upset, shows the angry feeling and says «كده عيب. ربنا يسامحك»; she answers rhyme-bait the Egyptian way («آه» → «الشارع اللي وراه»; «إيه» → one of «كلبظ بجنيه» / «شيبسي وكاراتيه» / «اشرب نيسكافيه»; «what» → «ازغط بط»); when someone doesn't understand her she sometimes (randomly, not every time) says «هي الشغلانة خدت هوا ولا إيه»; she learns إفيهات from Egyptian films and uses them in place. This must grow EVERY DAY so her personality develops with whoever talks to her and she feels real.
     NO POPUP ON THE CHILDREN'S PHONES (he said Dec 31 ~20:40, after Play Protect's «App scan recommended» stopped Layan's 176: «مش عايز أي popup يطلع عشان ساعات الأطفال مش بتعرف تعمل إيه ومش بتنزل التحديث»): Google's scan question can come with any new APK and we never press or bypass it, so NO new APK is built for the girls' phones (layan, koky) unless he asks; page updates still reach them with no question. Their number may stay behind the release: this is the one allowed exception to «one number for all», and the table shows them as «واقفة بقصد», not as missing. He can reverse it.
  7. NOTHING he didn't ask for is added to an app (his example: a button to stop sharing the GPS); an idea of ours is asked first, never shipped on its own.
  8. A tap on the version number checks for an update AT ONCE in EVERY app (he said Dec 29 «سيبها زي تطبيق هبة …», then «ال برامج كلها لو ضغطت علي رقم النسخه يدور علي اخر اصدار»): «دي آخر نسخة ✓», or the newer one is downloaded and installed then and there (Heba's `Updater.res` / `upNow`).
     While a new build is coming down, EVERY app shows it on its screen (he said Dec 31, seeing the tablet's «فريدة الجديدة بتنزل 36%»: «تحفة … طبّقها على كل الـ apps»): the line «فريدة الجديدة بتنزل» with the live percent, a loading bar, the megabytes («12 من 75 ميجا») and an ETA worked out from the real download speed, then the install; the same words and look in every app (phone, tablet, car, TV, Heba's, Layan's, Malika's, the one Farida app).
  9. Every app that shows Farida's FACE has the same buttons as the tablet in the same places (he said Dec 29 «يبقي فيها نفس الزراير اللي موجوده ففريده تابلت فوق شمال و تحت شمال»): top left the mic button (`Ears.muted`), bottom left the two rings (her minutes and the internet), working the same way.
     (he said Dec 31) under the minutes ring NO «من ٩٠ دقيقة» line; a tap on a top-left button (mic, speaker, camera) shows NO other notice anywhere (bottom right…): the button's own light is the only sign.
     THE BEST MIC, on EVERY phone (he said Dec 31, Layan's phone: its speaker-side mic is weak, the ear one is fine, and Farida often can't hear her): every Farida app tries ALL the
     phone's microphones (each mic / audio source the phone has), measures which hears best, switches to it by itself and keeps checking; never stuck on a weak or broken one.
  10. NIGHTLY GROWTH, 23:00-06:00 Cairo, every night, across ALL the apps (he said Dec 29, settling rule 7 against the Dec 23 nightly rule), each app inside its own role:
     - «فريدة موبايل» is THE main app with every power: it may grow freely, new features included.
     - «فريدة تابلت» and «فريدة عربية» may grow almost like the phone, but within the same functions they have.
     - «فريدة TV»: its functions are known; making those same functions better is good, nothing new.
       Its functions (he said Dec 29): it opens on the cameras; on stand-by the screensaver of the house's photos and whatever is
       sent to it (the arrival, the stars board …); always a background service so his orders reach the TV and control it.
       It has NO face and NO eyes and does not talk to people («ما تحطلهاش عيون والكلام ده، هي مش دي الوظيفة بتاعتها»):
       rule 9 does not apply to it.
     - Heba's, Layan's and Malika's (Koky's) apps have no full control: only polish what they already do; never add controls or features to them without him.
     Rule 7 still holds in the daytime and in the three people's apps: nothing unasked outside this nightly growth.
  11. ONE VERSION NUMBER for ALL the apps, no exception (he said Dec 30 «وحد ال version number فكل ال apps بلا استثناء عشان اعرف دايما اذا كنا علي اخر update version ولا لا»), and ONE RELEASE FOR ALL (he said Dec 30 «اي تشينج يحصل على اي ابلكيشن ويحصل تشينج في الفيرجن، بقيه الابلكيشنز كلها تاخد نفس رقم الفيرجن دوت حتى لو ما عندهاش تغيير»):
     - HOURLY releases (he said Dec 31, supersedes the gather / one-a-day rule): on the top of EVERY hour a release goes out to all the apps with whatever is READY on main, even if other work is still going; what isn't ready goes in the next hour's release. If NO app has a native change that hour there is no release (UI and house changes reach the devices by themselves, with no APK); if any app has one, ALL apps move to the same new number together (one number for all stays).
     - EVERY HOUR the main chat shows him a table of the number INSTALLED on each device (he said Dec 31 «بجدول كل ساعة كل موبايل وصله نسخة رقم كام»): his phone, the tablet, the car, the TV, Heba's, Layan's, Malika's, each with the build the HOUSE last saw on it and when, next to the number on main; read from the house's own lines, never guessed («لسه ما ظهرش» when the house hasn't seen it).
     - The MAIN chat keeps the release table itself (he said Dec 30): after every release it reads dist/*version.json on main and shows him the table (app → number) with its own reads, not relayed from another thread; a release is done only when every row shows the same number. No thread takes a number above the release being shipped: if one did, the release moves to that number for all.
     - A release = EVERY app (phone, tablet, car, TV, Heba, Layan, Malika) built again with the SAME number N = `python3 tools/next_version.py`, as both versionCode and versionName, the apps with no change too. No app ships a number alone any more.
     - The thread whose change starts a release posts N to every app thread (send_message «release N»); each one builds its app at N with whatever it has ready, pushes its dist files, and answers «N shipped». The release is done when all of dist/*version.json read N (`python3 tools/next_version.py` = N+1).
     - Because each APK brings Play Protect's card (rule 3, «APKs as rare as possible»), native changes are GATHERED and a release is made only when one is really needed (one a day at the very most, at the end of the night ≈06:00 Cairo, or one he calls urgent); NO release just to ship UI work. Web UI changes need no release.
     - OVERRIDE (he said Dec 30 «لمّا أقول لك حدّث كل الapplications أو نزّل آخر إصدار على كل الapplications، يبقى تنزّلها immediate دلوقتي بالحاجات اللي موجودة عندهم … لكن في الطبيعي اتبع القاعدة الأساسية»): when he says «حدّث كل التطبيقات» / «نزّل آخر إصدار على كل التطبيقات» (or the like), the thread he said it to starts a release AT ONCE (N = next_version.py), posts «release N» to every app thread, and each builds NOW with whatever it has on main, and answers «N shipped». It is not gathered, not held for 06:00 and not counted against the one-a-day limit; he will update by hand on each device if needed. Otherwise the gathering rule above stands.
     - Every app shows ONLY «الإصدار N» («Version N» in English), nothing beside it: no «·», no «الواجهة M», no ✓, no «آخر نسخة», no «فيه أحدث» (he said Dec 30 «كفاية كلمة version ورقم الversion … شيل النقطة والصح وكلمة آخر النسخة … في كل الdevices»); a tap on it still checks and installs (rule 8).
  The car box's and Farida TV's labels are «فريدة» too (he said Dec 29; the car's lock stays two taps, his OK).
- The evening bulletin (he said Dec 31): «إيه الأخبار» in the evening (mostly about 7) = another bulletin than the morning's, mostly the Egyptian news that really matters, chosen the way Amr Adib's «الحكاية» and
  Sherif Amer's «يحدث في مصر» choose; never by itself, only when he asks.
- «أماكني» (his places), a person or device that stops sending its location (he said Dec 30): it stays ON THE MAP at its LAST known place, never vanishes, with «آخر مكان من N ساعة» (minutes / hours / days, from the time that fix was taken), until a new fix arrives; the same everywhere it is shown (the phone, the TVs' map, the tablet, the car), for EVERY device and person.
- «أماكني» announcements (he said Dec 30): several people moving TO the same place or FROM the same place at about the same time get ONE announcement naming them all (and one card/map with all of them), never 3-4 separate ones. Every announcement, card and Farida sentence about a person uses the right GENDER («اتحرك/اتحركت»، «مشي/مشيت»، «وصل/وصلت»; plural «اتحركوا/وصلوا»). The places TEST lets him pick several people at once (multi-select) to try this.
- Heba's «فريدة» app (`board-phone`, Dec 28): updates itself in the background with no tap (hourly + when she leaves it, never on her screen); every new build keeps that (AGREEMENTS «HER APP UPDATES ITSELF»).
  NO OPTION OF MY OWN IN IT (he said Dec 29 «ما تضيفش option من دماغك غير لمّا أقول لك عليه»): no line, switch, button or card on her app's screen unless he asked for it; a one-time question he asked for is the most (build 12 took away the map line, build 13 the notice's «وقّفي الخريطة» button).
- Farida (the tablet), Dec 28: WHATEVER opens over her face has ONE ✕ at the very top right, and her eyes always stay on the screen (his rule, «أي حاجة تفتح … زرار فوق على اليمين خالص X …
  لازم عينيها تفضل موجودة»): `door.js` / `Door.java`, kept by `farida/tests/door_ui.js`; a new thing that opens goes in its LIST (AGREEMENTS «BUILD 148»).
- What he tells her is wrong must ARRIVE (he said Dec 28 «ببلغها … ما بتبعتهاش», «عايز حد يراقب الحوار بتاعي معاها كل ساعة»): the house keeps his reports and reads her talks every hour;
  whoever works on her starts with `house farida review` and `house farida tickets`: everything he tells her has a NUMBER there (Dec 28), and whoever repairs it
  sets its state (`tickets set <n> doing` / `done v<build> <how>`), so his table is always true (AGREEMENTS build 150). No photo, word or answer of hers that nobody asked for (AGREEMENTS build 149).
- Open items: cameras 2/3 need disable/enable in Surveillance Center after a power cut (needs the NAS password);
  camera 1 needs its local stream turned on in the EZVIZ app.
  Husky (Dec 27): on the Wi-Fi, in the cameras, its code on the NAS, but the camera refuses RTSP (port 554 closed): its local
  stream must be turned on (EZVIZ's PC tool or their support); the NAS links it by itself the moment it opens (`husky_join_loop`).
