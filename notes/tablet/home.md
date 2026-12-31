# التابلت: كاميرات البيت، أوامر البيت، الاجتماعات، اللي ليه هو بس

## من ««فريدة» on the tablet» في الدفتر القديم
- Cameras: «Cameras» opens `CamsActivity` (libVLC like Claude TV: every camera over RTSP from the NAS relay, the same
  grid; a tap = that one full screen with its sound, a swipe = the next one, × closes; closes itself after 10 min).
- (اتغيّر: الكاميرات اللي هو فتحها ما بتقفلش لوحدها، شوف 24.83 تحت.)

(من طلباته مساء Dec 20 وهو في البيت، build 22-24:)

- «لما ادوس عالكاميرات من بره البيت يجيبلي مكان الفيديوهات صوره بدل فيديو و تكون لحظيه عشان نوفر ال bandwidth»: away,
  the cameras come as live stills (refreshed pictures) instead of video; changes «the cameras' live view stays home
  Wi-Fi only» for stills only (build 23).
- «اتاكد انها عندها كامل قدرات farida mobile يعني ينفع تتحكم فكل الاجهزه و تقرا كل الارقام و القياسات من كل الاجهزه
  بجانب قدراتها الجديده»: the tablet keeps EVERY tool of the phone's فريدة (DIAL_TOOLS through voice-core.js, the same
  file, checked by voice_ui / page_ui) plus her own; the only limit is the office rule (house tools only with his face in
  front in the last 60 s). After build 22 each tool is tried read-only against the real NAS (usage, net, power, cameras,
  desk, TVs, Yasmina) and any empty / wrong answer is fixed.
- «يفضل برضو تعمل caching لكل قرايات الاجهزه و البيت بحيث لما تتسال تبقي الاجابه جاهزه عندها local علي طول»: she keeps
  the house's readings (heartbeat, usage, lines, devices on the network, power, cameras, desk, TVs) on the tablet,
  refreshed in the background (on the home Wi-Fi often, away more sparingly), so a question is answered at once from
  what she holds (with how old it is when it is not fresh), then refreshed (build 23).


