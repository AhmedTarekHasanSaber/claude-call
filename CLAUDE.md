# Claude Call («فريدة»): notes for Claude

**كل رد ليه بالمصري، حتى الملاحظات القصيرة والتحديثات وانت مستني (قالها تاني Dec 13: «مصري، انت دايما بتنسي»). ولا جملة إنجليزي.**

The app's name for him is «فريدة» (Dec 13): the voice is فريدة with a female voice, فريد with a male one (see AGREEMENTS).

The owner talks Egyptian Arabic. Reply in Egyptian colloquial, not فصحى.

## كل محادثة تقرا إيه وهي بتبدأ (Dec 31: الدفتر اتقسم)
1. الملف ده كله (القواعد العامة)، وبعده صفحتين جزءك: `notes/<الجزء>/STATUS.md` (شغال إيه، مفتوح إيه، إيه اللي ما يتكسرش، الخطوة الجاية) و`notes/<الجزء>/rules.md` (قواعده هو للجزء ده).
2. فهرس `AGREEMENTS.md`، ومنه ملف الموضوع اللي هتلمسه بس. رقم زي 24.81 أو جملة: `grep -rn "24\.81" notes/`.
3. بتلمس كود مشترك؟ أي حاجة في `web/` (حتى من محادثة تانية): `notes/mobile/rules.md` («رجوع»، الترتيب، التابات، الإنجليزي). أي حاجة في `home-agent/`: `notes/house/rules.md`. أسامي الأجهزة: `notes/network/rules.md`.
4. أسامي الناس ووشوشهم وأصواتهم وأماكنهم ما تدخلش git ولا الـ logs، من أي جزء (التفاصيل في `notes/tablet/rules.md`).
   - الاسم بيتاخد من اللي مكتوب في موبايله الرئيسي، وما يتكتبش جوه كود ولا ملاحظات ولا اختبارات (قراره Dec 31: «الاسم بيتاخد من اللي فالموبايل الرئيسي مش hard coded»). في الملاحظات نقول «كوكي».
5. قبل أي APK أو نسخة أو ترقيم: `notes/releases.md` كله. قبل أي حاجة ليها وش فريدة أو صوتها أو شخصيتها: `notes/tablet/rules.md`.

| المحادثة | الجزء |
|---|---|
| المحادثة الرئيسية | `notes/releases.md` (النسخة والجدول كل ساعة)، وصفحات `STATUS.md` |
| فريدة تابلت، شخصيتها، ألعابها، النشرة | `notes/tablet/` |
| فريدة موبايل، المكالمات، «أماكني» | `notes/mobile/` |
| التلفزيونات، شاشة الصور، Farida TV | `notes/tv/` |
| الكاميرات | `notes/cameras/` |
| فريدة في العربية | `notes/car/` (وقواعد التابلت، هي نفس فريدة) |
| الشبكة، خطوط النت، الاستهلاك | `notes/network/` |
| لوحة النجوم | `notes/board/` (قواعدها هو في `notes/tablet/rules.md`، «THE STARS BOARD») |
| موبايلات هبة وليان وكوكي، فريدة الواحدة | `notes/family/` (وقواعد التابلت) |
| البيت: الـ NAS (nas-core)، الدواكر، المكتب | `notes/house/` |

- اتفاق جديد يتكتب ساعتها في ملف موضوعه تحت `notes/` (بأرقامه واختباره)، وقاعدة جديدة لجزء في `rules.md` بتاعه، والقاعدة العامة بس هنا (ده معنى «goes here» و«its section of AGREEMENTS.md / STATUS.md» تحت). بعدها `python3 notes/notes.py index`. وانت ماشي حدّث `STATUS.md` بتاع جزءك.
- لو قاعدتين عكس بعض: ما تختارش، بص في `notes/CONFLICTS.md` واسأله.

## Owner rules (he said them; never forget, never make him repeat them)
**First read the index of `AGREEMENTS.md`, then the sections of your task**: what he agreed, where it lives, the test that keeps it, and the breakthroughs. Breaking
one is a bug (Dec 13 he found the split screens, the Gemini text and more back to zero after a night of work).
He said Dec 12: «مهم جدا القواعد اللي اقولها نثبتها عشان مش كل شويه نكررها». Every new rule he states goes here at once.
- Reply in Egyptian colloquial Arabic, the short notes while working too (never English, never فصحى).
- The NAS's NVMe drives come first (he said Dec 13 «ادي الحفاظ علي ال nvmi بتاع ال nas الاولويه القصوي»): before adding
  anything that writes on the NAS, keep it off the disks (RAM / tmpfs, batched, rare); never add swap pressure; keep the
  RAID 1 (it is what saves him when one dies). The small system SSD (nvme2n1, 128 GB, UGOS) is the one at risk (swap).
