# التابلت: الوشوش والبروفايلات والذاكرة

## من ««فريدة» on the tablet» في الدفتر القديم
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
- **Face models never crash her page twice** (Dec 20, first morning on build 9: `house farida state` showed «webview
  renderer gone (crash)» at 07:16 and 07:28, the models stuck at «loading»): faces.js marks a load in localStorage
  `ortTry` {m, at}; a start that finds the mark (the load never finished) takes the plain no-SIMD runtime, and if
  that one didn't finish either, no face models for 6 h (voice, eyes, everything else go on; `mdl` says «off (crashed
  while loading)»). A finished or failed load clears the mark. Also seen then: the tablet became device owner
  (setup v9) and AutoTap was on, so updates now install with no tap at all.

(من طلباته مساء Dec 20 وهو في البيت، build 22-24:)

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


### Build 14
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

### Build 19
- **Build 19 (Dec 20): the phone shows what she really learned** (he saw «5 صور» and an old «آخر مرة شافته» and thought
  she takes no new pictures / doesn't use the camera; the tablet had 12 looks of him): the backup cut every person to 5
  looks (`clean` used `MAX_EMB`), now the owner's 12 go (`OWNER_MAX`; NAS `FARIDA_EMB_N` 12); new looks / seen times are
  pushed every 10 min (was 30) and the NAS keeps such soft changes in memory (`_FARIDA_MEM`, `_farida_people_save(soft)`),
  writing them to the NVMe at most every 30 min (and at exit); any other change is written at once. Test:
  `test_people_new_looks_kept_in_memory`.

### Build 20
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

(من Build 22.1، ليلة Dec 20:)

- A stranger near the line was named twice running at .363 and learned into the owner at .40: naming twice running
  needs ≥ .40 (`TWICE_MIN`), the owner learns only at ≥ .45 (`faces.js`; test `faces_test.js`). By design: by day the
  police act, 23-06 a look only, with him in front she asks him who; the new-face blink + flash is build 23.


### 22.6
- 22.6 (versionCode 28, Dec 21, his ask again with a screenshot of the generic glyphs): each person's REAL face in his
  phone's «الناس اللي فريدة تعرفهم»: the tablet cuts a 96 px JPEG (≤ 8 KB) from a sure, clear look (score ≥ .5; a new
  one after 6 h or a clearly better look; `faces.js` `iconCheck`, heartbeat `ic` / `pic`), sends it as `icon` in its
  people backup; the NAS checks it is a JPEG and keeps it like a seen time (memory first, off the NVMe), the phone
  row draws it (`app.js` `pplDraw`, the glyph when none). The picture goes ONLY to the NAS and his phone on the
  Wi-Fi: never git, logs, or ntfy (`ntfy._post` drops `icon`). Tests: NAS `test_people_icons`, `faces_ui.js` 23,
  `web/tests/farida_tab_ui.js`.

### 22.7
- 22.7 (versionCode 29, Dec 21, «كمّل على الحاجات اللي بعدها»): a NEW face (clear, held ≥ 2 s, not one seen in the
  last 10 min) is KEPT as a person with no name (`unk`, name «غير معروف», its icon cut then; `faces.js` `newFace`):
  her eyes shut and open and a white flash (`snapLook`, a look only, no sound; none at night / silent / asleep /
  dozing); then, as before, she asks the owner who his guest is or does the police act. Seen again later (≥ 30 min):
  she asks again, no new entry, no new flash. meet(name) names that same person (merged into one already called so);
  his phone names them too: «اسمه» in the person's edit (not the owner's) → `farida_person` `name` → `name_at`; the
  newer `name_at` wins both ways (NAS `_farida_people_put`, tablet `takeInfo`). An unnamed face is still nobody's for
  «افتكري» (`front()`), and plugs see it as a stranger. ≤ 12 unnamed (the one unseen longest goes). Heartbeat `snp` /
  `unk`. Tests: NAS `test_people_unnamed`, `faces_ui.js` 23 (new face), `web/tests/farida_tab_ui.js` (p3).

### 22.8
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

### 22.9
- 22.9 (versionCode 31, Dec 21, «لما بعمل بايدي صوره كاميرا قدام عيني مش بتفهم انها المفروض تاخد صوره»): the camera
  gesture as he does it, IN FRONT OF HIS EYE (`HandsCore.camera`): two «L» hands near each other or apart, his face
  seen or hidden behind them, or one «L» hand with its corner at an eye; palms anywhere are read (≤ 2), the hand check
  keeps going while palms are up even with no face (up to 10 s on his last face). Held 0.8 s → `Photo.take(3)`.
  Heartbeat `camn` (ok/looks), `camw` (why not). Test `hands_test.js` 0 (23.1 cases).