### 24.83
24.83 (versionCode 105, Dec 25): THE CAMERAS' ICON IS OUT ON HER FACE'S SCREEN AND HIS FACE IS ITS KEY. He said (Dec 25, 20:00, dictated): «طلع زرار الكاميرا بره مع بقيه الزراير اللي موجوده على الشاشه بره تحت على
  اليمين، وخلي الزرار على طول دمد لغايه لما فريده تشوف وشي يبقى انا مسموح لي ان انا افتح الكاميرات. طول ما انا وشي مش موجود يبقى الزرار دوت دمد محدش يقدر يدوس عليه، كأن وشي هو المفتاح. بمجرد ما فريده تشوفني ولمده 10
  ثواني اقدر ادوس على المفتاح دوت طول ما انا موجود قدامها. مجرد ما وشي يبعد الزرار ده تاني يرجع دمد. وطالما شغلت الكاميرات حتى لو انا مش موجود الكاميرات تفضل شغاله لغايه لما اطلع من الشاشات بتاعت الكاميرات.» Asked on
  the phone (20:26) whether asking her for them BY VOICE, when he isn't in front, opens them as before: «لازم وشي برضه».
  · WHERE: `#faceCams`, a small icon like the others on the right of her face's screen, the uppermost (cameras / stars board / apps / weather / clock); it comes down a place for each one under it that isn't
    there, and goes with them in a game and in a song. The «Cameras» button of the clock page is gone (its place there: nine hours of weather instead of six).
  · THE KEY (`camkey.js`; my reading of «ولمده 10 ثواني», told to him on the phone before building and not objected to): a face her eyes follow that bears his name, whose NEWEST compare scored not under
    .42 for him (her own line for a name; `t.sc`, so a look-alike who steps into his place under her eyes turns nothing), from a picture taken in the last 10 s. It lights the moment she sees him and goes
    dim 10 s after her last sure look of him. While it holds but 5.5 s passed without a sure look, her eyes compare every 1.5 s (`keen()`), so one turned head doesn't dim it while he stands there (in a
    talk when the page itself runs the models she looks every 8 s; and by herself she compares the two widest faces only: behind two children it may be dim, and one touch compares up to four).
    TWO CLOCKS must both say «within ten seconds»: the tablet's own (it goes on while she sleeps, so nothing from before a sleep holds) and one nobody can set (`performance.now()`, kept with each
    compare as `t.cmpM`, faces.js): the tablet's clock put back to the minute he stood there opens nothing, and after a clock set back a new look counts at once
    (her eyes' own pace may wait then; a touch brings the look).
· (Dec 31: بقت 60 ثانية بقراره، `rules.md`.)
  · DIM: nobody opens them. A touch on the dim icon only makes her eyes look afresh at once (`Faces.again()`, 2.4 s at most, whatever their pace; six such looks a minute at most, so a child who keeps
    touching it never keeps her eyes at full pace, least of all while she speaks; several touches during one look = one look, one answer): him → the cameras come from that one touch; not
    him → a short WRITTEN line («الكاميرات لصاحب البيت بس» / «لو إنت هو: بُصّ لي ثانية ودوس تاني»; one in four seconds at most), not a sound, nothing opens. The line is honest about why when she can't see
    at all: her eyes don't work, she has no face of his yet, the room is dark (then his phone is the way).
  · BUILD 133 (he said Dec 26: «لما بدوس في فريدة تابلت على الزرار بتاع الكاميرات ما بتعرفش وشي، مع ان المفروض حتى لو مش عارفه وشي تبص على الكاميرا وتشوف دوت انا ولا لا، عشان لو بعد كده تعمل ديتكشن للكاميرا وتفتحها»):
    a touch = she LOOKS, twelve seconds (`seek()`, it was 2.4), «بُصّ لي… بشوف ده إنت ولا لأ» on the screen, and the cameras open by themselves the moment she is sure of him (still .42: his daughters' best looks
    come up to .46 now and then only with a middle that isn't his, so the line isn't lowered). Dark is no reason not to look: the screen's edges go white and light his face. Cause found: her picture was black
    (light 0) after half an hour with the screen off, and a dark picture refused with no look at all: a picture older than 1.5 s says nothing now, a black one opens her camera again (`Senses.again`; by itself
    too after 20 s of black in a lit room, once in ten minutes). Refused: the line says what she saw (nobody / somebody she isn't sure of / dark).
  · BY VOICE THE SAME («لازم وشي برضه»): «وريني الكاميرات» → her eyes take the same fresh look first (`talk.js` waits for `FaridaCamKey.fresh()`), then a plug guard: without the key the tool isn't done,
    and she is told to say so in one short kind sentence and never to say she opened them. At home and away.
  · THE DOOR ITSELF (`app.js` `fetchIn`): «cameras» on her screen comes only with the key or from his own phone (`his`), whoever asks; without `camkey.js` nothing opens (it fails closed). The stills'
    own hook (`Stills.show`) has the same door. A door that shut after her eyes' answer (the key ran out on the way) is told to her as «the cameras didn't open», never as «that screen doesn't exist».
  · «تفضل شغاله لغايه لما اطلع»: what the key opened (by a touch or by voice) has NO idle clock (`FaridaNative.camsStay` → `CamsActivity.stay`; before: ten idle minutes). It goes by ✕, back, «اقفلي
    الكاميرات», another screen somebody asks for, his phone, the screen's own button, a meeting, an app opened over it. Her own cards and screens already wait while the cameras are over her (plug
    "pause": morning, what's new, seen …). A new star / X from his phone still takes the screen (his rule of 24.80), and the cameras come back after it AS WHAT THEY WERE (`FaridaNative.camsUp()`: "stay" /
    "on" / plain) and only when they were REALLY up and nobody left the board meanwhile (before: any cameras asked for in the last ten minutes came back by themselves after a star, closed ones too: with a key that was a way round it); they
    come back after her face's own return, never before it (its fetch closes «the cameras» on its way). An event's own view ("ev") is not put back as a plain one: it was never his (as before 105).
    Under them her eyes rest: «وريني الكاميرات» while they are up is answered with nothing (they are there). Left on for hours they are not «he saw it all»: only the first ten minutes of a view with no idle
    clock count as seen (`free` in `camsResult`, `CFG.hisFreeMs`); what passed later is still told to him.
  · NOT THE KEY'S: his own phone's «الكاميرات» button (that is him: `his`, three hours as before), a camera event's own view (it comes by itself and goes with the event, a touch keeps it two minutes, as before; and while an event
    is on, her `seen` tool, «حد جه البيت؟», opens that same view for anybody, as before), the cameras on the
    TV, the `seen` screen.
  · AWAY FROM HOME the key brings the stills (as that place always did), for an hour at most instead of three minutes, NOT without an end: each still is his mobile data (about 144 MB an hour for four
    cameras). My decision, told to him.
  · HOW STRONG: exactly as strong as her knowing his face. Somebody she takes for him at .42 or more turns it; in a dark room, asleep behind the screen's button or with her eyes off it never turns (his
    phone remains). A PICTURE OF HIM HELD TO HER CAMERA TURNS IT TOO (nothing here tells a living
    face from a photo). Her heartbeat's `ck` (kept by the house in `_FARIDA_TK`, 24 characters at most) counts: holds now . times lit . opened by a touch . touches refused . by voice refused . by voice let . fresh looks asked, to tune the line from his real days.
  · NOT DONE / NOT KNOWN: not tried on the real tablet before it went out (the real page with made-up faces; the native side read, compiled and pinned by its text); how long a fresh look takes on the
    tablet itself is an estimate (about a second); cameras left on for hours with the charger out empty her battery and stay at full brightness all night (no guard: he asked for no clock); her own
    update or restart closes them and nothing brings them back; anybody's ✕ closes them.
  · THE CHECK LINES (his photo, 22:12: «ايه اللي طالع فالصوره من تحت ده ؟»): what she senses, in small blue English lines at the bottom left, comes with FIVE quick taps in the top left corner (2.5 s) and used to stay
    till five more: a child's taps left it over her small icons. It goes by itself after two minutes now (`face.js`, `camkey_ui.js` F).
  Fable read it before it went out (eleven findings, all checked in the code: nine fixed, among them the cameras coming back though somebody had left the board, hours of them
  counted as seen, his face never compared behind two children, and the counts the house dropped; the `seen` tool kept as it was and written above; the papers made true). Tests: `farida/tests/camkey_test.js` (the key's rule in a made-up world, and the lines of app.js / talk.js / faces.js / board.js and the two Java files
  that keep it), `farida/tests/camkey_ui.js` (the real page: where it is, dim and lit, a touch with and without him, ten seconds, by voice, his phone, the stills, a new star over the cameras),
  `farida/tests/page_ui.js`.

