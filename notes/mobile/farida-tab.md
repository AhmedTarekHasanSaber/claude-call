# الموبايل: تاب «فريدة»

## من «Internet lines and plans» في الدفتر القديم
- Her mic in «تحكم سريع» (Dec 23, tablet build 79: her mic was shut from 16:40 by a tap on her minutes chip and nobody knew):
  «المايك» lit while open (`now.mic`), a tap `mic_off` / `mic_on` (lit at once, held 4 s), and «افتحه» next to the `shut`
  problem in «المشاكل». «اسكتي» now has the mute icon. Lit buttons are blue (on), not amber (amber = above the usual).
  Test: `farida_ins_ui.js`.
- His voice from his phone's calls for Farida (Dec 25, «اتدرب على صوتي كتير لما بكلم فريدة … على التليفون انا الوحيد اللي بكلمك»):
  the phone keeps his own turns of a call (never while the voice talks), 1.5-5 s, 8 at most, in RAM only (`VoiceGift` in app.js);
  after the call, on the home Wi-Fi only, one signed `farida_voice_phone` {ulaw, talk, turn} after the other; the house makes them
  numbers for a «phone» print beside the tablet's (24.84) and throws the sound away. Away from home they are dropped. An ok:false
  isn't counted; «home only» / «not now» / «no owner» ends the rest. Test `voicegift_ui.js`.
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

## من ««فريدة» on the tablet» في الدفتر القديم

(من طلباته مساء Dec 20 وهو في البيت، build 22-24:)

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


### 24.7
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

### 24.55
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
- **Her own tab on the phone** (he said Dec 20 «اعمل لفريده زرار جديد فالمنيو اللي تحت جنب الاجهزه و انقل فيه الزراير
  بتاعتها … هيبقي فيه حجات كتير»): bottom menu «فريدة» right after «الأجهزة» (`tab === "farida"`, `faridaTab()` +
  `bindFarida(root)`): «تحب تتنده بإيه», «فريدة على التابلت», «عرّفها عليّا», «الناس اللي فريدة تعرفهم» (moved out of
  «الاتصال ومساعد البيت»). Every new phone thing of hers goes in this tab. Test: `farida_tab_ui.js` (opens
  `.nav [data-t=farida]`, checks she is next to «الأجهزة» and gone from the connection sheet).
  A new UI reaches the phone while the app stays open too: every 10 min (and when it comes to the front) the page asks
  GitHub's manifest and calls `Native.refreshUi()` when it is newer (he didn't see the tab: the phone only looked on resume).

## من «فريدة in the car» في الدفتر القديم
- Dec 28 «البلاغات» in Farida's tab (his ask: everything he tells her gets a number and a table of what is done, «integrated
  مع الموبايل»): `ticketsOpen`, ops of the tablet thread (`farida_tickets`, `farida_ticket_add` {text, k fix|new, rid one per
  press}, `farida_ticket_back` {n}); home Wi-Fi / Tailscale only; the counts with the house's words, blue / amber / green /
  grey, «رجع تاني» light red, always with the word; his words shown, never logged. Test `web/tests/tickets_ui.js`.
- Dec 29 FARIDA'S TAB TIDIED (he said «الكنترول بانل … بقى مليان حاجات كتيره قوي … محتاجه ترتيب … الحاجات اللي فيها ستاتستيك او
  تقارير … تدخل في زرار واحد … شكله الطف»): on the tab only her state, the quick grid, «قولي حاجة بصوتها», then SEVEN TILES two a row
  (Jan 1, 2027: «إعداداتها» left the tiles for the settings tab, and the meetings have their own tile; the order of the settings is in `notes/devices/mega.md`)
  (`#ftiles`, arrangeable): لوحة النجوم · العبي معاهم · الناس اللي تعرفهم · أماكني · البلاغات · التقارير (النهارده + الاجتماعات +
  بتتعلم + شخصيتها وذاكرتها) · إعداداتها (أوضاعها والإعدادات + تجهيزها). A tile opens its page; the parts behind it are the old
  ones moved into the page while it is open (their buttons keep working, a refresh shows inside it, they go back when it closes).
  A new thing in her tab goes INTO one of these pages, never a new row on the tab. «جرّب» shows only on a place with a saved link
  (the page says so). Fable read it (4 points, all done). Tests `farida_tab_ui.js` (+ `ftile.js` for the others).

- **«شخصية فريدة»: her replies are his to add, edit and remove (Dec 31, he said «اعملي زرار في اعدادات فريده بالردود اللي بتتعلمها بحيث ممكن اضيف او امسح او اعدل فيهم», «سميه شخصيه فريدة»; and her wit: «لو حد شتمها … كده عيب . ربنا يسامحك», «اه = الشارع اللي وراه», «ايه = كلبظ بجنيه = شيبسي و كاراتيه = اشرب نيسكافيه», «what = ازغط بط», «ازاي = زي السكر فالشاي», «هيا الشغلانه خدت هوا ولا ايه», «تتعلم ايفيهات من افلام مصريه»):**
  the house keeps them (`home-agent/farida_wit.py`: `HIS` his own «when → reply», `BANK` film lines each with its moment, six of them a day and others the next; what he adds or changes lives in her mind's file as `wit` / `wit_off`, nothing of it in git or a log). The settings' tile «شخصية فريدة» (`swit`, `witSheet`) lists them in three kinds; the pencil fills the two boxes, the bin removes, and a line he removed never comes back by itself; a refused edit changes nothing; the home Wi-Fi only (ops `farida_wit`, `farida_wit_edit`). Every device gets them in mind.json as `wit` ({rules, his, lines}).
  NOT DONE YET: her page does not say them (the tablet thread's part: quips from the page's own code, behind each person's «الإفيهات والقفشات» switch `FaridaKid.shut("quip")`, the insult's answer outside that switch); the nightly reading does not add to them yet (`farida_wit.learn` / `ASK` are ready, not called); the car's and a person's phone's mind.json drop `wit`. Tests: `test_farida_wit.py`, `test_farida2` «his phone edits her wit», `wit_ui.js`, `settings_ui.js`.