### 24.1
- 24.1 (versionCode 32, his screenshot Dec 21 «اتعرفت عليا ك ٣ اشخاص مختلفين»): his face at an angle was kept as two
  «غير معروف». Now: a track that was him once (`everOwner`), or looks like him on average (`ownSc` ≥ .26; ≥ .19 when it
  starts within 6 s of his face going), never becomes a stranger / a new face; a new face only after ≥ 4 s and 4
  unsure looks with nobody known near (`newOk`); unnamed people that match a named one (any look ≥ SAME) are joined
  to them (`mergeUnknowns`: at start, after a new face, every 10 min; `mrg` in the heartbeat); his phone naming an
  unnamed face with a name she knows (his own too) joins them. Tests: faces_ui 24.1.

### 24.2
- 24.2 (versionCode 33, Dec 21, «لما بتصورني المفروض تعمل count down من ٣ ارقام بشكل حلو و بعدها تضرب فلاش الشاشه كلها
  ابيض علي 100% brightness عشان تنور وشي وهيا بتصور»): `Photo.take`: a ring that empties each second around a big
  white number popping in (٣ ٢ ١, in the middle), the camera switched to its full size during the count; then the
  WHOLE screen pure white (`#flash.full`, opacity 1, over everything; the screen is always at 100 %) for 0.35 s BEFORE
  the picture and during it, so it lights his face; then the white fades. Every photo (his «صوريني», the camera hand
  gesture). Found on the way: a stray CSS block left from the removed `#campeek` (build 15) had swallowed the
  countdown's rule since Dec 20 (it sat in the corner); removed, and wake_ui checks the countdown is centred.

### 24.10
24.10 (versionCode 40, Dec 21, asked of the farida-mobile thread: «لما ادوس علي صوره حد يفتحلي الصور اللي اخدها للشخص
ده اقلب فيهم و يسمحلي امسح منهم عشان لو في صور مش مناسبه»): each look she keeps has a key (`FacesCore.lookKey`, a
hash of its stored numbers) sent with the backup as `lk` (aligned with emb); its picture (192 px JPEG ≤ 30 KB) goes
once to POST /farida/pic (Java allows the path) and is filed as /data/farida_pics/<k>.jpg (mode 600, written once,
never rewritten; a person's go with «انساه»). Phone ops (Wi-Fi only): `farida_pics` {id} → pics [{k, img, at}] (img
null = no picture), `farida_pic_del` {id, k}: the look (numbers + picture) leaves the list, its key goes into the
person's `drop` (≤ 40) so a later backup never brings it back and the tablet drops it too (`applyDrops`, heartbeat
`lp` sent.dropped.waiting); the last look is refused («امسح الشخص نفسه»). Tests: test_farida2 (pictures), build9_ui I12.

### 24.15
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

### 24.33
24.33 (Dec 22, he said with a screenshot of his phone: «مع اني قاعد قدام التابلت طول النهار لكن ملقطش ليا غير صوره واحده
ازاي و انا عايزه يفضل يتعرف عالناس و صورهم !!»): she DID learn a new look of him (with its picture) every 2 min, but
the backup carried only his 12 most USED looks, so the new ones (use 0) and their pictures never reached the NAS / his
phone. Now the NAS takes 24 looks a person (FARIDA_EMB_N), the backup prefers looks whose picture is on the NAS, and
pictures of looks she let go are swept once every 6 h (older than 1 h; NVMe kept clean). faces_ui 8, test_farida2.

### 24.70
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

### 24.36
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

### 24.35
24.35 (versionCode 61, Dec 22, he said «الصور لسه مش ظاهره عالموبايل» with the same 13 looks): the NAS's new `looks`
in `house farida state` showed his: emb13 lk13 pic5 drop11. The tablet's nasGet passed the NAS list through clean(),
which keeps only her own fields, so `drop` (looks he removed on his phone) and `got` (looks he moved to someone) never
reached applyDrops / applyGot since 24.10 / 24.17: the tablet kept all 24, the NAS kept leaving the 11 out. nasGet now
carries drop / got on. Test: build9_ui I12d. State: `looks` per person id (emb / lk / pic / drop / got, puts ok/bad).

### 24.34
24.34 (versionCode 60, Dec 22, he said with his phone's screenshot (13 looks, 8 «من غير صورة»): «في مشكله تانيه صور الناس
اللي بتتعرف عليهم بتتمسح لوحدها و كمان في صور مش بتظهر»):
· the cause (mine): 24.33's sweep (orphans older than 1 h) ran before the tablet sent his 24 looks, so the pictures of
  the 12 looks the NAS didn't list yet went; the tablet still counted them as sent (faridaPicK), so never again. And
  with his set full, a new look replaced an old one (and its picture) every 2 min.