### 24.56
24.56 (versionCode 85, Dec 23, his «لما ادوس دوسه طويله عالشاشه تدخل فال meeting mode بدل القلوب / تعرف اني فاجتماع / متعملش اي صوت تحت اي سبب / تشغل wisper و تسجل
  المحادثه بالكامل و تعملي summary بعد م الاجتماع يخلص», and before it «تحضرلي summery بعد اي ميتنج مثلا تسمعه و انا حطك عالميوت»): MEETING MODE.
  · IN: a long press of TWO fingers on her face since build 93 (24.71; one finger = the hearts), a ring fills round them («وضع الاجتماع»): 1.2 s when she sees a grown-up she knows, 1.8 s when she can't tell who it is (the dark, a stranger),
    4 s with only a child of the house in front or a game on (on a game's picture never). Or «أنا في اجتماع» (not from a child alone with her),
    or «اجتماع» on his phone. OUT: two fingers for 1.5 s, his phone, by itself after 15 min with nobody talking or after 4 h. Under 20 s, or nobody spoke = dropped, no trace.
  · NOT A SOUND, WHATEVER HAPPENS: the whole tablet is muted by its owner (she is), on top of it «total silence» and the music's own mute (`Hush.java`); no greeting, call, alarm,
    camera, clip, app, update or note; no ear and no closed-mic sign. How the sounds were is written before anything is touched and comes back exactly, after a crash or a restart too. One that
    ended by itself: people may still sit there, so nothing of hers sounds till somebody touches her or two hours pass.
  · THE WHOLE TALK: the recorder is a process of its own (`MeetService`), so her page, an update or a fall of hers loses nothing; the power button darkens the screen and the writing goes on.
    The sound stays on the tablet only, 7 days, then goes. Its pieces go to the NAS over the home Wi-Fi / her Tailscale and wait here when there is no way home.
  · WRITTEN DOWN AT HOME, NEVER BY GOOGLE / GEMINI OR ANYBODY'S CLOUD: Whisper (large-v3-turbo, int8, MIT) in a container of the NAS (`farida_meet.py`), which has her ears' memory meanwhile;
    never a sound on the NAS's disks, text at most once a minute, no swap. About 1 word in 5 comes out wrong on clear Egyptian talk, 1 in 3 across a room (her small ears' model: 44 %).
  · THE SUMMARY by the NAS's own Claude with no tools at all (what is said in the room is only material, never an order), the Dynabook's model when it is away. A silent card on her screen:
    «ملخص الاجتماع جاهز: المسني», 12 h; «وريني ملخص الاجتماع»; his phone's «الاجتماعات». Titles and words never leave the house by ntfy or by the outside door, never in a log.
    Deleted on his phone = gone from the NAS, the tablet and its sound.
  · Wispr Flow itself (his link) can't be hers: Android 13 or newer (the tablet is 10) and always its maker's cloud.
  · Fable read it before it shipped: 12 points, all done (the last one: whoever stands at the tablet can open the card; phone only, if he says so).
  Dec 30 (he asked: «ضيفلي من بره عالاجتماع نسبه دقه استخلاص الاجتماع كام فال %»; «من جوه … section جديد key person … ولو عرفت تعرف كل واحد بيعمل ايه اكتب جنبه فجمله بسيطه»;
    «ممكن تتشارك اسماء الشخصيات دي»): `acc` = an ESTIMATE from the scribe's own doubt, worth MEASURED on 16 clips whose words are known (`ACC`; 4 points off on average, 10 at the
    most), shown as «الدقة حوالي N%»; a meeting written before it has none. `persons` [{name, does}] in the summary: whoever was spoken to by name or said who they are, «؟» on a name not
    sure; «does» only from what was said. `known()`: the names and roles of the finished meetings go to the next one's summary and correction (the NAS's Claude only; read from the
    meetings' own files, so a deleted meeting takes its names along). Never in a log. Test: `test_how_right_it_is_and_whom_it_was_with`, meet_ui.
  Tests: `meet_test.js` (the page), `meet_java_test.js` (the recorder, the way home, every way the sounds may be), `meet_ui.js` (the real page), `test_farida_meet.py`. Heartbeat `meet` = on . meetings
  today . minutes . pieces still on the tablet . why the last one ended. `house farida meet [try | sum | fetch]`: counts only.