- Fix it yourself and check it worked (-diag / -log / state); he wants repair, not a report.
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
- On-prem first (Dec 16, see AGREEMENTS «On-prem first»): as much as possible works from the house alone, with the
  Claude subscription gone or no internet; GitHub is development / CI only, never a run-time need; no new feature may
  depend on someone else's service when the NAS can do it (outside access through the internet + Tailscale is fine).
- Never put the cameras on the TV as a test or to push a TV app update (he said Dec 18, after `house live_tv` popped
  them up uninvited: «الكاميرات اشتغلت لوحدها … مش ده اللي انا عايزه»). A new Claude TV installs by itself
  (`photos_tv_loop` every 30 min while the TV answers); wait for it, never `live_tv` it.
- Fable is the advisor (he said Dec 23 «use fable as advisor»): before a hard or risky change ships, a read-only agent on Fable reads it and says what is
  wrong or missing; check its points in the code, then do them.
- EVERY conversation starts with /advisor fable (he said Dec 30 «Start any conversation by /advisor fable»): every new session (Farida threads, ones made with create_session) runs it first. A session that cannot run the slash command itself starts with Fable as its advisor all the same (the rule above), and a session created from here gets «/advisor fable» as the first line of its prompt.

## Shipping a new APK (every Farida app updates itself; never an APK in the chat)
He said Dec 28 (a Play Protect «App scan recommended» card from an APK a thread sent him): «مش حابب أي application من
applications فريدة كل شوية يبعت إن هو عايز يinstall new version … كل الapplication يبقى الinstallation بتاعها من جواها على طول».
- (طريقة كل تطبيق في التحديث، و«قلّل الـ APK»، وجدول النسخ: `notes/releases.md`.)
- **`dist/farida.apk` هو فريدة الواحدة، للتابلت والعربية ولكل موبايل (1 يناير 2027): بيتبني بـ `farida/ship-kid.sh phone N "<notes>"` بس.** البناء العادي (`assembleRelease` من غير `-P`) بيرجّع التابلت لورا، وبقى واقف بنفسه. `layan` و`koky` و`farida-phone` ما يتبنوش. **ولا خدمة accessibility ولا سماع إشعارات ولا قراية رسايل في الملف ده (حماية جوجل بترفضه على الموبايلات):** شغلها بيتعمل بطريقة تانية (`Front`، `CarLeave`، البيت). **تلات ملفات بس لكل نسخة (23:20): التلفزيون، موبايله الرئيسي، وواحد لأي جهاز تاني، والتلاتة بنفس القواعد: التحديث والشكل والربط (23:22).** التفاصيل: `notes/devices/one-apk-built.md`. الشغل الجاري (العربية والتلفزيون جواها كمان): `notes/devices/mega.md` على فرع `claude/farida-one-apk-aea71b`.
- NEVER send an APK file in the chat (no SendUserFile of an .apk, no ClaudeCall-N.apk), and never a download link.
- الاستثناء الوحيد (Dec 31، قال «اعمل الصح»): أول APK لتطبيق جديد خالص على جهاز ما عليهوش فريدة، مرة واحدة وفي محادثته هو بس (قاعدة 3). بعدها ولا ملف ولا لينك.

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
- **THE MAIN CHAT IS THE PROJECT MANAGER (he said Jan 2, 2027: «act as a project manager to manage all details between farida conversation & coordinate between them only & give instruction needed for each one & ask for latest changes to be aware whats going on on each conversation»).**
  - The core conversations: **Farida Admin** (his phone's app), **Farida Others** (every other device), **Farida TV**. The rest report through them or straight to the main chat.
  - The main chat coordinates only: it asks each one for its latest, gives each its next step, settles who touches which file, the order, the numbers and the release times, and tells him one summary. It doesn't do their work itself.
  - Each conversation sends the main chat a line when it takes a new ask of his, when it finishes one, and before it touches a shared file (`home-agent/`, `web/`, `CLAUDE.md`, `web/manifest.json`).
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
- (قواعد كل جزء بقت في `notes/<الجزء>/rules.md`؛ هنا اللي يخص الكل بس.)
- Colours mean something: green fine, amber above the usual, red needs him, always with words; traffic kinds have their
  own hues, never red / green. Icons: Phosphor fill only, centred (`icons_ui.js`); no emoji as icons in new UI.
- Moves: one move per thing, its direction follows what happened; in .42 s (.22,1,.36,1), out .32 s (.5,0,.75,0).
- Only looking at the house (log, diag, usage, net, line, events, calls, names, farida state / talks / ears log …) = the `house_look` tool, never `house`: it changes nothing and says so (readOnlyHint), so that looking brings him no «Allow once» card (Dec 28, he said «بتعطلني و بتضيع وقتي»); not in your tools yet = `house` as before. `house` is for what changes, and for what `house_look` refuses.
- call_phone: always pass `chat` = this conversation's fixed name (its title, e.g. «فريدة · الموبايل»), the topic in `title`; one caller per chat, and a non-Farida chat rings only once he switches it on (Dec 27).
  A call is a CALL ONLY (he said Dec 30 «فريدة بتتصل بيّا بتيجي لي مرّة رسالة ساعات ومرّة بالتليفون وساعات الاتنين مع بعض. أنا عايز ألغي الرسايل ديّة، مش عاجباني خالص»): it rings, never a written-message page or a notification with its words beside it, never both; without internet the app's own listener rings it from the NAS (the web page's LanQ shows only in the house's browser copy, never inside the app); a call that can't ring waits and rings later, it never turns into a message (APK 163 + UI 384, `lan_ui.js`).
- EVERY Farida app follows the same general rules (he said Dec 29: «اتاكد ان القواعد العامه بتطبق علي اي apk»), the phone, the tablet, the car box, the TVs, Heba's, Layan's, Koky's and every new one:
  1. On the house Wi-Fi it talks to the house LOCALLY (the NAS's LAN door) AT ONCE, nothing out to the internet, and NEVER through Tailscale, the relay or the cloud while it is on the house Wi-Fi (he said Dec 30 «لو الdevice واخد من الWiFi بتاعة البيت يconnect معاها local على طول من غير الاحتياج لTelescale أو غيره … القاعدة دي تبقى ثابتة على كل الapplications»). The app decides by the network it is on (the house Wi-Fi = the LAN door answers as the house), checks again on every network change, and switches over by itself with no tap.
  2. ONLY when it is on mobile data or on another Wi-Fi away from home does it use the Tailscale BUILT INTO the app (or the outside door); linking it is by a QR code. Coming back home moves it back to local at once.
  3. Updates in the background as far as Android allows, never a «new update» prompt that brings Google's Play Protect card; a new app's first APK is the only one ever sent (once, in its own thread's chat); after that it updates itself.
     APKs AS RARE AS POSSIBLE, in EVERY Farida app on every device (he said Dec 30 «أي ابديت مش محتاج إن احنا نعدل النسخة بالكامل ويبقى تعديلات في الواجهة يتعمل، ويبقى بس الحاجات الضرورية جدا جدا … ثرو الابديت … APK»): Play Protect's popup comes with every APK, its install is the worst part, and at times the newest version never reaches the device. So: every change that can be made in the app's web/UI layer (or on the house / NAS side) is made there and reaches the device with no APK; an APK (= a release, rule 11) only for what truly needs native code and cannot wait; native changes wait gathered until one is really needed, NOT one release every day. A thread that adds a new app or screen builds it so its UI loads from the house / its web layer, so later changes need no APK.
     - (اتغيّر: «NOT one release every day» قديمة، المواعيد بقت كل ساعة لو فيه جديد نيتف، شوف `notes/releases.md`. الباقي زي ما هو.)
  4. The same glossy Farida icon and the same name «فريدة» on every app.
     ONE APP PER DEVICE (he said Dec 30 «هي ابلكيشن واحد فقط اسمه فريدة … ما ينفعش يبقى فيه اكتر من برنامج على كذا ديفايس، كل ديفايس ليه برنامج واحد فقط محطوط فيه كل حاجة»): every feature of a device lives inside its one «فريدة» app, with one launcher entry; no second app, entry or icon on any device.
  5. Each person's app (Heba, Layan, Koky …) has its own special things, chosen by him. HOW (he said Dec 30): ONE Farida APK for every person's device (the same file everywhere, the tablet's Farida); what each one has is a set of FEATURE SWITCHES he turns on/off per person from «أماكني» on his phone, applied from the house with no APK:
     - (المفاتيح، «FARIDA CORE»، الربط والهدف: `notes/family/rules.md`؛ النشرة: `notes/tablet/rules.md`.)
  6. All the apps share ONE memory and ONE personality: the house's Farida (no app keeps a memory or a character of its own).
     NO POPUP ON THE CHILDREN'S PHONES (he said Dec 31 ~20:40, after Play Protect's «App scan recommended» stopped Layan's 176: «مش عايز أي popup يطلع عشان ساعات الأطفال مش بتعرف تعمل إيه ومش بتنزل التحديث»): Google's scan question can come with any new APK and we never press or bypass it, so NO new APK is built for the girls' phones (layan, koky) unless he asks; page updates still reach them with no question. Their number may stay behind the release: this is the one allowed exception to «one number for all», and the table shows them as «واقفة بقصد», not as missing. He can reverse it.
     - (فريدة تعرف فريدة، مشاعرها، هزارها وتطورها: `notes/tablet/rules.md`.)
  7. NOTHING he didn't ask for is added to an app (his example: a button to stop sharing the GPS); an idea of ours is asked first, never shipped on its own.
  - (8. الضغطة على رقم النسخة وشاشة التنزيل: `notes/releases.md`.)
  9. Every app that shows Farida's FACE has the same buttons as the tablet in the same places (he said Dec 29 «يبقي فيها نفس الزراير اللي موجوده ففريده تابلت فوق شمال و تحت شمال»): top left the mic button (`Ears.muted`), bottom left the two rings (her minutes and the internet), working the same way.
     - (الزراير والمايك الأحسن: `notes/tablet/rules.md`.)
  10. NIGHTLY GROWTH, 23:00-06:00 Cairo, every night, across ALL the apps (he said Dec 29, settling rule 7 against the Dec 23 nightly rule), each app inside its own role:
     - «فريدة موبايل» is THE main app with every power: it may grow freely, new features included.
     - «فريدة تابلت» and «فريدة عربية» may grow almost like the phone, but within the same functions they have.
     - («فريدة TV»: `notes/tv/rules.md`.)
     - Heba's, Layan's and Koky's apps have no full control: only polish what they already do; never add controls or features to them without him.
     Rule 7 still holds in the daytime and in the three people's apps: nothing unasked outside this nightly growth.
  11. ONE VERSION NUMBER for ALL the apps, no exception (he said Dec 30 «وحد ال version number فكل ال apps بلا استثناء عشان اعرف دايما اذا كنا علي اخر update version ولا لا»), and ONE RELEASE FOR ALL (he said Dec 30 «اي تشينج يحصل على اي ابلكيشن ويحصل تشينج في الفيرجن، بقيه الابلكيشنز كلها تاخد نفس رقم الفيرجن دوت حتى لو ما عندهاش تغيير»):
     - (اتغيّر: «no exception» بقى ليها استثناء واحد، موبايلات البنات، شوف «NO POPUP» في قاعدة 6.)
     - (كل ساعة نسخة، الجدول، «release N»، «حدّث كل التطبيقات»: `notes/releases.md`.)
     - Every app shows ONLY «الإصدار N» («Version N» in English), nothing beside it: no «·», no «الواجهة M», no ✓, no «آخر نسخة», no «فيه أحدث» (he said Dec 30 «كفاية كلمة version ورقم الversion … شيل النقطة والصح وكلمة آخر النسخة … في كل الdevices»); a tap on it still checks and installs (rule 8).
  The car box's and Farida TV's labels are «فريدة» too (he said Dec 29; the car's lock stays two taps, his OK).
  12. EVERY app sends the house NUMBERS about the device it runs on (he said Jan 2, 2027: «خلي كل ال apps ترجع statistics بخصوص الجهاز اللي شغاله عليه عشان تستعمل فتطوير ال apps كلها و تتاكد انه مش عامل مشاكل عالجهاز اللي هيا عليه»).
     The contract is `notes/devices/stats.md`: numbers only (no names, places, words or addresses), to the house only, cheap to measure, and no popup. A new build that is worse for its device than the one before it stops there.