· now: GET /farida/people carries `pk` per person (the looks whose picture IS on the NAS); the tablet forgets a key
  the NAS doesn't have, so picFill pictures it again (one each 20 s, a sure him ≥ .45 to the look, others ≥ .55).
  A full set takes a new look only when it is new (< .75 to every look), at most every 10 min, and gives up a look
  with no picture first (keepPics). The sweep waits 3 days for an orphan. build9_ui I12d, test_farida2.

### 24.30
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

### 24.20
24.20 (NAS only, Dec 21, he said: «حاولت اكتر من مره اضيف شخص من ال app مش بيتضاف / شيل الوجه من شروط الاضافه»):
«ضيفه» from his phone puts the person on the NAS's list at once with no face (`ph` + id, kept until the tablet's
backup carries them; the same name twice = one person); the tablet takes them at its next sync. Her face comes
later from «اتعرفي على وشه» on their card, a picture moved from someone else (`farida_pic_move`), or her own
«meet» when he names them to her in a talk (it joins the same name). Test: test_learn_a_face_from_his_phone.

### 24.17
24.17 (versionCode 42, Dec 21, he said: «فريده سعات بتتعرف عالناس غلط فخلي في option اعمل move لصوره من شخص لشخص
تاني صح»): phone op `farida_pic_move` {id, k, to} (Wi-Fi only): the look (numbers + picture) leaves the wrong
person (its key in their `drop`, the tablet drops it) and joins the right one (`got` [{k, e}] ≤ 40 + emb/lk); a
tablet backup before it has it never loses it, and `got` ends once the tablet's backup carries it (`applyGot`);
the picture file stays (keyed by the look); the last look of a person can't move. fc `lrn` = learned.moved.
Tests: test_farida2 (move), build9_ui I17.

### 24.14
24.14 (versionCode 42, Dec 21, he said: «فريده المفروض تستعمل دايما الكاميرا الاماميه فثط للتعرف علي الناس و الوشوش
مش الخلفيه ابدا … الكاميرا الخلفيه ملهاش استعمال تقريبا الا لو طلب منها عكس كده»): `senses.js` asked for
facingMode «user» as a wish only. Now `frontStream`: facingMode exact user (the wish only if the WebView refuses
exact), then checks what opened (the track's facingMode, else its label); a back camera is closed at once and the
front one opened by its deviceId; only the back one = no camera (retried in 30 s), never the back. Heartbeat `cf` =
front / back / ? . back ones refused. Test: build9_ui I12c. No use of the back camera exists; one would need his ask.

### 24.13
24.13 (versionCode 42, Dec 21, his phone showed «من غير صورة» on all 5 looks of a child's and 12 of his: «الصور مش
بتظهر»): looks learned before build 40 never had a picture. Now when she knows someone again (clear, ≥ .5) the
stored look nearest this face (≥ .6) with no picture gets this one (`picFill`, one per person each 20 s); the keys
with a picture are kept on the tablet (`faridaPicK`, ≤ 800); the NAS writes each once. Heartbeat `lp` gained a 4th
number (filled). Test: build9_ui I12b.

### 24.5b
24.5b (versionCode 36): `FacesCore.sameName` ignores spaces too (and diacritics, أ/ا ى/ي ة/ه as before), the same rule as his phone's picker (farida-mobile UI 279), so what the phone says will join, the tablet joins.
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
- **صورة من غير ملامح باينة بتتمسح فورًا (Jan 2، بعت صورة مهزوزة ونص الوش تحت المخدة و«12%»: «الصور اللي متقدرش تميز فيها ملامح وجه احذفها فورا عشان متعملش لخبطه فالتعرف عالوجوه و الشخصيات»).** البيت بيبص على كل صورة محفوظة بنفس عين التابلت
  (YuNet عند الكاميرات، سؤال بس): متأكدة إن ده وش قد إيه، وعرضه، وحدّته، ومتفقة مع كام من باقي صوره. اللي التعرف منه فوق 50% بيفضل («تسيب لكل شخص أحسن صور عنده نسبه التعرف فيها عالوجه فوق ال ٥٠% على الأقل، عشان محدش يفضل من غير صور»)، حتى لو العين ملقتش فيه وش (أول قياس: 29 صورة كده من اللي فوق 60%)، واللي تحتها ومش واضح، أو مفيهوش وش خالص (بيتبص عليه تاني ببرواز حواليه)، بيتمسح (الصورة والأرقام، وفي `drop` فمابيرجعش)، وأحسن صورة للشخص بتفضل دايمًا. الجديد بيتبص عليه كل 5 دقايق.
  أول مسح كبير بيحط اللي هيروح على الهاردات الأول (`/volume2/farida-name/cleared`، الصور وأرقامها)، وبيتمسح نهائي بعد 7 أيام. لو الهاردات ما خدتهمش، مفيش حاجة بتروح.
  `farida_clear.py`، والخط في `/data/farida_clear.json`، و`house farida faces clear [look | try s=… f=… | go s=… f=… | off]` أرقام بس. اختبار `test_farida_clear.py`.