### 24.52
24.52 (versionCode 77, Dec 23, his «الكاميرات مش بتطلع علي farida tablet زي التلفزيون / انا عايزها تبقي بنفس الطريقه»): BY DAY A DARK ROOM HOLDS THE CAMERAS BACK NO
  MORE. The second real event (15:40): the TV was off, came on by itself for it and went off after; the tablet's room had its light off, she was asleep and stayed
  dark, by an old rule of mine and not of his. Now, 6:00 to 23:00, asleep in the dark or not: the live cameras come up over her sleep (she isn't woken and sleeps on
  after), and so does the event's split screen when it wasn't seen live; only a still or a card waits for the light. At night (23:00-6:00) asleep she still stays
  asleep, and a screen he turned off by the power button shows nothing at any hour. Test: `seen_test.js` 4 and 11.

### BUILD 143
BUILD 143, A FIFTH CAMERA (Dec 27, he added Husky and wants it like the others everywhere): «الكاميرا شافت حد» away from home shows up to SIX
  cameras (`groupMax` in seen.js), «الكاميرات» away from home too (`#stills .many`); the live grid at home takes nine. No fixed four
  anywhere on the tablet: the list is the NAS's. Test: `seen_ui.js` A3.
  BUILD 144 (he said Dec 27 «المربعات … تبقى تحت بعض، وكأن في مربع فاضي لكاميرا جديدة»): full rows, never a centred last row; the free place is a dim box
  «كاميرا جديدة», in all three views (`snspare`, `#stills .spare`, `CamsActivity.spares`), like the TV.
PICTURES IN PERCENT (he said Dec 28 «حط تحت كل صوره نسبه تعرف فريده منها عالشخصيه كام فالميه و رتبهم من النسب الاقل للاعلي بحيث ادخل كل فتره
  امسح او انقل»): `home-agent/farida_looks.py`: pct = from this picture alone, the share of the person's other pictures she would know them in (her own bar, .42);
  `like` = somebody else it fits more. `farida_pics` gives both, the lowest first; after a deletion / move the order stays (the phone removes by place). RAM only.
  The page is farida-mobile's (`picsSheet`). Up to 300 deletions between two backups are remembered (40 before: the first came back). Tests: `test_farida_looks.py`.

### BUILD 145
BUILD 145 (Dec 28 «عايز اوبشن اقدر اعدل بيه الترتيب بتاع الكاميرات»): the tablet shows the cameras in the NAS's order (`_cam_key`), stills.json and «الكاميرا شافت حد»
  too, from the left; a label holding the camera's name is shown alone (`CamsActivity.title`). Tests: `seen_ui.js` A2 / A3.

### BUILD 146
BUILD 146, THE CAMERAS QUICKER (Dec 28, he said «مش بيتعرضوا كلهم مع بعض وفي تقطيع والكاميرات مش بتحمل بسرعة … اعرف اغير مكانها … دوسة تفتح … دوسة تانية تقل. والصوت كان عالي جدا في الكار كام»).
  `CamsActivity`: the grid's tiles have no sound at all, one takes a hardware decoder and the others the processor, 700 ms of buffer + the NAS's `wait`, a tile that hangs is tried again after 7 s. A tap
  enlarges the picture that is there and `Big` (its better stream, its sound at the NAS's `vol`) comes over it when it has one; the grid goes on beside the screen, so the way back is at once. A long
  press + drag: two cameras change places, kept by the house (`camorder`: the TV and his phone follow). lastResult `q`: each one's ms to its picture. Test: `camkey_test.js`.
  BUILD 159, THE GRID IS HEARD (Dec 30, he said «التابلت لما بيعرض الكاميرات بيعرضها من غير صوت»): all the cameras together, each at the house's `vol`, opened by him or by an event; one alone = that one; «silent»
  = none. A camera whose picture failed twice comes without sound. `q` has an s for each one heard. This replaces «no sound at all» above.
  BUILD 160: THE ONE HE ENLARGES IS HEARD EVEN WHILE SHE IS SILENT («لو في ميوت معمول وأنا دوست على كاميرا أكبرها الصوت يشتغل حتى لو أنا عامل ميوت»); small again = the silence is back; «silent» said anew while it is big = quiet. Test: `camkey_test.js`.
  BUILD 163: THE GRID PLAYS ONE CAMERA'S SOUND (he said Dec 30 «صوت الكاميرات كلها شغال وحاجة تتكلم الصوت بيتكلم مرتين او 3 مرات … زي ايكو»; it replaces 159's «all together»):
  the one the house hears somebody at (`farida/speaker`, every 0.6 s while the grid is up and she isn't silent). Enlarged = its own sound, as in 160.

### BUILD 141
BUILD 141, WHAT IS HIS ALONE (Dec 27, he said «فريده بتفضل تطلع معلومات عن الشبكه و الانترنت و هيا بتلعب مع [بنته] … المفروض الحجات دي لطارق … و اي حد تاني مش من حقه تقوله
  المعلومات دي»): `his.js` (`FaridaHis`). The house's reports are said only with his face alone in front and no game on (else they wait an hour at most; they rang his phone anyway);
  `house_status`, `device_internet` status and a question about the network through `send_command` are answered only when HE asks (his voice, or his face with nobody else there); an answer
  that speaks of the network goes by the same rule; her setup holds no house fact about it. Not sure = not told. Orders are done whoever says them, as agreed, EXCEPT the internet's
  since build 142 (he said Dec 27 «خلي أوامر النت كمان ليا انا بس»): `device_internet` and any request on the internet / router / network (`netOrder`). The car has its own rules.
  Heartbeat `his`: refused . held . told. Tests: `his_test.js`, `voice_ui.js` part 4.

### 24.48
24.48 (versionCode 73, Dec 23, he said «الكاميرات مش بتطلع علي farida tablet زي التلفزيون / انا عايزها تبقي بنفس الطريقه / الكاميرات بتظهر كلها سوا»):
  AT HOME THE CAMERAS COME UP ON THE TABLET THE WAY THEY DO ON THE TV: ALL OF THEM TOGETHER, live, the moment something moves, and they close with the event.
  Before it she showed one clip of the camera that saw somebody, a minute or two later. Tests: `seen_test.js` part 11, `seen_ui.js` C, `test_farida2.py` `FaridaEvents`.
· The NAS says it: `/farida/events` has «live» {id, at, last} while an event is on, by the TV's own start marks and closing times (`EVLIVE_*`), whatever the TV itself is doing
  (off, a film, do not disturb); his «الحدث لايف أول ما يبدأ» switch and `house farida events off` turn it off here too. She asks every 2.5 s at home.
· `CamsActivity` (the same screen as «وريني الكاميرات») opens over her face as it is: every camera, muted, full brightness; it asks the NAS itself every 3 s and closes with the event.
  A touch makes it his: it stays two minutes after his last touch too. ✕ / back / «اقفلي الكاميرات» = that event is done and nothing comes up by itself for 3 minutes.
· What he saw live isn't shown again after it. Not seen live (a talk, a drawing) → the event on ONE split screen, every camera on one clock: the very file the
  TV gets (`&mix=<id>` → `/farida/event/<id>-all.mp4`, home Wi-Fi only), made while she talks; the clips one by one only when it can't be had.
· Her clock or weather up: the cameras come over it. It waits for a talk, a drawing, a game, a timer's card. Asleep at night: she stays asleep (as before); asleep by
  day, in a dark room too since 24.52: they come up over her sleep and she isn't woken. Away from home: stills only, with his face; since build 140 (he said Dec 27
  «التابلت لما بيطلعلي الكاميرات شافت حد بيطلع كاميرتين ٢ بس مش ٤») all FOUR cameras are on that screen: the ones that saw somebody with that moment's picture, the others as they are
  now («دلوقتي», every 4 s), one tile a camera; a tap on the card without his face still opens the event's own pictures alone (`seen_ui.js` A2).
· She is asked for «آخر حد» while an event is on: the live cameras; after it: the split screen. Heartbeat `sn`: g got, l live, m split screens, v clips, s stills, c cards, f failed.
· In the same build: after a hello of hers that nobody answered she says nothing more (his morning line used to follow it: «صباح الخير» twice);
  what waits for his call keeps waiting. Test: `faces_ui.js` 3.

### 24.11
24.11 (versionCode 40, Dec 21, he said: «طور فريده تاخد اوامر زي انها تشغل البث الحي للكاميرات عالتلفزيون او انها تشغل
فيلم كارتون للاولاد فالبيت علي برنامج plex سواء عشوائي او من اختيارهم و تتفاعل معاهم و تطلعلهم صور … و طور من الحركات
و الانيميشن اللي بتعملهم بوشها بالذات للاطفال»): her tool `tv_cameras` {on} → op act live_on / live_off (only when he
or someone asks her, never as a test); her tool `cartoon` {action list / play / pictures, query, key, number, random}
→ NAS ops `farida_kids` / `farida_kid_pics` / `farida_kid_play` (allowed from her and his phone): his Plex's movie /
show libraries filtered to children (animation / family / kids genres, a children's rating, or a library named for
them), list + posters kept in RAM 6 h (nothing on the disks), a show plays its next unwatched episode, the live view
stops first, the TV goes through `clips_his_tv("tv_resume")` + `plex_resume`. Her screen (`kids.js`): a numbered
poster row (a child taps one → it plays and she's told), pictures as a slideshow. New animations: balloons, bubbles,
tongue, peekaboo, fireworks, rainbow; `make_faces` styles silly / party / peekaboo. Heartbeat `kid`
plays.posters-shown.taps.cams. Tests: test_farida2 (kids from Plex), build9_ui I13.
Fix the same day (he said «لما بطلب تشغل الكاميرات عالتلفزيون بتستعمل vlc مع ان ال configuration … claude tv app»):
at 17:33 the TV had just woken and Claude TV showed no picture in its 25 s, so the NAS went to VLC silently. Now, with
`live_player` claude, Claude TV gets a second go before VLC, and when VLC is used after all the answer says so
(«بـ VLC، لأن Claude TV ماجابش صورة مرتين»). Test: test_agent `test_claude_tv_gets_a_second_go_before_vlc`.
- **A meeting's words: accuracy is number 1, late or not (Dec 30).** «عيد كتابه الاجتماع بنسبه ادق و تحري الدقه فاي اجتماع حتي لو هتتاخر فالوقت، الدقه رقم ١». `farida_meet.py`: the
  FULL Whisper large-v3 writes (turbo till then), her ears stay up beside it when the NAS has the RAM; after the last word Claude reads the lines again knowing what
  the meeting was about (`FIX`, `_fix`): it may mend a misheard word, `_like` refuses a line that isn't what was heard; the summary is made of the mended words. Measured
  on public Egyptian talk, wrong words: close 26 → 23 %, in a room 71 → 62 → 59 %: a far microphone is most of it, no writer makes up for that (the tablet in the
  middle of the table, near who talks). `house farida meet redo [n]` = a finished one written again from the tablet's sound (kept 7 days; `meet_again` →
  `Meet.again`, build 168): his phone keeps the old summary till the new one is ready, a piece that doesn't come back keeps its old words. Tests: `test_farida_meet.py` (`Exact`), `MeetTest.java`, `meet_test.js`.
- **In a meeting his phone doesn't ring (Dec 30).** «لما فريدة تابلت تتحط على وضع الاجتماع، فريدة موبايل تعمل دو نوت ديسترب … مستقبلش اي مكالمات بقى من فريدة او رن او حاجة». In the
  house, no APK: every ring goes through `ntfy.publish("q")` (the house's calls, call_phone of every chat), and `farida_dnd.gate` holds it there while `farida_meet.busy()`: not kept for his phone on the Wi-Fi,
  not sent outside. Half a minute after the end ONE call: a single held one as it was (its buttons work), several in one report «بعد الاجتماع»; a chat he hasn't switched on is never spoken by the house.
  call_phone answers «في اجتماع» and says not to ring again; a NAS job that needs his yes in a meeting is refused at once and says it waits for him. Held calls survive a restart (`/data/farida_held.json`, 600).
  `house farida dnd` = counts only. A tablet that goes silent in a meeting frees his phone after 10-15 minutes. The Claude on his own computers (`bridge/`, straight to ntfy): in a meeting only, `dnd` (epoch s, 0 = no meeting, 25 min ahead and moving) is in `/cc/out/q` and the heartbeat for his phone's own check
  (its next real release); till then the house listens to that topic, takes such a call off his phone at once (its «cancel», before the hello is ready, so before the ring), answers «blocked» (the program asks on the computer) and holds it with the others. Test: `test_farida_dnd.py`.
